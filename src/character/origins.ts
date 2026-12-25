import type { Skill, Story } from "./sheet";

/**
 * What clan, generation, age and predator type give a new character (docs/character-rules.md).
 * supabase/migrations holds the same tables. src/db/schema.test.ts checks that they agree.
 */

export const DISCIPLINES = [
  "Animalism", "Auspex", "Blood Sorcery", "Celerity", "Dominate", "Fortitude", "Obfuscate",
  "Oblivion", "Potence", "Presence", "Protean", "Thin-Blood Alchemy",
] as const;
export type DisciplineName = (typeof DISCIPLINES)[number];

/** Caitiff have no clan Disciplines, so every Discipline counts as theirs. */
export const CLAN_DISCIPLINES: Record<string, readonly DisciplineName[]> = {
  "Banu Haqim": ["Blood Sorcery", "Celerity", "Obfuscate"],
  Brujah: ["Celerity", "Potence", "Presence"],
  Caitiff: DISCIPLINES,
  Gangrel: ["Animalism", "Fortitude", "Protean"],
  Hecata: ["Auspex", "Fortitude", "Oblivion"],
  Lasombra: ["Dominate", "Oblivion", "Potence"],
  Malkavian: ["Auspex", "Dominate", "Obfuscate"],
  Ministry: ["Obfuscate", "Presence", "Protean"],
  Nosferatu: ["Animalism", "Obfuscate", "Potence"],
  Ravnos: ["Animalism", "Obfuscate", "Presence"],
  Salubri: ["Auspex", "Dominate", "Fortitude"],
  "Thin-blood": ["Thin-Blood Alchemy"],
  Toreador: ["Auspex", "Celerity", "Presence"],
  Tremere: ["Auspex", "Blood Sorcery", "Dominate"],
  Tzimisce: ["Animalism", "Dominate", "Protean"],
  Ventrue: ["Dominate", "Fortitude", "Presence"],
};

export interface PredatorType {
  /** One free dot in one of these. */
  disciplines: readonly DisciplineName[];
  /** Free dots of merits and backgrounds. */
  advantages: number;
  flaws: number;
  humanity: number;
  bloodPotency: number;
  /** What the dots are for. */
  gives: string;
  /** A specialty in one of these skills. */
  specialties: readonly Skill[];
}

const predator = (
  disciplines: readonly DisciplineName[],
  advantages: number,
  flaws: number,
  gives: string,
  specialties: readonly Skill[],
  other: { humanity?: number; bloodPotency?: number } = {},
): PredatorType => ({ disciplines, advantages, flaws, humanity: 0, bloodPotency: 0, gives, specialties, ...other });

export const PREDATOR_TYPES: Record<string, PredatorType> = {
  Alleycat: predator(["Celerity", "Potence"], 3, 0, "Contacts (criminal) 3", ["intimidation", "brawl"], { humanity: -1 }),
  Bagger: predator(["Blood Sorcery", "Oblivion", "Obfuscate"], 3, 2, "Iron Gullet 3, and the flaw Enemy 2", ["larceny", "streetwise"]),
  "Blood Leech": predator(["Celerity", "Protean"], 0, 4, "The flaws Diablerist or Shunned 2 and Prey Exclusion 2", ["brawl", "stealth"], { humanity: -1, bloodPotency: 1 }),
  Cleaver: predator(["Animalism", "Dominate"], 2, 1, "Herd 2, and the flaw Dark Secret 1", ["persuasion", "subterfuge"]),
  Consensualist: predator(["Auspex", "Fortitude"], 0, 2, "The flaws Dark Secret 1 and Prey Exclusion 1", ["medicine", "persuasion"], { humanity: 1 }),
  Extortionist: predator(["Dominate", "Potence"], 3, 2, "3 dots between Contacts and Resources, and the flaw Enemy 2", ["intimidation", "larceny"]),
  Farmer: predator(["Animalism", "Protean"], 0, 2, "The flaw Farmer 2", ["animalKen", "survival"], { humanity: 1 }),
  Graverobber: predator(["Fortitude", "Oblivion"], 4, 2, "Iron Gullet 3 and Haven 1, and the flaw Obvious Predator 2", ["occult", "medicine"]),
  "Grim Reaper": predator(["Auspex", "Oblivion"], 1, 1, "Allies or Influence (medical) 1, and the flaw Prey Exclusion 1", ["awareness", "larceny"], { humanity: 1 }),
  Osiris: predator(["Blood Sorcery", "Presence"], 3, 2, "3 dots between Fame and Herd, and 2 flaw dots between Enemy and mythic flaws", ["occult", "performance"]),
  Sandman: predator(["Auspex", "Obfuscate"], 1, 0, "Resources 1", ["medicine", "stealth"]),
  "Scene Queen": predator(["Dominate", "Potence"], 2, 1, "Fame 1 and Contacts 1, and the flaw Disliked or Prey Exclusion 1", ["etiquette", "leadership", "streetwise"]),
  Siren: predator(["Fortitude", "Presence"], 2, 1, "Beautiful 2, and the flaw Enemy 1", ["persuasion", "subterfuge"]),
  Trapdoor: predator(["Obfuscate", "Protean"], 2, 1, "Haven 1 and one more dot of Haven, Herd or Retainers, and the flaw Creepy or Haunted 1", ["persuasion", "stealth"]),
};
/** Predator types that a Ventrue cannot have. */
const NOT_FOR_VENTRUE = ["Bagger", "Farmer"];

export const AGES = {
  childer: { label: "Childer", xp: 0, extraDots: 0, humanity: 0 },
  neonate: { label: "Neonate", xp: 15, extraDots: 0, humanity: 0 },
  ancilla: { label: "Ancilla", xp: 35, extraDots: 2, humanity: -1 },
} as const;
export type Age = keyof typeof AGES;

export const GENERATIONS = ["10th", "11th", "12th", "13th", "14th", "15th", "16th"] as const;

export interface Origin {
  /** Set when the choices do not go together. */
  problem: string | null;
  /** Starting XP, with what the character earned in earlier play. */
  xp: number;
  bloodPotency: number;
  humanity: number;
  clanDisciplines: readonly DisciplineName[];
  predatorDisciplines: readonly DisciplineName[];
  /** XP per level of a Discipline, in clan and out of clan. */
  prices: { clan: number; other: number };
  /** Ways to spread the free clan dots. */
  disciplineSpreads: readonly (readonly number[])[];
  advantages: number;
  flaws: number;
}

type Choices = Pick<Story, "clan" | "generation" | "age" | "predatorType" | "extraXp">;

export function readOrigin(story: Choices): Origin {
  const age = AGES[story.age || "childer"];
  const generation = generationNumber(story.generation);
  const thinBlood = story.clan === "Thin-blood";
  const type = Object.hasOwn(PREDATOR_TYPES, story.predatorType) ? PREDATOR_TYPES[story.predatorType] : undefined;
  const start = thinBlood ? 0 : generation === null ? 1 : generation >= 14 ? 0 : generation >= 12 ? 1 : 2;
  return {
    problem: findProblem(story, generation, thinBlood),
    xp: age.xp + story.extraXp,
    bloodPotency: start + (type?.bloodPotency ?? 0),
    humanity: 7 + age.humanity + (type?.humanity ?? 0),
    clanDisciplines: Object.hasOwn(CLAN_DISCIPLINES, story.clan) ? CLAN_DISCIPLINES[story.clan]! : [],
    predatorDisciplines: (type?.disciplines ?? []).filter((name) => canTakeFromPredatorType(name, story)),
    prices: { clan: story.clan === "Caitiff" ? 6 : 5, other: 7 },
    disciplineSpreads: thinBlood ? [[1]] : [[2, 1], [1, 1, 1]],
    // Thin-bloods take up to 3 thin-blood merits, each with a flaw, on top of the usual dots.
    advantages: 7 + age.extraDots + (type?.advantages ?? 0) + (thinBlood ? 3 : 0),
    flaws: 2 + age.extraDots + (type?.flaws ?? 0),
  };
}

/** Some Disciplines of a predator type are only for some clans. */
function canTakeFromPredatorType(name: DisciplineName, { clan, predatorType }: Choices): boolean {
  if (name === "Blood Sorcery") return clan === "Banu Haqim" || clan === "Tremere";
  if (name === "Oblivion" && predatorType === "Bagger") return clan === "Hecata";
  return true;
}

function findProblem({ clan, age, predatorType }: Choices, generation: number | null, thinBlood: boolean): string | null {
  if (clan === "Ventrue" && NOT_FOR_VENTRUE.includes(predatorType)) return `A Ventrue cannot be a ${predatorType}`;
  if (generation !== null && (generation < 10 || generation > 16)) return "Pick a generation from 10th to 16th";
  if (thinBlood) {
    if (generation !== null && generation < 14) return "Thin-bloods are 14th generation or later";
    return age === "neonate" || age === "ancilla" ? "Thin-bloods are childer" : null;
  }
  if (age === "ancilla") {
    return generation === 10 || generation === 11 ? null : "Ancillae are 10th or 11th generation";
  }
  if (age === "neonate") {
    return generation === 12 || generation === 13 ? null : "Neonates are 12th or 13th generation";
  }
  return generation !== null && generation < 12 ? "10th and 11th generation characters are ancillae" : null;
}

function generationNumber(text: string): number | null {
  const digits = /^(\d{1,2})(?!\d)/.exec(text)?.[1];
  return digits === undefined ? null : Number(digits);
}
