import type { Die, Roll, Ruleset } from "../dice/engine";

export type FaceSymbol = "blank" | "skull" | "ankh" | "crit" | "fanged-crit";

/** The symbol a die shows. Hunger dice differ only in colour, except for the 10. */
export function faceSymbol(
  die: Pick<Die, "kind" | "face">,
  ruleset: Ruleset,
): FaceSymbol {
  if (die.face === 10) return die.kind === "hunger" ? "fanged-crit" : "crit";
  if (die.face >= 6) return "ankh";
  // In default V5 a 1 on a normal die has no effect, so it shows blank.
  if (die.face === 1 && (die.kind === "hunger" || ruleset === "homebrew")) {
    return "skull";
  }
  return "blank";
}

export interface FaceCounts {
  readonly successes: number;
  readonly fails: number;
  readonly skulls: number;
  readonly crits: number;
}

/** Counts the dice by the symbol they show now. Each die is counted once, so a 10 is only a crit. */
export function countFaces({ dice, ruleset }: Pick<Roll, "dice" | "ruleset">): FaceCounts {
  const symbols = dice.map((die) => faceSymbol(die, ruleset));
  const count = (...wanted: FaceSymbol[]) =>
    symbols.filter((symbol) => wanted.includes(symbol)).length;
  return {
    successes: count("ankh"),
    fails: count("blank"),
    skulls: count("skull"),
    crits: count("crit", "fanged-crit"),
  };
}

/**
 * Every skull the roll has shown: the ones on the dice now, plus each one rerolled away.
 * In homebrew all of them cost 1. In default V5 only normal dice are rerolled, and they show no skulls.
 */
export function totalSkulls(roll: Roll): number {
  const rerolled =
    roll.ruleset === "homebrew" ? roll.willpower.flat().filter((entry) => entry.from === 1).length : 0;
  return countFaces(roll).skulls + rerolled;
}
