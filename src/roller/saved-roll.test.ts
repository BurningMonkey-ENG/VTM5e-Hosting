import { describe, expect, it } from "vitest";

import { mergeRoll, savedRoll, scoreSaved, type RollRow, type SavedRoll } from "./saved-roll";

const row = (change: Partial<RollRow> = {}): RollRow => ({
  id: "a",
  character_id: null,
  roller_id: null,
  character_name: "Mara",
  pool: { size: 1, parts: [] },
  roll: { ruleset: "homebrew", dice: [], willpower: [] },
  difficulty: null,
  difficulty_hidden: false,
  version: 1,
  difficulty_version: 1,
  created_at: "2026-12-24T18:01:00Z",
  ...change,
});
const roll = (id: string, version: number, minute: number, change: Partial<RollRow> = {}) =>
  savedRoll(row({ id, version, created_at: `2026-12-24T18:0${minute}:00Z`, ...change }));

it("keeps the log newest first, updates rolls in place and ignores late old versions", () => {
  const log = [roll("b", 1, 2), roll("a", 2, 1)];
  const ids = (entries: SavedRoll[]) => entries.map((entry) => `${entry.id}${entry.version}`);
  expect(ids(mergeRoll(log, roll("c", 1, 3)))).toEqual(["c1", "b1", "a2"]);
  expect(ids(mergeRoll(log, roll("a", 3, 1)))).toEqual(["b1", "a3"]);
  expect(ids(mergeRoll(log, roll("a", 1, 1)))).toEqual(["b1", "a2"]);
});

describe("dice and difficulty change separately", () => {
  const newDice = roll("a", 2, 1);
  const hidden = roll("a", 1, 1, { difficulty_hidden: true, difficulty_version: 2, hidden: { difficulty: 3 } });

  it("ends the same in either order", () => {
    const both = { version: 2, difficultyVersion: 2, difficulty: 3, difficultyHidden: true };
    expect(mergeRoll([newDice], hidden)[0]).toMatchObject(both);
    expect(mergeRoll([hidden], newDice)[0]).toMatchObject(both);
  });

  it("keeps the Storyteller's hidden number when a live update comes without it", () => {
    const live = roll("a", 2, 1, { difficulty_hidden: true, difficulty_version: 2 });
    expect(mergeRoll([hidden], live)[0]).toMatchObject({ version: 2, difficulty: 3 });
  });
});

describe("the score each person sees", () => {
  const dice = (ruleset: "homebrew" | "default", ...faces: [face: number, kind?: "hunger"][]) => ({
    ruleset,
    dice: faces.map(([face, kind], id) => ({ id, kind: kind ?? ("normal" as const), face, bonusFrom: null, bonusRolled: false })),
    willpower: [],
  });
  const four = dice("homebrew", [6], [7], [8], [9]);
  const forPlayer = { difficulty_hidden: true };
  const forStoryteller = (difficulty: number) => ({ difficulty_hidden: true, hidden: { difficulty } });

  it("D4: shows a hidden difficulty to the Storyteller only", () => {
    expect(scoreSaved(savedRoll(row({ roll: four, ...forPlayer })))).toMatchObject({ net: 4, margin: null, success: null });
    expect(scoreSaved(savedRoll(row({ roll: four, ...forStoryteller(2) })))).toMatchObject({ net: 4, margin: 2, success: true });
  });

  it("D5: scores a difficulty set after the roll like one set before", () => {
    expect(scoreSaved(savedRoll(row({ roll: four, difficulty: 2, difficulty_version: 2 })))).toMatchObject({ margin: 2, success: true });
  });

  it("E7: keeps a bestial failure from the player while the difficulty is hidden", () => {
    const roll = dice("default", [7], [1, "hunger"]);
    expect(scoreSaved(savedRoll(row({ roll, ...forPlayer }))).bestial).toBe(false);
    expect(scoreSaved(savedRoll(row({ roll, ...forStoryteller(3) }))).bestial).toBe(true);
    expect(scoreSaved(savedRoll(row({ roll, difficulty: 3 }))).bestial).toBe(true);
  });
});
