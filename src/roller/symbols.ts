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

/** Skulls the roll showed before its first Willpower reroll. Null when nothing was rerolled. */
export function skullsBeforeReroll({ dice, ruleset, willpower }: Roll): number | null {
  if (willpower.length === 0) return null;
  const rerolls = willpower.flat();
  const before = dice.map((die) => rerolls.find((entry) => entry.dieId === die.id)?.from ?? die.face);
  // A bonus die offered by a rerolled 10 was not there yet, and neither were any that followed from it.
  const existed = (die: Die): boolean => {
    const parent = die.bonusFrom === null ? undefined : dice[die.bonusFrom];
    return !parent || (before[parent.id] === 10 && existed(parent));
  };
  return dice.filter(
    (die) => existed(die) && faceSymbol({ kind: die.kind, face: before[die.id] ?? die.face }, ruleset) === "skull",
  ).length;
}
