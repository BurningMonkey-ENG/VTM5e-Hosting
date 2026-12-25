import { cleanText } from "@/text/plain-text";
import { ALL_ATTRIBUTES, type AdvantageKind } from "../sheet";
import { addRating, addText, findLabel, labelKey, maxDots, noFindings, plain, type Findings } from "./match-sheet";

const FILLED = /^[●⬤⚫•◉■▪◼⬛◆♦★☑☒✅✓✔✗✘*xX]+$/u;
const EMPTY = /^[○◯⚪◦□▫◻⬜◇♢☆☐oO.-]+$/u;
const MIXED = /^[●⬤⚫•◉■▪◼⬛◆♦★☑☒✅✓✔✗✘*○◯⚪◦□▫◻⬜◇♢☆☐]+$/u;
/** The app draws no difference between a plain mark and its emoji, which adds this character. */
const EMOJI_FORM = /\ufe0f/g;
const KINDS: Record<string, AdvantageKind> = { merit: "merit", background: "background", flaw: "flaw" };

/**
 * Reads tabs with the dots to the right of their label. When that does not give every attribute, it tries
 * the dots below their label, and then to the left.
 */
export function readTabs(tabs: readonly (readonly (readonly string[])[])[]): Findings {
  const readAll = (turn: (rows: readonly (readonly string[])[]) => readonly (readonly string[])[]) => {
    const findings = noFindings();
    for (const rows of tabs) readGrid(turn(rows), findings);
    return findings;
  };
  const complete = (findings: Findings) => ALL_ATTRIBUTES.every((name) => findings.ratings.has(`attribute ${name}`));
  const toTheRight = readAll((rows) => rows);
  if (complete(toTheRight)) return toTheRight;
  const below = readAll((rows) =>
    Array.from({ length: Math.max(0, ...rows.map((row) => row.length)) }, (_, column) => rows.map((row) => row[column] ?? "")),
  );
  if (complete(below)) return below;
  const toTheLeft = readAll((rows) => rows.map((row) => [...row].reverse()));
  return complete(toTheLeft) ? toTheLeft : toTheRight;
}

/**
 * Looks for traits in rows of cells. A rating stands to the right of its label: a number, dots such as ●●○○○,
 * or one ticked cell for each dot. Text after it is the specialty or powers.
 */
export function readGrid(rows: readonly (readonly string[])[], findings: Findings = noFindings()): Findings {
  for (const row of rows) {
    const cells = row.flatMap((cell) => splitCell(cleanText(cell).replace(EMOJI_FORM, "").trim()));
    const kind = Object.hasOwn(KINDS, plain(cells[0] ?? "")) ? KINDS[plain(cells[0]!)] : undefined;
    if (kind) {
      const rating = readRating(cells, 2, 5);
      if (cells[1] && rating.dots) findings.advantages.push({ kind, name: cells[1], dots: rating.dots });
      continue;
    }
    for (const [index, cell] of cells.entries()) {
      const label = findLabel(cell);
      if (!label) continue;
      const max = maxDots(label);
      if (max === undefined) {
        addText(findings, label, textAfter(cells, index + 1));
        continue;
      }
      const { dots, next } = readRating(cells, index + 1, max);
      addRating(findings, label, dots);
      // Something stands there that could be a rating, so the player should know that it was not understood.
      const text = textAfter(cells, index + 1);
      if (dots === null && text !== "" && index + 1 < cells.length && cells[index + 1] === text) {
        findings.unread.set(labelKey(label), `${cells[index]} (“${text.slice(0, 20)}”)`);
      }
      if (dots !== null && (label.kind === "skill" || label.kind === "discipline")) {
        addText(findings, label, textAfter(cells, next));
      }
    }
  }
  return findings;
}

/** "Strength: 3", "Strength ●●○" and "Brawl (Knives)" in one cell become two cells or three. */
function splitCell(cell: string): string[] {
  if (cell.length > 80) return [cell];
  const [, name = "", specialty, rest = ""] = /^([\p{L} ]+?)\s*(?:\(([^)]*)\))?\s*:?\s*([^\p{L}\s(][^\p{L}]*|[xX]+|)$/u.exec(cell) ?? [];
  const label = findLabel(name);
  if (!label || maxDots(label) === undefined) return [cell];
  if (rest !== "") return specialty ? [name, rest, specialty] : [name, rest];
  return label.kind === "skill" && specialty ? [name, `(${specialty})`] : [cell];
}

/** The rating that starts at or after `start`, and the place after it. Null when there is none. */
function readRating(cells: readonly string[], start: number, max: number): { dots: number | null; next: number } {
  let at = start;
  while (at < cells.length && cells[at] === "") at++;
  // "Brawl (Knives)" has its specialty before its dots.
  if (/^\(.*\)$/.test(cells[at] ?? "")) {
    const { dots, next } = readRating(cells, at + 1, max);
    return { dots, next: dots === null ? next : at };
  }
  // "3", "3.0" or "3/5".
  if (/^\d{1,2}([.,]0+)?(\s*\/\s*(5|10))?$/.test(cells[at] ?? "")) {
    const dots = parseInt(cells[at]!, 10);
    return dots <= max ? { dots, next: at + 1 } : { dots: null, next: at };
  }
  let dots: number | null = null;
  // One cell for each dot. Empty cells between ticked ones count as dots that are not there.
  let next = at;
  for (; at < cells.length && at < start + max; at++) {
    const count = countDots(cells[at]!);
    if (count === null) {
      if (cells[at] === "") continue;
      break;
    }
    dots = (dots ?? 0) + count;
    next = at + 1;
  }
  return dots !== null && dots <= max ? { dots, next } : { dots: null, next: start };
}

function countDots(text: string): number | null {
  const cell = text.replace(/\s/g, "");
  if (cell === "TRUE") return 1; // A ticked checkbox in Google Sheets or Excel.
  if (cell === "FALSE") return 0;
  if (FILLED.test(cell)) return [...cell].length;
  if (EMPTY.test(cell)) return 0;
  return MIXED.test(cell) ? [...cell].filter((mark) => FILLED.test(mark)).length : null;
}

/** The next cell with text, unless that is another label. */
function textAfter(cells: readonly string[], start: number): string {
  const text = cells.slice(start).find((cell) => cell !== "") ?? "";
  return findLabel(text) ? "" : text.replace(/^\((.*)\)$/, "$1");
}
