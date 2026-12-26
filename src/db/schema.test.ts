import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import { checkCreation } from "@/character/creation";
import { AGES, CLAN_DISCIPLINES, DISCIPLINES, GENERATIONS, PREDATOR_TYPES } from "@/character/origins";
import { ALL_ATTRIBUTES, ALL_SKILLS, parseStory, parseTraits, SKILL_BUILDS } from "@/character/sheet";
import { newDisciplines, nextDot, parseXpItem, potencyCap, xpItemName, xpPrice, type XpItem } from "@/character/xp";
import { cleanText } from "@/text/plain-text";

/** Runs the real migrations in an in-memory Postgres, with stand-ins for what Supabase provides. */
const SUPABASE = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users (
    id uuid primary key, email text, raw_user_meta_data jsonb, encrypted_password text default 'scrambled',
    created_at timestamptz default now(), email_confirmed_at timestamptz, last_sign_in_at timestamptz
  );
  create table auth.sessions (
    id uuid primary key default gen_random_uuid(), user_id uuid references auth.users (id) on delete cascade,
    created_at timestamptz default now(), updated_at timestamptz default now(), user_agent text, ip inet
  );
  create table auth.audit_log_entries (
    id uuid primary key default gen_random_uuid(), payload json, created_at timestamptz default now(),
    ip_address varchar(64) not null default ''
  );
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

function migrations(): { name: string; sql: string }[] {
  const folder = new URL("../../supabase/migrations/", import.meta.url);
  return readdirSync(folder)
    .sort()
    .map((name) => ({ name, sql: readFileSync(new URL(name, folder), "utf8") }));
}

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
  for (const file of migrations()) await db.exec(file.sql);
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

  it("remember which version of the policies someone saw, for that person only", async () => {
    const seen = (user: string) => as(user, "select user_id, version from policy_reads");
    const read = (user: string, version: number) => as(user, "select read_policies($1)", [version]);
    expect(await seen(ANA)).toEqual([]);
    await read(ANA, 2);
    await read(ANA, 1); // From an old tab.
    expect(await seen(ANA)).toEqual([{ user_id: ANA, version: 2 }]);
    expect(await seen(ST)).toEqual([]);
    await expect(read("anon", 1)).rejects.toThrow("permission denied");
    await expect(as(ANA, "update policy_reads set version = 9")).rejects.toThrow("permission denied");

    const signUp = async (username: string, policies: unknown) => {
      await db.query("insert into auth.users values (gen_random_uuid(), 'x@example.com', $1)", [{ username, policies }]);
      return as(null, "select version from policy_reads join profiles on id = user_id where username = $1", [username]);
    };
    expect(await signUp("New", 3)).toEqual([{ version: 3 }]);
    expect(await signUp("Odd", "none")).toEqual([]);
    expect(await signUp("Old", undefined)).toEqual([]);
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

  it("are deleted by their Storyteller only, with everything but the players' own characters", async () => {
    const id = await approvedCharacter();
    await as(ST, "select save_storyteller_note($1, 'Owes a boon')", [id]);
    await db.query(
      `insert into rolls (chronicle_id, character_id, roller_id, character_name, pool, roll)
       values ($1, $2, $3, 'Mara', '{}', '{}')`,
      [chronicle, id, ANA],
    );
    await as(ANA, "select release_character($1)", [id]); // The Storyteller has a copy now.
    for (const user of [ANA, BEN]) {
      expect(await as(user, "delete from chronicles where id = $1 returning id", [chronicle])).toEqual([]);
    }
    expect(await as(null, "select id from characters")).toHaveLength(2);
    expect(await as(ST, "delete from chronicles where id = $1 returning id", [chronicle])).toEqual([{ id: chronicle }]);
    expect(await as(null, "select id, owner_id, status from characters")).toEqual([{ id, owner_id: ANA, status: "draft" }]);
    for (const table of ["rolls", "storyteller_notes", "chronicle_tables", "chronicle_invites", "chronicle_members"]) {
      expect(await as(null, `select * from ${table}`)).toEqual([]);
    }
  });
});

describe("an archived chronicle or table", () => {
  const archive = (user: string, from: string, yes = true) =>
    as(user, `update ${from} set archived_at = ${yes ? "now()" : "null"} returning id`);
  const addRoll = (id: string) =>
    as(null, `insert into rolls (chronicle_id, character_id, roller_id, character_name, pool, roll) values ($1, $2, $3, 'Mara', '{}', '{}')`, [chronicle, id, ANA]);

  it.each(["chronicles", "chronicle_tables"])("can be read but not played (%s)", async (from) => {
    const id = await approvedCharacter();
    await addRoll(id);
    const pending = await createCharacter(ANA, "Vic");
    await as(ANA, "select submit_character($1, $2)", [pending, chronicle]);
    const draft = await createCharacter(ANA, "Lena");
    expect(await archive(ANA, from)).toEqual([]);
    expect(await archive(ST, from)).toHaveLength(1);

    await expect(as(BEN, "select join_chronicle($1)", [code])).rejects.toThrow("archived");
    await expect(as(ANA, "select submit_character($1, $2)", [draft, chronicle])).rejects.toThrow("archived");
    await expect(
      as(ST, "select approve_character($1, (select version from characters where id = $1))", [pending]),
    ).rejects.toThrow("archived");
    await expect(addRoll(id)).rejects.toThrow("archived");
    await expect(as(ST, "select award_xp($1, 5, 'Session 1')", [[id]])).rejects.toThrow("archived");
    expect(await as(ANA, "select name from chronicles")).toEqual([{ name: "Night" }]);
    expect(await as(ANA, "select character_name from rolls")).toHaveLength(1);

    expect(await archive(ANA, from, false)).toEqual([]);
    await archive(ST, from, false);
    await addRoll(id);
    await as(ST, "select award_xp($1, 5, 'Session 1')", [[id]]);
    // Taking a character back still works, and the copy has its XP log.
    await archive(ST, from);
    await as(ANA, "select release_character($1)", [id]);
    expect(await as(ST, "select e.amount from xp_log as e join characters as c on c.id = e.character_id where c.copy_of = $1", [id])).toEqual([{ amount: 5 }]);
  });
});

describe("tables", () => {
  let first: string;
  let second: string;
  let secondCode: string;

  beforeEach(async () => {
    [{ id: first }] = (await as<{ id: string }>(ST, "select id from chronicle_tables")) as [{ id: string }];
    [{ id: second }] = (await as<{ id: string }>(
      ST,
      "insert into chronicle_tables (chronicle_id, name) values ($1, 'Sabbat') returning id",
      [chronicle],
    )) as [{ id: string }];
    [{ code: secondCode }] = (await as<{ code: string }>(
      ST,
      "select code from chronicle_invites where table_id = $1",
      [second],
    )) as [{ code: string }];
    await as(BEN, "select join_chronicle($1)", [secondCode]);
  });

  /** Approved, with one roll. */
  async function play(user: string, table: string, name: string): Promise<string> {
    const id = await createCharacter(user, name);
    await as(user, "select submit_to_table($1, $2)", [id, table]);
    await as(ST, "select approve_character($1, (select version from characters where id = $1))", [id]);
    await as(
      null,
      `insert into rolls (chronicle_id, table_id, character_id, roller_id, character_name, pool, roll)
       values ($1, $2, $3, $4, $5, '{}', '{}')`,
      [chronicle, table, id, user, name],
    );
    return id;
  }

  it("each have their own invite, which the Storyteller can replace", async () => {
    expect(secondCode).not.toBe(code);
    expect(await as(BEN, "select * from invite_info($1)", [secondCode])).toEqual([
      { chronicle_id: chronicle, name: "Night", table_id: second, table_name: "Sabbat" },
    ]);
    await expect(as(BEN, "select reset_table_invite($1)", [second])).rejects.toThrow("not_allowed");
    await as(ST, "select reset_table_invite($1)", [second]);
    expect(await as(BEN, "select * from invite_info($1)", [secondCode])).toEqual([]);
    expect(await as(BEN, "select * from invite_info($1)", [code])).toHaveLength(1);
  });

  it("hide their players, rolls and names from each other, but not from the Storyteller", async () => {
    await play(ANA, first, "Mara");
    await play(BEN, second, "Bela");
    const seen = async (user: string) => ({
      tables: (await as<{ name: string }>(user, "select name from chronicle_tables order by 1")).map((row) => row.name),
      people: (await as<{ username: string }>(user, "select username from profiles order by 1")).map((row) => row.username),
      members: (await as(user, "select user_id from chronicle_members")).length,
      rolls: (await as<{ name: string }>(user, "select character_name as name from rolls order by 1")).map((row) => row.name),
    });
    expect(await seen(ANA)).toEqual({ tables: ["Table 1"], people: ["Ana", "Story"], members: 1, rolls: ["Mara"] });
    expect(await seen(BEN)).toEqual({ tables: ["Sabbat"], people: ["Ben", "Story"], members: 1, rolls: ["Bela"] });
    expect(await seen(ST)).toEqual({
      tables: ["Sabbat", "Table 1"],
      people: ["Ana", "Ben", "Story"],
      members: 2,
      rolls: ["Bela", "Mara"],
    });
  });

  it("can be added, renamed and deleted only by the Storyteller", async () => {
    await expect(
      as(ANA, "insert into chronicle_tables (chronicle_id, name) values ($1, 'Mine')", [chronicle]),
    ).rejects.toThrow("row-level security");
    await as(ANA, "update chronicle_tables set name = 'Mine'");
    await expect(as(ANA, "select delete_table($1)", [first])).rejects.toThrow("not_allowed");
    await expect(as(ST, "delete from chronicle_tables")).rejects.toThrow("permission denied");
    await as(ST, "update chronicle_tables set name = 'Camarilla' where id = $1", [first]);
    expect(await as(ST, "select name from chronicle_tables order by 1")).toEqual([{ name: "Camarilla" }, { name: "Sabbat" }]);
  });

  it("take a character only from someone at that table", async () => {
    const id = await createCharacter(ANA, "Mara");
    await expect(as(ANA, "select submit_to_table($1, $2)", [id, second])).rejects.toThrow("not_allowed");
    await expect(as(BEN, "select submit_to_table($1, $2)", [id, second])).rejects.toThrow("not_allowed");
    await as(ANA, "select submit_to_table($1, $2)", [id, first]);
    expect(await as(ST, "select table_id, status from characters")).toEqual([{ table_id: first, status: "pending" }]);
  });

  it("are left one at a time, and the Storyteller's copy stays at that table", async () => {
    await as(ANA, "select join_chronicle($1)", [secondCode]);
    const mara = await play(ANA, first, "Mara");
    const nia = await play(ANA, second, "Nia");
    await expect(as(BEN, "select leave_table($1, $2)", [second, ANA])).rejects.toThrow("not_allowed");
    await as(ANA, "select leave_table($1, $2)", [second, ANA]);
    expect(await as(ANA, "select id, status, table_id from characters order by name")).toEqual([
      { id: mara, status: "approved", table_id: first },
      { id: nia, status: "draft", table_id: null },
    ]);
    expect(await as(ST, "select name, table_id from characters where owner_id is null")).toEqual([
      { name: "Nia", table_id: second },
    ]);
    expect(await as(ANA, "select character_name as name from rolls")).toEqual([{ name: "Mara" }]);
  });

  it("are deleted only when unused, and never the last one", async () => {
    const remove = (table: string) => as(ST, "select delete_table($1)", [table]);
    await expect(remove(second)).rejects.toThrow("table_in_use");
    await as(ST, "select leave_table($1, $2)", [second, BEN]);
    await remove(second);
    await as(ST, "select leave_table($1, $2)", [first, ANA]);
    await expect(remove(first)).rejects.toThrow("table_in_use");
  });

  it("go with their chronicle, and leave the characters behind as drafts", async () => {
    await play(ANA, first, "Mara");
    await play(BEN, second, "Bela");
    await as(ST, "delete from chronicles where id = $1", [chronicle]);
    expect(await as(null, "select id from chronicle_tables")).toEqual([]);
    expect(await as(null, "select status, table_id from characters")).toEqual([
      { status: "draft", table_id: null },
      { status: "draft", table_id: null },
    ]);
  });
});

it("gives a chronicle from before tables one table with everything it had", async () => {
  const old = new PGlite();
  await old.exec(SUPABASE);
  const files = migrations();
  const tables = files.findIndex((file) => file.name.endsWith("_tables.sql"));
  for (const file of files.slice(0, tables)) await old.exec(file.sql);
  for (const [id, name] of [[ST, "Story"], [ANA, "Ana"]]) {
    await old.query("insert into auth.users values ($1, $2, $3)", [id, `${name}@example.com`, { username: name }]);
  }
  await old.exec(`
    insert into chronicles (name, storyteller_id) values ('One', '${ST}'), ('Two', '${ST}');
    insert into chronicle_members (chronicle_id, user_id) select id, '${ANA}' from chronicles;
    insert into characters (owner_id, chronicle_id, status, name, traits, trackers, story)
      select '${ANA}', id, 'approved', name, '{}', '{}', '{}' from chronicles;
    insert into characters (owner_id, name, traits, trackers, story) values ('${ANA}', 'Draft', '{}', '{}', '{}');
    insert into rolls (chronicle_id, character_id, roller_id, character_name, pool, roll)
      select chronicle_id, id, owner_id, name, '{}', '{}' from characters where status = 'approved';
  `);
  const before = (await old.query("select id, version, chronicle_id, status from characters order by id")).rows;
  const codes = (await old.query("select chronicle_id, code from chronicle_invites order by 1")).rows;
  for (const file of files.slice(tables)) await old.exec(file.sql);

  expect((await old.query("select id, version, chronicle_id, status from characters order by id")).rows).toEqual(before);
  expect((await old.query("select chronicle_id, code from chronicle_invites order by 1")).rows).toEqual(codes);
  const { rows } = await old.query(`
    select c.name, t.name as "table",
      (select count(*)::int from chronicle_invites where table_id = t.id) as invites,
      (select count(*)::int from chronicle_members where table_id = t.id) as members,
      (select count(*)::int from characters where table_id = t.id and name = c.name) as characters,
      (select count(*)::int from rolls where table_id = t.id and character_name = c.name) as rolls
    from chronicles as c join chronicle_tables as t on t.chronicle_id = c.id order by 1`);
  const all = { table: "Table 1", invites: 1, members: 1, characters: 1, rolls: 1 };
  expect(rows).toEqual([{ name: "One", ...all }, { name: "Two", ...all }]);
  await old.close();
}, 20_000);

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

/** A sheet with these dots, given to the traits in order. */
function sheet(dots: {
  attributes?: number[];
  skills?: number[];
  disciplines?: [name: string, dots: number][];
  merits?: number[];
  flaws?: number[];
  bloodPotency?: number;
}) {
  const merits = (dots.merits ?? []).map((value) => ({ name: "Merit", kind: "merit", dots: value }));
  const flaws = (dots.flaws ?? []).map((value) => ({ name: "Flaw", kind: "flaw", dots: value }));
  return {
    attributes: Object.fromEntries((dots.attributes ?? []).map((value, index) => [ALL_ATTRIBUTES[index], value])),
    skills: Object.fromEntries((dots.skills ?? []).map((value, index) => [ALL_SKILLS[index], { dots: value }])),
    disciplines: (dots.disciplines ?? []).map(([name, value]) => ({ name, dots: value })),
    advantages: [...merits, ...flaws],
    bloodPotency: dots.bloodPotency ?? 1,
  };
}
const repeat = (count: number, dots: number) => Array<number>(count).fill(dots);
const MAXED = sheet({ attributes: repeat(9, 5), skills: repeat(27, 5), disciplines: [["Auspex", 5]], bloodPotency: 10 });

describe("typed text", () => {
  const FANCY = "𝕸𝖆𝖗𝖆";
  const save = (user: string, id: string, column: "name" | "traits" | "story", value: unknown) =>
    as(user, `update characters set ${column} = $2 where id = $1`, [id, value]);

  it("is refused for the same characters that the app changes", async () => {
    const ranges = [[1, 0xd7ff], [0xe000, 0x1ffff], [0xe0000, 0xe0200], [0xf0000, 0xf0010]] as const;
    const changed = ranges.flatMap(([first, last]) =>
      Array.from({ length: last - first + 1 }, (_, index) => first + index).filter((code) => {
        const text = `夜${String.fromCodePoint(code)}`;
        return cleanText(text) !== text;
      }),
    );
    const { rows } = await db.query<{ code: number }>(
      `select code from unnest($1::int[], $2::int[]) as ranges (first, last), generate_series(first, last) as code
       where not private.is_plain('夜' || chr(code)) order by code`,
      [ranges.map(([first]) => first), ranges.map(([, last]) => last)],
    );
    expect(rows.map((row) => row.code)).toEqual(changed);
  });

  it.each([
    "می\u200cخواهم", "בְּרֵאשִׁ֖ית\u200f", "र्\u200dय", "ကြွေးမြို့", "ᾧ".normalize("NFD"), "👨‍👩‍👧 ❤️‍🔥 1️⃣",
    "🏴\u{e0067}\u{e0062}\u{e0073}\u{e0063}\u{e0074}\u{e007f}", "one\n\ttwo", "",
  ])("can be %j", async (text) => {
    expect(cleanText(text)).toBe(text);
    expect((await db.query("select private.is_plain($1) as plain", [text])).rows).toEqual([{ plain: true }]);
  });

  it.each(["a\u200db", "\u200dب", "ب\u200c\u200c", "ب\u200f\u200e", "ب\u200f\u0301", "a\u0300\u0301\u0302\u0303", "x\u{e0067}", "🏴\u{e0067}"])(
    "cannot be %j, and is fine once cleaned",
    async (text) => {
      const { rows } = await db.query("select private.is_plain($1) as typed, private.is_plain($2) as cleaned", [text, cleanText(text)]);
      expect(rows).toEqual([{ typed: false, cleaned: true }]);
    },
  );

  it("is checked in names, sheets and notes", async () => {
    await expect(createCharacter(ANA, FANCY)).rejects.toThrow("text_not_plain");
    const id = await createCharacter(ANA, "مارا");
    await expect(save(ANA, id, "name", FANCY)).rejects.toThrow("text_not_plain");
    await expect(save(ANA, id, "story", { convictions: [{ touchstone: FANCY }] })).rejects.toThrow("text_not_plain");
    await expect(save(ANA, id, "traits", { ...TRAITS, advantages: [{ name: "a\u0001" }] })).rejects.toThrow("text_not_plain");
    await save(ANA, id, "story", { sire: "לילה", concept: 'a "quoted" \\ word' });

    await expect(as(ST, "insert into chronicles (name) values ($1)", [FANCY])).rejects.toThrow("text_not_plain");
    await expect(as(ST, "update chronicles set name = $1", [FANCY])).rejects.toThrow("text_not_plain");
    await expect(as(ST, "insert into chronicle_tables (chronicle_id, name) values ($1, $2)", [chronicle, FANCY])).rejects.toThrow("text_not_plain");
    await expect(as(ST, "update chronicle_tables set name = $1", [FANCY])).rejects.toThrow("text_not_plain");

    const played = await approvedCharacter();
    await expect(as(ST, "select save_storyteller_note($1, $2)", [played, FANCY])).rejects.toThrow("text_not_plain");
    await as(ST, "select save_storyteller_note($1, $2)", [played, "ملاحظة"]);
  });

  it("from before this rule does not get in the way of play", async () => {
    const id = await approvedCharacter();
    const old = { ...TRAITS, advantages: [{ name: FANCY }] };
    await db.exec("alter table characters disable trigger plain_text");
    await db.query("update characters set name = $2, traits = $3 where id = $1", [id, FANCY, old]);
    await db.exec("alter table characters enable trigger plain_text");
    await as(ANA, "update characters set trackers = $2 where id = $1", [id, { ...TRACKERS, hunger: 2 }]);
    await save(ST, id, "traits", { ...old, bloodPotency: 2 });
    await as(ANA, "select release_character($1)", [id]); // Leaves a copy with the Storyteller.
    expect(await as(ST, "select name from characters")).toEqual([{ name: FANCY }]);
  });
});

describe("a character that its player takes out of a chronicle", () => {
  const PLAYED = { ...TRACKERS, hunger: 4 };
  async function played(): Promise<string> {
    const id = await approvedCharacter();
    await as(ANA, "update characters set trackers = $2 where id = $1", [id, PLAYED]);
    await as(ST, "select save_storyteller_note($1, 'Owes a boon')", [id]);
    await db.query(
      `insert into rolls (chronicle_id, character_id, roller_id, character_name, pool, roll)
       values ($1, $2, $3, 'Mara', '{}', '{}')`,
      [chronicle, id, ANA],
    );
    return id;
  }
  const release = (user: string, id: string) => as(user, "select release_character($1)", [id]);
  const seen = () =>
    as<{ id: string }>(ST, "select id, name, status, owner_id, player_left as left, notice, trackers, story from characters");
  const COPY = {
    id: expect.any(String), name: "Mara", status: "approved", owner_id: null, left: "taken_back", notice: true,
    trackers: PLAYED, story: {},
  };

  it("leaves the Storyteller a copy as it last was, with its rolls and notes", async () => {
    const id = await played();
    await release(ANA, id);
    // What the player writes from now on is not for the Storyteller.
    await as(ANA, `update characters set name = 'Secret', story = '{"desire":"secret"}' where id = $1`, [id]);
    const [copy, ...more] = await seen();
    expect([copy, more]).toEqual([COPY, []]);
    expect(await as(ANA, "select name from characters")).toEqual([{ name: "Secret" }]);
    expect(await as(ST, "select character_id as id from rolls")).toEqual([{ id: copy!.id }]);
    expect(await as(ST, "select character_id as id from storyteller_notes")).toEqual([{ id: copy!.id }]);

    await as(ST, "select dismiss_notice($1)", [copy!.id]);
    await as(ANA, "delete from characters where id = $1", [id]);
    expect(await seen()).toEqual([{ ...COPY, left: "character" }]); // A new notice.
    await expect(as(ANA, "select dismiss_notice($1)", [copy!.id])).rejects.toThrow("not_allowed");
    await release(ST, copy!.id);
    expect(await as(null, "select id from characters")).toEqual([]);
  });

  it("replaces the copy once it is approved there again", async () => {
    const id = await played();
    await release(ANA, id);
    await as(ANA, "select submit_character($1, $2)", [id, chronicle]);
    expect(await seen()).toHaveLength(2);
    await as(ST, "select save_storyteller_note($1, 'Came back')", [id]);
    await as(ST, "select approve_character($1, (select version from characters where id = $1))", [id]);
    expect(await seen()).toMatchObject([{ id, owner_id: ANA, left: null }]);
    expect(await as(ST, "select character_id as id from rolls")).toEqual([{ id }]);
    expect(await as(ST, "select character_id as id, body from storyteller_notes")).toEqual([
      { id, body: "Owes a boon\n\nCame back" },
    ]);
  });

  it("leaves a copy when the player leaves the chronicle, and it outlives their account", async () => {
    await played();
    await as(ANA, "select remove_member($1, $2)", [chronicle, ANA]);
    expect(await seen()).toEqual([COPY]);
    await db.query("delete from auth.users where id = $1", [ANA]);
    expect(await seen()).toEqual([{ ...COPY, left: "account" }]);
  });

  it("leaves nothing when the Storyteller sends it back or removes the player", async () => {
    await release(ST, await played());
    expect(await seen()).toEqual([]);
    await played();
    await as(ST, "select remove_member($1, $2)", [chronicle, ANA]);
    expect(await seen()).toEqual([]);
  });

  it("leaves nothing when it was the Storyteller's own", async () => {
    const id = await createCharacter(ST, "Own");
    await as(ST, "select submit_character($1, $2)", [id, chronicle]);
    await as(ST, "select approve_character($1, (select version from characters where id = $1))", [id]);
    await release(ST, id);
    expect(await seen()).toMatchObject([{ id, status: "draft" }]);
  });
});

describe("asking a Storyteller to remove a character", () => {
  /** Ana's own character, after she took it back. Her Storyteller has a copy. */
  async function takenBack(): Promise<string> {
    const id = await approvedCharacter();
    await as(ANA, "select release_character($1)", [id]);
    return id;
  }
  const ask = (user: string, id: string, yes = true) => as(user, "select ask_removal($1, $2)", [id, yes]);
  const state = async (user: string, id: string) =>
    (await as<{ state: string | null }>(user, "select removal_request($1) as state", [id]))[0]!.state;
  const copies = () => as<{ id: string; removal: string | null }>(ST, "select id, removal from characters where owner_id is null");
  const removeAfter = async (days: number) => {
    await db.query("update characters set removal_asked_at = now() - make_interval(days => $1) where removal is not null", [days]);
    return (await as<{ count: number }>(null, "select remove_unanswered() as count"))[0]!.count;
  };

  it("asks, takes it back, and leaves the choice to the Storyteller", async () => {
    const id = await takenBack();
    expect(await state(ANA, id)).toBe("none");
    await ask(ANA, id);
    const [copy] = await copies();
    expect([await state(ANA, id), copy!.removal]).toEqual(["asked", "asked"]);
    await as(ST, "select dismiss_notice($1)", [copy!.id]); // Reading it is no answer.
    expect(await state(ANA, id)).toBe("asked");
    await ask(ANA, id, false);
    expect(await state(ANA, id)).toBe("none");

    await ask(ANA, id);
    await as(ST, "select keep_character($1)", [copy!.id]);
    expect(await state(ANA, id)).toBe("kept");
    await ask(ANA, id); // The answer stands.
    expect(await state(ANA, id)).toBe("kept");
    expect(await removeAfter(40)).toBe(0);
    expect(await copies()).toHaveLength(1);
  });

  it("lets the Storyteller remove it, and leaves the player's own character alone", async () => {
    const id = await takenBack();
    await ask(ANA, id);
    await as(ST, "select release_character($1)", [(await copies())[0]!.id]);
    expect(await copies()).toEqual([]);
    expect(await state(ANA, id)).toBe(null);
    expect(await as(ANA, "select id from characters")).toEqual([{ id }]);
  });

  it("removes the copy after 30 days without an answer, but not its rolls", async () => {
    const id = await approvedCharacter();
    await as(
      null,
      `insert into rolls (chronicle_id, character_id, roller_id, character_name, pool, roll)
       values ($1, $2, $3, 'Mara', '{}', '{}')`,
      [chronicle, id, ANA],
    );
    await as(ANA, "select release_character($1)", [id]);
    expect(await removeAfter(40)).toBe(0); // Nobody asked.
    await ask(ANA, id);
    expect(await removeAfter(29)).toBe(0);
    expect(await removeAfter(31)).toBe(1);
    expect(await as(null, "select id from characters")).toEqual([{ id }]);
    expect(await as(ST, "select character_name as name from rolls")).toEqual([{ name: "Mara" }]);

    // Both hear about it, until they close it.
    const notices = (user: string) => as(user, "select name, chronicle_id, character_id from removal_notices");
    expect(await notices(ST)).toEqual([{ name: "Mara", chronicle_id: chronicle, character_id: null }]);
    expect(await notices(ANA)).toEqual([{ name: "Mara", chronicle_id: null, character_id: id }]);
    expect(await notices(BEN)).toEqual([]);
    await as(BEN, "delete from removal_notices");
    await as(ANA, "delete from removal_notices");
    expect([await notices(ANA), (await notices(ST)).length]).toEqual([[], 1]);
    await expect(
      as(ANA, "insert into removal_notices (user_id, chronicle_id, name) values ($1, $2, 'x')", [ST, chronicle]),
    ).rejects.toThrow("permission denied");
  });

  it("keeps the email of a deleted account only until the answer is sent", async () => {
    await takenBack();
    const played = await approvedCharacter();
    const third = await approvedCharacter();
    await createCharacter(ANA, "Draft");
    await as(ANA, "select request_deletion()");
    await as(null, "select take_deletion_request($1, true)", [ANA]);
    await db.query("delete from auth.users where id = $1", [ANA]);
    const waiting = () => as(null, "select name, email, outcome from removal_contacts");
    const mara = { name: "Mara", email: "Ana@example.com", outcome: null };
    expect(await waiting()).toEqual([mara, mara, mara]);
    const take = async () =>
      (await as<{ outcome: string }>(null, "select outcome from take_removal_contacts()")).map((row) => row.outcome).sort();
    expect(await take()).toEqual([]);
    for (const user of [ST, BEN, "anon"]) {
      await expect(as(user, "select * from removal_contacts")).rejects.toThrow("permission denied");
      await expect(as(user, "select take_removal_contacts()")).rejects.toThrow("permission denied");
    }

    await as(ST, "select keep_character($1)", [played]);
    await as(ST, "select release_character($1)", [third]);
    expect(await removeAfter(31)).toBe(1);
    expect(await take()).toEqual(["kept", "removed", "unanswered"]);
    expect(await take()).toEqual([]); // Someone is sending them.
    await db.query("update removal_contacts set taken_at = now() - interval '2 hours'");
    expect(await take()).toHaveLength(3);
    await db.query("update removal_contacts set created_at = now() - interval '32 days'");
    await take();
    expect(await waiting()).toEqual([]);
  });

  it("keeps no email when nobody asked", async () => {
    await approvedCharacter();
    await as(ANA, "select request_deletion()");
    await as(null, "select take_deletion_request($1)", [ANA]);
    expect((await db.query("select email from private.deletion_requests")).rows).toEqual([{ email: null }]);
    await db.query("delete from auth.users where id = $1", [ANA]);
    expect(await as(null, "select * from removal_contacts")).toEqual([]);
  });

  it("tells only the Storyteller when the account is gone", async () => {
    await approvedCharacter();
    await as(ANA, "select request_deletion()");
    await as(null, "select take_deletion_request($1, true)", [ANA]);
    await db.query("delete from auth.users where id = $1", [ANA]);
    expect(await removeAfter(31)).toBe(1);
    expect(await as(null, "select user_id from removal_notices")).toEqual([{ user_id: ST }]);
  });

  it("is only for the player who made it, and answering is only for the Storyteller", async () => {
    const id = await takenBack();
    await as(BEN, "select join_chronicle($1)", [code]);
    expect([await state(BEN, id), await state(ST, id)]).toEqual([null, null]);
    for (const user of [BEN, ST]) await expect(ask(user, id)).rejects.toThrow("not_allowed");
    await expect(as("anon", "select ask_removal($1, true)", [id])).rejects.toThrow("permission denied");
    await ask(ANA, id);
    const [copy] = await copies();
    for (const user of [ANA, BEN]) {
      await expect(as(user, "select keep_character($1)", [copy!.id])).rejects.toThrow("not_allowed");
    }
    await expect(as(ST, "update characters set removal = null, removal_asked_at = null")).rejects.toThrow("permission denied");
    await expect(as(ANA, "select remove_unanswered()")).rejects.toThrow("permission denied");
    const own = await approvedCharacter(); // Still played, so there is nothing to ask for.
    await expect(ask(ANA, own)).rejects.toThrow("not_allowed");
  });

  it("goes with the account, for every character that stays, and only when asked for", async () => {
    await takenBack();
    await approvedCharacter();
    await as(ANA, "select request_deletion()");
    await as(null, "select take_deletion_request($1, true)", [ANA]);
    await db.query("delete from auth.users where id = $1", [ANA]);
    expect((await copies()).map((row) => row.removal)).toEqual(["asked", "asked"]);

    await as(BEN, "select join_chronicle($1)", [code]);
    const bens = await createCharacter(BEN, "Vic");
    await as(BEN, "select submit_character($1, $2)", [bens, chronicle]);
    await as(BEN, "select request_deletion()");
    await as(null, "select take_deletion_request($1)", [BEN]);
    await db.query("delete from auth.users where id = $1", [BEN]);
    expect(await as(ST, "select removal from characters where id = $1", [bens])).toEqual([{ removal: null }]);
  });
});

describe("deleting an account", () => {
  const remove = (user: string) => db.query("delete from auth.users where id = $1", [user]);
  const addRoll = (character: string, roller: string) =>
    as(
      null,
      `insert into rolls (chronicle_id, character_id, roller_id, character_name, pool, roll)
       values ($1, $2, $3, 'Mara', '{}', '{}')`,
      [chronicle, character, roller],
    );

  it("removes a player's data, and keeps their rolls in the log without the player", async () => {
    const id = await approvedCharacter();
    await addRoll(id, ANA);
    await addRoll(id, ST); // The Storyteller can roll for a player's character.
    await createCharacter(ANA, "Draft");
    await remove(ANA);
    expect(await as(null, "select username from profiles order by 1")).toEqual([
      { username: "Ben" },
      { username: "Story" },
    ]);
    expect(await as(null, "select name from characters")).toEqual([{ name: "Mara" }]); // It is in Story's chronicle.
    expect(await as(null, "select user_id from chronicle_members")).toEqual([]);
    expect(await as(ST, "select character_name as name, roller_id as roller from rolls order by 1, 2")).toEqual([
      { name: "Mara", roller: ST },
      { name: "Mara", roller: null },
    ]);
  });

  it("leaves a character in its chronicle with its sheet, but without its player", async () => {
    const id = await approvedCharacter();
    const waiting = await createCharacter(ANA, "Waiting");
    await as(ANA, "select submit_character($1, $2)", [waiting, chronicle]);
    // Sent back and approved again, so there is an older version of the sheet.
    await as(ST, "select release_character($1)", [id]);
    await as(ANA, "select submit_character($1, $2)", [id, chronicle]);
    await as(ST, "select approve_character($1, (select version from characters where id = $1))", [id]);
    await remove(ANA);
    expect(
      await as(ST, "select name, status, owner_id, traits, approved_traits as old from characters order by name"),
    ).toEqual([
      { name: "Mara", status: "approved", owner_id: null, traits: TRAITS, old: null },
      { name: "Waiting", status: "pending", owner_id: null, traits: TRAITS, old: null },
    ]);
    await as(BEN, "select join_chronicle($1)", [code]);
    expect(await as(BEN, "select id from characters")).toEqual([]);
    await expect(as(BEN, "select release_character($1)", [id])).rejects.toThrow("not_allowed");

    await as(ST, "update characters set trackers = $2 where id = $1", [id, { ...TRACKERS, hunger: 2 }]);
    await as(ST, "select release_character($1)", [id]); // Removes it, as it has no player to go back to.
    expect(await as(null, "select name from characters")).toEqual([{ name: "Waiting" }]);
    await as(ST, "delete from chronicles where id = $1", [chronicle]);
    expect(await as(null, "select name from characters")).toEqual([]);
  });

  it("removes a Storyteller's chronicles, and returns the players' characters as drafts", async () => {
    const id = await approvedCharacter();
    await addRoll(id, ANA);
    const own = await createCharacter(ST, "Own");
    await as(ST, "select submit_character($1, $2)", [own, chronicle]);
    await remove(ST);
    expect(await as(null, "select id from chronicles")).toEqual([]);
    expect(await as(null, "select id from rolls")).toEqual([]);
    expect(await as(null, "select id, status, chronicle_id from characters")).toEqual([
      { id, status: "draft", chronicle_id: null },
    ]);
  });

  it("is not something a user can do in the database, to themselves or others", async () => {
    await expect(as(ANA, "delete from profiles")).rejects.toThrow("permission denied");
    await expect(as(ANA, "delete from auth.users")).rejects.toThrow("permission denied");
    await expect(as(ANA, "select forget_login_records($1)", [ANA])).rejects.toThrow("permission denied");
    await expect(as("anon", "select forget_login_records($1)", [ANA])).rejects.toThrow("permission denied");
  });

  it("needs a request by that person from the last hour, and uses it up", async () => {
    const take = async () => (await as<{ ok: boolean }>(null, "select take_deletion_request($1) as ok", [ANA]))[0]!.ok;
    await expect(as("anon", "select request_deletion()")).rejects.toThrow("permission denied");
    await expect(as(ANA, "select take_deletion_request($1)", [ANA])).rejects.toThrow("permission denied");
    await as(BEN, "select request_deletion()");
    expect(await take()).toBe(false);
    await as(ANA, "select request_deletion()");
    await as(ANA, "select request_deletion()");
    expect(await take()).toBe(true);
    expect(await take()).toBe(false);
    await as(ANA, "select request_deletion()");
    await db.exec("update private.deletion_requests set requested_at = now() - interval '61 minutes'");
    expect(await take()).toBe(false);
  });

  it("clears that person's login records only, and only once the account is gone", async () => {
    await db.exec("delete from auth.audit_log_entries");
    for (const payload of [
      { actor_id: ANA, action: "login" },
      { actor_id: "admin", action: "user_deleted", traits: { user_id: ANA } },
      { actor_id: BEN, action: "login" },
    ]) {
      await db.query("insert into auth.audit_log_entries (payload) values ($1)", [payload]);
    }
    const forget = () => as(null, "select forget_login_records($1)", [ANA]);
    await expect(forget()).rejects.toThrow("not_allowed");
    await remove(ANA);
    await forget();
    const { rows } = await db.query("select payload ->> 'actor_id' as actor from auth.audit_log_entries");
    expect(rows).toEqual([{ actor: BEN }]);
  });
});

describe("downloading account data", () => {
  // The shape is the one in the migration.
  const exported = async (user: string) => (await as<{ data: any }>(user, "select export_my_data() as data"))[0]!.data;
  const roll = async (character: string, roller: string, difficulty: number | null, hidden: boolean) => {
    const [row] = await as<{ id: string }>(
      null,
      `insert into rolls (chronicle_id, character_id, roller_id, character_name, pool, roll)
       values ($1, $2, $3, 'Mara', '{"size": 3}', '{"dice": []}') returning id`,
      [chronicle, character, roller],
    );
    await as(ST, "select set_roll_difficulty($1, $2, $3)", [row!.id, difficulty, hidden]);
    return row!.id;
  };

  it("gives a player what is theirs, and nothing that others keep private", async () => {
    await db.exec("delete from auth.audit_log_entries");
    for (const [user, ip] of [[ANA, "192.0.2.1"], [ST, "192.0.2.2"]]) {
      await db.query("insert into auth.sessions (user_id, user_agent, ip) values ($1, 'Browser', $2)", [user, ip]);
      await db.query("insert into auth.audit_log_entries (payload, ip_address) values ($1, $2)", [{ actor_id: user, action: "login" }, ip]);
    }
    const mara = await approvedCharacter();
    await as(ST, "select save_storyteller_note($1, 'SECRET note')", [mara]);
    const open = await roll(mara, ANA, 3, false);
    const hidden = await roll(mara, ANA, 17, true);
    await roll(mara, ST, 4, false);
    await as(BEN, "select join_chronicle($1)", [code]);
    await createCharacter(BEN, "SECRET draft");
    // The Storyteller changes the copy, which is theirs from then on.
    await as(ANA, "select release_character($1)", [mara]);
    await as(ST, "update characters set name = 'SECRET name', story = '{\"sire\": \"SECRET\"}' where owner_id is null");

    await as(ANA, "select read_policies(2)");
    const data = await exported(ANA);
    expect(data.account).toMatchObject({ id: ANA, username: "Ana", email: "Ana@example.com", policyVersionSeen: 2 });
    expect(data.openLogins).toMatchObject([{ ipAddress: "192.0.2.1", browser: "Browser" }]);
    expect(data.loginHistory).toMatchObject([{ action: "login", ipAddress: "192.0.2.1" }]);
    expect(data.characters).toMatchObject([{ id: mara, name: "Mara", status: "draft", traits: TRAITS, lastApproved: { traits: TRAITS } }]);
    expect(data.keptCopies).toMatchObject([{ characterId: mara, name: "Mara", chronicleId: chronicle, storytellerHasNotes: true }]);
    expect(data.tablesJoined).toMatchObject([{ chronicle: "Night", table: "Table 1" }]);
    expect(data.chroniclesRun).toEqual([]);
    const rolls = data.rolls.map((entry: any) => [entry.id, entry.difficulty, entry.difficultyHidden]);
    expect(rolls).toHaveLength(2);
    expect(rolls).toEqual(expect.arrayContaining([[open, 3, false], [hidden, null, true]]));
    const text = JSON.stringify(data);
    for (const secret of ["SECRET", "17", "scrambled", code, "Story", "Ben", "192.0.2.2"]) {
      // Ids and times can hold any number, so only whole values count for the hidden difficulty.
      expect(text).not.toContain(secret === "17" ? '"difficulty": 17' : secret);
    }
  });

  it("gives a Storyteller their chronicles and own notes, but not their players", async () => {
    const mara = await approvedCharacter();
    await as(ST, "select save_storyteller_note($1, 'Owes a favour')", [mara]);
    await roll(mara, ANA, 3, false);
    const data = await exported(ST);
    expect(data.chroniclesRun).toMatchObject([
      { id: chronicle, name: "Night", tables: [{ name: "Table 1", inviteCode: code }], myNotes: [{ characterId: mara, text: "Owes a favour" }] },
    ]);
    expect([data.characters, data.rolls, data.keptCopies, data.tablesJoined]).toEqual([[], [], [], []]);
    expect(JSON.stringify(data)).not.toMatch(/Ana|Mara/);
  });

  it("says which characters have notes by another Storyteller, also after they are sent back", async () => {
    const mara = await approvedCharacter();
    const own = await createCharacter(ST, "Own");
    await as(ST, "select submit_character($1, $2)", [own, chronicle]);
    const hasNotes = async (user: string) => (await exported(user)).characters.map((entry: any) => entry.storytellerHasNotes);
    expect(await hasNotes(ANA)).toEqual([false]);
    for (const id of [mara, own]) await as(ST, "select save_storyteller_note($1, 'SECRET')", [id]);
    expect(await hasNotes(ANA)).toEqual([true]);
    expect(await hasNotes(ST)).toEqual([false]);
    await as(ST, "select release_character($1)", [mara]);
    expect(await hasNotes(ANA)).toEqual([true]);
    expect(JSON.stringify(await exported(ANA))).not.toContain("SECRET");
    await expect(as(ANA, "select private.others_have_notes($1)", [own])).rejects.toThrow("permission denied");
  });

  it("needs a login", async () => {
    await expect(exported("anon")).rejects.toThrow("permission denied");
  });
});

it("lets only the server count contact messages, up to 10 an hour", async () => {
  const take = async (user: string | null) => (await as<{ ok: boolean }>(user, "select take_contact_slot() as ok"))[0]!.ok;
  await expect(take("anon")).rejects.toThrow("permission denied");
  await expect(take(ANA)).rejects.toThrow("permission denied");
  for (let count = 1; count <= 10; count++) expect(await take(null)).toBe(true);
  expect(await take(null)).toBe(false);
  await db.exec("update private.contact_messages set sent_at = now() - interval '61 minutes'");
  expect(await take(null)).toBe(true);
});

it("keeps a Storyteller's notes from the player, and from the character's next Storyteller", async () => {
  const id = await approvedCharacter();
  const save = (user: string, body: string) => as(user, "select save_storyteller_note($1, $2)", [id, body]);
  const read = (user: string) => as(user, "select body from storyteller_notes");
  await save(ST, "First");
  await save(ST, "Second");
  expect(await read(ST)).toEqual([{ body: "Second" }]);
  expect(await read(ANA)).toEqual([]);
  for (const user of [ANA, BEN]) await expect(save(user, "Mine")).rejects.toThrow("not_allowed");
  await expect(save("anon", "Mine")).rejects.toThrow("permission denied");
  await expect(as(ST, "update storyteller_notes set body = 'x'")).rejects.toThrow("permission denied");

  await as(ANA, "select release_character($1)", [id]);
  await expect(save(ST, "Later")).rejects.toThrow("not_allowed");
  const [other] = await as<{ id: string }>(BEN, "insert into chronicles (name) values ('Day') returning id");
  const [invite] = await as<{ code: string }>(BEN, "select code from chronicle_invites");
  await as(ANA, "select join_chronicle($1)", [invite!.code]);
  await as(ANA, "select submit_character($1, $2)", [id, other!.id]);
  expect(await read(BEN)).toEqual([]);

  await as(ANA, "select release_character($1)", [id]);
  // The copy that the first Storyteller kept holds their note.
  expect(await read(ST)).toEqual([{ body: "Second" }]);
  await as(ST, "select save_storyteller_note(character_id, '  ') from storyteller_notes");
  expect(await read(ST)).toEqual([]);
});

it("has an index for every foreign key, so deleting a row does not scan whole tables", async () => {
  const { rows } = await db.query(`
    select conrelid::regclass::text as "table", conname as key from pg_constraint as c
    where contype = 'f' and connamespace = 'public'::regnamespace and not exists (
      select 1 from pg_index as i
      where i.indrelid = c.conrelid and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] @> c.conkey
    )`);
  expect(rows).toEqual([]);
});

describe("creation limits", () => {
  // [what it checks, sheet, story, allowed]. The sheet and the database must agree on each one.
  const TREMERE = { clan: "Tremere" };
  const NEONATE = { clan: "Tremere", generation: "13th", age: "neonate" };
  const ANCILLA = { clan: "Tremere", generation: "11th", age: "ancilla" };
  const cases: [string, unknown, unknown, boolean][] = [
    ["an empty sheet", {}, {}, true],
    ["the attribute spread, in any order", sheet({ attributes: [1, 2, 2, 2, 2, 3, 3, 3, 4] }), {}, true],
    ["a second attribute at 4", sheet({ attributes: [4, 4] }), {}, false],
    ["an attribute at 5", sheet({ attributes: [5] }), {}, false],
    ["five attributes at 3", sheet({ attributes: repeat(5, 3) }), {}, false],
    ["no attribute at 1", sheet({ attributes: repeat(9, 2) }), {}, false],
    ["Jack of all trades", sheet({ skills: [3, ...repeat(8, 2), ...repeat(10, 1)] }), {}, true],
    ["Balanced", sheet({ skills: [...repeat(3, 3), ...repeat(5, 2), ...repeat(7, 1)] }), {}, true],
    ["Specialist", sheet({ skills: [4, 3, 3, 3, 2, 2, 2, 1, 1, 1] }), {}, true],
    ["Specialist skills with the Specialist build", sheet({ skills: [4, 3, 3, 3, 2, 2, 2, 1, 1, 1] }), { skillBuild: "specialist" }, true],
    ["Specialist skills with the Balanced build", sheet({ skills: [4, 3, 3, 3, 2, 2, 2, 1, 1, 1] }), { skillBuild: "balanced" }, false],
    ["Balanced skills with the Jack of all trades build", sheet({ skills: [...repeat(3, 3), ...repeat(5, 2), ...repeat(7, 1)] }), { skillBuild: "jack" }, false],
    ["an unknown skill build", sheet({ skills: [4, 3, 3, 3] }), { skillBuild: "all" }, true],
    ["Balanced with one skill too many", sheet({ skills: [...repeat(3, 3), ...repeat(5, 2), ...repeat(8, 1)] }), {}, false],
    ["Specialist mixed with Jack of all trades", sheet({ skills: [4, ...repeat(10, 1)] }), {}, false],
    ["Disciplines 2 and 1", sheet({ disciplines: [["Auspex", 2], ["dominate ", 1]] }), TREMERE, true],
    ["Disciplines 1, 1 and 1 (homebrew)", sheet({ disciplines: [["Auspex", 1], ["Dominate", 1], ["Blood Sorcery", 1]] }), TREMERE, true],
    ["4 Discipline dots without a predator type", sheet({ disciplines: [["Auspex", 2], ["Dominate", 2]] }), TREMERE, false],
    ["the predator type's Discipline dot", sheet({ disciplines: [["Auspex", 3], ["Dominate", 1]] }), { ...TREMERE, predatorType: "Sandman" }, true],
    ["the predator type's dot out of clan", sheet({ disciplines: [["Auspex", 2], ["Dominate", 1], ["Obfuscate", 1]] }), { ...TREMERE, predatorType: "Sandman" }, true],
    ["the predator type's dot in the wrong Discipline", sheet({ disciplines: [["Dominate", 3], ["Blood Sorcery", 1]] }), { ...TREMERE, predatorType: "Sandman" }, false],
    ["Oblivion from Bagger, for a Hecata", sheet({ disciplines: [["Oblivion", 3], ["Auspex", 1]] }), { clan: "Hecata", predatorType: "Bagger" }, true],
    ["Oblivion from Bagger, for another clan", sheet({ disciplines: [["Oblivion", 1]] }), { clan: "Brujah", predatorType: "Bagger" }, false],
    ["Oblivion from Graverobber, for another clan", sheet({ disciplines: [["Oblivion", 1]] }), { clan: "Brujah", predatorType: "Graverobber" }, true],
    ["a Ventrue Bagger", sheet({}), { clan: "Ventrue", predatorType: "Bagger" }, false],
    ["a Ventrue Farmer", sheet({}), { clan: "Ventrue", predatorType: "Farmer" }, false],
    ["a Ventrue Siren", sheet({}), { clan: "Ventrue", predatorType: "Siren" }, true],
    ["the same Discipline twice", sheet({ disciplines: [["Potence", 2], ["Potence", 1]] }), { clan: "Brujah" }, false],
    ["the same Discipline twice, written differently", sheet({ disciplines: [["Potence", 1], [" potence\u00a0", 1]] }), { clan: "Brujah" }, false],
    ["two Disciplines without a name", sheet({ disciplines: [["", 1], [" ", 1]] }), { ...NEONATE, clan: "Brujah" }, true],
    ["a Discipline with a non-breaking space after it", sheet({ disciplines: [["Potence\u00a0", 2], ["Celerity", 1]] }), { clan: "Brujah" }, true],
    ["Blood Sorcery from a predator type, for another clan", sheet({ disciplines: [["Blood Sorcery", 1]] }), { clan: "Brujah", predatorType: "Osiris" }, false],
    ["a Discipline out of clan", sheet({ disciplines: [["Potence", 1]] }), TREMERE, false],
    ["any two Disciplines for a Caitiff", sheet({ disciplines: [["Potence", 2], ["Oblivion", 1]] }), { clan: "Caitiff" }, true],
    ["Disciplines before a clan", sheet({ disciplines: [["Auspex", 1]] }), {}, false],
    ["7 merit dots", sheet({ merits: [5, 2] }), {}, true],
    ["8 merit dots", sheet({ merits: [5, 3] }), {}, false],
    ["10 merit dots, 3 from the predator type", sheet({ merits: [5, 5] }), { predatorType: "Alleycat" }, true],
    ["a predator type that gives no merits", sheet({ merits: [5, 3] }), { predatorType: "Farmer" }, false],
    ["9 merit dots for an ancilla", sheet({ merits: [5, 4], bloodPotency: 2 }), ANCILLA, true],
    ["many flaws", sheet({ merits: [5, 2], flaws: [5, 5] }), {}, true],
    ["Blood Potency 2 in the 13th generation", sheet({ bloodPotency: 2 }), NEONATE, false],
    ["Blood Potency 2 for a Blood Leech", sheet({ bloodPotency: 2 }), { ...NEONATE, predatorType: "Blood Leech" }, true],
    ["Blood Potency 2 in the 11th generation", sheet({ bloodPotency: 2 }), ANCILLA, true],
    ["Blood Potency 3 for an ancilla, for 30 XP", sheet({ bloodPotency: 3 }), ANCILLA, true],
    ["Blood Potency 3 and 9 XP of other dots", sheet({ merits: [5, 5, 2], bloodPotency: 3 }), ANCILLA, false],
    ["Blood Potency 4 for an ancilla", sheet({ bloodPotency: 4 }), ANCILLA, false],
    ["Blood Potency 3 for a Farmer", sheet({ bloodPotency: 3 }), { ...ANCILLA, predatorType: "Farmer" }, false],
    ["the Discipline dot and merit dot of a Grim Reaper", sheet({ disciplines: [["Oblivion", 1]], merits: [5, 3] }), { clan: "Brujah", predatorType: "Grim Reaper" }, true],
    ["the Discipline dot and merit dots of a Trapdoor", sheet({ disciplines: [["Protean", 1]], merits: [5, 4] }), { clan: "Brujah", predatorType: "Trapdoor" }, true],
    ["a thin-blood with a predator type", sheet({ merits: [5, 5, 1], bloodPotency: 0 }), { clan: "Thin-blood", predatorType: "Sandman" }, true],
    ["Blood Potency 1 for a thin-blood", sheet({ bloodPotency: 1 }), { clan: "Thin-blood" }, false],
    ["a neonate who spends 15 XP", sheet({ attributes: [4, 3, 3, 3, 3] }), NEONATE, true],
    ["a neonate who spends 18 XP", sheet({ attributes: [4, 3, 3, 3, 3], merits: [5, 3] }), NEONATE, false],
    ["18 XP with 3 XP from earlier play", sheet({ attributes: [4, 3, 3, 3, 3], merits: [5, 3] }), { ...NEONATE, extraXp: 3 }, true],
    ["18 XP with 2 XP from earlier play", sheet({ attributes: [4, 3, 3, 3, 3], merits: [5, 3] }), { ...NEONATE, extraXp: 2.9 }, false],
    ["a Discipline out of clan, with XP from earlier play", sheet({ disciplines: [["Potence", 1]] }), { ...TREMERE, extraXp: 7 }, true],
    ["more XP from earlier play than the maximum", MAXED, { ...ANCILLA, extraXp: 1e30 }, false],
    ["XP from earlier play below 0", sheet({ attributes: [4, 3, 3, 3, 3] }), { ...NEONATE, extraXp: -10 }, true],
    ["XP from earlier play written as text", sheet({ merits: [5, 3] }), { extraXp: "50" }, false],
    ["a generation too low, whatever the XP from earlier play", sheet({}), { generation: "9th", extraXp: 500 }, false],
    ["an ancilla who spends 35 XP", sheet({ disciplines: [["Auspex", 4]], bloodPotency: 2 }), ANCILLA, true],
    ["an ancilla whose predator type dot goes to the lower Discipline", sheet({ disciplines: [["Presence", 3], ["Celerity", 3]] }), { ...ANCILLA, clan: "Brujah", predatorType: "Alleycat" }, true],
    ["an ancilla in the 13th generation", sheet({}), { ...ANCILLA, generation: "13th" }, false],
    ["a neonate without a generation", sheet({}), { age: "neonate" }, false],
    ["the 9th generation", sheet({}), { generation: "9th" }, false],
    ["the 10th generation without 35 XP", sheet({}), { generation: "10th" }, false],
    ["a neonate thin-blood", sheet({ bloodPotency: 0 }), { clan: "Thin-blood", generation: "14th", age: "neonate" }, false],
    ["everything at its maximum", MAXED, ANCILLA, false],
    ["numbers past the maximum", { attributes: { strength: 99 }, bloodPotency: 1e30 }, {}, false],
    ["values of the wrong type", { attributes: "x", skills: [1], disciplines: { dots: 5 }, advantages: [7, null] }, { clan: 5, generation: 9, age: [] }, true],
    ["a merit of an unknown kind", { advantages: repeat(3, 5).map((dots) => ({ kind: "gift", dots })) }, {}, false],
  ];
  async function compare(traits: unknown, story: unknown) {
    const { rows } = await db.query<{ allowed: boolean; cost: number }>(
      "select private.within_creation_limits($1, $2) as allowed, private.creation_cost($1, $2) as cost",
      [traits, story],
    );
    const { over, xp } = checkCreation(parseTraits(traits), parseStory(story));
    expect(rows[0], JSON.stringify({ traits, story })).toEqual({ allowed: !over, cost: xp.spent });
    return !over;
  }
  it.each(cases)("%s", async (_, traits, story, allowed) => {
    expect(await compare(traits, story)).toBe(allowed);
  });

  it("agree between the sheet and the database for every clan, predator type and Discipline", async () => {
    for (const clan of [...Object.keys(CLAN_DISCIPLINES), ""]) {
      for (const name of DISCIPLINES) await compare(sheet({ disciplines: [[name, 2]] }), { clan });
    }
    for (const predatorType of [...Object.keys(PREDATOR_TYPES), "Other"]) {
      for (const clan of ["Tremere", "Hecata", "Ventrue"]) {
        for (const name of DISCIPLINES) {
          await compare(sheet({ disciplines: [[name, 2]], merits: [5, 5, 1] }), { clan, predatorType });
        }
      }
    }
    for (const generation of [...GENERATIONS, "", "9th", "130"]) {
      for (const age of [...Object.keys(AGES), ""]) {
        for (const clan of ["Brujah", "Thin-blood"]) await compare(sheet({ bloodPotency: 1 }), { clan, generation, age });
      }
    }
  }, 20_000);

  it("agree on mixed sheets", async () => {
    let seed = 7;
    const below = (limit: number) => (seed = (seed * 16807) % 2147483647) % limit;
    const pick = <T,>(items: readonly T[]) => items[below(items.length)]!;
    for (let round = 0; round < 300; round++) {
      const names = DISCIPLINES.filter(() => below(3) === 0);
      await compare(
        sheet({
          attributes: repeat(9, 0).map(() => 1 + below(4)),
          skills: repeat(27, 0).map(() => below(4)),
          disciplines: names.map((name) => [name, below(5)]),
          merits: [below(6), below(6), below(4)],
          bloodPotency: below(4),
        }),
        {
          clan: pick(Object.keys(CLAN_DISCIPLINES)),
          predatorType: pick(Object.keys(PREDATOR_TYPES)),
          generation: pick(GENERATIONS),
          age: pick(Object.keys(AGES)),
          skillBuild: pick([...SKILL_BUILDS, ""]),
          extraXp: pick([0, 60, 200, 500]),
        },
      );
    }
  }, 20_000);

  const submit = (id: string, to = chronicle) => as(ANA, "select submit_character($1, $2)", [id, to]);
  const setTraits = (user: string, id: string, traits: unknown) =>
    as(user, "update characters set traits = $1 where id = $2", [traits, id]);

  it("stop a player who hands in too many dots, or adds them while waiting", async () => {
    const id = await createCharacter(ANA, "Max");
    await setTraits(ANA, id, MAXED);
    await expect(submit(id)).rejects.toThrow("over_creation_limits");
    await setTraits(ANA, id, sheet({ attributes: [4] }));
    await submit(id);
    await expect(setTraits(ANA, id, MAXED)).rejects.toThrow("over_creation_limits");
    await setTraits(ANA, id, sheet({ attributes: [3] }));
  });

  it("cover the choices that give free dots, also after approval", async () => {
    const id = await createCharacter(ANA, "Nia");
    const setStory = (story: unknown) => as(ANA, "update characters set story = $1 where id = $2", [story, id]);
    await setStory(ANCILLA);
    await setTraits(ANA, id, sheet({ merits: [5, 4], bloodPotency: 2 }));
    await submit(id);
    await expect(setStory({ ...ANCILLA, age: "childer" })).rejects.toThrow("over_creation_limits");
    await setStory({ ...ANCILLA, desire: "Peace" });
    await as(ST, "select approve_character($1, (select version from characters where id = $1))", [id]);
    await expect(setStory({ ...ANCILLA, clan: "Brujah" })).rejects.toThrow("dots_locked");
    await setStory({ ...ANCILLA, desire: "War" });
  });

  it("let XP from earlier play in, and leave it to the Storyteller after approval", async () => {
    const id = await createCharacter(ANA, "Old hand");
    const setXp = (user: string, extraXp: number) =>
      as(user, "update characters set story = $1 where id = $2", [{ ...NEONATE, extraXp }, id]);
    await setTraits(ANA, id, sheet({ attributes: [5, 4, 3, 3] }));
    await setXp(ANA, 0);
    await expect(submit(id)).rejects.toThrow("over_creation_limits");
    await setXp(ANA, 60);
    await submit(id);
    // A late change makes the Storyteller look again.
    const [seen] = await as<{ version: number }>(ST, "select version from characters");
    await setXp(ANA, 80);
    const approve = (version: number) => as(ST, "select approve_character($1, $2)", [id, version]);
    await expect(approve(seen!.version)).rejects.toThrow("sheet_changed");
    await approve(seen!.version + 1);
    await expect(setXp(ANA, 100)).rejects.toThrow("dots_locked");
    await setXp(ST, 100);
  });

  it("do not bind the Storyteller, and leave the player free to edit the rest", async () => {
    const id = await createCharacter(ANA, "Elder");
    await submit(id);
    await setTraits(ST, id, MAXED);
    await as(ANA, "update characters set name = 'Old one' where id = $1", [id]);
    await as(ST, "select approve_character($1, (select version from characters where id = $1))", [id]);
    expect(await as(ANA, "select status from characters")).toEqual([{ status: "approved" }]);
  });

  it("let an approved character return to its own chronicle only, with the same dots", async () => {
    const id = await approvedCharacter();
    await setTraits(ST, id, MAXED);
    await as(ANA, "select release_character($1)", [id]);
    await as(BEN, "insert into chronicles (name) values ('Other')");
    const [other] = await as<{ id: string; code: string }>(
      BEN,
      "select chronicle_id as id, code from chronicle_invites",
    );
    await as(ANA, "select join_chronicle($1)", [other!.code]);
    await expect(submit(id, other!.id)).rejects.toThrow("over_creation_limits");
    await expect(as(ANA, "update characters set approved_in = $1", [other!.id])).rejects.toThrow("permission denied");
    await submit(id);
  });

  it.each([["clan", "Tremere"], ["generation", "10th"], ["age", "ancilla"], ["predatorType", "Siren"], ["extraXp", 5]])(
    "check a returning character again when its %s changed",
    async (key, value) => {
      const id = await approvedCharacter();
      await setTraits(ST, id, MAXED);
      await as(ANA, "select release_character($1)", [id]);
      const setStory = (story: object) => as(ANA, "update characters set story = $2 where id = $1", [id, story]);
      await setStory({ [key]: value });
      await expect(submit(id)).rejects.toThrow("over_creation_limits");
      await setStory({ concept: "Thief" });
      await submit(id);
      await expect(setStory({ [key]: value })).rejects.toThrow("over_creation_limits");
    },
  );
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

  it("let only the Storyteller set a difficulty, and keep a hidden one from the players", async () => {
    const roll = await saveRoll(await approvedCharacter());
    const set = (user: string, difficulty: number | null, hidden: boolean) =>
      as(user, "select set_roll_difficulty($1, $2, $3)", [roll, difficulty, hidden]);
    const shown = async () => (await as(ANA, "select difficulty, difficulty_hidden as hidden from rolls"))[0];
    const secret = (user: string) => as(user, "select difficulty from hidden_difficulties");

    await expect(set(ANA, 3, false)).rejects.toThrow("not_allowed");
    await expect(set(BEN, 3, false)).rejects.toThrow("not_allowed");
    await expect(set("anon", 3, false)).rejects.toThrow("permission denied");
    await expect(set(ST, 21, true)).rejects.toThrow("check constraint");

    await set(ST, 3, true);
    expect(await shown()).toEqual({ difficulty: null, hidden: true });
    expect(await secret(ST)).toEqual([{ difficulty: 3 }]);
    expect(await secret(ANA)).toEqual([]);
    expect(await secret(BEN)).toEqual([]);
    await expect(as(ST, "update hidden_difficulties set difficulty = 1")).rejects.toThrow("permission denied");

    await step(roll, 1, false); // The player's dice still go on.
    await set(ST, 3, false);
    expect(await shown()).toEqual({ difficulty: 3, hidden: false });
    expect(await secret(ST)).toEqual([]);
    await set(ST, null, true);
    expect(await shown()).toEqual({ difficulty: null, hidden: false });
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

describe("XP", () => {
  const STORY = { clan: "Brujah", generation: "12th", age: "neonate" }; // Starts with 15 XP.
  interface Row {
    id: number;
    kind: string;
    amount: number;
    status: string;
  }
  type Item = Partial<XpItem>;
  const item = (kind: XpItem["kind"], key: string, from: number, to: number, text = ""): XpItem => ({ kind, key, from, to, text });

  /** Approved, with 15 XP saved: the sheet has no dots beyond the free ones. */
  async function character(traits: object = {}, story: object = STORY): Promise<string> {
    const [row] = await as<{ id: string }>(
      ANA,
      "insert into characters (name, traits, trackers, story) values ('Mara', $1, $2, $3) returning id",
      [parseTraits(traits), TRACKERS, story],
    );
    await as(ANA, "select submit_character($1, $2)", [row!.id, chronicle]);
    await as(ST, "select approve_character($1, (select version from characters where id = $1))", [row!.id]);
    return row!.id;
  }
  const award = (user: string, id: string, amount: number, reason = "Session 1") =>
    as(user, "select award_xp($1, $2, $3)", [[id], amount, reason]);
  const spend = (user: string, id: string, bought: Item, cost: number) =>
    as(user, "select spend_xp($1, $2, $3)", [id, bought, cost]);
  const left = async (id: string, user = ANA) =>
    (await as<{ xp: number | null }>(user, "select xp_balance($1) as xp", [id]))[0]!.xp;
  const log = (id: string) => as<Row>(ST, "select id, kind, amount, status from xp_log where character_id = $1 order by id", [id]);
  const last = async (id: string) => (await log(id)).at(-1)!.id;
  const traits = async (id: string) =>
    parseTraits((await as<{ traits: unknown }>(ST, "select traits from characters where id = $1", [id]))[0]!.traits);
  const undo = (user: string, entry: number) => as(user, "select undo_xp($1)", [entry]);

  it("takes any language, but no letters that imitate a font", async () => {
    const id = await character();
    await expect(award(ST, id, 5, "𝕸𝖆𝖗𝖆")).rejects.toThrow("text_not_plain");
    await award(ST, id, 5, "ערב ראשון");
    await as(ST, "update chronicles set approve_spends = true where id = $1", [chronicle]);
    await expect(spend(ANA, id, item("merit", "𝕸𝖆𝖗𝖆", 0, 1), 3)).rejects.toThrow("text_not_plain");
    await spend(ANA, id, item("merit", "صديق", 0, 1), 3);
    expect(await log(id)).toMatchObject([{ kind: "award" }, { kind: "spend", status: "pending" }]);
    expect(parseXpItem(item("merit", " 𝕸𝖆𝖗𝖆\u200b ", 0, 1))).toEqual(item("merit", "Mara", 0, 1));
  });

  it("is in the player's own data download, without what happens to a copy that the Storyteller kept", async () => {
    const id = await character();
    await award(ST, id, 5);
    await spend(ANA, id, item("attribute", "strength", 1, 2), 10);
    const exported = async (user: string) => (await as<{ data: any }>(user, "select export_my_data() as data"))[0]!.data;
    const entries = [
      { kind: "award", amount: 5, reason: "Session 1", item: null, status: "applied" },
      { kind: "spend", amount: 10, reason: "", item: { kind: "attribute", key: "strength", from: 1, to: 2 }, status: "applied" },
    ];
    expect((await exported(ANA)).characters).toMatchObject([{ id, xpSaved: 15, xpLog: entries }]);

    await as(ANA, "select release_character($1)", [id]);
    const [copy] = await as<{ id: string }>(ST, "select id from characters where copy_of = $1", [id]);
    await award(ST, copy!.id, 3, "SECRET");
    const data = await exported(ANA);
    expect(data.characters[0].xpLog).toHaveLength(2);
    expect(JSON.stringify(data)).not.toContain("SECRET");
    const own = await exported(ST);
    expect([own.characters, own.chroniclesRun[0].approveSpends]).toEqual([[], false]);
  });

  it("is awarded by the Storyteller only, with a reason, to approved characters", async () => {
    const id = await character();
    await award(ST, id, 5);
    expect(await left(id)).toBe(20);
    expect(await left(id, BEN)).toBeNull();
    await expect(award(ANA, id, 5)).rejects.toThrow("not_allowed");
    for (const [amount, reason] of [[0, "x"], [501, "x"], [5, " "]] as const) {
      await expect(award(ST, id, amount, reason)).rejects.toThrow("xp_bad_award");
    }
    const draft = await createCharacter(ST, "Draft");
    await expect(as(ST, "select award_xp($1, 5, 'x')", [[id, draft]])).rejects.toThrow("not_allowed");
    expect(await log(id)).toHaveLength(1);
  });

  it("is spent by the player, which raises the sheet and logs it", async () => {
    const id = await character({ attributes: { strength: 2 } });
    await spend(ANA, id, item("attribute", "strength", 2, 3), 15);
    expect((await traits(id)).attributes.strength).toBe(3);
    expect(await left(id)).toBe(0);
    expect(await log(id)).toMatchObject([{ kind: "spend", amount: 15, status: "applied" }]);
    await expect(spend(ANA, id, item("skill", "brawl", 0, 1), 3)).rejects.toThrow("xp_not_enough");
    // Dots stay locked in every other way.
    await expect(as(ANA, "update characters set traits = '{}' where id = $1", [id])).rejects.toThrow("dots_locked");
  });

  it("cannot be spent by others, before approval, at another price or past one dot", async () => {
    const id = await character();
    const draft = await createCharacter(ANA, "Draft");
    const brawl = item("skill", "brawl", 0, 1);
    await as(BEN, "select join_chronicle($1)", [code]);
    await expect(spend(BEN, id, brawl, 3)).rejects.toThrow("not_allowed");
    await expect(spend("anon", id, brawl, 3)).rejects.toThrow("permission denied");
    await expect(spend(ANA, draft, brawl, 3)).rejects.toThrow("not_allowed");
    await expect(spend(ANA, id, brawl, 1)).rejects.toThrow("xp_outdated");
    await expect(spend(ANA, id, item("skill", "brawl", 0, 2), 6)).rejects.toThrow("xp_outdated");
    await expect(spend(ANA, id, item("skill", "flying", 0, 1), 3)).rejects.toThrow("xp_refused");
    await expect(as(ANA, "insert into xp_log (character_id, kind, amount) values ($1, 'award', 9)", [id])).rejects.toThrow("permission denied");
    await expect(as(ANA, "update characters set xp_saved = 99 where id = $1", [id])).rejects.toThrow("permission denied");
    expect(await as(BEN, "select id from xp_log")).toEqual([]);
  });

  it("buys every kind of trait, and an undo takes exactly that out again", async () => {
    const start = {
      skills: { brawl: { dots: 1, specialties: "Grappling" } },
      disciplines: [{ name: "Blood Sorcery", dots: 1, powers: "A Taste for Blood" }],
      advantages: [{ name: "Resources", kind: "background", dots: 1, dice: 0 }, { name: "Resources", kind: "background", dots: 3, dice: 0 }],
      bloodPotency: 1,
    };
    const id = await character(start, { ...STORY, clan: "Tremere" });
    await award(ST, id, 200);
    const before = await traits(id);
    const xp = await left(id);
    const items: [XpItem, (sheet: Awaited<ReturnType<typeof traits>>) => unknown, unknown][] = [
      [item("attribute", "wits", 1, 2), (sheet) => sheet.attributes.wits, 2],
      [item("skill", "brawl", 1, 2), (sheet) => sheet.skills.brawl, { dots: 2, specialties: "Grappling" }],
      [item("skill", "science", 0, 1, "Physics"), (sheet) => sheet.skills.science, { dots: 1, specialties: "Physics" }],
      [item("specialty", "brawl", 0, 0, "Claws"), (sheet) => sheet.skills.brawl.specialties, "Grappling, Claws"],
      [item("discipline", "Blood Sorcery", 1, 2, "Extinguish Vitae"), (sheet) => sheet.disciplines[0], { name: "Blood Sorcery", dots: 2, powers: "A Taste for Blood\nExtinguish Vitae" }],
      [item("discipline", "Potence", 0, 1, "Lethal Body"), (sheet) => sheet.disciplines[1], { name: "Potence", dots: 1, powers: "Lethal Body" }],
      [item("ritual", "Blood Sorcery", 0, 1, "Wake"), (sheet) => sheet.disciplines[0]?.powers, "A Taste for Blood\nWake, level 1"],
      [item("background", "Resources", 1, 2), (sheet) => sheet.advantages.map((entry) => entry.dots), [2, 3]],
      [item("merit", "Beautiful", 0, 2), (sheet) => sheet.advantages[2], { name: "Beautiful", kind: "merit", dots: 2, dice: 0, when: "" }],
      [item("bloodPotency", "", 1, 2), (sheet) => sheet.bloodPotency, 2],
    ];
    for (const [bought, read, expected] of items) {
      const price = xpPrice(bought, parseStory({ ...STORY, clan: "Tremere" }));
      await spend(ANA, id, bought, price);
      expect(read(await traits(id)), xpItemName(bought)).toEqual(expected);
      expect(await left(id)).toBe(xp! - price);
      await undo(ST, await last(id));
      expect(await traits(id), xpItemName(bought)).toEqual(before);
      expect(await left(id)).toBe(xp);
    }
  });

  it("has the same prices and limits on the sheet and in the database", async () => {
    const stories = Object.keys(CLAN_DISCIPLINES).flatMap((clan) =>
      ["", ...GENERATIONS].map((generation) => ({ clan, generation, predatorType: generation === "10th" ? "Farmer" : "" })),
    );
    for (const story of stories) {
      const none = parseTraits({});
      const cost = async (bought: XpItem, sheet: object = none) =>
        (await db.query<{ cost: number }>("select cost from private.xp_buy($1, $2, $3)", [sheet, story, bought])).rows[0]!.cost;
      const known = newDisciplines(none, parseStory(story));
      for (const name of DISCIPLINES) {
        const bought = item("discipline", name, 0, 1);
        if (known.includes(name)) expect(await cost(bought), `${story.clan} ${name}`).toBe(xpPrice(bought, parseStory(story)));
        else await expect(cost(bought), `${story.clan} ${name}`).rejects.toThrow("xp_refused");
      }
      for (let potency = 0; potency < 6; potency++) {
        const next = nextDot("bloodPotency", "", potency, parseStory(story));
        const bought = item("bloodPotency", "", potency, potency + 1);
        const attempt = cost(bought, { bloodPotency: potency });
        if (next) expect(await attempt).toBe(10 * (potency + 1));
        else await expect(attempt).rejects.toThrow("xp_refused");
      }
    }
  }, 20_000);

  it("limits the Blood Potency that each generation can buy", async () => {
    const limits = { "4th": 10, "5th": 9, "6th": 8, "7th": 7, "8th": 6, "9th": 5, "10th": 4, "11th": 4, "12th": 3, "13th": 3, "14th": 0, "15th": 0, "16th": 0 };
    for (const [generation, limit] of Object.entries(limits)) {
      const story = { clan: "Brujah", generation };
      expect(potencyCap(parseStory(story)), generation).toBe(limit);
      expect((await db.query("select private.potency_cap($1) as cap", [story])).rows, generation).toEqual([{ cap: limit }]);
    }
  });

  it("refuses rituals above the Discipline, dots above 5 and Disciplines without a clan", async () => {
    const buy = (sheet: object, story: object, bought: XpItem) => db.query("select private.xp_buy($1, $2, $3)", [sheet, story, bought]);
    const sorcery = { disciplines: [{ name: "Blood Sorcery", dots: 1 }] };
    await expect(buy(sorcery, STORY, item("ritual", "Blood Sorcery", 0, 2, "Ward"))).rejects.toThrow("xp_refused");
    await expect(buy({ disciplines: [{ name: "Auspex", dots: 3 }] }, STORY, item("ritual", "Auspex", 0, 1, "Ward"))).rejects.toThrow("xp_refused");
    await expect(buy({ attributes: { wits: 5 } }, STORY, item("attribute", "wits", 5, 6))).rejects.toThrow("xp_refused");
    await expect(buy(sorcery, {}, item("discipline", "Blood Sorcery", 1, 2))).rejects.toThrow("xp_no_clan");
    await expect(buy({}, STORY, item("specialty", "brawl", 0, 0, "Claws"))).rejects.toThrow("xp_refused");
    await expect(buy({ skills: { brawl: { dots: 1 } } }, STORY, item("specialty", "brawl", 0, 0, "A, B"))).rejects.toThrow("xp_one_specialty");
  });

  it("is undone by the Storyteller only, latest first, and an award only while it is not spent", async () => {
    const id = await character();
    await award(ST, id, 5);
    const awarded = await last(id);
    await spend(ANA, id, item("skill", "brawl", 0, 1), 3);
    const first = await last(id);
    await spend(ANA, id, item("specialty", "brawl", 0, 0, "Claws"), 3);
    const specialty = await last(id);
    await spend(ANA, id, item("skill", "brawl", 1, 2), 6);
    const second = await last(id);
    await expect(undo(ANA, second)).rejects.toThrow("not_allowed");
    await expect(undo(ST, first)).rejects.toThrow("xp_undo_later_first");
    await expect(spend(ANA, id, item("attribute", "wits", 1, 2), 10)).rejects.toThrow("xp_not_enough"); // 8 XP left.
    await spend(ANA, id, item("skill", "melee", 0, 1), 3);
    await spend(ANA, id, item("skill", "stealth", 0, 1), 3);
    await expect(undo(ST, awarded)).rejects.toThrow("xp_already_spent");
    for (const entry of [second, specialty, first, awarded]) await undo(ST, entry);
    await expect(undo(ST, first)).rejects.toThrow("xp_settled");
    expect((await traits(id)).skills.brawl).toEqual({ dots: 0, specialties: "" });
    expect(await left(id)).toBe(9);

    // The Storyteller changed the dots by hand, so there is nothing left to take back.
    await as(ST, "update characters set traits = '{}' where id = $1", [id]);
    await expect(undo(ST, await last(id))).rejects.toThrow("xp_undo_outdated");
  });

  it("waits for the Storyteller when the chronicle says so, and holds the XP meanwhile", async () => {
    const id = await character();
    await as(ANA, "update chronicles set approve_spends = true");
    expect(await as(ST, "select approve_spends as on from chronicles")).toEqual([{ on: false }]);
    await as(ST, "update chronicles set approve_spends = true");
    const settle = (user: string, entry: number, accept: boolean) => as(user, "select settle_xp($1, $2)", [entry, accept]);

    await spend(ANA, id, item("skill", "brawl", 0, 1), 3);
    const brawl = await last(id);
    expect((await traits(id)).skills.brawl.dots).toBe(0);
    expect(await left(id)).toBe(12);
    await expect(spend(ANA, id, item("skill", "brawl", 0, 1), 3)).rejects.toThrow("xp_waiting");
    await expect(settle(ANA, brawl, true)).rejects.toThrow("not_allowed");
    await expect(settle(BEN, brawl, false)).rejects.toThrow("not_allowed");
    await settle(ST, brawl, true);
    expect((await traits(id)).skills.brawl.dots).toBe(1);
    await expect(settle(ST, brawl, true)).rejects.toThrow("xp_settled");

    await spend(ANA, id, item("skill", "melee", 0, 1), 3);
    await settle(ANA, await last(id), false);
    await spend(ANA, id, item("skill", "melee", 0, 1), 3);
    await settle(ST, await last(id), false);
    expect(await left(id)).toBe(12);
    expect((await traits(id)).skills.melee.dots).toBe(0);

    await spend(ST, id, item("skill", "melee", 0, 1), 3); // The Storyteller's own spends do not wait.
    expect((await traits(id)).skills.melee.dots).toBe(1);
  });

  it("stays when a character returns as it was, and starts over when its dots changed", async () => {
    const id = await character();
    await award(ST, id, 20);
    await spend(ANA, id, item("skill", "brawl", 0, 1), 3);
    const back = async () => {
      await as(ANA, "select submit_character($1, $2)", [id, chronicle]);
      await as(ST, "select approve_character($1, (select version from characters where id = $1))", [id]);
    };
    await as(ANA, "select release_character($1)", [id]);
    // The Storyteller's copy has the XP and its log too.
    const [copy] = await as<{ id: string }>(ST, "select id from characters where copy_of = $1", [id]);
    expect(await left(copy!.id, ST)).toBe(32);
    expect(await log(copy!.id)).toHaveLength(2);
    await expect(spend(ANA, id, item("skill", "melee", 0, 1), 3)).rejects.toThrow("not_allowed");
    await back();
    expect(await left(id)).toBe(32);

    await as(ANA, "select release_character($1)", [id]);
    await as(ANA, "update characters set story = $2 where id = $1", [id, { ...STORY, extraXp: 20 }]);
    await back();
    expect(await log(id)).toEqual([]);
    expect(await left(id)).toBe(35); // One dot in Brawl fits the free ones, so nothing of the 15 + 20 is spent.
  });

  it("follows the Storyteller's changes to starting XP, but dots they set by hand are free", async () => {
    const id = await character();
    await as(ST, "update characters set traits = $2 where id = $1", [id, parseTraits({ attributes: { wits: 5 } })]);
    expect(await left(id)).toBe(15);
    await as(ST, "update characters set story = $2 where id = $1", [id, { ...STORY, extraXp: 10 }]);
    expect(await left(id)).toBe(25);
  });

  it("goes with the character", async () => {
    const id = await character();
    await award(ST, id, 5);
    await as(ANA, "select release_character($1)", [id]);
    await as(ANA, "delete from characters where id = $1", [id]);
    const [copy] = await as<{ id: string }>(ST, "select id from characters");
    await as(ST, "select release_character($1)", [copy!.id]);
    expect(await as(null, "select id from xp_log")).toEqual([]);
  });
});
