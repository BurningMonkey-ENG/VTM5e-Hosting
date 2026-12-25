import { cleanName, cleanText } from "@/text/plain-text";
import type { Sheet } from "../changes";
import { SKILL_SPREADS } from "../creation";
import type { ImportedSheet } from "../import/match-sheet";
import { ATTRIBUTES, GROUPS, parseStory, parseTrackers, parseTraits, SKILLS, traitName } from "../sheet";
import { writeWorkbook, type Cell } from "./workbook";

/** The first cell of every exported sheet. The import knows its own files by it, and reads them in full. */
const MARK = "V5 table character sheet";

const STORY = {
  concept: "Concept",
  clan: "Clan",
  generation: "Generation",
  age: "Age",
  predatorType: "Predator type",
  sire: "Sire",
  ambition: "Ambition",
  desire: "Desire",
  skillBuild: "Skill build",
  extraXp: "XP from earlier play",
} as const;

/** The first row of each part, which is how the import finds it. */
const HEADINGS = {
  about: ["About", "Answer"],
  convictions: ["Convictions", "Conviction", "Touchstone"],
  attributes: ["Attributes", "Dots"],
  skills: ["Skills", "Dots", "Specialties"],
  disciplines: ["Disciplines", "Dots", "Powers"],
  advantages: ["Merits, backgrounds and flaws", "Which one", "Dots", "Dice on rolls", "When it applies"],
  trackers: ["Trackers", "Now"],
  damage: ["Damage", "Superficial", "Aggravated"],
} as const;
type Part = keyof typeof HEADINGS;

/** Everything on a sheet, as rows that `readOwnRows` turns back into the same sheet. */
export function sheetRows({ name, traits, trackers, story }: Sheet): Cell[][] {
  const build = SKILL_SPREADS.find((choice) => choice.build === story.skillBuild)?.name ?? "";
  const parts: Record<Part, Cell[][]> = {
    about: [
      ["Name", name],
      ...Object.entries(STORY).map(([key, label]) => [label, key === "skillBuild" ? build : story[key as keyof typeof STORY]]),
    ],
    convictions: story.convictions.map((entry) => ["Conviction", entry.conviction, entry.touchstone]),
    attributes: GROUPS.flatMap((group) => ATTRIBUTES[group].map((key) => [traitName(key), traits.attributes[key]])),
    skills: GROUPS.flatMap((group) =>
      SKILLS[group].map((key) => [traitName(key), traits.skills[key].dots, traits.skills[key].specialties]),
    ),
    disciplines: traits.disciplines.map((entry) => [entry.name, entry.dots, entry.powers]),
    advantages: traits.advantages.map((entry) => [traitName(entry.kind), entry.name, entry.dots, entry.dice, entry.when]),
    trackers: [
      ["Blood Potency", traits.bloodPotency],
      ["Humanity", trackers.humanity],
      ["Stains", trackers.stains],
      ["Hunger", trackers.hunger],
    ],
    damage: [
      ["Health", trackers.health.superficial, trackers.health.aggravated],
      ["Willpower", trackers.willpower.superficial, trackers.willpower.aggravated],
    ],
  };
  return [[MARK], ...Object.entries(parts).flatMap(([part, rows]) => [[], [...HEADINGS[part as Part]], ...rows])];
}

export function sheetWorkbook(sheet: Sheet): Uint8Array {
  const rows = sheetRows(sheet);
  const headings = new Set([0, ...rows.flatMap((row, index) => (headingOf(row.map(String)) ? [index] : []))]);
  return writeWorkbook("Character", rows, headings, [30, 40, 40, 14, 40]);
}

/**
 * Reads the rows of an exported sheet, also after changes in a spreadsheet app. Null when it is another file.
 * The parsers clamp every value, as they do for any sheet.
 */
export function readOwnRows(rows: readonly (readonly string[])[]): ImportedSheet | null {
  if (rows[0]?.[0]?.trim() !== MARK) return null;
  const parts = Object.fromEntries(Object.keys(HEADINGS).map((part) => [part, [] as string[][]])) as Record<Part, string[][]>;
  let part: Part | undefined;
  for (const row of rows.slice(1)) {
    const heading = headingOf(row);
    if (heading) part = heading;
    else if (part && row.some((cell) => cell !== "")) parts[part].push([...row]);
  }

  const missing: string[] = [];
  /** Undefined when the cell is empty or no number, so that the parser uses its starting value. */
  const number = (name: string, cell = "") => {
    const text = cell.trim().replace("−", "-");
    if (/^-?\d+([.,]0+)?$/.test(text)) return parseInt(text, 10);
    if (text !== "") missing.push(`${name} (“${text.slice(0, 20)}”)`);
    return undefined;
  };
  const row = (from: Part, label: string) => {
    const found = parts[from].find(([first = ""]) => first.trim() === label);
    if (!found) missing.push(label);
    return found ?? [];
  };

  const about = Object.fromEntries(Object.entries(STORY).map(([key, label]) => [key, row("about", label)[1] ?? ""]));
  const story = parseStory({
    ...about,
    age: about.age!.trim().toLowerCase(),
    skillBuild: SKILL_SPREADS.find((choice) => choice.name === about.skillBuild!.trim())?.build,
    extraXp: number(STORY.extraXp, about.extraXp),
    convictions: parts.convictions.map(([, conviction, touchstone]) => ({ conviction, touchstone })),
  });
  if (about.age!.trim() !== "" && story.age === "") missing.push(`Age (“${about.age!.slice(0, 20)}”)`);
  if (about.skillBuild!.trim() !== "" && story.skillBuild === "") missing.push(`Skill build (“${about.skillBuild!.slice(0, 20)}”)`);

  const traits = parseTraits({
    attributes: Object.fromEntries(
      GROUPS.flatMap((group) => ATTRIBUTES[group].map((key) => [key, number(traitName(key), row("attributes", traitName(key))[1])])),
    ),
    skills: Object.fromEntries(
      GROUPS.flatMap((group) =>
        SKILLS[group].map((key) => {
          const [, dots, specialties] = row("skills", traitName(key));
          return [key, { dots: number(traitName(key), dots), specialties }];
        }),
      ),
    ),
    disciplines: parts.disciplines.map(([name = "", dots, powers]) => ({ name, dots: number(name, dots), powers })),
    advantages: parts.advantages.map(([kind = "", name = "", dots, dice, when]) => ({
      kind: kind.trim().toLowerCase(),
      name,
      dots: number(name, dots),
      dice: number(name, dice),
      when,
    })),
    bloodPotency: number("Blood Potency", row("trackers", "Blood Potency")[1]),
  });
  const damage = (label: string) => {
    const [, superficial, aggravated] = row("damage", label);
    return { superficial: number(label, superficial), aggravated: number(label, aggravated) };
  };
  const tracker = (label: string) => number(label, row("trackers", label)[1]);
  const trackers = parseTrackers(
    { humanity: tracker("Humanity"), stains: tracker("Stains"), hunger: tracker("Hunger"), health: damage("Health"), willpower: damage("Willpower") },
    traits,
  );
  return { sheet: { name: cleanName(cleanText(row("about", "Name")[1] ?? "", 60)), traits, trackers, story }, missing };
}

/** The part that starts at this row. A trait never looks like one, because it has a number in its second cell. */
function headingOf(row: readonly string[]): Part | undefined {
  return (Object.keys(HEADINGS) as Part[]).find((part) => HEADINGS[part].every((cell, index) => row[index]?.trim() === cell));
}
