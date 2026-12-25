import { describe, expect, it } from "vitest";

import { advantageGroups, readAdvantage, writeAdvantage } from "./advantage-list";
import { fitsDots, keepFitting, powersOf, readPowers, writePowers } from "./discipline-powers";
import { DISCIPLINES } from "./origins";

const names = (kind: "merit" | "background" | "flaw", clan = "") =>
  advantageGroups(kind, clan).flatMap((group) => group.options.map((option) => option.name));

describe("merits, backgrounds and flaws", () => {
  it("lists each name once, with dots that fit the sheet", () => {
    for (const clan of ["", "Caitiff", "Thin-blood"]) {
      for (const kind of ["merit", "background", "flaw"] as const) {
        expect(new Set(names(kind, clan)).size).toBe(names(kind, clan).length);
        for (const { min, max } of advantageGroups(kind, clan).flatMap((group) => group.options)) {
          expect(min >= 1 && min <= max && max <= 5).toBe(true);
        }
      }
    }
  });

  it("offers Caitiff and Thin-blood entries only to them", () => {
    expect(names("merit", "Brujah")).not.toContain("Day Drinker");
    expect(names("merit", "Thin-blood")).toContain("Day Drinker");
    expect(names("merit", "Caitiff")).toContain("Mockingbird");
  });

  it("reads a listed name with the player's detail, and leaves homebrew alone", () => {
    expect(readAdvantage("background", "", "Contacts")).toMatchObject({ option: { min: 1, max: 3 }, detail: "" });
    const name = writeAdvantage("Contacts", "a (retired) journalist");
    expect(readAdvantage("background", "", name)?.detail).toBe("a (retired) journalist");
    expect(readAdvantage("merit", "", "Night Owl")).toBeUndefined();
    expect(readAdvantage("merit", "", "")).toBeUndefined();
  });
});

describe("Discipline powers", () => {
  const potence = (...picked: string[]) => powersOf("Potence").filter((power) => picked.includes(power.name));

  it("has powers of every level for every Discipline", () => {
    for (const name of DISCIPLINES) {
      expect([...new Set(powersOf(name).map((power) => power.level))]).toEqual([1, 2, 3, 4, 5]);
      expect(new Set(powersOf(name).map((power) => power.name)).size).toBe(powersOf(name).length);
    }
    expect(powersOf("Homebrew")).toEqual([]);
  });

  it("keeps text that is not a listed power", () => {
    const { picked, other } = readPowers("potence", "Lethal Body\nMy own power\nProwess");
    expect(picked.map((power) => power.name)).toEqual(["Lethal Body", "Prowess"]);
    expect(writePowers(picked, other)).toBe("Lethal Body\nProwess\nMy own power");
    expect(readPowers("Potence", "")).toEqual({ picked: [], other: "" });
  });

  it("allows one power for each dot, of that level or lower", () => {
    expect(fitsDots(potence("Lethal Body", "Soaring Leap"), 2)).toBe(true);
    expect(fitsDots(potence("Lethal Body", "Prowess"), 2)).toBe(true);
    expect(fitsDots(potence("Prowess", "Relentless Grasp"), 2)).toBe(false);
    expect(fitsDots(potence("Lethal Body", "Soaring Leap", "Prowess"), 2)).toBe(false);
  });

  it("drops the highest powers when dots go down", () => {
    expect(keepFitting(potence("Lethal Body", "Prowess", "Wrecker"), 2)).toEqual(potence("Lethal Body", "Prowess"));
    expect(keepFitting(potence("Prowess"), 1)).toEqual([]);
  });
});
