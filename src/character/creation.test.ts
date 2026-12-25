import { describe, expect, it } from "vitest";

import { highestDots, ratingsLeft } from "./creation";
import { parseStory, parseTraits, type Skill, type Story, type Traits } from "./sheet";

const skills = (dots: Partial<Record<Skill, number>>) =>
  parseTraits({ skills: Object.fromEntries(Object.entries(dots).map(([name, value]) => [name, { dots: value }])) });
const skillLimit = (traits: Traits, name: Skill, story: Partial<Story>) =>
  highestDots(traits, parseStory(story), traits.skills[name].dots, 5, (dots) => ({
    ...traits,
    skills: { ...traits.skills, [name]: { ...traits.skills[name], dots } },
  }));
const attributeLimit = (traits: Traits, story: Partial<Story> = {}) =>
  highestDots(traits, parseStory(story), traits.attributes.wits, 5, (wits) => ({
    ...traits,
    attributes: { ...traits.attributes, wits },
  }));

describe("highestDots", () => {
  it("stops a skill at the highest rating of the chosen build", () => {
    const none = skills({});
    expect(skillLimit(none, "brawl", { skillBuild: "jack" })).toBe(3);
    expect(skillLimit(none, "brawl", { skillBuild: "balanced" })).toBe(3);
    expect(skillLimit(none, "brawl", { skillBuild: "specialist" })).toBe(4);
  });

  it("stops lower once the higher ratings are taken", () => {
    expect(skillLimit(skills({ melee: 3 }), "brawl", { skillBuild: "jack" })).toBe(2);
    expect(skillLimit(skills({ melee: 4 }), "brawl", { skillBuild: "specialist" })).toBe(3);
  });

  it("stops attributes at the free spread", () => {
    expect(attributeLimit(parseTraits({}))).toBe(4);
    expect(attributeLimit(parseTraits({ attributes: { strength: 4 } }))).toBe(3);
    expect(attributeLimit(parseTraits({ attributes: { strength: 4, dexterity: 3, stamina: 3, charisma: 3 } }))).toBe(2);
  });

  it("lets starting XP go past the free dots", () => {
    const traits = parseTraits({ attributes: { strength: 4, dexterity: 3, stamina: 3, charisma: 3 } });
    expect(attributeLimit(traits, { generation: "13th", age: "neonate" })).toBe(3);
  });

  it("still allows free dots on a sheet that is over somewhere else", () => {
    const traits = parseTraits({ attributes: { strength: 5 } });
    expect(skillLimit(traits, "brawl", { skillBuild: "jack" })).toBe(3);
    expect(attributeLimit(traits)).toBe(3);
  });

  it("never goes below the rating a trait already has", () => {
    expect(skillLimit(skills({ brawl: 5 }), "brawl", { skillBuild: "jack" })).toBe(5);
  });

  it("keeps a Farmer below Blood Potency 3", () => {
    const traits = parseTraits({ bloodPotency: 2 });
    const limit = (predatorType: string) =>
      highestDots(traits, parseStory({ generation: "10th", age: "ancilla", predatorType }), 2, 10, (bloodPotency) => ({ ...traits, bloodPotency }));
    expect(limit("Siren")).toBe(3);
    expect(limit("Farmer")).toBe(2);
  });
});

describe("ratingsLeft", () => {
  const left = (traits: Traits, area: "Attributes" | "Skills", story: Partial<Story> = {}) =>
    Object.fromEntries(ratingsLeft(traits, parseStory(story), area).map((entry) => [entry.level, entry.left]));

  it("counts the open attribute ratings", () => {
    expect(left(parseTraits({}), "Attributes")).toEqual({ 4: 1, 3: 3, 2: 4 });
    expect(left(parseTraits({ attributes: { strength: 4, wits: 3, resolve: 2 } }), "Attributes")).toEqual({ 4: 0, 3: 2, 2: 3 });
  });

  it("counts the open skill ratings of the chosen build", () => {
    expect(left(skills({}), "Skills")).toEqual({});
    expect(left(skills({ brawl: 4, melee: 1 }), "Skills", { skillBuild: "specialist" })).toEqual({ 4: 0, 3: 3, 2: 3, 1: 2 });
    expect(left(skills({ brawl: 3, melee: 2 }), "Skills", { skillBuild: "jack" })).toEqual({ 3: 0, 2: 7, 1: 10 });
  });

  it("takes a higher rating when its own level is full", () => {
    const traits = parseTraits({ attributes: { strength: 3, dexterity: 3, stamina: 3, charisma: 3 } });
    expect(left(traits, "Attributes")).toEqual({ 4: 0, 3: 0, 2: 4 });
  });

  it("takes a lower rating for a trait raised with XP", () => {
    expect(left(parseTraits({ attributes: { strength: 5, dexterity: 4 } }), "Attributes")).toEqual({ 4: 0, 3: 2, 2: 4 });
  });
});
