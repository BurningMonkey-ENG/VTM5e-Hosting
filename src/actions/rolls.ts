"use server";

import { parsePoolChoice } from "../character/pool";
import { requireUser } from "../db/auth";
import { addToRoll, rollForCharacter, type RollStep, type StepResult } from "../db/rolls";
import { DiceRuleError } from "../dice/engine";
import { secureD10 } from "../dice/secure-d10";
import type { SavedRoll } from "../roller/saved-roll";
import { attempt, type Result } from "./result";

/** Browsers can send anything to these, so nothing about the arguments is trusted. */
export async function rollAction(characterId: string, choice: unknown, difficulty: number): Promise<Result<SavedRoll>> {
  const user = await requireUser("/dashboard");
  return attempt(async () => {
    if (!Number.isInteger(difficulty) || difficulty < 0 || difficulty > 20) {
      throw new DiceRuleError("Difficulty goes up to 20");
    }
    return rollForCharacter(
      {
        userId: user.id,
        characterId: String(characterId),
        choice: parsePoolChoice(choice),
        difficulty: difficulty === 0 ? null : difficulty,
      },
      secureD10,
    );
  });
}

export async function rollStepAction(rollId: string, version: number, step: RollStep): Promise<Result<StepResult>> {
  const user = await requireUser("/dashboard");
  return attempt(async () => {
    const clean: RollStep =
      step?.kind === "willpower" && Array.isArray(step.dieIds)
        ? { kind: "willpower", dieIds: step.dieIds.map(Number) }
        : { kind: "bonus", dieId: Number(step?.kind === "bonus" ? step.dieId : NaN) };
    if (!Number.isInteger(version)) throw new DiceRuleError("Unknown roll version");
    return addToRoll({ userId: user.id, rollId: String(rollId), version, step: clean }, secureD10);
  });
}
