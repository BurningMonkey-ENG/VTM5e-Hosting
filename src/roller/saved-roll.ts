import type { Pool } from "../character/pool";
import { scoreForPlayer, scoreRoll, type PlayerScore, type Roll } from "../dice/engine";

/** A roll in a chronicle's log. Everyone at the table may see all of it, except a hidden difficulty. */
export interface SavedRoll {
  id: string;
  characterId: string | null;
  rollerId: string | null;
  characterName: string;
  pool: Pool;
  roll: Roll;
  /** Null when there is none, and for players when the Storyteller hides it. */
  difficulty: number | null;
  difficultyHidden: boolean;
  /** Goes up with every bonus die and reroll. */
  version: number;
  /** Goes up every time the Storyteller changes the difficulty. */
  difficultyVersion: number;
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
  difficulty_hidden: boolean;
  version: number;
  difficulty_version: number;
  created_at: string;
  /** The database gives this to the Storyteller only. Live updates never have it. */
  hidden?: { difficulty: number } | null;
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
    difficulty: row.difficulty_hidden ? (row.hidden?.difficulty ?? null) : row.difficulty,
    difficultyHidden: row.difficulty_hidden,
    version: row.version,
    difficultyVersion: row.difficulty_version,
    createdAt: row.created_at,
  };
}

/** The score as this person may see it: only the Storyteller has the number of a hidden difficulty. */
export function scoreSaved({ roll, difficulty, difficultyHidden }: SavedRoll): PlayerScore {
  if (difficultyHidden && difficulty !== null) return scoreRoll(roll, { value: difficulty, hidden: true });
  if (difficultyHidden) return scoreForPlayer(roll, { value: 1, hidden: true }); // The value is not used.
  return scoreForPlayer(roll, difficulty === null ? null : { value: difficulty, hidden: false });
}

/**
 * The newest dice with the newest difficulty. The player and the Storyteller change them separately,
 * and updates can arrive in any order.
 */
export function newestRoll(known: SavedRoll, update: SavedRoll): SavedRoll {
  const dice = update.version > known.version ? update : known;
  const { difficulty, difficultyHidden, difficultyVersion } =
    update.difficultyVersion > known.difficultyVersion ? update : known;
  return { ...dice, difficulty, difficultyHidden, difficultyVersion };
}

/** Adds a new or updated roll to a log kept newest first. */
export function mergeRoll(log: readonly SavedRoll[], roll: SavedRoll): SavedRoll[] {
  const known = log.find((entry) => entry.id === roll.id);
  if (known) return log.map((entry) => (entry === known ? newestRoll(known, roll) : entry));
  return [roll, ...log].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
