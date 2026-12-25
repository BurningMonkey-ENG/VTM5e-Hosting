import type { Result } from "@/actions/result";
import type { Pool } from "@/character/pool";
import type { RollStep } from "@/db/rolls";
import type { Roll } from "@/dice/engine";
import type { RollRequest } from "@/roller/request";
import type { SavedRoll } from "@/roller/saved-roll";

/** Rolls for a character that is not approved yet. The dice come from the server, but nothing is saved. */
export async function practiceRoll(
  input: { userId: string; characterId: string; pool: Pool; hunger: number; difficulty: number },
): Promise<Result<SavedRoll>> {
  const { userId, characterId, pool, hunger, difficulty } = input;
  const result = await send({ action: "roll", pool: pool.size, hunger, ruleset: "homebrew" });
  if (!result.ok) return result;
  return {
    ok: true,
    value: {
      id: crypto.randomUUID(),
      characterId,
      rollerId: userId,
      characterName: "",
      pool,
      roll: result.value,
      difficulty: difficulty === 0 ? null : difficulty,
      difficultyHidden: false,
      version: 0,
      difficultyVersion: 0,
      createdAt: new Date().toISOString(),
    },
  };
}

export async function practiceStep(saved: SavedRoll, step: RollStep): Promise<Result<SavedRoll>> {
  const { kind, ...rest } = step;
  const result = await send({ action: kind, roll: saved.roll, ...rest } as RollRequest);
  return result.ok ? { ok: true, value: { ...saved, roll: result.value, version: saved.version + 1 } } : result;
}

async function send(request: RollRequest): Promise<Result<Roll>> {
  const response = await fetch("/api/roll", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  const result = (await response.json()) as { roll: Roll } | { error: string };
  return "error" in result ? { ok: false, error: result.error } : { ok: true, value: result.roll };
}
