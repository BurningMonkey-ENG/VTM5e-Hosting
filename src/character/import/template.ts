import { GROUPS, ATTRIBUTES, SKILLS, traitName } from "../sheet";

/** An empty sheet to fill in with Excel, Google Sheets or Numbers. `readGrid` finds every row of it. */
export function templateCsv(): string {
  const rows: string[][] = [
    ["Name", ""],
    ["Clan", ""],
    ["Generation", ""],
    ["Age", ""],
    ["Predator type", ""],
    ["Concept", ""],
    ["Sire", ""],
    ["Ambition", ""],
    ["Desire", ""],
    ["XP from earlier play", ""],
    [],
    ["Attributes", "Dots"],
    ...GROUPS.flatMap((group) => ATTRIBUTES[group].map((name) => [traitName(name), ""])),
    [],
    ["Skills", "Dots", "Specialties"],
    ...GROUPS.flatMap((group) => SKILLS[group].map((name) => [traitName(name), "", ""])),
    [],
    ["Disciplines", "Dots", "Powers"],
    ["Write the name here", "", ""],
    ["", "", ""],
    ["", "", ""],
    [],
    ["Merit, background or flaw", "Which one", "Dots"],
    ["Merit", "", ""],
    ["Background", "", ""],
    ["Flaw", "", ""],
    [],
    ["Blood Potency", ""],
    ["Humanity", ""],
    ["Hunger", ""],
  ];
  return rows.map((row) => row.map((cell) => (cell.includes(",") ? `"${cell}"` : cell)).join(",")).join("\r\n");
}
