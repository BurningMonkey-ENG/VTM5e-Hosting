"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { parseStory, parseTrackers, parseTraits } from "../character/sheet";
import { requireUser } from "../db/auth";
import {
  approveCharacter,
  createCharacter,
  deleteDraft,
  getCharacter,
  releaseCharacter,
  saveCharacter,
  submitCharacter,
  type SheetChanges,
} from "../db/characters";
import { UserError } from "../db/server";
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

/** Saves the parts of a sheet that are given. Returns the sheet's new version. */
export async function saveSheetAction(id: string, version: number, changes: unknown): Promise<Result<number>> {
  await requireUser("/dashboard");
  const result = await attempt(async () => {
    const input = (typeof changes === "object" && changes !== null ? changes : {}) as Record<string, unknown>;
    const clean: SheetChanges = {};
    if (typeof input.name === "string") clean.name = checkName(input.name.trim());
    if (input.traits) clean.traits = parseTraits(input.traits);
    if (input.story) clean.story = parseStory(input.story);
    if (input.trackers) {
      const traits = clean.traits ?? (await getCharacter(id))?.traits;
      if (!traits) throw new UserError("This character is not available to you.");
      clean.trackers = parseTrackers(input.trackers, traits);
    }
    return saveCharacter(id, version, clean);
  });
  revalidatePath(`/characters/${id}`);
  return result;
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
