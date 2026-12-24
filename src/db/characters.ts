import "server-only";

import {
  parseStory,
  parseTrackers,
  parseTraits,
  type CharacterStatus,
  type Story,
  type Trackers,
  type Traits,
} from "../character/sheet";
import { isId } from "./chronicles";
import { check, userDb, UserError } from "./server";

export interface Character {
  id: string;
  ownerId: string;
  chronicleId: string | null;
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
    chronicleId: row.chronicle_id,
    status: row.status,
    name: row.name,
    traits,
    trackers: parseTrackers(row.trackers, traits),
    story: parseStory(row.story),
    version: row.version,
  };
}

export async function createCharacter(name: string): Promise<string> {
  const traits = parseTraits(null);
  const row = { name, traits, trackers: parseTrackers(null, traits), story: parseStory(null) };
  return check(await (await userDb()).from("characters").insert(row).select("id").single()).id;
}

export interface SheetChanges {
  name?: string;
  traits?: Traits;
  trackers?: Trackers;
  story?: Story;
}

/** Saves over `version` only, and returns the new version. */
export async function saveCharacter(id: string, version: number, changes: SheetChanges): Promise<number> {
  const db = await userDb();
  const result = await db
    .from("characters")
    .update(changes)
    .eq("id", id)
    .eq("version", version)
    .select("version")
    .maybeSingle();
  const row = check(result) as typeof result.data;
  if (!row) throw new UserError("The sheet changed somewhere else. Reload the page to get the latest version.");
  return row.version;
}

export async function deleteDraft(id: string): Promise<void> {
  check(await (await userDb()).from("characters").delete().eq("id", id));
}

export async function submitCharacter(id: string, chronicleId: string): Promise<void> {
  check(await (await userDb()).rpc("submit_character", { p_character: id, p_chronicle: chronicleId }));
}

export async function approveCharacter(id: string, version: number): Promise<void> {
  check(await (await userDb()).rpc("approve_character", { p_character: id, p_version: version }));
}

export async function releaseCharacter(id: string): Promise<void> {
  check(await (await userDb()).rpc("release_character", { p_character: id }));
}
