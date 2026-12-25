"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser } from "@/db/auth";
import { createChronicle, joinChronicle, removeMember, resetInvite } from "@/db/chronicles";
import { UserError } from "@/db/server";
import type { FormState } from "./auth";
import { attempt, field } from "./result";

export async function createChronicleAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/chronicles");
  const name = field(form, "name").trim();
  const result = await attempt(async () => {
    if (name.length < 1 || name.length > 80) throw new UserError("Give the chronicle a name of up to 80 characters.");
    return createChronicle(name, field(form, "ruleset") === "default" ? "default" : "homebrew");
  });
  if (!result.ok) return { error: result.error, values: { name } };
  redirect(`/chronicles/${result.value}`);
}

export async function joinAction(_: FormState, form: FormData): Promise<FormState> {
  const code = field(form, "code");
  await requireUser(`/join/${code}`);
  const result = await attempt(() => joinChronicle(code));
  if (!result.ok) return { error: result.error };
  redirect(`/chronicles/${result.value}`);
}

export async function resetInviteAction(_: FormState, form: FormData): Promise<FormState> {
  const id = field(form, "chronicle");
  await requireUser("/chronicles");
  const result = await attempt(() => resetInvite(id));
  revalidatePath(`/chronicles/${id}`);
  return result.ok ? { done: true } : { error: result.error };
}

/** Leaving is removing yourself. */
export async function removeMemberAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser("/chronicles");
  const id = field(form, "chronicle");
  const member = field(form, "member");
  const result = await attempt(() => removeMember(id, member));
  if (!result.ok) return { error: result.error };
  if (member === user.id) redirect("/chronicles");
  revalidatePath(`/chronicles/${id}`);
  return { done: true };
}
