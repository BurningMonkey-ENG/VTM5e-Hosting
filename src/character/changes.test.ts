import { describe, expect, it } from "vitest";

import { mergeChanges, type Sheet } from "./changes";
import { parseStory, parseTrackers, parseTraits } from "./sheet";

const traits = parseTraits({ attributes: { stamina: 3, composure: 2, resolve: 2, wits: 1 } });
const base: Sheet = {
  name: "Mara",
  traits,
  trackers: parseTrackers({ hunger: 1 }, traits),
  story: parseStory({ clan: "Brujah" }),
};
const withWits = (sheet: Sheet, wits: number): Sheet => ({
  ...sheet,
  traits: { ...sheet.traits, attributes: { ...sheet.traits.attributes, wits } },
});

describe("two people on one sheet", () => {
  it("keeps the Storyteller's dots when the player marks Hunger", () => {
    const current = withWits(base, 4);
    const edited = { trackers: { ...base.trackers, hunger: 2 } };
    expect(mergeChanges(current, base, edited)).toEqual({ trackers: { ...base.trackers, hunger: 2 } });
  });

  it("keeps the player's Hunger when the Storyteller saves dots", () => {
    const current = { ...base, trackers: { ...base.trackers, hunger: 3 } };
    const { name, traits, story } = withWits(base, 4);
    expect(mergeChanges(current, base, { name, traits, story })).toEqual({ traits });
  });

  it("changes only the tracker that was marked", () => {
    const hurt = { ...base.trackers, willpower: { superficial: 2, aggravated: 0 } };
    const edited = { trackers: { ...base.trackers, hunger: 2 } };
    expect(mergeChanges({ ...base, trackers: hurt }, base, edited)).toEqual({ trackers: { ...hurt, hunger: 2 } });
  });

  it("refuses when both changed the same part", () => {
    expect(mergeChanges(withWits(base, 4), base, withWits(base, 2))).toBeNull();
    expect(mergeChanges({ ...base, name: "Vera" }, base, { name: "Ana" })).toBeNull();
    const story = { ...base.story, concept: "Thief" };
    expect(mergeChanges({ ...base, story }, base, { story: { ...base.story, concept: "Spy" } })).toBeNull();
  });
});

it("saves nothing when nothing changed", () => {
  expect(mergeChanges(base, base, base)).toEqual({});
});

it("takes away damage that no longer fits lower dots", () => {
  const current = { ...base, trackers: { ...base.trackers, health: { superficial: 6, aggravated: 0 } } };
  const lower = { ...traits, attributes: { ...traits.attributes, stamina: 1 } };
  expect(mergeChanges(current, base, { traits: lower })?.trackers?.health).toEqual({ superficial: 4, aggravated: 0 });
});

it.each([[null], ["x"], [{ trackers: "x", traits: 3 }]])("survives %j from a browser", (junk) => {
  expect(() => mergeChanges(base, junk, junk)).not.toThrow();
});
