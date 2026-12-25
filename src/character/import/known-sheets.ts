import { readAdvantage, writeAdvantage } from "../advantage-list";
import { powersOf } from "../discipline-powers";
import { ALL_ATTRIBUTES, CLANS, type AdvantageKind, type Attribute, type Skill } from "../sheet";
import { addText, findLabel, labelKey, plain, type Findings } from "./match-sheet";
import { dotsInRow, type PdfField } from "./pdf-field";

/**
 * Sheets that name some of their fields in their own way:
 * - "short names": a common fan-made V5 sheet, with "AniKen-3" for the third dot of Animal Ken.
 * - "official": the fillable sheet of the publisher. It names traits in full, but Disciplines are "main1-3",
 *   advantages are "adflaw1-3", and Humanity is a row of buttons called "Button7.0" to "Button7.9".
 */
export type KnownSheet = "short names" | "official";

const ATTRIBUTES: Record<string, Attribute> = Object.fromEntries(
  ALL_ATTRIBUTES.map((name) => [name.charAt(0).toUpperCase() + name.slice(1, 3), name]),
);
/** Some skills are shortened in two ways: one for the dots, and one for the specialty. "Fri" is a typo in the sheet. */
const SKILLS: Record<string, Skill> = {
  Ath: "athletics", Bra: "brawl", Cra: "craft", Dri: "drive", Fri: "firearms", Fir: "firearms", Lar: "larceny",
  Mel: "melee", Ste: "stealth", Stea: "stealth", Sur: "survival",
  AniKen: "animalKen", Etiq: "etiquette", Insi: "insight", Inti: "intimidation", Lead: "leadership", Lea: "leadership",
  Perf: "performance", Pers: "persuasion", Stre: "streetwise", Stree: "streetwise", Subt: "subterfuge",
  Acad: "academics", Awar: "awareness", Fina: "finance", Inve: "investigation", Medi: "medicine", Occu: "occult",
  Poli: "politics", Scie: "science", Tech: "technology",
};
const OTHER: Record<string, string> = { dH: "hunger", pcConcept: "concept" };

const KINDS: readonly AdvantageKind[] = ["merit", "background", "flaw"];
const DISCIPLINE_SLOTS = 6;
const POWER_SLOTS = 5;

/** Where each sheet keeps its numbered lines. The dots of a line are its `dots` name with "-1" to "-5". */
const LINES = {
  "short names": {
    discipline: (slot: number) => ({ name: `Disc${slot}`, dots: `Disc${slot}`, power: (line: number) => `Disc${slot}_Ability${line}` }),
    advantage: (slot: number) => ({ name: `Merit${slot}`, dots: `Merit${slot}` }),
    advantages: 21,
    totalXp: "tEXP",
  },
  official: {
    discipline: (slot: number) => ({
      name: `Main${slot}`,
      dots: `main${slot}`,
      power: (line: number) => (slot === 1 ? `Row${line}` : `Row${line}_${slot}`),
    }),
    advantage: (slot: number) => ({ name: `adflaw${slot}`, dots: `adflaw${slot}` }),
    advantages: 11,
    totalXp: "totalxp",
  },
};

export function knownSheet(fields: readonly PdfField[]): KnownSheet | undefined {
  const names = new Set(fields.map((field) => field.name));
  const has = (...wanted: string[]) => wanted.every((name) => names.has(name));
  if (has("Str-1", "AniKen-1", "Disc1-1", "Merit1-1")) return "short names";
  if (has("strength1", "main1-1", "adflaw1-1", "potency1")) return "official";
  return undefined;
}

/** Humanity is a row of buttons on both sheets. */
export const isHumanityButton = (sheet: KnownSheet, field: PdfField) =>
  field.type === "button" && field.rect?.length === 4 && (sheet === "official" ? /^Button7\.\d$/ : /^Humanity-\d+$/).test(field.name);

/** Gives the fields the names that every other sheet uses. */
export function renameFields(sheet: KnownSheet, fields: readonly PdfField[]): PdfField[] {
  if (sheet === "official") {
    return fields.map((field) => ({ ...field, name: field.name.replace(/^potency(?=\d)/, "bloodPotency").replace(/^Button7\./, "Humanity-") }));
  }
  return fields.flatMap((field) => {
    // Here it is the age in years, not childer, neonate or ancilla.
    if (field.name === "Age") return [];
    const [, base = "", dot = ""] = /^([A-Za-z]+)(-\d+)?$/.exec(field.name) ?? [];
    const name = [ATTRIBUTES, SKILLS, OTHER].find((names) => Object.hasOwn(names, base))?.[base];
    return [name === undefined ? field : { ...field, name: name + dot }];
  });
}

/** Reads what has numbered lines here instead of a field of its own: specialties, Disciplines, merits and convictions. */
export function readLines(sheet: KnownSheet, fields: readonly PdfField[], findings: Findings) {
  const values = new Map<string, string>();
  for (const { name, value } of fields) {
    if (typeof value === "string" && !values.get(name)) values.set(name, value.trim());
  }
  const text = (name: string) => values.get(name) ?? "";
  const dots = (name: string) => dotsInRow(fields.filter((field) => /^-[1-5]$/.test(field.name.slice(name.length)) && field.name.startsWith(name)));
  const lines = LINES[sheet];

  if (sheet === "official") readSpecialtiesBeside(fields, findings);
  else for (const [short, name] of Object.entries(SKILLS)) addText(findings, { kind: "skill", name }, text(`spec${short}`));

  for (let slot = 1; slot <= DISCIPLINE_SLOTS; slot++) {
    const line = lines.discipline(slot);
    const name = text(line.name);
    if (name === "") continue;
    const label = findLabel(name);
    if (label?.kind !== "discipline") {
      findings.notes.push(`Discipline “${name.slice(0, 40)}”`);
      continue;
    }
    const key = labelKey(label);
    if (findings.ratings.has(key)) continue; // Listed twice.
    findings.ratings.set(key, dots(line.dots));
    const powers = Array.from({ length: POWER_SLOTS }, (_, index) => text(line.power(index + 1))).filter(Boolean);
    const listed = powersOf(label.name);
    addText(
      findings,
      label,
      powers.map((power) => listed.find((entry) => plain(entry.name) === plain(nameOf(power)))?.name ?? power.replace(/\s+/g, " ")).join("\n"),
    );
  }

  const clan = CLANS.find((entry) => plain(entry) === plain(text("Clan"))) ?? "";
  for (let slot = 1; slot <= lines.advantages; slot++) {
    const line = lines.advantage(slot);
    if (text(line.name) === "") continue;
    findings.advantages.push(readMerit(nameOf(text(line.name)), dots(line.dots), clan, findings.notes));
  }

  if (sheet === "official") {
    // One box holds both, so nothing tells them apart.
    const both = paragraphs(text("Touchstones Convictions"));
    for (const conviction of both) findings.convictions.push({ conviction, touchstone: "" });
    if (both.length > 0) findings.notes.push("Touchstones (this sheet has one box for both, so all of it comes in as convictions)");
  }
  // The label on the page says Generation or Title, depending on the version. The field is called Title in both.
  const generation = text("Title");
  if (/^1\d(th)?$/i.test(generation)) addText(findings, { kind: "story", name: "generation" }, generation);
  const convictions = paragraphs(text("Convictions"));
  const touchstones = paragraphs(text("touchstoneNotes"));
  for (let index = 0; index < Math.max(convictions.length, touchstones.length); index++) {
    findings.convictions.push({ conviction: convictions[index] ?? "", touchstone: touchstones[index] ?? "" });
  }
  // The total includes the starting XP, which depends on an age that this sheet does not have.
  const total = text(lines.totalXp);
  if (/\d/.test(total)) findings.notes.push(`XP from earlier play (the sheet says “${total.slice(0, 20)}” in total, so fill in only what is above the starting XP)`);
}

/** The lines for specialties have names such as "AT.1.1.2.7", so the skill is the one whose first box comes right after. */
function readSpecialtiesBeside(fields: readonly PdfField[], findings: Findings) {
  const lines = fields.filter((field) => /^AT\./.test(field.name) && typeof field.value === "string" && field.rect);
  for (const box of fields) {
    const label = /1$/.test(box.name) ? findLabel(box.name) : undefined;
    if (label?.kind !== "skill" || !box.rect) continue;
    const [left, bottom, , top] = box.rect as [number, number, number, number];
    const middle = (bottom + top) / 2;
    const line = lines.find(({ rect }) => Math.abs(rect![2]! - left) < 12 && rect![1]! < middle && middle < rect![3]!);
    if (line) addText(findings, label, line.value as string);
  }
}

/** Merits, backgrounds and flaws share one list here, so the app's own lists tell them apart. */
function readMerit(name: string, dots: number, clan: string, notes: string[]) {
  const known = KINDS.flatMap((kind) => {
    const entry = readAdvantage(kind, clan, name);
    return entry ? [{ kind, name: writeAdvantage(entry.option.name, entry.detail), option: entry.option }] : [];
  });
  const found = known.find(({ option }) => option.min <= dots && dots <= option.max) ?? known[0];
  if (found) return { kind: found.kind, name: found.name, dots };
  notes.push(`“${name.slice(0, 40)}” (not on the app’s lists, so it comes in as a merit)`);
  return { kind: "merit" as const, name, dots };
}

/** Some exports write a summary after the name, as in "Name: what it does". */
const nameOf = (line: string) => (/^([^:\n]+):/.exec(line)?.[1] ?? line).replace(/\s+/g, " ").trim();
const paragraphs = (text: string) => text.split(/\r\n\s*\r\n|[\r\n]\s*[\r\n]/).map((entry) => entry.trim()).filter(Boolean);
