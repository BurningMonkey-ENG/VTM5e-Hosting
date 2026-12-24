import { expect, it } from "vitest";

import { mergeRoll, type SavedRoll } from "./saved-roll";

const roll = (id: string, version: number, minute: number): SavedRoll => ({
  id,
  version,
  createdAt: `2026-12-24T18:0${minute}:00Z`,
  characterId: null,
  rollerId: null,
  characterName: "Mara",
  pool: { size: 1, parts: [] },
  roll: { ruleset: "homebrew", dice: [], willpower: [] },
  difficulty: null,
});

it("keeps the log newest first, updates rolls in place and ignores late old versions", () => {
  const log = [roll("b", 1, 2), roll("a", 2, 1)];
  const ids = (entries: SavedRoll[]) => entries.map((entry) => `${entry.id}${entry.version}`);
  expect(ids(mergeRoll(log, roll("c", 1, 3)))).toEqual(["c1", "b1", "a2"]);
  expect(ids(mergeRoll(log, roll("a", 3, 1)))).toEqual(["b1", "a3"]);
  expect(ids(mergeRoll(log, roll("a", 1, 1)))).toEqual(["b1", "a2"]);
});
