/**
 * Dice engine for the homebrew and default V5 rules.
 * Case ids in comments (S1, B8, E1...) refer to docs/dice-rules.md.
 * Pure module: every function returns a new roll and never mutates its input.
 */

export type Ruleset = "homebrew" | "default";
export type DieKind = "normal" | "hunger";
export type Crit = "none" | "clean" | "messy";

/** Returns one d10 face, 1 to 10. */
export type D10 = () => number;

export interface Die {
  readonly id: number;
  readonly kind: DieKind;
  readonly face: number;
  /** Id of the 10 that offered this die, or null for a die from the pool. */
  readonly bonusFrom: number | null;
  /** True once the bonus die offered by the current face has been rolled. */
  readonly bonusRolled: boolean;
}

export interface Reroll {
  readonly dieId: number;
  readonly from: number;
  readonly to: number;
}

export interface Roll {
  readonly ruleset: Ruleset;
  readonly dice: readonly Die[];
  /** One entry per Willpower spent, in order, holding the dice it rerolled. */
  readonly willpower: readonly (readonly Reroll[])[];
}

export interface Difficulty {
  readonly value: number;
  readonly hidden: boolean;
}

export interface Score {
  readonly net: number;
  readonly success: boolean;
  /** Net score minus difficulty, or null when no difficulty is set. */
  readonly margin: number | null;
  readonly crit: Crit;
  readonly bestial: boolean;
}

/** What a player may see. success and margin are null under a hidden difficulty. */
export interface PlayerScore extends Omit<Score, "success"> {
  readonly success: boolean | null;
}

/** A choice the rules do not allow, such as rerolling a hunger die. */
export class DiceRuleError extends Error {
  override name = "DiceRuleError";
}

const MAX_REROLLED_DICE = 3;

export function rollPool(
  options: { pool: number; hunger: number; ruleset: Ruleset },
  d10: D10,
): Roll {
  const { pool, hunger, ruleset } = options;
  if (!Number.isInteger(pool)) {
    throw new DiceRuleError("Pool must be a whole number");
  }
  if (!Number.isInteger(hunger) || hunger < 0 || hunger > 5) {
    throw new DiceRuleError("Hunger must be a whole number from 0 to 5");
  }
  const size = Math.max(pool, 1); // E6
  const dice = Array.from({ length: size }, (_, id): Die => ({
    id,
    kind: id < hunger ? "hunger" : "normal", // E4
    face: rollFace(d10),
    bonusFrom: null,
    bonusRolled: false,
  }));
  return { ruleset, dice, willpower: [] };
}

/** Dice whose 10 still offers a bonus die. Declining means leaving it unrolled. */
export function bonusOffers(roll: Roll): readonly Die[] {
  if (roll.ruleset === "default") return [];
  return roll.dice.filter((die) => die.face === 10 && !die.bonusRolled);
}

export function rollBonusDie(roll: Roll, dieId: number, d10: D10): Roll {
  const source = bonusOffers(roll).find((die) => die.id === dieId);
  if (!source) throw new DiceRuleError(`Die ${dieId} offers no bonus die`);
  const bonus: Die = {
    id: roll.dice.length,
    kind: source.kind,
    face: rollFace(d10),
    bonusFrom: source.id,
    bonusRolled: false,
  };
  const dice = roll.dice.map((die) =>
    die === source ? { ...die, bonusRolled: true } : die,
  );
  return { ...roll, dice: [...dice, bonus] };
}

/** Homebrew has no limit on Willpower per roll; default V5 allows one (E1). */
export function canSpendWillpower(roll: Roll): boolean {
  return (
    (roll.ruleset === "homebrew" || roll.willpower.length === 0) &&
    roll.dice.some((die) => die.kind === "normal")
  );
}

/** Spends one Willpower to reroll 1 to 3 normal dice, rerolled ones included (E8). */
export function spendWillpower(
  roll: Roll,
  dieIds: readonly number[],
  d10: D10,
): Roll {
  if (roll.ruleset === "default" && roll.willpower.length > 0) {
    throw new DiceRuleError("Default V5 allows one Willpower per roll"); // E1
  }
  const chosen = new Set(dieIds);
  if (chosen.size !== dieIds.length) {
    throw new DiceRuleError("Each die can be chosen only once");
  }
  if (chosen.size < 1 || chosen.size > MAX_REROLLED_DICE) {
    throw new DiceRuleError(`Choose 1 to ${MAX_REROLLED_DICE} dice to reroll`);
  }
  for (const id of chosen) {
    const die = roll.dice.find((d) => d.id === id);
    if (!die) throw new DiceRuleError(`Die ${id} is not in this roll`);
    if (die.kind === "hunger") {
      throw new DiceRuleError("Hunger dice cannot be rerolled");
    }
  }

  const rerolls: Reroll[] = [];
  const dice = roll.dice.map((die) => {
    if (!chosen.has(die.id)) return die;
    const face = rollFace(d10);
    rerolls.push({ dieId: die.id, from: die.face, to: face });
    // A bonus die already rolled from the old face stays (E2). A new 10 makes a new offer.
    return { ...die, face, bonusRolled: false };
  });
  return { ...roll, dice, willpower: [...roll.willpower, rerolls] };
}

/** Full score, as the Storyteller sees it. */
export function scoreRoll(roll: Roll, difficulty?: Difficulty | null): Score {
  if (
    difficulty &&
    (!Number.isInteger(difficulty.value) || difficulty.value < 1)
  ) {
    throw new DiceRuleError("Difficulty must be a whole number of at least 1");
  }
  const homebrew = roll.ruleset === "homebrew";
  const count = (test: (die: Die) => boolean) => roll.dice.filter(test).length;

  const hits = count((die) => die.face >= 6);
  // A skull keeps its -1 after Willpower rerolls it (W2).
  const rerolledSkulls = roll.willpower
    .flat()
    .filter((reroll) => reroll.from === 1).length;
  const skulls = count((die) => die.face === 1) + rerolledSkulls;
  const normalTens = count((die) => die.face === 10 && die.kind === "normal");
  const hungerTens = count((die) => die.face === 10 && die.kind === "hunger");
  const pairs = Math.floor((normalTens + hungerTens) / 2);

  const net = hits + 2 * pairs - (homebrew ? skulls : 0);
  const success = net >= (difficulty?.value ?? 1); // E5
  const clean = homebrew ? normalTens >= 2 : hungerTens === 0;
  const hungerSkull = roll.dice.some(
    (die) => die.kind === "hunger" && die.face === 1,
  );

  return {
    net,
    success,
    margin: difficulty ? net - difficulty.value : null,
    crit: pairs === 0 ? "none" : clean ? "clean" : "messy",
    bestial: homebrew ? net < 0 : !success && hungerSkull,
  };
}

/** Score as the player sees it: a hidden difficulty leaves no trace (D4, E7). */
export function scoreForPlayer(
  roll: Roll,
  difficulty?: Difficulty | null,
): PlayerScore {
  if (!difficulty?.hidden) return scoreRoll(roll, difficulty);
  return { ...scoreRoll(roll), success: null };
}

/** One die for using the Blood. On 1 to 5 Hunger goes up. Not part of any pool, so skulls and crits do not count. */
export function rouseCheck(d10: D10): { face: number; hungrier: boolean } {
  const face = rollFace(d10);
  return { face, hungrier: face <= 5 };
}

/**
 * A Remorse roll: one die for each empty Humanity box without a stain, and at least one.
 * Any 6 or higher keeps the Humanity. Skulls and crits do not count.
 */
export function remorseRoll(emptyBoxes: number, d10: D10): { faces: number[]; keeps: boolean } {
  const faces = Array.from({ length: Math.max(1, emptyBoxes) }, () => rollFace(d10));
  return { faces, keeps: faces.some((face) => face >= 6) };
}

function rollFace(d10: D10): number {
  const face = d10();
  if (!Number.isInteger(face) || face < 1 || face > 10) {
    throw new RangeError(`A d10 cannot show ${face}`);
  }
  return face;
}
