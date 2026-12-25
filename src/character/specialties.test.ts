import { describe, expect, it } from "vitest";

import { parseTraits, type Skill } from "./sheet";
import { specialtyPlaces } from "./specialties";

const skills = (specialties: Partial<Record<Skill, string>>) =>
  parseTraits({ skills: Object.fromEntries(Object.entries(specialties).map(([name, text]) => [name, { dots: 1, specialties: text }])) });
const places = (specialties: Partial<Record<Skill, string>>, predatorType = "", picked: Skill | null = null) =>
  specialtyPlaces(skills(specialties), { predatorType }, picked);

describe("specialtyPlaces", () => {
  it("offers only the skills that give a specialty, once they have a dot", () => {
    expect(places({ academics: "", brawl: "", science: "" }).shown).toEqual(["academics", "science"]);
    expect(specialtyPlaces(parseTraits({}), { predatorType: "Farmer" }, null).shown).toEqual([]);
  });

  it("offers the predator type's skills until one holds the specialty", () => {
    expect(places({ animalKen: "", survival: "", brawl: "" }, "Farmer").shown).toEqual(["survival", "animalKen"]);
    expect(places({ animalKen: "Cattle", survival: "" }, "Farmer").shown).toEqual(["animalKen"]);
  });

  it("adds one free pick in any skill", () => {
    expect(places({ brawl: "", drive: "" }, "", "brawl")).toEqual({ offered: [], free: "brawl", shown: ["brawl"] });
    expect(places({ brawl: "Knives", drive: "" }).free).toBe("brawl");
  });

  it("lets the free pick go to the predator type's other skill", () => {
    expect(places({ animalKen: "Cattle", survival: "" }, "Farmer", "survival")).toMatchObject({ offered: ["animalKen"], free: "survival" });
    expect(places({ animalKen: "Cattle", survival: "Forests" }, "Farmer", "survival")).toMatchObject({ offered: ["animalKen"], free: "survival" });
  });

  it("keeps showing specialties that were written before", () => {
    expect(places({ brawl: "Knives", drive: "Chases" }).shown).toEqual(["brawl", "drive"]);
  });
});
