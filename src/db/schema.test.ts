import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import { checkCreation } from "../character/creation";
import { ALL_ATTRIBUTES, ALL_SKILLS, parseTraits } from "../character/sheet";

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

/** A sheet with these dots, given to the traits in order. */
function sheet(dots: {
  attributes?: number[];
  skills?: number[];
  disciplines?: number[];
  merits?: number[];
  flaws?: number[];
  bloodPotency?: number;
}) {
  const merits = (dots.merits ?? []).map((value) => ({ name: "Merit", kind: "merit", dots: value }));
  const flaws = (dots.flaws ?? []).map((value) => ({ name: "Flaw", kind: "flaw", dots: value }));
  return {
    attributes: Object.fromEntries((dots.attributes ?? []).map((value, index) => [ALL_ATTRIBUTES[index], value])),
    skills: Object.fromEntries((dots.skills ?? []).map((value, index) => [ALL_SKILLS[index], { dots: value }])),
    disciplines: (dots.disciplines ?? []).map((value) => ({ name: "Auspex", dots: value })),
    advantages: [...merits, ...flaws],
    bloodPotency: dots.bloodPotency ?? 1,
  };
}
const repeat = (count: number, dots: number) => Array<number>(count).fill(dots);
const MAXED = sheet({ attributes: repeat(9, 5), skills: repeat(27, 5), disciplines: [5, 5], bloodPotency: 10 });

describe("creation limits", () => {
  // [what it checks, sheet, allowed]. The sheet and the database must agree on each one.
  const cases: [string, unknown, boolean][] = [
    ["an empty sheet", {}, true],
    ["the attribute spread, in any order", sheet({ attributes: [1, 2, 2, 2, 2, 3, 3, 3, 4] }), true],
    ["a second attribute at 4", sheet({ attributes: [4, 4] }), false],
    ["an attribute at 5", sheet({ attributes: [5] }), false],
    ["five attributes at 3", sheet({ attributes: repeat(5, 3) }), false],
    ["no attribute at 1", sheet({ attributes: repeat(9, 2) }), false],
    ["Jack of all trades", sheet({ skills: [3, ...repeat(8, 2), ...repeat(10, 1)] }), true],
    ["Balanced", sheet({ skills: [...repeat(3, 3), ...repeat(5, 2), ...repeat(7, 1)] }), true],
    ["Specialist", sheet({ skills: [4, 3, 3, 3, 2, 2, 2, 1, 1, 1] }), true],
    ["Balanced with one skill too many", sheet({ skills: [...repeat(3, 3), ...repeat(5, 2), ...repeat(8, 1)] }), false],
    ["Specialist mixed with Jack of all trades", sheet({ skills: [4, ...repeat(10, 1)] }), false],
    ["a skill at 5", sheet({ skills: [5] }), false],
    ["Disciplines 2 and 1", sheet({ disciplines: [2, 1] }), true],
    ["Disciplines 1, 1 and 1 (homebrew)", sheet({ disciplines: [1, 1, 1] }), true],
    ["Disciplines with the predator type's dot", sheet({ disciplines: [3, 1] }), true],
    ["a Discipline at 4", sheet({ disciplines: [4] }), false],
    ["5 Discipline dots", sheet({ disciplines: [2, 2, 1] }), false],
    ["10 merit dots, 3 from the predator type", sheet({ merits: [5, 5] }), true],
    ["11 merit dots", sheet({ merits: [5, 5, 1] }), false],
    ["many flaws", sheet({ merits: [5, 2], flaws: [5, 5] }), true],
    ["Blood Potency 2", sheet({ bloodPotency: 2 }), false],
    ["everything at its maximum", MAXED, false],
    ["numbers past the maximum", { attributes: { strength: 99 }, bloodPotency: 1e30 }, false],
    ["values of the wrong type", { attributes: "x", skills: [1], disciplines: { dots: 5 }, advantages: [7, null] }, true],
    ["a merit of an unknown kind", { advantages: repeat(3, 5).map((dots) => ({ kind: "gift", dots })) }, false],
  ];
  it.each(cases)("%s", async (_, traits, allowed) => {
    const { rows } = await db.query("select private.within_creation_limits($1) as allowed", [traits]);
    expect(rows).toEqual([{ allowed }]);
    expect(checkCreation(parseTraits(traits)).every((check) => !check.over)).toBe(allowed);
  });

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
