import "server-only";

import type { CharacterStatus } from "@/character/sheet";
import type { Ruleset } from "@/dice/engine";
import type { PlayerLeft, Removal } from "./characters";
import { check, userDb, UserError } from "./server";

/** A group that plays in a chronicle, with its own players, invite and roll log. */
export interface Table {
  id: string;
  name: string;
  /** Archived itself. Its chronicle can be archived too, so use `isArchived` for whether people can play there. */
  archived: boolean;
}
type TableRow = { id: string; name: string; archived_at: string | null };
export interface ChronicleSummary {
  id: string;
  name: string;
  storytellerId: string;
  /** Players' XP spends wait until the Storyteller accepts them. */
  approveSpends: boolean;
  archived: boolean;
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

/** Everyone can still read an archived table, but nobody can join, send characters, roll or use XP there. */
export function isArchived(chronicle: ChronicleSummary, table: Table): boolean {
  return chronicle.archived || table.archived;
}

const toTable = ({ id, name, archived_at }: TableRow): Table => ({ id, name, archived: archived_at !== null });

export async function listChronicles(): Promise<ChronicleSummary[]> {
  const db = await userDb();
  const rows = check(
    await db
      .from("chronicles")
      .select("id, name, approve_spends, archived_at, storyteller_id, chronicle_tables (id, name, archived_at)")
      .order("created_at")
      .order("created_at", { referencedTable: "chronicle_tables" })
      .overrideTypes<
        {
          id: string;
          name: string;
          approve_spends: boolean;
          archived_at: string | null;
          storyteller_id: string;
          chronicle_tables: TableRow[];
        }[],
        { merge: false }
      >(),
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    storytellerId: row.storyteller_id,
    approveSpends: row.approve_spends,
    archived: row.archived_at !== null,
    tables: row.chronicle_tables.map(toTable),
  }));
}

/**
 * With the players and invite of one table: the first one in use when `tableId` is missing or out of reach.
 * Null when the chronicle does not exist or the user is not part of it.
 */
export async function getChronicle(id: string, tableId?: string): Promise<Chronicle | null> {
  if (!isId(id)) return null;
  const db = await userDb();
  const found = await db
    .from("chronicles")
    .select(
      "id, name, ruleset, approve_spends, archived_at, storyteller_id, storyteller:profiles!storyteller_id (username), chronicle_tables (id, name, archived_at)",
    )
    .eq("id", id)
    .order("created_at", { referencedTable: "chronicle_tables" })
    .maybeSingle<{
      id: string;
      name: string;
      ruleset: Ruleset;
      approve_spends: boolean;
      archived_at: string | null;
      storyteller_id: string;
      storyteller: { username: string };
      chronicle_tables: TableRow[];
    }>();
  const row = check(found) as typeof found.data;
  const tables = (row?.chronicle_tables ?? []).map(toTable);
  const table = tables.find((entry) => entry.id === tableId) ?? tables.find((entry) => !entry.archived) ?? tables[0];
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
    archived: row.archived_at !== null,
    tables,
    table,
    members: check(members).map((member) => ({ id: member.user_id, username: member.profiles.username })),
    inviteCode: invite.data?.code ?? null,
  };
}

export async function createChronicle(name: string, ruleset: Ruleset): Promise<string> {
  const db = await userDb();
  return check(await db.from("chronicles").insert({ name, ruleset }).select("id").single()).id;
}

/** Archives or restores a chronicle, or one table. Only for its Storyteller: nothing changes for anyone else. */
export async function setArchived(what: { chronicle: string } | { table: string }, archived: boolean): Promise<void> {
  const db = await userDb();
  const [from, id] = "table" in what ? ["chronicle_tables", what.table] : ["chronicles", what.chronicle];
  check(await db.from(from).update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id));
}

/**
 * Only for its Storyteller, and only with its name, so a slip deletes nothing. False when the name is another one.
 * The database turns the players' characters into drafts and deletes the rest.
 */
export async function deleteChronicle(id: string, name: string): Promise<boolean> {
  const db = await userDb();
  const found = await db.from("chronicles").select("name").eq("id", id).maybeSingle();
  const row = check(found) as typeof found.data;
  if (row && row.name.trim() === name.trim()) {
    // Nothing comes back when the access rules refuse it.
    if (check(await db.from("chronicles").delete().eq("id", id).select("id")).length === 0) {
      throw new UserError("Only the Storyteller can delete a chronicle.");
    }
    return true;
  }
  return false;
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
  table: Pick<Table, "id" | "name">;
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
