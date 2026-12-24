import { describe, expect, it, test } from "vitest";

import { DiceRuleError, scoreForPlayer, type D10, type Roll } from "../dice/engine";
import { applyRollRequest, BadRequestError, MAX_POOL } from "./request";
import { countFaces, faceSymbol, totalSkulls } from "./symbols";

const always = (face: number): D10 => () => face;

const start = applyRollRequest(
  { action: "roll", pool: 3, hunger: 1, ruleset: "homebrew" },
  always(10),
);

describe("roll requests", () => {
  it("rolls a pool with its hunger dice", () => {
    expect(start.dice.map((d) => d.kind)).toEqual([
      "hunger",
      "normal",
      "normal",
    ]);
  });

  it("carries a roll through bonus dice and Willpower as JSON", () => {
    const send = (roll: Roll) => JSON.parse(JSON.stringify(roll)) as unknown;
    const bonus = applyRollRequest(
      { action: "bonus", roll: send(start), dieId: 0 },
      always(4),
    );
    expect(bonus.dice[3]).toMatchObject({ kind: "hunger", bonusFrom: 0 });
    const rerolled = applyRollRequest(
      { action: "willpower", roll: send(bonus), dieIds: [1] },
      always(7),
    );
    const again = applyRollRequest(
      { action: "willpower", roll: send(rerolled), dieIds: [2] },
      always(8),
    );
    expect(again.willpower).toEqual([
      [{ dieId: 1, from: 10, to: 7 }],
      [{ dieId: 2, from: 10, to: 8 }],
    ]);
  });

  it("rolls every bonus die on offer once and leaves new 10s to the player", () => {
    const rolled = applyRollRequest({ action: "all-bonus", roll: start }, always(10));
    expect(rolled.dice.slice(3).map((d) => [d.kind, d.bonusFrom, d.bonusRolled])).toEqual([
      ["hunger", 0, false],
      ["normal", 1, false],
      ["normal", 2, false],
    ]);
    expect(rolled.dice.slice(0, 3).every((d) => d.bonusRolled)).toBe(true);
  });

  it.each(["homebrew", "default"] as const)(
    "refuses to roll all bonus dice when %s offers none",
    (ruleset) => {
      const face = ruleset === "homebrew" ? 7 : 10;
      const roll = applyRollRequest(
        { action: "roll", pool: 3, hunger: 1, ruleset },
        always(face),
      );
      expect(() => applyRollRequest({ action: "all-bonus", roll }, always(5))).toThrow(
        DiceRuleError,
      );
    },
  );

  it("refuses a pool above the server limit", () => {
    expect(() =>
      applyRollRequest(
        { action: "roll", pool: MAX_POOL + 1, hunger: 0, ruleset: "homebrew" },
        always(5),
      ),
    ).toThrow(DiceRuleError);
  });

  const withDie = (change: object) => ({
    action: "bonus",
    dieId: 0,
    roll: { ...start, dice: [{ ...start.dice[0], ...change }] },
  });

  it.each([
    ["no body", null],
    ["an unknown action", { action: "cheat" }],
    ["a text pool", { action: "roll", pool: "5", hunger: 0, ruleset: "homebrew" }],
    ["an unknown ruleset", { action: "roll", pool: 5, hunger: 0, ruleset: "v20" }],
    ["a missing roll", { action: "bonus", dieId: 0 }],
    ["a roll without dice", { action: "bonus", dieId: 0, roll: { ...start, dice: [] } }],
    ["a face that is not on a d10", withDie({ face: 11 })],
    ["an unknown die kind", withDie({ kind: "gold" })],
    ["a die id out of order", withDie({ id: 7 })],
    ["dice that are not a list", { action: "willpower", roll: start, dieIds: 1 }],
  ])("refuses %s", (_name, body) => {
    expect(() => applyRollRequest(body, always(5))).toThrow(BadRequestError);
  });
});

describe("die faces", () => {
  test.each([
    [1, "skull", "skull"],
    [2, "blank", "blank"],
    [5, "blank", "blank"],
    [6, "ankh", "ankh"],
    [9, "ankh", "ankh"],
    [10, "crit", "fanged-crit"],
  ])("a %i shows %s on a normal die and %s on a hunger die", (face, n, h) => {
    expect(faceSymbol({ kind: "normal", face }, "homebrew")).toBe(n);
    expect(faceSymbol({ kind: "hunger", face }, "homebrew")).toBe(h);
  });

  it("shows a normal 1 as blank in default V5, but keeps the hunger skull", () => {
    expect(faceSymbol({ kind: "normal", face: 1 }, "default")).toBe("blank");
    expect(faceSymbol({ kind: "hunger", face: 1 }, "default")).toBe("skull");
  });

  it.each([
    ["homebrew", { successes: 2, fails: 1, skulls: 2, crits: 2 }],
    ["default", { successes: 2, fails: 2, skulls: 1, crits: 2 }],
  ] as const)("counts each die once in %s", (ruleset, expected) => {
    const faces = [10, 1, 7, 10, 6, 3, 1];
    const dice = faces.map((face, id) => ({
      id,
      kind: id < 2 ? ("hunger" as const) : ("normal" as const),
      face,
      bonusFrom: null,
      bonusRolled: false,
    }));
    expect(countFaces({ dice, ruleset })).toEqual(expected);
  });
});

describe("total skulls", () => {
  const die = (id: number, face: number) =>
    ({ id, kind: "normal", face, bonusFrom: null, bonusRolled: false }) as const;

  it("matches the dice until a skull is rerolled", () => {
    const dice = [die(0, 1), die(1, 8)];
    expect(totalSkulls({ ruleset: "homebrew", dice, willpower: [] })).toBe(1);
    expect(totalSkulls({ ruleset: "homebrew", dice, willpower: [[{ dieId: 1, from: 3, to: 8 }]] })).toBe(1);
  });

  it("adds every rerolled skull, also when one die showed two (W9)", () => {
    const dice = [die(0, 7), die(1, 1)];
    const willpower = [[{ dieId: 0, from: 1, to: 1 }], [{ dieId: 0, from: 1, to: 7 }]];
    const roll: Roll = { ruleset: "homebrew", dice, willpower };
    expect(totalSkulls(roll)).toBe(3);
    expect(scoreForPlayer(roll, null).net).toBe(1 - totalSkulls(roll));
  });

  it("counts none on normal dice in default V5", () => {
    const willpower = [[{ dieId: 0, from: 1, to: 7 }]];
    expect(totalSkulls({ ruleset: "default", dice: [die(0, 7)], willpower })).toBe(0);
  });
});
