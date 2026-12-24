import "server-only";

import { UserError } from "../db/server";
import { DiceRuleError } from "../dice/engine";

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

/** Runs an action and turns refusals into a message for the person. Real faults still crash. */
export async function attempt<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    if (error instanceof UserError || error instanceof DiceRuleError) {
      return { ok: false, error: error.message };
    }
    throw error;
  }
}

export function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}
