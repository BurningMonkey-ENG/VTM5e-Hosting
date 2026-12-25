import { cleanName, cleanText, isolate } from "@/text/plain-text";
import { CLAN_DISCIPLINES, DISCIPLINES, readOrigin } from "./origins";
import {
  ALL_ATTRIBUTES,
  ALL_SKILLS,
  traitName,
  type Attribute,
  type Skill,
  type Story,
  type Traits,
} from "./sheet";
import { SPECIALTY_SKILLS } from "./specialties";

/**
 * Spending XP on an approved character (docs/character-rules.md). The database checks and applies every spend
 * (private.xp_buy), and this shows the same prices and limits before one is sent. Change both together.
 */

export type XpKind =
  | "attribute"
  | "skill"
  | "specialty"
  | "discipline"
  | "ritual"
  | "merit"
  | "background"
  | "bloodPotency";

/** One thing to buy. */
export interface XpItem {
  kind: XpKind;
  /** The attribute, skill, Discipline, merit or background. Empty for Blood Potency. */
  key: string;
  /** The rating before and after. Both are 0 for a specialty. A ritual has its level in `to`. */
  from: number;
  to: number;
  /** The specialty, power or ritual that comes with it. */
  text: string;
}

export interface XpEntry {
  id: number;
  kind: "award" | "spend";
  amount: number;
  /** Why it was awarded. Empty for a spend. */
  reason: string;
  item: XpItem | null;
  /** Pending waits for the Storyteller. Declined and undone ones cost nothing. */
  status: "applied" | "pending" | "declined" | "undone";
  createdAt: string;
}

export interface Xp {
  /** Awarded and starting XP, minus what is spent or waiting. */
  left: number;
  /** Newest first. */
  log: XpEntry[];
}

export const MAX_AWARD = 500;
export const MAX_REASON = 200;
export const MAX_XP_TEXT = 120;

/** Disciplines that have rituals, ceremonies or formulas to buy. */
export const RITUAL_NAMES: Record<string, string> = {
  "Blood Sorcery": "ritual",
  Oblivion: "ceremony",
  "Thin-Blood Alchemy": "formula",
};

type Origin = Pick<Story, "clan" | "generation" | "age" | "predatorType" | "extraXp">;

export function xpPrice(item: Pick<XpItem, "kind" | "key" | "from" | "to">, story: Origin): number {
  const { kind, key, from, to } = item;
  switch (kind) {
    case "attribute":
      return 5 * to;
    case "skill":
      return 3 * to;
    case "specialty":
      return 3;
    case "discipline": {
      const { clanDisciplines, prices } = readOrigin(story);
      return to * (clanDisciplines.some((name) => same(name, key)) ? prices.clan : prices.other);
    }
    case "ritual":
      return 3 * to;
    case "merit":
    case "background":
      return 3 * (to - from);
    case "bloodPotency":
      return 10 * to;
  }
}

/** The highest Blood Potency that a character of this generation can buy. */
export function potencyCap(story: Origin): number {
  const generation = Number(/^(\d{1,2})(?!\d)/.exec(story.generation)?.[1] ?? Number.NaN);
  const cap =
    story.clan === "Thin-blood" || generation >= 14 ? 0 : generation >= 12 ? 3 : generation >= 10 ? 4 : Number.isNaN(generation) ? 10 : Math.min(10, 14 - generation);
  return story.predatorType === "Farmer" ? Math.min(2, cap) : cap;
}

/** The Disciplines that the character does not have yet and can learn: the clan's first. */
export function newDisciplines(traits: Traits, story: Origin): string[] {
  const clan = Object.hasOwn(CLAN_DISCIPLINES, story.clan) ? CLAN_DISCIPLINES[story.clan]! : [];
  const others = clan.length === 0 || story.clan === "Thin-blood" ? [] : DISCIPLINES.filter((name) => name !== "Thin-Blood Alchemy");
  return [...new Set([...clan, ...others])].filter((name) => !traits.disciplines.some((entry) => same(entry.name, name)));
}

/** The next dot of a trait on the sheet, or null when it cannot go higher. */
export function nextDot(kind: "attribute" | "skill" | "discipline" | "bloodPotency", key: string, from: number, story: Origin): XpItem | null {
  const highest = kind === "bloodPotency" ? potencyCap(story) : 5;
  if (from >= highest) return null;
  // Without a clan, the price of a Discipline is not known.
  if (kind === "discipline" && (key === "" || readOrigin(story).clanDisciplines.length === 0)) return null;
  return { kind, key, from, to: from + 1, text: "" };
}

/** These skills give a free specialty with their first dot. */
export const givesSpecialty = ({ kind, key, to }: XpItem): boolean =>
  kind === "skill" && to === 1 && SPECIALTY_SKILLS.some((skill) => skill === key);

/** Whether both raise the same trait, so only one can wait for the Storyteller at a time. */
export const sameTrait = (a: XpItem, b: XpItem): boolean => a.kind === b.kind && same(a.key, b.key);

/** "Strength 2 → 3", for the log and before confirming. */
export function xpItemName({ kind, key, from, to, text }: XpItem): string {
  const name = isTrait(key) ? traitName(key) : isolate(key);
  const typed = isolate(text);
  switch (kind) {
    case "specialty":
      return `${name} specialty: ${typed}`;
    case "ritual":
      return `${name} ${ritualName(key)}: ${typed}, level ${to}`;
    case "bloodPotency":
      return `Blood Potency ${from} → ${to}`;
    default:
      return `${name} ${from} → ${to}${text ? `: ${typed}` : ""}`;
  }
}

export const ritualName = (discipline: string): string =>
  Object.entries(RITUAL_NAMES).find(([name]) => same(name, discipline))?.[1] ?? "ritual";

const KINDS: readonly XpKind[] = [
  "attribute", "skill", "specialty", "discipline", "ritual", "merit", "background", "bloodPotency",
];

/** Reads an item from the browser or the log. The database checks whether it can be bought. */
export function parseXpItem(value: unknown): XpItem | null {
  const input = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  const kind = KINDS.find((entry) => entry === input.kind);
  if (!kind) return null;
  const text = (part: unknown) => (typeof part === "string" ? cleanName(cleanText(part.trim(), MAX_XP_TEXT)) : "");
  const whole = (part: unknown) => (typeof part === "number" && Number.isInteger(part) ? part : 0);
  return { kind, key: text(input.key), from: whole(input.from), to: whole(input.to), text: text(input.text) };
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const isTrait = (key: string) => ALL_ATTRIBUTES.includes(key as Attribute) || ALL_SKILLS.includes(key as Skill);
