"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { tablePath } from "@/components/chronicle/table-tabs";
import { requireUser } from "@/db/auth";
import {
  addTable,
  createChronicle,
  deleteChronicle,
  deleteTable,
  findInvite,
  joinTable,
  removeMember,
  renameTable,
  resetInvite,
  setArchived,
} from "@/db/chronicles";
import { UserError } from "@/db/server";
import { cleanName } from "@/text/plain-text";
import type { FormState } from "./auth";
import { attempt, field } from "./result";

export async function createChronicleAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/chronicles");
  const name = cleanName(field(form, "name"));
  const result = await attempt(async () => {
    if (name.length < 1 || name.length > 80) throw new UserError("Give the chronicle a name of up to 80 characters.");
    return createChronicle(name, field(form, "ruleset") === "default" ? "default" : "homebrew");
  });
  if (!result.ok) return { error: result.error, values: { name } };
  redirect(`/chronicles/${result.value}`);
}

/** With a table it archives only that one, otherwise the whole chronicle. */
export async function archiveAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/chronicles");
  const chronicle = field(form, "chronicle");
  const table = field(form, "table");
  const result = await attempt(() => setArchived(table ? { table } : { chronicle }, field(form, "archive") === "yes"));
  if (!result.ok) return { error: result.error };
  revalidatePath("/chronicles", "layout");
  return { done: true };
}

export async function deleteChronicleAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/chronicles");
  const name = field(form, "name").trim();
  const result = await attempt(async () => {
    if (!(await deleteChronicle(field(form, "chronicle"), name))) {
      throw new UserError("That is not the name of this chronicle, so nothing was deleted.");
    }
  });
  if (!result.ok) return { error: result.error, values: { name } };
  redirect("/chronicles");
}

export async function joinAction(_: FormState, form: FormData): Promise<FormState> {
  const code = field(form, "code");
  await requireUser(`/join/${code}`);
  const result = await attempt(async () => {
    const invite = await findInvite(code);
    await joinTable(code);
    return invite;
  });
  if (!result.ok) return { error: result.error };
  redirect(result.value ? tablePath(result.value.chronicleId, result.value.table.id) : "/chronicles");
}

export async function addTableAction(_: FormState, form: FormData): Promise<FormState> {
  const chronicle = field(form, "chronicle");
  await requireUser("/chronicles");
  const name = cleanName(field(form, "name"));
  const result = await attempt(async () => addTable(chronicle, checkTableName(name)));
  if (!result.ok) return { error: result.error, values: { name } };
  redirect(tablePath(chronicle, result.value));
}

export async function renameTableAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/chronicles");
  const name = cleanName(field(form, "name"));
  const result = await attempt(async () => renameTable(field(form, "table"), checkTableName(name)));
  if (!result.ok) return { error: result.error, values: { name } };
  revalidatePath(`/chronicles/${field(form, "chronicle")}`);
  return { done: true, values: { name } };
}

export async function deleteTableAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/chronicles");
  const result = await attempt(() => deleteTable(field(form, "table")));
  if (!result.ok) return { error: result.error };
  redirect(`/chronicles/${field(form, "chronicle")}`);
}

export async function resetInviteAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/chronicles");
  const result = await attempt(() => resetInvite(field(form, "table")));
  revalidatePath(`/chronicles/${field(form, "chronicle")}`);
  return result.ok ? { done: true } : { error: result.error };
}

/** Leaving is removing yourself. */
export async function removeMemberAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser("/chronicles");
  const member = field(form, "member");
  const result = await attempt(() => removeMember(field(form, "table"), member));
  if (!result.ok) return { error: result.error };
  if (member === user.id) redirect("/chronicles");
  revalidatePath(`/chronicles/${field(form, "chronicle")}`);
  return { done: true };
}

function checkTableName(name: string): string {
  if (name.length < 1 || name.length > 80) throw new UserError("Give the table a name of up to 80 characters.");
  return name;
}
