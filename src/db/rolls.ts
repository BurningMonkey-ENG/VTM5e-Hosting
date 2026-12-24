import "server-only";

import { buildPool, type PoolChoice } from "../character/pool";
import { parseTrackers, undamaged, willpowerMax, type Trackers } from "../character/sheet";
import { rollBonusDie, rollPool, spendWillpower, type D10 } from "../dice/engine";
import { savedRoll, type RollRow, type SavedRoll } from "../roller/saved-roll";
import { getCharacter } from "./characters";
import { getChronicle, isId } from "./chronicles";
import { adminDb, check, userDb, UserError } from "./server";

const LOG_LENGTH = 50;

export async function listRolls(chronicleId: string): Promise<SavedRoll[]> {
  const db = await userDb();
  const rows = check(
    await db
      .from("rolls")
      .select()
      .eq("chronicle_id", chronicleId)
      .order("created_at", { ascending: false })
      .limit(LOG_LENGTH),
  );
  return (rows as RollRow[]).map(savedRoll);
}

/** The roll a character may still add bonus dice or Willpower to. */
export async function latestRoll(characterId: string): Promise<SavedRoll | null> {
  const db = await userDb();
  const rows = check(
    await db
      .from("rolls")
      .select()
      .eq("character_id", characterId)
      .order("created_at", { ascending: false })
      .limit(1),
  );
  return rows[0] ? savedRoll(rows[0] as RollRow) : null;
}

export async function rollForCharacter(
  input: { userId: string; characterId: string; choice: PoolChoice; difficulty: number | null },
  d10: D10,
): Promise<SavedRoll> {
  const character = await getCharacter(input.characterId); // Null unless the owner or the Storyteller asks.
  if (!character) throw new UserError("This character is not available to you.");
  const chronicle = character.chronicleId && (await getChronicle(character.chronicleId));
  if (!chronicle || character.status !== "approved") {
    throw new UserError("Your Storyteller has to approve the character before it can roll.");
  }
  const pool = buildPool(character.traits, input.choice);
  const roll = rollPool({ pool: pool.size, hunger: character.trackers.hunger, ruleset: chronicle.ruleset }, d10);
  const row = check(
    await adminDb()
      .from("rolls")
      .insert({
        chronicle_id: chronicle.id,
        character_id: character.id,
        roller_id: input.userId,
        character_name: character.name,
        pool,
        roll,
        difficulty: input.difficulty,
      })
      .select()
      .single(),
  );
  return savedRoll(row as RollRow);
}

export type RollStep = { kind: "bonus"; dieId: number } | { kind: "willpower"; dieIds: number[] };

export interface StepResult {
  roll: SavedRoll;
  /** The sheet after the step, because Willpower marks damage on it. */
  characterVersion: number;
  trackers: Trackers;
}

export async function addToRoll(
  input: { userId: string; rollId: string; version: number; step: RollStep },
  d10: D10,
): Promise<StepResult> {
  const { userId, rollId, version, step } = input;
  if (!isId(rollId)) throw new UserError("That roll does not exist.");
  const db = await userDb();
  const found = await db.from("rolls").select().eq("id", rollId).maybeSingle();
  const saved = check(found) as RollRow | null;
  if (!saved || saved.roller_id !== userId || !saved.character_id) throw new UserError("This is not your roll.");
  const character = await getCharacter(saved.character_id);
  if (!character) throw new UserError("This character is not available to you.");
  if (step.kind === "willpower" && undamaged(willpowerMax(character.traits), character.trackers.willpower) < 1) {
    throw new UserError("No undamaged Willpower is left.");
  }

  const roll =
    step.kind === "bonus" ? rollBonusDie(saved.roll, step.dieId, d10) : spendWillpower(saved.roll, step.dieIds, d10);
  // The database checks the version, the roller and the Willpower again, in one transaction.
  const result = check(
    await adminDb().rpc("save_roll_step", {
      p_roll_id: rollId,
      p_user: userId,
      p_version: version,
      p_roll: roll,
      p_spend_willpower: step.kind === "willpower",
    }),
  ) as { rollVersion: number; characterVersion: number; trackers: unknown };
  return {
    roll: savedRoll({ ...saved, roll, version: result.rollVersion }),
    characterVersion: result.characterVersion,
    trackers: parseTrackers(result.trackers, character.traits),
  };
}
