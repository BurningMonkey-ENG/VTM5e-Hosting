import { describe, expect, it } from "vitest";

import { buildPool, parsePoolChoice } from "./pool";
import { ALL_SKILLS, healthMax, parseStory, parseTrackers, parseTraits, traitName, willpowerMax } from "./sheet";

const traits = parseTraits({
  attributes: { dexterity: 3, stamina: 2, composure: 3, resolve: 2 },
  skills: { stealth: { dots: 2, specialties: "Crowds" } },
  advantages: [
    { name: "Bloodhound", kind: "merit", dots: 1 },
    { name: "Enemy", kind: "flaw", dots: 2 },
  ],
});

describe("parsing a sheet", () => {
  it("fills an empty sheet with starting values", () => {
    const empty = parseTraits(null);
    expect(ALL_SKILLS).toHaveLength(27);
    expect(empty.attributes.strength).toBe(1);
    expect(empty.skills.animalKen).toEqual({ dots: 0, specialties: "" });
    expect(parseTrackers(undefined, empty)).toEqual({
      health: { superficial: 0, aggravated: 0 },
      willpower: { superficial: 0, aggravated: 0 },
      hunger: 1,
      humanity: 7,
      stains: 0,
    });
    expect(parseStory("nonsense").convictions).toEqual([]);
  });

  it("clamps numbers and drops unknown fields", () => {
    const parsed = parseTraits({ attributes: { strength: 99, wits: -4, luck: 5 }, bloodPotency: 2.9 });
    expect(parsed.attributes.strength).toBe(5);
    expect(parsed.attributes.wits).toBe(1);
    expect(parsed.attributes).not.toHaveProperty("luck");
    expect(parsed.bloodPotency).toBe(2);
  });

  it("limits damage to the size of the tracker, aggravated first", () => {
    expect(healthMax(traits)).toBe(5);
    expect(willpowerMax(traits)).toBe(5);
    expect(parseTrackers({ health: { superficial: 9, aggravated: 2 } }, traits).health).toEqual({
      superficial: 3,
      aggravated: 2,
    });
  });

  it("names traits for people", () => {
    expect(traitName("animalKen")).toBe("Animal Ken");
  });
});

describe("building a pool", () => {
  const choice = { attribute: "dexterity", skill: "stealth", advantages: [], modifier: 0 } as const;

  it("adds the attribute and the skill", () => {
    expect(buildPool(traits, { ...choice, advantages: [] }).size).toBe(5);
  });

  it("adds ticked merits once and the modifier", () => {
    const pool = buildPool(traits, { ...choice, advantages: [0, 0], modifier: -2 });
    expect(pool.size).toBe(4);
    expect(pool.parts.map((part) => part.label)).toEqual(["Dexterity", "Stealth", "Bloodhound", "Modifier"]);
  });

  it("keeps at least one die (E6)", () => {
    expect(buildPool(traits, { ...choice, advantages: [], modifier: -10 }).size).toBe(1);
  });

  it("refuses flaws, unknown merits and bad input", () => {
    expect(() => buildPool(traits, { ...choice, advantages: [1] })).toThrow("not on the sheet");
    expect(() => buildPool(traits, { ...choice, advantages: [7] })).toThrow("not on the sheet");
    expect(() => parsePoolChoice({ skill: "stealth" })).toThrow("Pick an attribute");
    expect(() => parsePoolChoice({ attribute: "wits", modifier: 11 })).toThrow("modifier");
    expect(() => parsePoolChoice({ attribute: "wits", skill: "luck" })).toThrow("Unknown skill");
  });
});
