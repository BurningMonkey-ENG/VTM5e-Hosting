import {
  bonusOffers,
  DiceRuleError,
  rollBonusDie,
  rollPool,
  spendWillpower,
  type D10,
  type Die,
  type Roll,
  type Ruleset,
} from "../dice/engine";

/** Largest pool one request may roll. A server limit, not a dice rule. */
export const MAX_POOL = 30;

/** Largest roll accepted back, leaving room for long chains of bonus dice. */
const MAX_DICE = 200;

export type RollRequest =
  | { action: "roll"; pool: number; hunger: number; ruleset: Ruleset }
  | { action: "bonus"; roll: Roll; dieId: number }
  | { action: "all-bonus"; roll: Roll }
  | { action: "willpower"; roll: Roll; dieIds: number[] };

/** A request body that does not have the shape of a RollRequest. */
export class BadRequestError extends Error {
  override name = "BadRequestError";
}

/**
 * Applies one request from the browser. The body is untrusted, so every field is checked.
 * The browser holds the roll between steps until rolls are saved in a database, so a
 * roll sent back here is well formed but not proof that the server rolled it.
 */
export function applyRollRequest(body: unknown, d10: D10): Roll {
  const input = asRecord(body);
  switch (input.action) {
    case "roll": {
      const pool = asInteger(input.pool);
      if (pool > MAX_POOL) {
        throw new DiceRuleError(`Roll at most ${MAX_POOL} dice at once`);
      }
      const hunger = asInteger(input.hunger);
      return rollPool({ pool, hunger, ruleset: asRuleset(input.ruleset) }, d10);
    }
    case "bonus":
      return rollBonusDie(asRoll(input.roll), asInteger(input.dieId), d10);
    case "all-bonus":
      return rollAllBonusDice(asRoll(input.roll), d10);
    case "willpower":
      return spendWillpower(
        asRoll(input.roll),
        asArray(input.dieIds).map((id) => asInteger(id)),
        d10,
      );
    default:
      throw new BadRequestError("Unknown action");
  }
}

/** Rolls each bonus die on offer once. A new 10 offers another die, which is left to the player. */
export function rollAllBonusDice(roll: Roll, d10: D10): Roll {
  const offers = bonusOffers(roll);
  if (offers.length === 0) throw new DiceRuleError("This roll offers no bonus dice");
  return offers.reduce((current, die) => rollBonusDie(current, die.id, d10), roll);
}

function asRoll(value: unknown): Roll {
  const roll = asRecord(value);
  const dice = asArray(roll.dice);
  if (dice.length === 0) throw new BadRequestError("A roll needs dice");
  return {
    ruleset: asRuleset(roll.ruleset),
    dice: dice.map(asDie),
    willpower: asArray(roll.willpower).map((spend) =>
      asArray(spend).map((entry) => {
        const reroll = asRecord(entry);
        return {
          dieId: asInteger(reroll.dieId, 0, dice.length - 1),
          from: asInteger(reroll.from, 1, 10),
          to: asInteger(reroll.to, 1, 10),
        };
      }),
    ),
  };
}

function asDie(value: unknown, index: number): Die {
  const die = asRecord(value);
  if (die.kind !== "normal" && die.kind !== "hunger") {
    throw new BadRequestError("Unknown die kind");
  }
  if (typeof die.bonusRolled !== "boolean") {
    throw new BadRequestError("bonusRolled must be true or false");
  }
  return {
    id: asInteger(die.id, index, index), // The engine numbers dice in order.
    kind: die.kind,
    face: asInteger(die.face, 1, 10),
    bonusFrom:
      die.bonusFrom === null ? null : asInteger(die.bonusFrom, 0, index - 1),
    bonusRolled: die.bonusRolled,
  };
}

function asRuleset(value: unknown): Ruleset {
  if (value !== "homebrew" && value !== "default") {
    throw new BadRequestError("Unknown ruleset");
  }
  return value;
}

function asInteger(value: unknown, min = -Infinity, max = Infinity): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  ) {
    throw new BadRequestError("Expected a whole number in range");
  }
  return value;
}

function asArray(value: unknown): unknown[] {
  if (!Array.isArray(value) || value.length > MAX_DICE) {
    throw new BadRequestError("Expected a list");
  }
  return value;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new BadRequestError("Expected an object");
  }
  return value as Record<string, unknown>;
}
