import type { Pool } from "../character/pool";
import type { Roll } from "../dice/engine";

/** A roll in a chronicle's log. Everyone at the table may see all of it. */
export interface SavedRoll {
  id: string;
  characterId: string | null;
  rollerId: string | null;
  characterName: string;
  pool: Pool;
  roll: Roll;
  difficulty: number | null;
  version: number;
  createdAt: string;
}

export interface RollRow {
  id: string;
  character_id: string | null;
  roller_id: string | null;
  character_name: string;
  pool: Pool;
  roll: Roll;
  difficulty: number | null;
  version: number;
  created_at: string;
}

/** Only the server writes rolls, so their contents need no checks. */
export function savedRoll(row: RollRow): SavedRoll {
  return {
    id: row.id,
    characterId: row.character_id,
    rollerId: row.roller_id,
    characterName: row.character_name,
    pool: row.pool,
    roll: row.roll,
    difficulty: row.difficulty,
    version: row.version,
    createdAt: row.created_at,
  };
}

/** Adds a new or updated roll to a log kept newest first. Older versions arriving late are ignored. */
export function mergeRoll(log: readonly SavedRoll[], roll: SavedRoll): SavedRoll[] {
  const known = log.find((entry) => entry.id === roll.id);
  if (known && known.version >= roll.version) return [...log];
  return [roll, ...log.filter((entry) => entry.id !== roll.id)].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
}
