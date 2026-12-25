import { CLAN_DISCIPLINES, DISCIPLINES, GENERATIONS, PREDATOR_TYPES } from "../origins";
import {
  ALL_ATTRIBUTES,
  ALL_SKILLS,
  CLANS,
  parseStory,
  parseTrackers,
  parseTraits,
  traitName,
  type AdvantageKind,
  type Conviction,
  type Story,
} from "../sheet";
import type { Sheet } from "../changes";
import { cleanName, cleanText } from "@/text/plain-text";
import { ImportError, NOT_A_SHEET } from "./file-error";

/** Traits and story fields that a file can name. Keys are what `plain` makes of the label. */
type Label =
  | { kind: "attribute" | "skill" | "discipline"; name: string }
  | { kind: "tracker"; name: "humanity" | "hunger" }
  | { kind: "bloodPotency" }
  | { kind: "story"; name: "age" | "concept" | "clan" | "generation" | "sire" | "predatorType" | "ambition" | "desire" | "extraXp" }
  | { kind: "name" };

/** What a reader found in a file, before any of it is trusted. */
export interface Findings {
  /** Label to dots, for attributes, skills, Disciplines, trackers and Blood Potency. */
  ratings: Map<string, number>;
  /** Labels that the file has, with or without a rating. */
  seen: Set<string>;
  /** Label to text: story fields, specialties of a skill, powers of a Discipline. */
  texts: Map<string, string>;
  advantages: { kind: AdvantageKind; name: string; dots: number }[];
  convictions: Conviction[];
  /** Traits with something next to them that is not a rating, by label. */
  unread: Map<string, string>;
  /** What the player has to look at, in the words of the page. */
  notes: string[];
}

export interface ImportedSheet {
  sheet: Sheet;
  /** Names of traits that the file did not have, and choices that the app does not know. */
  missing: string[];
}

/** "Animal Ken:" and "animal_ken" both become "animalken". */
export const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}]/gu, "");

const LABELS = new Map<string, Label>([
  ...ALL_ATTRIBUTES.map((name) => [plain(name), { kind: "attribute", name }] as const),
  ...ALL_SKILLS.map((name) => [plain(name), { kind: "skill", name }] as const),
  ["crafts", { kind: "skill", name: "craft" }],
  ...DISCIPLINES.map((name) => [plain(name), { kind: "discipline", name }] as const),
  ["humanity", { kind: "tracker", name: "humanity" }],
  ["hunger", { kind: "tracker", name: "hunger" }],
  ["bloodpotency", { kind: "bloodPotency" }],
  ["name", { kind: "name" }],
  ["charactername", { kind: "name" }],
  ["age", { kind: "story", name: "age" }],
  ["concept", { kind: "story", name: "concept" }],
  ["clan", { kind: "story", name: "clan" }],
  ["generation", { kind: "story", name: "generation" }],
  ["sire", { kind: "story", name: "sire" }],
  ["predator", { kind: "story", name: "predatorType" }],
  ["predatortype", { kind: "story", name: "predatorType" }],
  ["ambition", { kind: "story", name: "ambition" }],
  ["desire", { kind: "story", name: "desire" }],
  ["xpfromearlierplay", { kind: "story", name: "extraXp" }],
]);

export const findLabel = (text: string): Label | undefined => LABELS.get(plain(text));

/** Most dots that each kind of label can have. Undefined for labels that hold text. */
export function maxDots(label: Label): number | undefined {
  if (label.kind === "story" || label.kind === "name") return undefined;
  return label.kind === "tracker" || label.kind === "bloodPotency" ? 10 : 5;
}

/** Labels are kept under one name, so "Craft" and "Crafts" are the same. */
export const labelKey = (label: Label) => ("name" in label ? `${label.kind} ${label.name}` : label.kind);

export const noFindings = (): Findings => ({ ratings: new Map(), seen: new Set(), texts: new Map(), advantages: [], convictions: [], unread: new Map(), notes: [] });

/** The first rating found counts, because sheets often repeat a trait in a list of rolls further on. */
export function addRating(findings: Findings, label: Label, dots: number | null) {
  const key = labelKey(label);
  findings.seen.add(key);
  if (dots !== null && !findings.ratings.has(key)) findings.ratings.set(key, dots);
}

export function addText(findings: Findings, label: Label, text: string) {
  const key = labelKey(label);
  findings.seen.add(key);
  const clean = cleanText(text).trim();
  if (clean !== "" && !findings.texts.has(key)) findings.texts.set(key, clean);
}

/** Skills a file has to name before it counts as a V5 sheet. A few can be missing or have another name. */
const ENOUGH_SKILLS = 20;

/**
 * Turns findings into a sheet, or refuses. Every attribute needs a rating and most V5 skills have to be there,
 * so another game's sheet, an invoice or an empty file is turned away.
 * The parsers clamp the rest, as they do for any sheet.
 */
export function buildSheet(findings: Findings): ImportedSheet {
  const { ratings, seen, texts } = findings;
  const attributes = ALL_ATTRIBUTES.filter((name) => ratings.has(`attribute ${name}`));
  const skills = ALL_SKILLS.filter((name) => seen.has(`skill ${name}`));
  if (attributes.length < ALL_ATTRIBUTES.length || skills.length < ENOUGH_SKILLS) {
    throw new ImportError(
      `${NOT_A_SHEET} The app found ${attributes.length} of 9 attributes with dots and ${skills.length} of 27 skills.`,
    );
  }

  if (attributes.every((name) => ratings.get(`attribute ${name}`)! <= 1)) {
    throw new ImportError("This is a V5 sheet, but no dots are filled in, so there is nothing to import.");
  }

  const missing = ALL_SKILLS.filter((name) => !skills.includes(name)).map(traitName);
  const story = { ...readStory(texts, missing), convictions: parseStory({ convictions: findings.convictions }).convictions };
  const traits = parseTraits({
    attributes: Object.fromEntries(attributes.map((name) => [name, ratings.get(`attribute ${name}`)])),
    skills: Object.fromEntries(
      skills.map((name) => {
        const dots = ratings.get(`skill ${name}`) ?? 0;
        return [name, { dots, specialties: dots > 0 ? texts.get(`skill ${name}`) : "" }];
      }),
    ),
    disciplines: DISCIPLINES.filter((name) => (ratings.get(`discipline ${name}`) ?? 0) > 0).map((name) => ({
      name,
      dots: ratings.get(`discipline ${name}`),
      powers: texts.get(`discipline ${name}`) ?? "",
    })),
    advantages: findings.advantages.map((entry) => ({ ...entry, dice: 0, when: "" })),
    bloodPotency: ratings.get("bloodPotency"),
  });
  if (!ratings.has("bloodPotency")) missing.push("Blood Potency");
  if (!ratings.has("tracker humanity")) missing.push("Humanity");
  if (traits.disciplines.length === 0) missing.push("Disciplines");
  if (traits.advantages.length === 0) missing.push("Merits, backgrounds and flaws");
  for (const [key, text] of findings.unread) if (!ratings.has(key)) missing.push(text);
  missing.push(...findings.notes);
  // Hunger 0 is an empty row of boxes on most sheets, so it is left at the starting value.
  const trackers = parseTrackers(
    { humanity: ratings.get("tracker humanity"), hunger: ratings.get("tracker hunger") || undefined },
    traits,
  );
  return { sheet: { name: cleanName(cleanText(texts.get("name") ?? "", 60)), traits, trackers, story }, missing };
}

function readStory(texts: ReadonlyMap<string, string>, missing: string[]): Story {
  const text = (name: string) => texts.get(`story ${name}`) ?? "";
  /** The app's own spelling of a choice. Anything else is left out and reported. */
  const choice = (label: string, name: string, options: readonly string[]) => {
    const written = plain(text(name)).replace(/^the/, "");
    const found = options.find((option) => plain(option).replace(/^the/, "") === written);
    if (found === undefined) missing.push(text(name) === "" ? label : `${label} (“${text(name).slice(0, 40)}”)`);
    return found ?? "";
  };
  const number = /\d+/.exec(text("generation"))?.[0];
  const generation = GENERATIONS.find((option) => number !== undefined && option === `${Number(number)}th`);
  if (generation === undefined) missing.push("Generation");
  return parseStory({
    concept: text("concept"),
    sire: text("sire"),
    ambition: text("ambition"),
    desire: text("desire"),
    clan: choice("Clan", "clan", CLANS.filter((clan) => Object.hasOwn(CLAN_DISCIPLINES, clan))),
    predatorType: choice("Predator type", "predatorType", Object.keys(PREDATOR_TYPES)),
    age: choice("Age (childer, neonate or ancilla)", "age", ["childer", "neonate", "ancilla"]),
    generation: generation ?? "",
    extraXp: Number(/^\d+$/.exec(text("extraXp"))?.[0] ?? 0),
  });
}
