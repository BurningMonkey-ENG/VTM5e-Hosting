import { describe, expect, it } from "vitest";

import { disciplineChoices } from "./discipline-choices";
import { parseStory, parseTraits } from "./sheet";

const choices = (clan: string, predatorType: string, names: string[] = [], extraXp = 0) =>
  disciplineChoices(
    parseTraits({ disciplines: names.map((name) => ({ name, dots: 1, powers: "" })) }),
    parseStory({ clan, predatorType, extraXp }),
  );

describe("disciplineChoices", () => {
  it("offers the clan's Disciplines, then the predator type's", () => {
    expect(choices("Brujah", "Farmer").offered).toEqual([
      { name: "Celerity", from: "Brujah", index: -1 },
      { name: "Potence", from: "Brujah", index: -1 },
      { name: "Presence", from: "Brujah", index: -1 },
      { name: "Animalism", from: "Farmer", index: -1 },
      { name: "Protean", from: "Farmer", index: -1 },
    ]);
  });

  it("lists a Discipline once when both give it", () => {
    const { offered } = choices("Brujah", "Alleycat");
    expect(offered.map((choice) => choice.from)).toEqual(["Brujah and Alleycat", "Brujah and Alleycat", "Brujah"]);
  });

  it("leaves out what the clan cannot take from the predator type", () => {
    expect(choices("Brujah", "Osiris").offered.map((choice) => choice.name)).not.toContain("Blood Sorcery");
  });

  it("finds the ones on the sheet, and keeps the rest apart", () => {
    const { offered, others } = choices("Brujah", "", ["Auspex", "potence ", "Potence", ""]);
    expect(offered.find((choice) => choice.name === "Potence")?.index).toBe(1);
    expect(others).toEqual([0, 2, 3]);
  });

  it("offers the others too with XP from earlier play", () => {
    const names = (clan: string) => choices(clan, "", [], 30).offered.map((choice) => choice.name);
    expect(names("Brujah")).toHaveLength(11);
    expect(names("Brujah")).not.toContain("Thin-Blood Alchemy");
    expect(choices("Brujah", "", [], 30).offered.at(-1)?.from).toBe("Out of clan");
    expect(names("Thin-blood")).toEqual(["Thin-Blood Alchemy"]);
    expect(names("")).toEqual([]);
  });

  it("offers nothing before a clan or predator type is picked", () => {
    expect(choices("", "")).toEqual({ offered: [], others: [] });
  });
});
