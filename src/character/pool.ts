import { DiceRuleError } from "../dice/engine";
import { MAX_POOL } from "../roller/request";
import { ALL_ATTRIBUTES, ALL_SKILLS, traitName, type Attribute, type Skill, type Traits } from "./sheet";

/** What the player picked. The dots always come from the saved sheet, never from the browser. */
export interface PoolChoice {
  attribute: Attribute;
  skill: Skill | null;
  /** Positions in the sheet's advantages list. */
  advantages: number[];
  modifier: number;
}

export interface PoolPart {
  label: string;
  dots: number;
}
export interface Pool {
  size: number;
  parts: PoolPart[];
}

export const MAX_MODIFIER = 10;

export function buildPool(traits: Traits, choice: PoolChoice): Pool {
  const parts: PoolPart[] = [
    { label: traitName(choice.attribute), dots: traits.attributes[choice.attribute] },
  ];
  if (choice.skill) {
    parts.push({ label: traitName(choice.skill), dots: traits.skills[choice.skill].dots });
  }
  for (const index of new Set(choice.advantages)) {
    const advantage = traits.advantages[index];
    if (!advantage || advantage.kind === "flaw") {
      throw new DiceRuleError("That merit is not on the sheet");
    }
    parts.push({ label: advantage.name || "Unnamed merit", dots: advantage.dots });
  }
  if (choice.modifier !== 0) parts.push({ label: "Modifier", dots: choice.modifier });
  const total = parts.reduce((sum, part) => sum + part.dots, 0);
  // A pool never drops below one die (E6).
  return { size: Math.min(MAX_POOL, Math.max(1, total)), parts };
}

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
  return { attribute, skill, advantages: advantages as number[], modifier };
}
