"use server";

import { revalidatePath } from "next/cache";

import type { Sheet } from "@/character/changes";
import { MAX_AWARD, MAX_REASON, parseXpItem } from "@/character/xp";
import { requireUser } from "@/db/auth";
import { getCharacter } from "@/db/characters";
import { setApproveSpends } from "@/db/chronicles";
import { UserError } from "@/db/server";
import { awardXp, settleXp, spendXp, undoXp } from "@/db/xp";
import { cleanName } from "@/text/plain-text";
import type { FormState } from "./auth";
import { attempt, field, type Result } from "./result";

/** Buys one thing for the price that the person saw. The database checks both. */
export async function spendXpAction(id: string, item: unknown, cost: number): Promise<Result<Sheet>> {
  return changeSheet(id, async () => {
    const bought = parseXpItem(item);
    if (!bought) throw new UserError("Pick what to buy first.");
    await spendXp(String(id), bought, Number(cost));
  });
}

/** Accepts or declines a spend that waits for the Storyteller. */
export async function settleXpAction(id: string, entry: number, accept: boolean): Promise<Result<Sheet>> {
  return changeSheet(id, () => settleXp(entry, accept === true));
}

export async function undoXpAction(id: string, entry: number): Promise<Result<Sheet>> {
  return changeSheet(id, () => undoXp(entry));
}

/** Gives the same XP to every ticked character. */
export async function awardXpAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/chronicles");
  const values = { amount: field(form, "amount"), reason: cleanName(field(form, "reason")) };
  const ids = form.getAll("character").filter((id) => typeof id === "string");
  const result = await attempt(async () => {
    const amount = Number(values.amount);
    if (ids.length === 0) throw new UserError("Tick at least one character.");
    if (!Number.isInteger(amount) || amount < 1 || amount > MAX_AWARD) throw new UserError(`Give 1 to ${MAX_AWARD} XP.`);
    if (values.reason.length < 1 || values.reason.length > MAX_REASON) {
      throw new UserError(`Give a reason of up to ${MAX_REASON} characters.`);
    }
    await awardXp(ids, amount, values.reason);
  });
  if (!result.ok) return { error: result.error, values };
  revalidatePath("/characters", "layout");
  revalidatePath("/chronicles", "layout");
  return { done: true, values: { awarded: values.amount } };
}

export async function setApproveSpendsAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/chronicles");
  const id = field(form, "chronicle");
  const result = await attempt(() => setApproveSpends(id, field(form, "approve") === "yes"));
  if (!result.ok) return { error: result.error };
  revalidatePath(`/chronicles/${id}`);
  return { done: true };
}

/** Returns the sheet as it is afterwards, with what others changed in the meantime. */
async function changeSheet(id: string, work: () => Promise<void>): Promise<Result<Sheet>> {
  await requireUser("/characters");
  const result = await attempt(async () => {
    await work();
    const character = await getCharacter(String(id));
    if (!character) throw new UserError("This character is not available to you.");
    const { name, traits, trackers, story } = character;
    return { name, traits, trackers, story };
  });
  revalidatePath(`/characters/${id}`);
  return result;
}
