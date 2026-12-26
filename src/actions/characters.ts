"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { mergeChanges, type Sheet } from "@/character/changes";
import { cleanBoxes, clearStains, heal, healProblem } from "@/character/healing";
import { MAX_NOTE, parseStory, parseTrackers, parseTraits, type Trackers } from "@/character/sheet";
import { requireUser } from "@/db/auth";
import {
  approveCharacter,
  askRemoval,
  createCharacter,
  deleteDraft,
  dismissNotice,
  dismissRemovalNotice,
  getCharacter,
  keepCharacter,
  releaseCharacter,
  saveCharacter,
  saveStorytellerNote,
  submitCharacter,
} from "@/db/characters";
import { UserError } from "@/db/server";
import { remorseRoll, rouseCheck } from "@/dice/engine";
import { secureD10 } from "@/dice/secure-d10";
import { cleanName, cleanText } from "@/text/plain-text";
import type { FormState } from "./auth";
import { attempt, field, type Result } from "./result";

const NAME_LENGTH = 60;

export async function createCharacterAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/characters");
  const name = cleanName(field(form, "name"));
  const result = await attempt(async () => createCharacter(checkName(name)));
  if (!result.ok) return { error: result.error, values: { name } };
  redirect(`/characters/${result.value}`);
}

/** Saves a sheet that the browser read from a file, as a draft. The parsers check it like any other sheet. */
export async function importCharacterAction(name: string, sheet: unknown): Promise<Result<string>> {
  await requireUser("/characters");
  const { traits: dots, trackers, story } = (typeof sheet === "object" && sheet !== null ? sheet : {}) as Partial<Record<keyof Sheet, unknown>>;
  const traits = parseTraits(dots);
  return attempt(async () =>
    createCharacter(checkName(cleanName(String(name))), { traits, trackers: parseTrackers(trackers, traits), story: parseStory(story) }),
  );
}

/**
 * Saves what differs between `base`, the sheet the browser showed, and `edited`. Both may leave parts out.
 * Returns the sheet as it is now, with what others changed in the meantime.
 */
export async function saveSheetAction(id: string, base: unknown, edited: unknown): Promise<Result<Sheet>> {
  await requireUser("/characters");
  const result = await attempt(() => saveSheet(String(id), base, edited));
  revalidatePath(`/characters/${id}`);
  return result;
}

/** What a roll from the trackers did to the sheet, and the dice it showed. */
export interface TrackerRoll {
  sheet: Sheet;
  faces: number[];
}

/** Rolls a Rouse check and heals superficial Health. */
export async function healAction(id: string): Promise<Result<TrackerRoll>> {
  return rollTrackers(id, () => {
    const { face, hungrier } = rouseCheck(secureD10);
    return {
      faces: [face],
      change: ({ trackers, traits }) => {
        const problem = healProblem(trackers);
        if (problem) throw new UserError(problem);
        return heal(trackers, traits, hungrier);
      },
    };
  });
}

/** Rolls Remorse and clears the stains. */
export async function remorseAction(id: string): Promise<Result<TrackerRoll>> {
  return rollTrackers(id, ({ trackers }) => {
    const { faces, keeps } = remorseRoll(cleanBoxes(trackers), secureD10);
    return {
      faces,
      change: (now) => {
        if (now.trackers.stains === 0) throw new UserError("There are no stains to roll Remorse for.");
        return clearStains(now.trackers, keeps);
      },
    };
  });
}

/** Rolls once, then saves. Someone else can save in between, so it applies the same roll on top of their change. */
async function rollTrackers(
  id: string,
  roll: (sheet: Sheet) => { faces: number[]; change: (sheet: Sheet) => Trackers },
): Promise<Result<TrackerRoll>> {
  await requireUser("/characters");
  const result = await attempt(async () => {
    let rolled: ReturnType<typeof roll> | undefined;
    for (let tries = 0; tries < 4; tries++) {
      const character = await getCharacter(String(id));
      if (!character) throw new UserError("This character is not available to you.");
      const { name, traits, trackers: before, story, version } = character;
      const sheet: Sheet = { name, traits, trackers: before, story };
      rolled ??= roll(sheet);
      const trackers = rolled.change(sheet);
      if (await saveCharacter(character.id, version, { trackers })) return { sheet: { ...sheet, trackers }, faces: rolled.faces };
    }
    throw new UserError("The sheet is busy. Try again.");
  });
  revalidatePath(`/characters/${id}`);
  return result;
}

async function saveSheet(id: string, base: unknown, edited: unknown): Promise<Sheet> {
  // Someone else can save between the read and the write, so try again on top of their change.
  for (let tries = 0; tries < 4; tries++) {
    const character = await getCharacter(id);
    if (!character) throw new UserError("This character is not available to you.");
    const { name, traits, trackers, story, version } = character;
    const current: Sheet = { name, traits, trackers, story };
    const changes = mergeChanges(current, base, edited);
    if (!changes) {
      throw new UserError("Someone else changed this part of the sheet. Reload the page to get the latest version.");
    }
    if (changes.name !== undefined) changes.name = checkName(cleanName(changes.name));
    if (Object.keys(changes).length === 0 || (await saveCharacter(id, version, changes))) {
      return { ...current, ...changes };
    }
  }
  throw new UserError("The sheet is busy. Try again.");
}

export async function submitAction(_: FormState, form: FormData): Promise<FormState> {
  return change(form, (id) => submitCharacter(id, field(form, "table")));
}

export async function approveAction(_: FormState, form: FormData): Promise<FormState> {
  return change(form, (id) => approveCharacter(id, Number(field(form, "version"))));
}

export async function releaseAction(_: FormState, form: FormData): Promise<FormState> {
  const id = field(form, "character");
  await requireUser("/characters");
  const result = await attempt(() => releaseCharacter(id));
  if (!result.ok) return { error: result.error };
  // The Storyteller loses sight of a character they send back.
  if (!(await getCharacter(id))) redirect("/chronicles");
  revalidatePath(`/characters/${id}`);
  return { done: true };
}

export async function dismissNoticeAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/chronicles");
  const result = await attempt(() => dismissNotice(field(form, "character")));
  if (!result.ok) return { error: result.error };
  revalidatePath("/chronicles", "layout");
  return { done: true };
}

/** The player asks to remove the copies of their character, or takes that back. */
export async function askRemovalAction(_: FormState, form: FormData): Promise<FormState> {
  return change(form, (id) => askRemoval(id, field(form, "ask") === "yes"));
}

export async function keepAction(_: FormState, form: FormData): Promise<FormState> {
  const result = await change(form, keepCharacter);
  revalidatePath("/chronicles", "layout");
  return result;
}

export async function dismissRemovalAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/characters");
  const result = await attempt(() => dismissRemovalNotice(field(form, "notice")));
  if (!result.ok) return { error: result.error };
  revalidatePath("/", "layout");
  return { done: true };
}

export async function saveNoteAction(_: FormState, form: FormData): Promise<FormState> {
  const id = field(form, "character");
  const note = cleanText(field(form, "note"));
  await requireUser("/characters");
  const result = await attempt(async () => {
    if (note.length > MAX_NOTE) throw new UserError(`Use at most ${MAX_NOTE} characters for the notes.`);
    await saveStorytellerNote(id, note);
  });
  if (!result.ok) return { error: result.error, values: { note } };
  revalidatePath(`/characters/${id}`);
  return { done: true, values: { note } };
}

export async function deleteAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/characters");
  const result = await attempt(() => deleteDraft(field(form, "character")));
  if (!result.ok) return { error: result.error };
  redirect("/characters");
}

async function change(form: FormData, work: (id: string) => Promise<void>): Promise<FormState> {
  const id = field(form, "character");
  await requireUser("/characters");
  const result = await attempt(() => work(id));
  if (!result.ok) return { error: result.error };
  revalidatePath(`/characters/${id}`);
  return { done: true };
}

function checkName(name: string): string {
  if (name.length < 1 || name.length > NAME_LENGTH) {
    throw new UserError(`Give the character a name of up to ${NAME_LENGTH} characters.`);
  }
  return name;
}
