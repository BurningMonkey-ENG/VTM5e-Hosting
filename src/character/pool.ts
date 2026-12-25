import { DiceRuleError } from "@/dice/engine";
import { MAX_POOL } from "@/roller/request";
import { ALL_ATTRIBUTES, ALL_SKILLS, bloodValues, traitName, type AdvantageKind, type Attribute, type Skill, type Traits } from "./sheet";

/** What the player picked. The dots always come from the saved sheet, never from the browser. */
export interface PoolChoice {
  /** Null until one is picked. Only a merit or background can be rolled without one. */
  attribute: Attribute | null;
  skill: Skill | null;
  /** Rolled in place of a skill: a Discipline, merit or background, by its position on the sheet. */
  other: { list: "disciplines" | "advantages"; index: number } | null;
  /** Whether a specialty of the skill applies. */
  specialty: boolean;
  /** Positions in the sheet's advantages list. */
  advantages: number[];
  modifier: number;
}

export interface PoolPart {
  label: string;
  /** Dice this part adds. Below 0 for a flaw or a negative modifier. */
  dots: number;
  /** Missing on rolls saved before parts had a kind. */
  kind?: "attribute" | "skill" | "specialty" | "discipline" | "modifier" | AdvantageKind;
}
export interface Pool {
  size: number;
  parts: PoolPart[];
}

export const MAX_MODIFIER = 10;

/** What still has to be picked before this can be rolled, or null. */
export const missingPick = ({ attribute, other }: Pick<PoolChoice, "attribute" | "other">): string | null =>
  attribute || other?.list === "advantages" ? null : "Pick an attribute";

export function buildPool(traits: Traits, choice: PoolChoice): Pool {
  const { attribute, skill, other } = choice;
  const missing = missingPick(choice);
  if (missing) throw new DiceRuleError(missing);
  const parts: PoolPart[] = [];
  if (attribute) parts.push({ label: traitName(attribute), dots: traits.attributes[attribute], kind: "attribute" });
  if (skill) {
    parts.push({ label: traitName(skill), dots: traits.skills[skill].dots, kind: "skill" });
    const specialty = specialtyOf(traits, skill);
    if (choice.specialty && specialty) parts.push({ label: specialty, dots: 1, kind: "specialty" });
  } else if (other?.list === "disciplines") {
    const discipline = traits.disciplines[other.index];
    if (!discipline) throw new DiceRuleError("That Discipline is not on the sheet");
    parts.push({ label: discipline.name || "Unnamed Discipline", dots: discipline.dots, kind: "discipline" });
    const { bonus } = bloodValues(traits.bloodPotency);
    if (bonus > 0) parts.push({ label: "Blood Potency", dots: bonus, kind: "modifier" });
  } else if (other) {
    const advantage = traits.advantages[other.index];
    if (!advantage || advantage.kind === "flaw") throw new DiceRuleError("That merit is not on the sheet");
    parts.push({ label: advantage.name || `Unnamed ${advantage.kind}`, dots: advantage.dots, kind: advantage.kind });
  }
  for (const index of new Set(choice.advantages)) {
    const advantage = traits.advantages[index];
    if (!advantage) throw new DiceRuleError("That merit or flaw is not on the sheet");
    const { name, kind, dice } = advantage;
    if (dice === 0) continue; // Not every merit or flaw changes a pool (P4).
    if (!skill && isRolled(choice, "advantages", index)) continue; // Its dots are in the pool already (P11).
    parts.push({ label: name || `Unnamed ${kind}`, dots: dice, kind });
  }
  if (choice.modifier !== 0) parts.push({ label: "Modifier", dots: choice.modifier, kind: "modifier" });
  // A pool never drops below one die (E6).
  return { size: Math.min(MAX_POOL, Math.max(1, poolTotal(parts))), parts };
}

/** True when this Discipline, merit or background is the one being rolled. */
export const isRolled = ({ other }: Pick<PoolChoice, "other">, list: "disciplines" | "advantages", index: number): boolean =>
  other?.list === list && other.index === index;

/** The specialties written for a skill, or an empty text. A skill without dots has none. */
export const specialtyOf = (traits: Traits, skill: Skill | null): string =>
  skill && traits.skills[skill].dots > 0 ? traits.skills[skill].specialties.trim() : "";

/** The parts added up, before the limits on a pool. */
export const poolTotal = (parts: readonly PoolPart[]) => parts.reduce((sum, part) => sum + part.dots, 0);

/** Checks a choice sent by the browser. */
export function parsePoolChoice(value: unknown): PoolChoice {
  const input = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  const attribute = ALL_ATTRIBUTES.find((key) => key === input.attribute) ?? null;
  if (input.attribute != null && !attribute) throw new DiceRuleError("Unknown attribute");
  const skill = ALL_SKILLS.find((key) => key === input.skill) ?? null;
  if (input.skill != null && !skill) throw new DiceRuleError("Unknown skill");
  const other = parseOther(input.other);
  const missing = missingPick({ attribute, other });
  if (missing) throw new DiceRuleError(missing);
  const advantages = Array.isArray(input.advantages) ? input.advantages : [];
  if (!advantages.every((index) => Number.isInteger(index))) throw new DiceRuleError("Unknown merit");
  const modifier = input.modifier ?? 0;
  if (typeof modifier !== "number" || !Number.isInteger(modifier) || Math.abs(modifier) > MAX_MODIFIER) {
    throw new DiceRuleError(`The modifier goes from −${MAX_MODIFIER} to ${MAX_MODIFIER}`);
  }
  return { attribute, skill, other, specialty: input.specialty === true, advantages: advantages as number[], modifier };
}

function parseOther(value: unknown): PoolChoice["other"] {
  if (value == null) return null;
  const { list, index } = value as Record<string, unknown>;
  if ((list !== "disciplines" && list !== "advantages") || typeof index !== "number" || !Number.isInteger(index)) {
    throw new DiceRuleError("Unknown Discipline or merit");
  }
  return { list, index };
}
