"use server";

import { parsePoolChoice } from "../character/pool";
import { requireUser } from "../db/auth";
import { addToRoll, rollForCharacter, setDifficulty, type RollStep, type StepResult } from "../db/rolls";
import { DiceRuleError } from "../dice/engine";
import { secureD10 } from "../dice/secure-d10";
import type { SavedRoll } from "../roller/saved-roll";
import { attempt, type Result } from "./result";

/** Browsers can send anything to these, so nothing about the arguments is trusted. */
export async function rollAction(characterId: string, choice: unknown, difficulty: number): Promise<Result<SavedRoll>> {
  const user = await requireUser("/dashboard");
  return attempt(async () => {
    return rollForCharacter(
      {
        userId: user.id,
        characterId: String(characterId),
        choice: parsePoolChoice(choice),
        difficulty: parseDifficulty(difficulty),
      },
      secureD10,
    );
  });
}

export async function rollStepAction(rollId: string, version: number, step: RollStep): Promise<Result<StepResult>> {
  const user = await requireUser("/dashboard");
  return attempt(async () => {
    if (!Number.isInteger(version)) throw new DiceRuleError("Unknown roll version");
    return addToRoll({ userId: user.id, rollId: String(rollId), version, step: parseStep(step) }, secureD10);
  });
}

/** For the Storyteller. Difficulty 0 means none. */
export async function setDifficultyAction(rollId: string, difficulty: number, hidden: boolean): Promise<Result<SavedRoll>> {
  await requireUser("/dashboard");
  return attempt(async () => setDifficulty(String(rollId), parseDifficulty(difficulty), hidden === true));
}

function parseDifficulty(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 20) {
    throw new DiceRuleError("Difficulty goes up to 20");
  }
  return value === 0 ? null : value;
}

function parseStep(step: unknown): RollStep {
  const input = (typeof step === "object" && step !== null ? step : {}) as Record<string, unknown>;
  if (input.kind === "all-bonus") return { kind: "all-bonus" };
  if (input.kind === "bonus") return { kind: "bonus", dieId: Number(input.dieId) };
  if (input.kind === "willpower" && Array.isArray(input.dieIds)) {
    return { kind: "willpower", dieIds: input.dieIds.map(Number) };
  }
  throw new DiceRuleError("Unknown step");
}
