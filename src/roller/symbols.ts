import type { Die, Ruleset } from "../dice/engine";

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
