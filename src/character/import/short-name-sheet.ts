import { readAdvantage, writeAdvantage } from "../advantage-list";
import { powersOf } from "../discipline-powers";
import { ALL_ATTRIBUTES, CLANS, type AdvantageKind, type Attribute, type Skill } from "../sheet";
import { addText, findLabel, labelKey, plain, type Findings } from "./match-sheet";
import { isTicked, type PdfField } from "./pdf-field";

/**
 * A common fan-made V5 sheet. Its fields have short names, such as "AniKen-3" for the third dot of Animal Ken.
 */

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
const MERIT_SLOTS = 21;

export function isShortNameSheet(fields: readonly PdfField[]): boolean {
  const names = new Set(fields.map((field) => field.name));
  return ["Str-1", "AniKen-1", "Disc1-1", "Merit1-1"].every((name) => names.has(name));
}

/** Gives the fields the names that every other sheet uses. */
export function renameFields(fields: readonly PdfField[]): PdfField[] {
  return fields.flatMap((field) => {
    // Here it is the age in years, not childer, neonate or ancilla.
    if (field.name === "Age") return [];
    const [, base = "", dot = ""] = /^([A-Za-z]+)(-\d+)?$/.exec(field.name) ?? [];
    const name = [ATTRIBUTES, SKILLS, OTHER].find((names) => Object.hasOwn(names, base))?.[base];
    return [name === undefined ? field : { ...field, name: name + dot }];
  });
}

/** Reads what has numbered lines here instead of a field of its own: specialties, Disciplines, merits and convictions. */
export function readLines(fields: readonly PdfField[], findings: Findings) {
  const values = new Map<string, string>();
  for (const { name, value } of fields) {
    if (typeof value === "string" && !values.get(name)) values.set(name, value.trim());
  }
  const text = (name: string) => values.get(name) ?? "";
  const ticked = new Set(fields.filter(isTicked).map((field) => field.name));
  const dots = (name: string) => [1, 2, 3, 4, 5].filter((dot) => ticked.has(`${name}-${dot}`)).length;

  for (const [short, name] of Object.entries(SKILLS)) addText(findings, { kind: "skill", name }, text(`spec${short}`));

  for (let slot = 1; slot <= DISCIPLINE_SLOTS; slot++) {
    const name = text(`Disc${slot}`);
    if (name === "") continue;
    const label = findLabel(name);
    if (label?.kind !== "discipline") {
      findings.notes.push(`Discipline “${name.slice(0, 40)}”`);
      continue;
    }
    const key = labelKey(label);
    if (findings.ratings.has(key)) continue; // Listed twice.
    findings.ratings.set(key, dots(`Disc${slot}`));
    const powers = Array.from({ length: POWER_SLOTS }, (_, line) => text(`Disc${slot}_Ability${line + 1}`)).filter(Boolean);
    const listed = powersOf(label.name);
    addText(
      findings,
      label,
      powers.map((power) => listed.find((entry) => plain(entry.name) === plain(nameOf(power)))?.name ?? power.replace(/\s+/g, " ")).join("\n"),
    );
  }

  const clan = CLANS.find((entry) => plain(entry) === plain(text("Clan"))) ?? "";
  for (let slot = 1; slot <= MERIT_SLOTS; slot++) {
    if (text(`Merit${slot}`) === "") continue;
    findings.advantages.push(readMerit(nameOf(text(`Merit${slot}`)), dots(`Merit${slot}`), clan, findings.notes));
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
  if (/\d/.test(text("tEXP"))) findings.notes.push(`XP from earlier play (the sheet says “${text("tEXP").slice(0, 20)}” in total, so fill in only what is above the starting XP)`);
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
