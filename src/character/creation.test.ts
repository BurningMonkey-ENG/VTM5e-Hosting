import { describe, expect, it } from "vitest";

import { highestDots } from "./creation";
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
