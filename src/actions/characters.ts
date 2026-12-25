"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { mergeChanges, type Sheet } from "@/character/changes";
import { heal, healProblem } from "@/character/healing";
import { requireUser } from "@/db/auth";
import {
  approveCharacter,
  createCharacter,
  deleteDraft,
  getCharacter,
  releaseCharacter,
  saveCharacter,
  submitCharacter,
} from "@/db/characters";
import { UserError } from "@/db/server";
import { rouseCheck } from "@/dice/engine";
import { secureD10 } from "@/dice/secure-d10";
import type { FormState } from "./auth";
import { attempt, field, type Result } from "./result";

const NAME_LENGTH = 60;

export async function createCharacterAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/dashboard");
  const name = field(form, "name").trim();
  const result = await attempt(async () => createCharacter(checkName(name)));
  if (!result.ok) return { error: result.error, values: { name } };
  redirect(`/characters/${result.value}`);
}

/**
 * Saves what differs between `base`, the sheet the browser showed, and `edited`. Both may leave parts out.
 * Returns the sheet as it is now, with what others changed in the meantime.
 */
export async function saveSheetAction(id: string, base: unknown, edited: unknown): Promise<Result<Sheet>> {
  await requireUser("/dashboard");
  const result = await attempt(() => saveSheet(String(id), base, edited));
  revalidatePath(`/characters/${id}`);
  return result;
}

/** Rolls a Rouse check and heals superficial Health. `face` is what the die showed. */
export async function healAction(id: string): Promise<Result<{ sheet: Sheet; face: number }>> {
  await requireUser("/dashboard");
  const result = await attempt(() => healCharacter(String(id)));
  revalidatePath(`/characters/${id}`);
  return result;
}

async function healCharacter(id: string): Promise<{ sheet: Sheet; face: number }> {
  const { face, hungrier } = rouseCheck(secureD10);
  for (let tries = 0; tries < 4; tries++) {
    const character = await getCharacter(id);
    if (!character) throw new UserError("This character is not available to you.");
    const { name, traits, story, version } = character;
    const problem = healProblem(character.trackers);
    if (problem) throw new UserError(problem);
    const trackers = heal(character.trackers, traits, hungrier);
    if (await saveCharacter(id, version, { trackers })) return { sheet: { name, traits, trackers, story }, face };
  }
  throw new UserError("The sheet is busy. Try again.");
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
    if (changes.name !== undefined) changes.name = checkName(changes.name.trim());
    if (Object.keys(changes).length === 0 || (await saveCharacter(id, version, changes))) {
      return { ...current, ...changes };
    }
  }
  throw new UserError("The sheet is busy. Try again.");
}

export async function submitAction(_: FormState, form: FormData): Promise<FormState> {
  return change(form, (id) => submitCharacter(id, field(form, "chronicle")));
}

export async function approveAction(_: FormState, form: FormData): Promise<FormState> {
  return change(form, (id) => approveCharacter(id, Number(field(form, "version"))));
}

export async function releaseAction(_: FormState, form: FormData): Promise<FormState> {
  const id = field(form, "character");
  await requireUser("/dashboard");
  const result = await attempt(() => releaseCharacter(id));
  if (!result.ok) return { error: result.error };
  // The Storyteller loses sight of a character they send back.
  if (!(await getCharacter(id))) redirect("/dashboard");
  revalidatePath(`/characters/${id}`);
  return { done: true };
}

export async function deleteAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/dashboard");
  const result = await attempt(() => deleteDraft(field(form, "character")));
  if (!result.ok) return { error: result.error };
  redirect("/dashboard");
}

async function change(form: FormData, work: (id: string) => Promise<void>): Promise<FormState> {
  const id = field(form, "character");
  await requireUser("/dashboard");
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
