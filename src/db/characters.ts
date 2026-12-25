import "server-only";

import type { Sheet } from "@/character/changes";
import {
  parseStory,
  parseTrackers,
  parseTraits,
  type CharacterStatus,
  type Story,
  type Trackers,
  type Traits,
} from "@/character/sheet";
import { isId } from "./chronicles";
import { check, userDb } from "./server";

/** The player took the character back, deleted it, or deleted their account. */
export type PlayerLeft = "taken_back" | "character" | "account";

export interface Character {
  id: string;
  /** Null when there is no player. The Storyteller has the character then. */
  ownerId: string | null;
  /** Why there is no player. Null while there is one. */
  playerLeft: PlayerLeft | null;
  /** It was approved in a chronicle before, so a Storyteller can have a copy. */
  approvedBefore: boolean;
  chronicleId: string | null;
  /** The table it plays at. Null exactly when there is no chronicle. */
  tableId: string | null;
  status: CharacterStatus;
  name: string;
  traits: Traits;
  trackers: Trackers;
  story: Story;
  /** Goes up on every save, so two open tabs cannot overwrite each other. */
  version: number;
}

export interface CharacterSummary {
  id: string;
  name: string;
  status: CharacterStatus;
  chronicleId: string | null;
}

export async function listMyCharacters(userId: string): Promise<CharacterSummary[]> {
  const db = await userDb();
  const rows = check(
    await db
      .from("characters")
      .select("id, name, status, chronicle_id")
      .eq("owner_id", userId)
      .order("created_at"),
  );
  return rows.map((row) => ({ id: row.id, name: row.name, status: row.status, chronicleId: row.chronicle_id }));
}

/** Null when it does not exist or the user may not see it. */
export async function getCharacter(id: string): Promise<Character | null> {
  if (!isId(id)) return null;
  const db = await userDb();
  const result = await db.from("characters").select().eq("id", id).maybeSingle();
  const row = check(result) as typeof result.data;
  if (!row) return null;
  const traits = parseTraits(row.traits);
  return {
    id: row.id,
    ownerId: row.owner_id,
    playerLeft: row.player_left,
    approvedBefore: row.approved_in !== null,
    chronicleId: row.chronicle_id,
    tableId: row.table_id,
    status: row.status,
    name: row.name,
    traits,
    trackers: parseTrackers(row.trackers, traits),
    story: parseStory(row.story),
    version: row.version,
  };
}

/** Without a sheet, the character starts with an empty one. */
export async function createCharacter(name: string, sheet?: Omit<Sheet, "name">): Promise<string> {
  const traits = parseTraits(null);
  const start = sheet ?? { traits, trackers: parseTrackers(null, traits), story: parseStory(null) };
  return check(await (await userDb()).from("characters").insert({ name, ...start }).select("id").single()).id;
}

/** Saves over `version` only. False when the character changed since, or is out of reach. */
export async function saveCharacter(id: string, version: number, changes: Partial<Sheet>): Promise<boolean> {
  const db = await userDb();
  const result = await db
    .from("characters")
    .update(changes)
    .eq("id", id)
    .eq("version", version)
    .select("version")
    .maybeSingle();
  return (check(result) as typeof result.data) !== null;
}

export async function deleteDraft(id: string): Promise<void> {
  check(await (await userDb()).from("characters").delete().eq("id", id));
}

export async function submitCharacter(id: string, tableId: string): Promise<void> {
  check(await (await userDb()).rpc("submit_to_table", { p_character: id, p_table: tableId }));
}

export async function approveCharacter(id: string, version: number): Promise<void> {
  check(await (await userDb()).rpc("approve_character", { p_character: id, p_version: version }));
}

export async function releaseCharacter(id: string): Promise<void> {
  check(await (await userDb()).rpc("release_character", { p_character: id }));
}

/** The Storyteller has read that the player is gone. */
export async function dismissNotice(id: string): Promise<void> {
  check(await (await userDb()).rpc("dismiss_notice", { p_character: id }));
}

/** The Storyteller's notes on a character. Empty for everyone else, and when there are none. */
export async function getStorytellerNote(id: string, chronicleId: string): Promise<string> {
  const db = await userDb();
  const result = await db
    .from("storyteller_notes")
    .select("body")
    .eq("character_id", id)
    .eq("chronicle_id", chronicleId)
    .maybeSingle();
  const row = check(result) as typeof result.data;
  return row?.body ?? "";
}

export async function saveStorytellerNote(id: string, note: string): Promise<void> {
  check(await (await userDb()).rpc("save_storyteller_note", { p_character: id, p_body: note }));
}
