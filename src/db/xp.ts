import "server-only";

import { parseXpItem, type Xp, type XpEntry, type XpItem } from "@/character/xp";
import { check, userDb, UserError } from "./server";

/** What the database sends in one answer. The sums are made there, so a longer log only shows less. */
const LOG_LENGTH = 200;

interface Row {
  id: number;
  kind: XpEntry["kind"];
  amount: number;
  reason: string;
  item: unknown;
  status: XpEntry["status"];
  created_at: string;
}

/** The XP of a character that the user can see. */
export async function getXp(characterId: string): Promise<Xp> {
  const db = await userDb();
  const [left, log] = await Promise.all([
    db.rpc("xp_balance", { p_character: characterId }),
    db
      .from("xp_log")
      .select("id, kind, amount, reason, item, status, created_at")
      .eq("character_id", characterId)
      .order("id", { ascending: false })
      .limit(LOG_LENGTH)
      .overrideTypes<Row[], { merge: false }>(),
  ]);
  return {
    left: (check(left) as number | null) ?? 0,
    log: check(log).map(({ created_at, item, ...entry }) => ({ ...entry, item: parseXpItem(item), createdAt: created_at })),
  };
}

export async function awardXp(characterIds: string[], amount: number, reason: string): Promise<void> {
  check(await (await userDb()).rpc("award_xp", { p_characters: characterIds, p_amount: amount, p_reason: reason }));
}

export async function spendXp(characterId: string, item: XpItem, cost: number): Promise<void> {
  check(await (await userDb()).rpc("spend_xp", { p_character: characterId, p_item: item, p_cost: cost }));
}

/** Accepts or declines a spend that waits. A player can only take back their own. */
export async function settleXp(entryId: number, accept: boolean): Promise<void> {
  check(await (await userDb()).rpc("settle_xp", { p_entry: checkEntry(entryId), p_accept: accept }));
}

export async function undoXp(entryId: number): Promise<void> {
  check(await (await userDb()).rpc("undo_xp", { p_entry: checkEntry(entryId) }));
}

/** How many spends wait for the Storyteller, by character. */
export async function countWaitingSpends(characterIds: string[]): Promise<Map<string, number>> {
  const waiting = new Map<string, number>();
  if (characterIds.length === 0) return waiting;
  const db = await userDb();
  const rows = check(await db.from("xp_log").select("character_id").eq("status", "pending").in("character_id", characterIds));
  for (const { character_id: id } of rows) waiting.set(id, (waiting.get(id) ?? 0) + 1);
  return waiting;
}

function checkEntry(id: number): number {
  if (!Number.isSafeInteger(id) || id < 1) throw new UserError("That entry does not exist.");
  return id;
}
