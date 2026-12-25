/**
 * The character sheet: its fields, limits and defaults.
 * Pure module. Sheets reach the database from the browser too, so every read goes through
 * the parsers here, which clamp numbers and drop anything they do not know.
 */

export const ATTRIBUTES = {
  physical: ["strength", "dexterity", "stamina"],
  social: ["charisma", "manipulation", "composure"],
  mental: ["intelligence", "wits", "resolve"],
} as const;

export const SKILLS = {
  physical: ["athletics", "brawl", "craft", "drive", "firearms", "larceny", "melee", "stealth", "survival"],
  social: ["animalKen", "etiquette", "insight", "intimidation", "leadership", "performance", "persuasion", "streetwise", "subterfuge"],
  mental: ["academics", "awareness", "finance", "investigation", "medicine", "occult", "politics", "science", "technology"],
} as const;

export const CLANS = [
  "Banu Haqim", "Brujah", "Caitiff", "Gangrel", "Hecata", "Lasombra", "Malkavian", "Ministry",
  "Nosferatu", "Ravnos", "Salubri", "Thin-blood", "Toreador", "Tremere", "Tzimisce", "Ventrue",
] as const;

export type Group = keyof typeof ATTRIBUTES;
export type Attribute = (typeof ATTRIBUTES)[Group][number];
export type Skill = (typeof SKILLS)[Group][number];
export type AdvantageKind = "merit" | "background" | "flaw";

export const GROUPS: readonly Group[] = ["physical", "social", "mental"];
export const ALL_ATTRIBUTES: readonly Attribute[] = GROUPS.flatMap((group) => [...ATTRIBUTES[group]]);
export const ALL_SKILLS: readonly Skill[] = GROUPS.flatMap((group) => [...SKILLS[group]]);

export interface SkillRating {
  dots: number;
  specialties: string;
}
export interface Discipline {
  name: string;
  dots: number;
  powers: string;
}
export interface Advantage {
  name: string;
  kind: AdvantageKind;
  dots: number;
  /** Dice it adds to a pool when it applies. Below 0 takes dice away, 0 leaves pools alone. */
  dice: number;
  /** When it applies, in the player's words. */
  when: string;
}

/** Everything bought with dots. Locked for the player once the character is approved. */
export interface Traits {
  attributes: Record<Attribute, number>;
  skills: Record<Skill, SkillRating>;
  disciplines: Discipline[];
  advantages: Advantage[];
  bloodPotency: number;
}

export interface Damage {
  superficial: number;
  aggravated: number;
}
/** What changes during play. Always open to the player. */
export interface Trackers {
  health: Damage;
  willpower: Damage;
  hunger: number;
  humanity: number;
  stains: number;
}

export interface Conviction {
  conviction: string;
  touchstone: string;
}
export interface Story {
  /** How long the character has been a vampire. It sets the starting XP. */
  age: "" | "childer" | "neonate" | "ancilla";
  /** XP earned at the table before the character was in the app. It adds to the starting XP. */
  extraXp: number;
  concept: string;
  clan: string;
  generation: string;
  sire: string;
  predatorType: string;
  /** How the free skill dots are spread. */
  skillBuild: "" | SkillBuild;
  ambition: string;
  desire: string;
  convictions: Conviction[];
}

export const SKILL_BUILDS = ["jack", "balanced", "specialist"] as const;
export type SkillBuild = (typeof SKILL_BUILDS)[number];

export type CharacterStatus = "draft" | "pending" | "approved";

/** Most dice one merit or flaw can add or take away. */
export const MAX_ADVANTAGE_DICE = 5;

/** Most XP from earlier play that a sheet can hold. */
export const MAX_EXTRA_XP = 500;

/** Most characters in the Storyteller's notes on a sheet. */
export const MAX_NOTE = 10000;

/** Most entries in a list, such as merits. Longer lists are cut when read. */
export const MAX_LIST = 40;
const AGES = ["childer", "neonate", "ancilla"] as const;
const SHORT_TEXT = 120;
const LONG_TEXT = 600;

export const healthMax = (traits: Traits) => traits.attributes.stamina + 3;
export const willpowerMax = (traits: Traits) => traits.attributes.composure + traits.attributes.resolve;
export const undamaged = (max: number, damage: Damage) =>
  Math.max(0, max - damage.superficial - damage.aggravated);

/** Values set by Blood Potency 0 to 10. */
const BLOOD = {
  surge: [1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6],
  mend: [1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 5],
  bonus: [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5],
} as const;
export function bloodValues(potency: number): { surge: number; mend: number; bonus: number } {
  return {
    surge: BLOOD.surge[potency] ?? 0,
    mend: BLOOD.mend[potency] ?? 0,
    bonus: BLOOD.bonus[potency] ?? 0,
  };
}

/** "animalKen" becomes "Animal Ken". */
export function traitName(key: string): string {
  const spaced = key.replace(/[A-Z]/g, (letter) => ` ${letter}`);
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** "+2" or "−1". */
export const diceText = (dice: number) => (dice < 0 ? `−${-dice}` : `+${dice}`);

export function parseTraits(value: unknown): Traits {
  const input = record(value);
  const attributes = record(input.attributes);
  const skills = record(input.skills);
  return {
    attributes: Object.fromEntries(
      ALL_ATTRIBUTES.map((key) => [key, whole(attributes[key], 1, 5)]),
    ) as Traits["attributes"],
    skills: Object.fromEntries(
      ALL_SKILLS.map((key) => {
        const skill = record(skills[key]);
        return [key, { dots: whole(skill.dots, 0, 5), specialties: text(skill.specialties, SHORT_TEXT) }];
      }),
    ) as Traits["skills"],
    disciplines: list(input.disciplines).map((entry) => ({
      name: text(entry.name, SHORT_TEXT),
      dots: whole(entry.dots, 0, 5),
      powers: text(entry.powers, LONG_TEXT),
    })),
    advantages: list(input.advantages).map((entry) => {
      const kind = entry.kind === "background" || entry.kind === "flaw" ? entry.kind : "merit";
      const dots = whole(entry.dots, 0, 5);
      return {
        name: text(entry.name, SHORT_TEXT),
        kind,
        dots,
        // Sheets saved before this field existed added a merit's dots and ignored flaws.
        dice: whole(entry.dice, -MAX_ADVANTAGE_DICE, MAX_ADVANTAGE_DICE, kind === "flaw" ? 0 : dots),
        when: text(entry.when, SHORT_TEXT),
      };
    }),
    bloodPotency: whole(input.bloodPotency, 0, 10),
  };
}

/** Needs the traits, because they set how much damage fits. */
export function parseTrackers(value: unknown, traits: Traits): Trackers {
  const input = record(value);
  const humanity = whole(input.humanity, 0, 10, 7);
  return {
    health: damage(input.health, healthMax(traits)),
    willpower: damage(input.willpower, willpowerMax(traits)),
    hunger: whole(input.hunger, 0, 5, 1),
    humanity,
    stains: whole(input.stains, 0, 10 - humanity),
  };
}

export function parseStory(value: unknown): Story {
  const input = record(value);
  return {
    age: AGES.find((age) => age === input.age) ?? "",
    extraXp: whole(input.extraXp, 0, MAX_EXTRA_XP),
    concept: text(input.concept, SHORT_TEXT),
    clan: text(input.clan, SHORT_TEXT),
    generation: text(input.generation, SHORT_TEXT),
    sire: text(input.sire, SHORT_TEXT),
    predatorType: text(input.predatorType, SHORT_TEXT),
    skillBuild: SKILL_BUILDS.find((build) => build === input.skillBuild) ?? "",
    ambition: text(input.ambition, LONG_TEXT),
    desire: text(input.desire, LONG_TEXT),
    convictions: list(input.convictions).map((entry) => ({
      conviction: text(entry.conviction, LONG_TEXT),
      touchstone: text(entry.touchstone, LONG_TEXT),
    })),
  };
}

function damage(value: unknown, max: number): Damage {
  const input = record(value);
  const aggravated = whole(input.aggravated, 0, max);
  return { aggravated, superficial: whole(input.superficial, 0, max - aggravated) };
}

function whole(value: unknown, min: number, max: number, fallback = min): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function text(value: unknown, max: number): string {
  // Postgres refuses NUL characters in JSON.
  return typeof value === "string" ? value.replaceAll("\0", "").slice(0, max) : "";
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function list(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.slice(0, MAX_LIST).map(record) : [];
}
