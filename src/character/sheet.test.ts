import { describe, expect, it } from "vitest";

import { buildPool, parsePoolChoice } from "./pool";
import { ALL_SKILLS, bloodValues, healthMax, parseStory, parseTrackers, parseTraits, traitName, willpowerMax } from "./sheet";

const traits = parseTraits({
  attributes: { dexterity: 3, stamina: 2, composure: 3, resolve: 2 },
  skills: { stealth: { dots: 2, specialties: "Crowds" } },
  advantages: [
    { name: "Bloodhound", kind: "merit", dots: 1, dice: 2, when: "tracking by scent" },
    { name: "Enemy", kind: "flaw", dots: 2, dice: -1 },
    { name: "Haven", kind: "background", dots: 3, dice: 0 },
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

  it("keeps stains to the empty Humanity boxes", () => {
    expect(parseTrackers({ humanity: 8, stains: 5 }, traits).stains).toBe(2);
    expect(parseTrackers({ humanity: 3, stains: 5 }, traits).stains).toBe(5);
  });

  it("clamps numbers and drops unknown fields", () => {
    const parsed = parseTraits({ attributes: { strength: 99, wits: -4, luck: 5 }, bloodPotency: 2.9 });
    expect(parsed.attributes.strength).toBe(5);
    expect(parsed.attributes.wits).toBe(1);
    expect(parsed.attributes).not.toHaveProperty("luck");
    expect(parsed.bloodPotency).toBe(2);
  });

  it("keeps the dice effect of merits and flaws, and fills it in on older sheets", () => {
    const { advantages } = parseTraits({
      advantages: [
        { name: "A", kind: "flaw", dots: 2, dice: -9, when: "at night" },
        { name: "B", kind: "merit", dots: 2 },
        { name: "C", kind: "flaw", dots: 2 },
      ],
    });
    expect(advantages.map(({ dice, when }) => [dice, when])).toEqual([[-5, "at night"], [2, ""], [0, ""]]);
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

describe("text on a sheet", () => {
  it("becomes plain, in every part", () => {
    const traits = parseTraits({
      skills: { brawl: { dots: 1, specialties: "𝕶𝖓𝖎𝖛𝖊𝖘" } },
      disciplines: [{ name: "Ａｕｓｐｅｘ", dots: 1, powers: "a\0b" }],
      advantages: [{ name: "ʜᴀᴠᴇɴ", when: "\u202ein the city" }],
    });
    expect(traits.skills.brawl.specialties).toBe("Knives");
    expect(traits.disciplines[0]).toMatchObject({ name: "Auspex", powers: "ab" });
    expect(traits.advantages[0]).toMatchObject({ name: "haven", when: "in the city" });
    expect(parseStory({ sire: "מארה", convictions: [{ touchstone: "ⓛⓔⓞ" }] })).toMatchObject({
      sire: "מארה",
      convictions: [{ touchstone: "leo" }],
    });
  });
});

describe("building a pool", () => {
  const choice = { attribute: "dexterity", skill: "stealth", other: null, specialty: false, advantages: [], modifier: 0 } as const;

  it("adds the attribute and the skill (P1)", () => {
    expect(buildPool(traits, { ...choice, advantages: [] }).size).toBe(5);
  });

  it("adds ticked merits once and the modifier (P2, P5)", () => {
    const pool = buildPool(traits, { ...choice, advantages: [0, 0], modifier: -2 });
    expect(pool.size).toBe(5);
    expect(pool.parts.map((part) => part.label)).toEqual(["Dexterity", "Stealth", "Bloodhound", "Modifier"]);
  });

  it("keeps at least one die (E6)", () => {
    expect(buildPool(traits, { ...choice, advantages: [], modifier: -10 }).size).toBe(1);
  });

  it("takes away the dice set on a ticked flaw (P3)", () => {
    const pool = buildPool(traits, { ...choice, advantages: [0, 1], modifier: 0 });
    expect(pool.size).toBe(6);
    expect(pool.parts.slice(2)).toEqual([
      { label: "Bloodhound", dots: 2, kind: "merit" },
      { label: "Enemy", dots: -1, kind: "flaw" },
    ]);
  });

  it("ignores a ticked merit, background or flaw with no dice effect (P4)", () => {
    expect(buildPool(traits, { ...choice, advantages: [2] })).toEqual(buildPool(traits, { ...choice, advantages: [] }));
  });

  it("adds one die for a ticked specialty (P6)", () => {
    const pool = buildPool(traits, { ...choice, advantages: [], specialty: true });
    expect(pool.size).toBe(6);
    expect(pool.parts[2]).toEqual({ label: "Crowds", dots: 1, kind: "specialty" });
  });

  it("ignores a ticked specialty that the skill does not have (P7)", () => {
    expect(buildPool(traits, { ...choice, advantages: [], skill: "brawl", specialty: true }).size).toBe(3);
    expect(buildPool(traits, { ...choice, advantages: [], skill: null, specialty: true }).size).toBe(3);
  });

  it("knows what each Blood Potency does", () => {
    const all = Array.from({ length: 11 }, (_, potency) => bloodValues(potency));
    expect(all.map(({ surge }) => surge)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
    expect(all.map(({ mend }) => mend)).toEqual([1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 5]);
    expect(all.map(({ bonus }) => bonus)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5]);
    expect(all.map(({ reroll }) => reroll)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
    expect(all.map(({ bane }) => bane)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
    expect(all.map(({ feeding }) => [feeding.bagged, feeding.less, feeding.killBelow])).toEqual([
      ["full", 0, 0], ["full", 0, 0], ["half", 0, 0], ["nothing", 0, 0], ["nothing", 1, 0], ["nothing", 1, 2],
      ["nothing", 2, 2], ["nothing", 2, 2], ["nothing", 2, 3], ["nothing", 2, 3], ["nothing", 3, 3],
    ]);
  });

  it("rolls an attribute with a Discipline, and adds the Blood Potency bonus (P8, P9)", () => {
    const vampire = { ...traits, disciplines: [{ name: "Auspex", dots: 2, powers: "" }] };
    const auspex = { ...choice, skill: null, advantages: [], other: { list: "disciplines", index: 0 } } as const;
    expect(buildPool({ ...vampire, bloodPotency: 1 }, { ...auspex, advantages: [] }).size).toBe(5);
    const pool = buildPool({ ...vampire, bloodPotency: 2 }, { ...auspex, advantages: [] });
    expect(pool.size).toBe(6);
    expect(pool.parts.map((part) => part.label)).toEqual(["Dexterity", "Auspex", "Blood Potency"]);
  });

  it("rolls the dots of a merit or background, with or without an attribute (P10, P11)", () => {
    const haven = { ...choice, skill: null, other: { list: "advantages", index: 2 } } as const;
    expect(buildPool(traits, { ...haven, advantages: [] }).size).toBe(6);
    expect(buildPool(traits, { ...haven, attribute: null, advantages: [] }).size).toBe(3);
    // Bloodhound has 1 dot. Its +2 effect does not count on top while it is the one rolled.
    expect(buildPool(traits, { ...haven, other: { list: "advantages", index: 0 }, advantages: [0] }).size).toBe(4);
  });

  it("refuses unknown merits and bad input", () => {
    expect(() => buildPool(traits, { ...choice, advantages: [7] })).toThrow("not on the sheet");
    expect(() => parsePoolChoice({ skill: "stealth" })).toThrow("Pick an attribute");
    expect(() => parsePoolChoice({ attribute: "wits", other: { list: "skills", index: 0 } })).toThrow("Unknown Discipline");
    expect(() => buildPool(traits, { ...choice, skill: null, advantages: [], other: { list: "advantages", index: 1 } })).toThrow("not on the sheet");
    expect(() => parsePoolChoice({ attribute: "wits", modifier: 11 })).toThrow("modifier");
    expect(() => parsePoolChoice({ attribute: "wits", skill: "luck" })).toThrow("Unknown skill");
  });
});
