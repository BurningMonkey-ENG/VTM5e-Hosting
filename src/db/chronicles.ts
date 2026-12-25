import "server-only";

import type { CharacterStatus } from "@/character/sheet";
import type { Ruleset } from "@/dice/engine";
import type { PlayerLeft } from "./characters";
import { check, userDb } from "./server";

export interface ChronicleSummary {
  id: string;
  name: string;
  storytellerId: string;
}
export interface Chronicle extends ChronicleSummary {
  ruleset: Ruleset;
  storyteller: string;
  members: { id: string; username: string }[];
  /** Null for players. */
  inviteCode: string | null;
}

export async function listChronicles(): Promise<ChronicleSummary[]> {
  const db = await userDb();
  const rows = check(await db.from("chronicles").select("id, name, storyteller_id").order("created_at"));
  return rows.map((row) => ({ id: row.id, name: row.name, storytellerId: row.storyteller_id }));
}

/** Null when it does not exist or the user is not part of it. */
export async function getChronicle(id: string): Promise<Chronicle | null> {
  if (!isId(id)) return null;
  const db = await userDb();
  const [found, members, invite] = await Promise.all([
    db
      .from("chronicles")
      .select("id, name, ruleset, storyteller_id, storyteller:profiles!storyteller_id (username)")
      .eq("id", id)
      .maybeSingle<{
        id: string;
        name: string;
        ruleset: Ruleset;
        storyteller_id: string;
        storyteller: { username: string };
      }>(),
    db
      .from("chronicle_members")
      .select("user_id, profiles (username)")
      .eq("chronicle_id", id)
      .order("joined_at")
      .overrideTypes<{ user_id: string; profiles: { username: string } }[], { merge: false }>(),
    db.from("chronicle_invites").select("code").eq("chronicle_id", id).maybeSingle(),
  ]);
  const row = check(found) as typeof found.data;
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    ruleset: row.ruleset,
    storytellerId: row.storyteller_id,
    storyteller: row.storyteller.username,
    members: check(members).map((member) => ({ id: member.user_id, username: member.profiles.username })),
    inviteCode: invite.data?.code ?? null,
  };
}

export async function createChronicle(name: string, ruleset: Ruleset): Promise<string> {
  const db = await userDb();
  return check(await db.from("chronicles").insert({ name, ruleset }).select("id").single()).id;
}

export async function findInvite(code: string): Promise<{ id: string; name: string } | null> {
  const db = await userDb();
  const [row] = check(await db.rpc("invite_info", { p_code: code })) as { chronicle_id: string; name: string }[];
  return row ? { id: row.chronicle_id, name: row.name } : null;
}

export async function joinChronicle(code: string): Promise<string> {
  return check(await (await userDb()).rpc("join_chronicle", { p_code: code }));
}

export async function resetInvite(chronicleId: string): Promise<void> {
  check(await (await userDb()).rpc("reset_invite", { p_chronicle: chronicleId }));
}

export async function removeMember(chronicleId: string, userId: string): Promise<void> {
  check(await (await userDb()).rpc("remove_member", { p_chronicle: chronicleId, p_user: userId }));
}

export interface TableCharacter {
  id: string;
  name: string;
  status: CharacterStatus;
  /** Null when the player is gone. */
  ownerId: string | null;
  playerLeft: PlayerLeft | null;
  /** The Storyteller has not read yet that the player is gone. */
  notice: boolean;
}

/** The Storyteller gets every character in the chronicle, a player only their own. */
export async function listTableCharacters(chronicleId: string): Promise<TableCharacter[]> {
  const db = await userDb();
  const rows = check(
    await db
      .from("characters")
      .select("id, name, status, owner_id, player_left, notice")
      .eq("chronicle_id", chronicleId)
      .order("created_at"),
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    status: row.status,
    ownerId: row.owner_id,
    playerLeft: row.player_left,
    notice: row.notice,
  }));
}

/** The chronicle of every unread notice. Only a Storyteller has any. */
export async function listNotices(): Promise<string[]> {
  const db = await userDb();
  const rows = check(await db.from("characters").select("chronicle_id").eq("notice", true));
  return rows.map((row) => row.chronicle_id);
}

/** Postgres refuses other text in an id column, and a mistyped address should be a 404. */
export function isId(value: string): boolean {
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}
