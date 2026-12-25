import { DiceRuleError } from "@/dice/engine";
import { MAX_POOL } from "@/roller/request";
import { ALL_ATTRIBUTES, ALL_SKILLS, traitName, type AdvantageKind, type Attribute, type Skill, type Traits } from "./sheet";

/** What the player picked. The dots always come from the saved sheet, never from the browser. */
export interface PoolChoice {
  attribute: Attribute;
  skill: Skill | null;
  /** Whether a specialty of the skill applies. */
  specialty: boolean;
  /** Positions in the sheet's advantages list. */
  advantages: number[];
  modifier: number;
}

/** A choice on the sheet, where nothing is picked at first. */
export type PoolDraft = Omit<PoolChoice, "attribute"> & { attribute: Attribute | null };

export interface PoolPart {
  label: string;
  /** Dice this part adds. Below 0 for a flaw or a negative modifier. */
  dots: number;
  /** Missing on rolls saved before parts had a kind. */
  kind?: "attribute" | "skill" | "specialty" | "modifier" | AdvantageKind;
}
export interface Pool {
  size: number;
  parts: PoolPart[];
}

export const MAX_MODIFIER = 10;

export function buildPool(traits: Traits, choice: PoolChoice): Pool {
  const parts: PoolPart[] = [
    { label: traitName(choice.attribute), dots: traits.attributes[choice.attribute], kind: "attribute" },
  ];
  if (choice.skill) {
    parts.push({ label: traitName(choice.skill), dots: traits.skills[choice.skill].dots, kind: "skill" });
    const specialty = specialtyOf(traits, choice.skill);
    if (choice.specialty && specialty) parts.push({ label: specialty, dots: 1, kind: "specialty" });
  }
  for (const index of new Set(choice.advantages)) {
    const advantage = traits.advantages[index];
    if (!advantage) throw new DiceRuleError("That merit or flaw is not on the sheet");
    const { name, kind, dice } = advantage;
    if (dice === 0) continue; // Not every merit or flaw changes a pool (P4).
    parts.push({ label: name || `Unnamed ${kind}`, dots: dice, kind });
  }
  if (choice.modifier !== 0) parts.push({ label: "Modifier", dots: choice.modifier, kind: "modifier" });
  // A pool never drops below one die (E6).
  return { size: Math.min(MAX_POOL, Math.max(1, poolTotal(parts))), parts };
}

/** The specialties written for a skill, or an empty text. A skill without dots has none. */
export const specialtyOf = (traits: Traits, skill: Skill | null): string =>
  skill && traits.skills[skill].dots > 0 ? traits.skills[skill].specialties.trim() : "";

/** The parts added up, before the limits on a pool. */
export const poolTotal = (parts: readonly PoolPart[]) => parts.reduce((sum, part) => sum + part.dots, 0);

/** Checks a choice sent by the browser. */
export function parsePoolChoice(value: unknown): PoolChoice {
  const input = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  const attribute = ALL_ATTRIBUTES.find((key) => key === input.attribute);
  if (!attribute) throw new DiceRuleError("Pick an attribute");
  const skill = ALL_SKILLS.find((key) => key === input.skill) ?? null;
  if (input.skill != null && !skill) throw new DiceRuleError("Unknown skill");
  const advantages = Array.isArray(input.advantages) ? input.advantages : [];
  if (!advantages.every((index) => Number.isInteger(index))) throw new DiceRuleError("Unknown merit");
  const modifier = input.modifier ?? 0;
  if (typeof modifier !== "number" || !Number.isInteger(modifier) || Math.abs(modifier) > MAX_MODIFIER) {
    throw new DiceRuleError(`The modifier goes from −${MAX_MODIFIER} to ${MAX_MODIFIER}`);
  }
  return { attribute, skill, specialty: input.specialty === true, advantages: advantages as number[], modifier };
}
