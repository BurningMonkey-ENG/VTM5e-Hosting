import { describe, expect, it } from "vitest";

import { cleanBoxes, clearStains, heal, healProblem } from "./healing";
import { parseTrackers, parseTraits } from "./sheet";

const traits = parseTraits({ attributes: { stamina: 5 }, bloodPotency: 2 });
const trackers = (superficial: number, hunger = 1) =>
  parseTrackers({ health: { superficial, aggravated: 2 }, willpower: { superficial: 1 }, hunger }, traits);

describe("healing", () => {
  it("clears superficial damage by Blood Potency, and nothing else", () => {
    expect(heal(trackers(3), traits, false)).toEqual(trackers(1));
    expect(heal(trackers(1), traits, false)).toEqual(trackers(0));
  });

  it("heals even when the Rouse check raises Hunger", () => {
    expect(heal(trackers(3), traits, true)).toEqual(trackers(1, 2));
  });

  it("needs damage to heal, and Hunger below 5", () => {
    expect(healProblem(trackers(1, 4))).toBeNull();
    expect(healProblem(trackers(0))).toMatch("no superficial");
    expect(healProblem(trackers(1, 5))).toMatch("Hunger 5");
  });
});

describe("stains", () => {
  const stained = parseTrackers({ humanity: 7, stains: 2 }, traits);

  it("leaves the empty boxes without a stain for Remorse", () => {
    expect(cleanBoxes(stained)).toBe(1);
  });

  it("clears stains, and takes 1 Humanity unless Remorse kept it", () => {
    expect(clearStains(stained, true)).toMatchObject({ humanity: 7, stains: 0 });
    expect(clearStains(stained, false)).toMatchObject({ humanity: 6, stains: 0 });
    expect(clearStains(parseTrackers({ humanity: 0, stains: 1 }, traits), false).humanity).toBe(0);
  });
});
