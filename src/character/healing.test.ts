import { describe, expect, it } from "vitest";

import { heal, healProblem } from "./healing";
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
