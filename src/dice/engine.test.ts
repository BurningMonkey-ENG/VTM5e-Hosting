import { describe, expect, it, test } from "vitest";

import {
  bonusOffers,
  canSpendWillpower,
  DiceRuleError,
  remorseRoll,
  rollBonusDie,
  rollPool,
  rouseCheck,
  scoreForPlayer,
  scoreRoll,
  spendWillpower,
  type D10,
  type DieKind,
  type Roll,
  type Ruleset,
} from "./engine";
import { secureD10 } from "./secure-d10";

/** A d10 that shows the given faces in order, then fails if rolled again. */
function scripted(...faces: number[]): D10 {
  const queue = [...faces];
  return () => {
    const face = queue.shift();
    if (face === undefined) throw new Error("Rolled more dice than scripted");
    return face;
  };
}

/** Builds a roll from spec notation, such as "N10 H1". Die ids follow the text order. */
function dice(notation: string, ruleset: Ruleset = "homebrew"): Roll {
  return {
    ruleset,
    willpower: [],
    dice: notation.split(" ").map((text, id) => ({
      id,
      kind: (text[0] === "H" ? "hunger" : "normal") satisfies DieKind,
      face: Number(text.slice(1)),
      bonusFrom: null,
      bonusRolled: false,
    })),
  };
}

const show = (roll: Roll) =>
  roll.dice.map((d) => (d.kind === "hunger" ? "H" : "N") + d.face).join(" ");

describe("scoring and first pair of 10s", () => {
  test.each([
    ["S1", "N6 N9", 2, true, "none", false],
    ["S2", "N2 N5", 0, false, "none", false],
    ["S3", "N7 N8 N1 N1", 0, false, "none", false],
    ["S4", "N7 N8 N1 N1 N1", -1, false, "none", true],
    ["S5", "N7 H1", 0, false, "none", false],
    ["S6", "N1", -1, false, "none", true],
    ["S7", "N10 N10 N1", 3, true, "clean", false],
    ["T1", "N10", 1, true, "none", false],
    ["T2", "N10 N10", 4, true, "clean", false],
    ["T3", "N10 H10", 4, true, "messy", false],
    ["T4", "H10 H10", 4, true, "messy", false],
    ["T5", "N10 N10 H10", 5, true, "clean", false],
    ["T6", "N10 N10 H10 H10", 8, true, "clean", false],
    ["T7", "N10 H10 H10", 5, true, "messy", false],
    ["T8", "N10 N10 N1 N1 N1 N1 N1", -1, false, "clean", true],
  ])("%s: %s", (_id, notation, net, success, crit, bestial) => {
    expect(scoreRoll(dice(notation))).toEqual({
      net,
      success,
      margin: null,
      crit,
      bestial,
    });
  });
});

describe("bonus dice", () => {
  /** Rolls each bonus die from the most recent 10 that still offers one. */
  function withBonus(notation: string, ...faces: number[]): Roll {
    return faces.reduce((roll, face) => {
      const offer = bonusOffers(roll).at(-1);
      if (!offer) throw new Error("No bonus die on offer");
      return rollBonusDie(roll, offer.id, scripted(face));
    }, dice(notation));
  }

  it("B1: a bonus die is optional", () => {
    const roll = dice("N10 N7");
    expect(bonusOffers(roll).map((d) => d.id)).toEqual([0]);
    expect(scoreRoll(roll).net).toBe(2);
  });

  it("B2: a bonus success counts", () => {
    const roll = withBonus("N10", 8);
    expect(scoreRoll(roll)).toMatchObject({ net: 2, success: true });
    expect(bonusOffers(roll)).toEqual([]);
  });

  it("B3: a bonus skull subtracts", () => {
    expect(scoreRoll(withBonus("N10", 1))).toMatchObject({
      net: 0,
      success: false,
      bestial: false,
    });
  });

  it("B4: a hunger 10 gives a hunger bonus die", () => {
    const roll = withBonus("H10", 4);
    expect(show(roll)).toBe("H10 H4");
    expect(scoreRoll(roll).net).toBe(1);
  });

  it("B5: a bonus 10 pairs with the first 10 and offers another die", () => {
    const roll = withBonus("N10", 10);
    expect(scoreRoll(roll)).toMatchObject({ net: 4, crit: "clean" });
    expect(bonusOffers(roll).map((d) => d.id)).toEqual([1]);
  });

  it("B6: the chain continues, then a skull subtracts", () => {
    const roll = withBonus("N10", 10, 10, 1);
    expect(scoreRoll(roll)).toMatchObject({ net: 4, crit: "clean" });
    expect(roll.dice.map((d) => d.bonusFrom)).toEqual([null, 0, 1, 2]);
  });

  it("B7: two 10s make two separate offers", () => {
    const start = dice("N10 N10 N1");
    expect(bonusOffers(start).map((d) => d.id)).toEqual([0, 1]);
    const roll = rollBonusDie(start, 0, scripted(6));
    expect(bonusOffers(roll).map((d) => d.id)).toEqual([1]);
    expect(scoreRoll(roll)).toMatchObject({ net: 4, crit: "clean" });
  });

  it("B8: a messy crit becomes clean when the final dice hold two normal 10s", () => {
    const start = dice("N10 H10");
    expect(scoreRoll(start).crit).toBe("messy");
    const roll = rollBonusDie(start, 0, scripted(10));
    expect(scoreRoll(roll)).toMatchObject({ net: 5, crit: "clean" });
  });

  it("refuses a bonus die that is not on offer", () => {
    const roll = withBonus("N10 N7", 8);
    expect(() => rollBonusDie(roll, 0, scripted(5))).toThrow(DiceRuleError);
    expect(() => rollBonusDie(roll, 1, scripted(5))).toThrow(DiceRuleError);
  });
});

describe("Willpower rerolls", () => {
  it("W1: original and bonus dice reroll together", () => {
    const start = rollBonusDie(dice("N10 N2 N2 H7"), 0, scripted(3));
    expect(scoreRoll(start).net).toBe(2);
    const roll = spendWillpower(start, [1, 2, 4], scripted(6, 7, 1));
    expect(show(roll)).toBe("N10 N6 N7 H7 N1");
    expect(scoreRoll(roll).net).toBe(3);
    expect(roll.willpower).toEqual([
      [
        { dieId: 1, from: 2, to: 6 },
        { dieId: 2, from: 2, to: 7 },
        { dieId: 4, from: 3, to: 1 },
      ],
    ]);
  });

  it("W2: a rerolled skull still subtracts 1", () => {
    const roll = spendWillpower(dice("N7 N1"), [1], scripted(4));
    expect(scoreRoll(roll).net).toBe(0);
  });

  it("W3: the new face stands even if worse", () => {
    const roll = spendWillpower(dice("N7 N3"), [1], scripted(1));
    expect(scoreRoll(roll).net).toBe(0);
  });

  it("W4: a rerolled 10 makes a clean crit and offers a bonus die", () => {
    const start = rollBonusDie(dice("N10 N4"), 0, scripted(2));
    const roll = spendWillpower(start, [1], scripted(10));
    expect(scoreRoll(roll)).toMatchObject({ net: 4, crit: "clean" });
    expect(bonusOffers(roll).map((d) => d.id)).toEqual([1]);
  });

  it("W8: the new face of a rerolled skull also counts", () => {
    const roll = spendWillpower(dice("N7 N1"), [1], scripted(8));
    expect(scoreRoll(roll).net).toBe(1);
  });

  it("W9: a skull rerolled into another skull subtracts 2", () => {
    const roll = spendWillpower(dice("N7 N1"), [1], scripted(1));
    expect(scoreRoll(roll)).toMatchObject({ net: -1, bestial: true });
  });

  it.each([
    ["W5: a hunger die", dice("N7 H2"), [1]],
    ["W6: a hunger bonus die", rollBonusDie(dice("H10"), 0, scripted(3)), [1]],
    ["W7: more than 3 dice", dice("N2 N3 N4 N5"), [0, 1, 2, 3]],
    ["no dice", dice("N2"), []],
    ["the same die twice", dice("N2 N3"), [0, 0]],
    ["a die outside the roll", dice("N2"), [9]],
  ])("refuses %s", (_name, roll, ids) => {
    const before = structuredClone(roll);
    expect(() => spendWillpower(roll, ids, scripted(9, 9, 9, 9))).toThrow(
      DiceRuleError,
    );
    expect(roll).toEqual(before);
  });
});

describe("difficulty", () => {
  const net4 = dice("N10 N10");
  const passedBy2 = { net: 4, success: true, margin: 2 };

  it("D1: no difficulty shows the net score only", () => {
    expect(scoreRoll(net4)).toMatchObject({ net: 4, margin: null });
    expect(scoreForPlayer(net4)).toEqual(scoreRoll(net4));
  });

  it("D2: a visible difficulty shows the margin to both", () => {
    const difficulty = { value: 2, hidden: false };
    expect(scoreRoll(net4, difficulty)).toMatchObject(passedBy2);
    expect(scoreForPlayer(net4, difficulty)).toMatchObject(passedBy2);
  });

  it("D3: missing the difficulty is not bestial", () => {
    const score = scoreForPlayer(dice("N7"), { value: 3, hidden: false });
    expect(score).toMatchObject({ success: false, margin: -2, bestial: false });
  });

  it("D4: a hidden difficulty is seen only by the Storyteller", () => {
    const difficulty = { value: 2, hidden: true };
    expect(scoreRoll(net4, difficulty)).toMatchObject(passedBy2);
    expect(scoreForPlayer(net4, difficulty)).toEqual({
      net: 4,
      success: null,
      margin: null,
      crit: "clean",
      bestial: false,
    });
  });

  it("D5: a difficulty can be set after the roll", () => {
    expect(scoreRoll(net4).margin).toBeNull();
    expect(scoreRoll(net4, { value: 2, hidden: false })).toMatchObject(
      passedBy2,
    );
  });

  it.each([0, -1, 1.5])("refuses a difficulty of %s", (value) => {
    expect(() => scoreRoll(net4, { value, hidden: false })).toThrow(
      DiceRuleError,
    );
  });
});

describe("default V5", () => {
  test.each([
    ["V1", "N10", null, 1, true, "none", false],
    ["V2", "N7 N8 N1", null, 2, true, "none", false],
    ["V3", "N3 H1", null, 0, false, "none", true],
    ["V4", "N7 H1", 3, 1, false, "none", true],
    ["V5", "N7 N8 H1", 1, 2, true, "none", false],
    ["V6", "N10 N10 H10", null, 5, true, "messy", false],
  ])("%s: %s", (_id, notation, value, net, success, crit, bestial) => {
    const roll = dice(notation, "default");
    const difficulty = value === null ? null : { value, hidden: false };
    expect(scoreRoll(roll, difficulty)).toMatchObject({
      net,
      success,
      crit,
      bestial,
    });
    expect(bonusOffers(roll)).toEqual([]);
  });

  it("V7: a normal 1 subtracts nothing before or after Willpower", () => {
    const start = dice("N7 N1", "default");
    expect(scoreRoll(start).net).toBe(1);
    expect(scoreRoll(spendWillpower(start, [1], scripted(8))).net).toBe(2);
  });
});

describe("edge cases", () => {
  it("E1: homebrew allows more than one Willpower per roll", () => {
    const start = dice("N2 N2 N2 N2 N2");
    const first = spendWillpower(start, [0, 1, 2], scripted(6, 7, 3));
    expect(canSpendWillpower(first)).toBe(true);
    const second = spendWillpower(first, [3, 4], scripted(8, 9));
    expect(show(second)).toBe("N6 N7 N3 N8 N9");
    expect(second.willpower.map((spend) => spend.length)).toEqual([3, 2]);
    expect(canSpendWillpower(second)).toBe(true);
  });

  it("E1: default V5 allows one Willpower per roll", () => {
    const start = dice("N2 N3", "default");
    expect(canSpendWillpower(start)).toBe(true);
    const roll = spendWillpower(start, [0], scripted(4));
    expect(canSpendWillpower(roll)).toBe(false);
    expect(() => spendWillpower(roll, [1], scripted(9))).toThrow(DiceRuleError);
  });

  it("E8: a die can be rerolled again, and each skull on the way still costs 1", () => {
    const first = spendWillpower(dice("N7 N1"), [1], scripted(1));
    const second = spendWillpower(first, [1], scripted(8));
    expect(show(second)).toBe("N7 N8");
    expect(scoreRoll(second).net).toBe(0);
  });

  it("cannot spend Willpower without a normal die", () => {
    expect(canSpendWillpower(dice("H2 H3"))).toBe(false);
  });

  it("E2: a bonus die stays when its 10 is rerolled", () => {
    const start = rollBonusDie(dice("N10"), 0, scripted(8));
    const roll = spendWillpower(start, [0], scripted(3));
    expect(show(roll)).toBe("N3 N8");
    expect(scoreRoll(roll).net).toBe(1);
  });

  it("E2: a 10 rerolled into another 10 makes a new offer", () => {
    const start = rollBonusDie(dice("N10"), 0, scripted(8));
    const roll = spendWillpower(start, [0], scripted(10));
    expect(bonusOffers(roll).map((d) => d.id)).toEqual([0]);
  });

  it("E3: an unrolled bonus die survives Willpower unless its 10 is rerolled", () => {
    const start = dice("N10 N10 N2");
    const kept = spendWillpower(start, [2], scripted(3));
    expect(bonusOffers(kept).map((d) => d.id)).toEqual([0, 1]);
    const lost = spendWillpower(start, [0], scripted(3));
    expect(bonusOffers(lost).map((d) => d.id)).toEqual([1]);
  });

  it("E4: hunger dice replace normal dice, up to the whole pool", () => {
    const roll = (pool: number, hunger: number) =>
      rollPool({ pool, hunger, ruleset: "homebrew" }, () => 5);
    expect(show(roll(3, 4))).toBe("H5 H5 H5");
    expect(show(roll(4, 1))).toBe("H5 N5 N5 N5");
  });

  it("E5: meeting the difficulty passes", () => {
    const score = scoreRoll(dice("N7 N8"), { value: 2, hidden: false });
    expect(score).toMatchObject({ success: true, margin: 0 });
  });

  it.each([0, -2])("E6: a pool of %s rolls one die", (pool) => {
    const roll = rollPool(
      { pool, hunger: 0, ruleset: "homebrew" },
      scripted(7),
    );
    expect(show(roll)).toBe("N7");
  });

  it("E7: a bestial flag caused by a hidden difficulty is hidden from the player", () => {
    const roll = dice("N7 H1", "default");
    const difficulty = { value: 3, hidden: true };
    expect(scoreRoll(roll, difficulty).bestial).toBe(true);
    expect(scoreForPlayer(roll, difficulty).bestial).toBe(false);
    expect(
      scoreForPlayer(roll, { ...difficulty, hidden: false }).bestial,
    ).toBe(true);
  });
});

describe("Rouse checks", () => {
  test.each([
    { id: "R1", face: 1, hungrier: true },
    { id: "R2", face: 5, hungrier: true },
    { id: "R3", face: 6, hungrier: false },
    { id: "R4", face: 10, hungrier: false },
  ])("$id: $face", ({ face, hungrier }) => {
    expect(rouseCheck(scripted(face))).toEqual({ face, hungrier });
  });
});

describe("Remorse rolls", () => {
  test.each([
    { id: "M1", empty: 2, faces: [2, 6], keeps: true },
    { id: "M2", empty: 2, faces: [5, 5], keeps: false },
    { id: "M3", empty: 0, faces: [7], keeps: true },
    { id: "M4", empty: 3, faces: [1, 1, 8], keeps: true },
  ])("$id: $faces", ({ empty, faces, keeps }) => {
    expect(remorseRoll(empty, scripted(...faces))).toEqual({ faces, keeps });
  });
});

describe("input checks", () => {
  it.each([
    { pool: 2.5, hunger: 0 },
    { pool: 3, hunger: -1 },
    { pool: 3, hunger: 6 },
  ])("refuses %o", (input) => {
    expect(() =>
      rollPool({ ...input, ruleset: "homebrew" }, () => 5),
    ).toThrow(DiceRuleError);
  });

  it("rejects a face that is not on a d10", () => {
    expect(() =>
      rollPool({ pool: 1, hunger: 0, ruleset: "homebrew" }, () => 11),
    ).toThrow(RangeError);
  });

  it("secureD10 shows every face from 1 to 10 and nothing else", () => {
    const faces = new Set(Array.from({ length: 2000 }, secureD10));
    expect([...faces].sort((a, b) => a - b)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
  });
});
