import "server-only";

import type { CharacterStatus } from "@/character/sheet";
import type { Ruleset } from "@/dice/engine";
import type { PlayerLeft, Removal } from "./characters";
import { check, userDb } from "./server";

/** A group that plays in a chronicle, with its own players, invite and roll log. */
export interface Table {
  id: string;
  name: string;
}
export interface ChronicleSummary {
  id: string;
  name: string;
  storytellerId: string;
  /** Players' XP spends wait until the Storyteller accepts them. */
  approveSpends: boolean;
  /** Oldest first. The Storyteller gets every table, a player only their own. */
  tables: Table[];
}
export interface Chronicle extends ChronicleSummary {
  ruleset: Ruleset;
  storyteller: string;
  /** The table that the members and the invite code belong to. */
  table: Table;
  members: { id: string; username: string }[];
  /** Null for players. */
  inviteCode: string | null;
}

export async function listChronicles(): Promise<ChronicleSummary[]> {
  const db = await userDb();
  const rows = check(
    await db
      .from("chronicles")
      .select("id, name, approve_spends, storyteller_id, chronicle_tables (id, name)")
      .order("created_at")
      .order("created_at", { referencedTable: "chronicle_tables" })
      .overrideTypes<
        { id: string; name: string; approve_spends: boolean; storyteller_id: string; chronicle_tables: Table[] }[],
        { merge: false }
      >(),
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    storytellerId: row.storyteller_id,
    approveSpends: row.approve_spends,
    tables: row.chronicle_tables,
  }));
}

/**
 * With the players and invite of one table: the first one when `tableId` is missing or out of reach.
 * Null when the chronicle does not exist or the user is not part of it.
 */
export async function getChronicle(id: string, tableId?: string): Promise<Chronicle | null> {
  if (!isId(id)) return null;
  const db = await userDb();
  const found = await db
    .from("chronicles")
    .select(
      "id, name, ruleset, approve_spends, storyteller_id, storyteller:profiles!storyteller_id (username), chronicle_tables (id, name)",
    )
    .eq("id", id)
    .order("created_at", { referencedTable: "chronicle_tables" })
    .maybeSingle<{
      id: string;
      name: string;
      ruleset: Ruleset;
      approve_spends: boolean;
      storyteller_id: string;
      storyteller: { username: string };
      chronicle_tables: Table[];
    }>();
  const row = check(found) as typeof found.data;
  const table = row?.chronicle_tables.find((entry) => entry.id === tableId) ?? row?.chronicle_tables[0];
  if (!row || !table) return null;
  const [members, invite] = await Promise.all([
    db
      .from("chronicle_members")
      .select("user_id, profiles (username)")
      .eq("table_id", table.id)
      .order("joined_at")
      .overrideTypes<{ user_id: string; profiles: { username: string } }[], { merge: false }>(),
    db.from("chronicle_invites").select("code").eq("table_id", table.id).maybeSingle(),
  ]);
  return {
    id: row.id,
    name: row.name,
    ruleset: row.ruleset,
    approveSpends: row.approve_spends,
    storytellerId: row.storyteller_id,
    storyteller: row.storyteller.username,
    tables: row.chronicle_tables,
    table,
    members: check(members).map((member) => ({ id: member.user_id, username: member.profiles.username })),
    inviteCode: invite.data?.code ?? null,
  };
}

export async function createChronicle(name: string, ruleset: Ruleset): Promise<string> {
  const db = await userDb();
  return check(await db.from("chronicles").insert({ name, ruleset }).select("id").single()).id;
}

/** Whether players' XP spends wait for the Storyteller. */
export async function setApproveSpends(id: string, approve: boolean): Promise<void> {
  check(await (await userDb()).from("chronicles").update({ approve_spends: approve }).eq("id", id));
}

export async function addTable(chronicleId: string, name: string): Promise<string> {
  const db = await userDb();
  const row = { chronicle_id: chronicleId, name };
  return check(await db.from("chronicle_tables").insert(row).select("id").single()).id;
}

export async function renameTable(tableId: string, name: string): Promise<void> {
  check(await (await userDb()).from("chronicle_tables").update({ name }).eq("id", tableId));
}

/** Only an unused table, and never the last one. The database checks both. */
export async function deleteTable(tableId: string): Promise<void> {
  check(await (await userDb()).rpc("delete_table", { p_table: tableId }));
}

export interface Invite {
  chronicleId: string;
  chronicle: string;
  table: Table;
}

export async function findInvite(code: string): Promise<Invite | null> {
  const db = await userDb();
  const [row] = check(await db.rpc("invite_info", { p_code: code })) as {
    chronicle_id: string;
    name: string;
    table_id: string;
    table_name: string;
  }[];
  if (!row) return null;
  return { chronicleId: row.chronicle_id, chronicle: row.name, table: { id: row.table_id, name: row.table_name } };
}

export async function joinTable(code: string): Promise<void> {
  check(await (await userDb()).rpc("join_chronicle", { p_code: code }));
}

export async function resetInvite(tableId: string): Promise<void> {
  check(await (await userDb()).rpc("reset_table_invite", { p_table: tableId }));
}

export async function removeMember(tableId: string, userId: string): Promise<void> {
  check(await (await userDb()).rpc("leave_table", { p_table: tableId, p_user: userId }));
}

export interface TableCharacter {
  id: string;
  name: string;
  status: CharacterStatus;
  tableId: string;
  /** Null when the player is gone. */
  ownerId: string | null;
  playerLeft: PlayerLeft | null;
  /** The Storyteller has not read yet that the player is gone. */
  notice: boolean;
  removal: Removal | null;
  removalAskedAt: string | null;
}

/** From every table: the Storyteller gets all characters, a player only their own. */
export async function listChronicleCharacters(chronicleId: string): Promise<TableCharacter[]> {
  const db = await userDb();
  const rows = check(
    await db
      .from("characters")
      .select("id, name, status, table_id, owner_id, player_left, notice, removal, removal_asked_at")
      .eq("chronicle_id", chronicleId)
      .order("created_at"),
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    status: row.status,
    tableId: row.table_id,
    ownerId: row.owner_id,
    playerLeft: row.player_left,
    notice: row.notice,
    removal: row.removal,
    removalAskedAt: row.removal_asked_at,
  }));
}

/** The chronicle of everything a Storyteller has to read or answer about characters that lost their player. */
export async function listNotices(): Promise<string[]> {
  const db = await userDb();
  const [characters, removed] = await Promise.all([
    db.from("characters").select("chronicle_id").or("notice.eq.true,removal.eq.asked"),
    db.from("removal_notices").select("chronicle_id").not("chronicle_id", "is", null),
  ]);
  return [...check(characters), ...check(removed)].map((row) => row.chronicle_id);
}

/** Postgres refuses other text in an id column, and a mistyped address should be a 404. */
export function isId(value: string): boolean {
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}
