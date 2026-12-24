import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

/** Runs the real migrations in an in-memory Postgres, with stand-ins for what Supabase provides. */
const SUPABASE = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  create publication supabase_realtime;
`;

const ST = "00000000-0000-4000-8000-000000000001";
const ANA = "00000000-0000-4000-8000-000000000002";
const BEN = "00000000-0000-4000-8000-000000000003";

const db = new PGlite();

async function as<T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) {
  const role = user === null ? "service_role" : user === "anon" ? "anon" : "authenticated";
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [user && user !== "anon" ? user : ""]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}

const TRAITS = { attributes: { composure: 1, resolve: 1 } };
const TRACKERS = { willpower: { superficial: 0, aggravated: 0 }, hunger: 1 };

async function createCharacter(user: string, name: string): Promise<string> {
  const [row] = await as<{ id: string }>(
    user,
    "insert into characters (name, traits, trackers, story) values ($1, $2, $3, '{}') returning id",
    [name, TRAITS, TRACKERS],
  );
  return row!.id;
}

let chronicle: string;
let code: string;

beforeAll(async () => {
  await db.exec(SUPABASE);
  const folder = new URL("../../supabase/migrations/", import.meta.url);
  for (const file of readdirSync(folder).sort()) {
    await db.exec(readFileSync(new URL(file, folder), "utf8"));
  }
});

beforeEach(async () => {
  await db.exec("delete from auth.users");
  for (const [id, name] of [[ST, "Story"], [ANA, "Ana"], [BEN, "Ben"]]) {
    await db.query("insert into auth.users values ($1, $2, $3)", [id, `${name}@example.com`, { username: name }]);
  }
  const [row] = await as<{ id: string }>(ST, "insert into chronicles (name) values ('Night') returning id");
  chronicle = row!.id;
  const [invite] = await as<{ code: string }>(ST, "select code from chronicle_invites");
  code = invite!.code;
  await as(ANA, "select join_chronicle($1)", [code]);
});

async function approvedCharacter(): Promise<string> {
  const id = await createCharacter(ANA, "Mara");
  await as(ANA, "select submit_character($1, $2)", [id, chronicle]);
  await as(ST, "select approve_character($1, (select version from characters where id = $1))", [id]);
  return id;
}

describe("accounts", () => {
  it("keeps usernames unique whatever their case, and refuses bad ones", async () => {
    const add = (username: string | undefined) =>
      db.query("insert into auth.users values (gen_random_uuid(), 'x@example.com', $1)", [{ username }]);
    await expect(add("ANA")).rejects.toThrow("profiles_username_key");
    await expect(add("a b")).rejects.toThrow("profiles_username_check");
    await expect(add(undefined)).rejects.toThrow("null value");
    expect(await as("anon", "select username_available('aNa') as free")).toEqual([{ free: false }]);
  });

  it("never lets users look up an email", async () => {
    await expect(as(ANA, "select email_for_username('Ben')")).rejects.toThrow("permission denied");
    await expect(as("anon", "select email_for_username('Ben')")).rejects.toThrow("permission denied");
    expect(await as(null, "select email_for_username('ben') as email")).toEqual([{ email: "Ben@example.com" }]);
  });

  it("shows usernames only to people at the same table", async () => {
    const names = async (user: string) =>
      (await as<{ username: string }>(user, "select username from profiles order by 1")).map((row) => row.username);
    expect(await names(ANA)).toEqual(["Ana", "Story"]);
    expect(await names(BEN)).toEqual(["Ben"]);
    await expect(names("anon")).rejects.toThrow("permission denied");
  });
});

describe("chronicles", () => {
  it("are visible to members only, and the invite code to the Storyteller only", async () => {
    expect(await as(ANA, "select name from chronicles")).toHaveLength(1);
    expect(await as(BEN, "select name from chronicles")).toHaveLength(0);
    expect(await as(ANA, "select code from chronicle_invites")).toHaveLength(0);
  });

  it("refuse a wrong or replaced invite code", async () => {
    await as(ST, "select reset_invite($1)", [chronicle]);
    await expect(as(BEN, "select join_chronicle($1)", [code])).rejects.toThrow("invite_not_found");
    await expect(as(ANA, "select reset_invite($1)", [chronicle])).rejects.toThrow("not_allowed");
  });

  it("cannot be joined, taken over or edited directly by a player", async () => {
    await expect(
      as(BEN, "insert into chronicle_members (chronicle_id, user_id) values ($1, $2)", [chronicle, BEN]),
    ).rejects.toThrow("permission denied");
    await expect(as(ANA, "update chronicles set storyteller_id = $1", [ANA])).rejects.toThrow("permission denied");
    await as(ANA, "update chronicles set name = 'Mine'");
    expect(await as(ST, "select name from chronicles")).toEqual([{ name: "Night" }]);
  });

  it("only the Storyteller removes others, and characters become drafts", async () => {
    const id = await approvedCharacter();
    await expect(as(BEN, "select remove_member($1, $2)", [chronicle, ANA])).rejects.toThrow("not_allowed");
    await as(ST, "select remove_member($1, $2)", [chronicle, ANA]);
    expect(await as(ANA, "select status, chronicle_id from characters where id = $1", [id])).toEqual([
      { status: "draft", chronicle_id: null },
    ]);
  });

  it("leave characters behind as drafts when deleted", async () => {
    await approvedCharacter();
    await as(ST, "delete from chronicles where id = $1", [chronicle]);
    expect(await as(ANA, "select status from characters")).toEqual([{ status: "draft" }]);
  });
});

describe("characters", () => {
  it("are private to the owner and the Storyteller", async () => {
    await as(BEN, "select join_chronicle($1)", [code]);
    const id = await createCharacter(ANA, "Mara");
    expect(await as(ST, "select id from characters")).toHaveLength(0);
    await as(ANA, "select submit_character($1, $2)", [id, chronicle]);
    expect(await as(ST, "select id from characters")).toHaveLength(1);
    expect(await as(BEN, "select id from characters")).toHaveLength(0);
  });

  it("cannot be approved by their player", async () => {
    const id = await createCharacter(ANA, "Mara");
    await expect(as(ANA, "update characters set status = 'approved'")).rejects.toThrow("permission denied");
    await as(ANA, "select submit_character($1, $2)", [id, chronicle]);
    await expect(as(ANA, "select approve_character($1, 2)", [id])).rejects.toThrow("sheet_changed");
  });

  it("cannot be submitted to a chronicle the player has not joined", async () => {
    const id = await createCharacter(BEN, "Lone");
    await expect(as(BEN, "select submit_character($1, $2)", [id, chronicle])).rejects.toThrow("not_allowed");
  });

  it("are approved as the Storyteller saw them", async () => {
    const id = await createCharacter(ANA, "Mara");
    await as(ANA, "select submit_character($1, $2)", [id, chronicle]);
    await as(ANA, "update characters set name = 'Changed' where id = $1", [id]);
    await expect(as(ST, "select approve_character($1, 2)", [id])).rejects.toThrow("sheet_changed");
  });

  it("lock dots for the player after approval, but not trackers or story", async () => {
    const id = await approvedCharacter();
    const raised = { attributes: { composure: 5, resolve: 5 } };
    await expect(as(ANA, "update characters set traits = $1 where id = $2", [raised, id])).rejects.toThrow("dots_locked");
    await as(ANA, "update characters set trackers = $1, story = '{\"sire\":\"Ada\"}' where id = $2", [{ hunger: 3 }, id]);
    await as(ST, "update characters set traits = $1 where id = $2", [raised, id]);
    const [row] = await as<{ traits: unknown; trackers: unknown }>(ANA, "select traits, trackers from characters");
    expect(row).toEqual({ traits: raised, trackers: { hunger: 3 } });
  });

  it("can be deleted only as drafts", async () => {
    await approvedCharacter();
    await as(ANA, "delete from characters");
    expect(await as(ANA, "select id from characters")).toHaveLength(1);
  });
});

describe("rolls", () => {
  async function saveRoll(character: string) {
    const [row] = await as<{ id: string }>(
      null,
      `insert into rolls (chronicle_id, character_id, roller_id, character_name, pool, roll)
       values ($1, $2, $3, 'Mara', '{}', '{}') returning id`,
      [chronicle, character, ANA],
    );
    return row!.id;
  }
  const step = (roll: string, version: number, spend = true, user = ANA) =>
    as(null, "select save_roll_step($1, $2, $3, '{\"new\":true}', $4) as saved", [roll, user, version, spend]);

  it("are readable by the table and writable by nobody", async () => {
    await saveRoll(await approvedCharacter());
    expect(await as(ST, "select id from rolls")).toHaveLength(1);
    expect(await as(BEN, "select id from rolls")).toHaveLength(0);
    for (const sql of ["update rolls set roll = '{}'", "delete from rolls"]) {
      await expect(as(ANA, sql)).rejects.toThrow("permission denied");
      await expect(as(ST, sql)).rejects.toThrow("permission denied");
    }
    await expect(as(ANA, "select save_roll_step(gen_random_uuid(), $1, 1, '{}', false)", [ANA])).rejects.toThrow(
      "permission denied",
    );
  });

  it("mark 1 superficial Willpower per reroll and stop when none is left", async () => {
    const character = await approvedCharacter();
    const roll = await saveRoll(character);
    await step(roll, 1);
    await step(roll, 2);
    await expect(step(roll, 3)).rejects.toThrow("no_willpower");
    expect(await as(ANA, "select trackers -> 'willpower' as willpower from characters")).toEqual([
      { willpower: { superficial: 2, aggravated: 0 } },
    ]);
    expect(await as(ANA, "select version from rolls")).toEqual([{ version: 3 }]);
  });

  it("refuse a repeated step, another player and a finished roll", async () => {
    const character = await approvedCharacter();
    const roll = await saveRoll(character);
    await step(roll, 1, false);
    await expect(step(roll, 1, false)).rejects.toThrow("roll_changed");
    await expect(step(roll, 2, false, BEN)).rejects.toThrow("not_allowed");
    await saveRoll(character);
    await expect(step(roll, 2, false)).rejects.toThrow("roll_finished");
  });
});
