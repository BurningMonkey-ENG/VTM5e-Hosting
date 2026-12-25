import type { AdvantageKind } from "../sheet";
import { addRating, addText, findLabel, maxDots, noFindings, plain, type Findings } from "./match-sheet";

const FILLED = /^[●⬤•◉■☑✓✔xX]+$/u;
const EMPTY = /^[○◯◦□☐oO]+$/u;
const MIXED = /^[●⬤•◉■☑✓✔○◯◦□☐]+$/u;
const KINDS: Record<string, AdvantageKind> = { merit: "merit", background: "background", flaw: "flaw" };

/**
 * Looks for traits in rows of cells. A rating stands to the right of its label: a number, dots such as ●●○○○,
 * or one ticked cell for each dot. Text after it is the specialty or powers.
 */
export function readGrid(rows: readonly (readonly string[])[], findings: Findings = noFindings()): Findings {
  for (const row of rows) {
    const cells = row.map((cell) => cell.trim());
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
      if (dots !== null && (label.kind === "skill" || label.kind === "discipline")) {
        addText(findings, label, textAfter(cells, next));
      }
    }
  }
  return findings;
}

/** The rating that starts at or after `start`, and the place after it. Null when there is none. */
function readRating(cells: readonly string[], start: number, max: number): { dots: number | null; next: number } {
  let at = start;
  while (at < cells.length && cells[at] === "") at++;
  if (/^\d{1,2}([.,]0+)?$/.test(cells[at] ?? "")) {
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

function countDots(cell: string): number | null {
  if (cell === "TRUE") return 1; // A ticked checkbox in Google Sheets or Excel.
  if (cell === "FALSE") return 0;
  if (FILLED.test(cell)) return [...cell].length;
  if (EMPTY.test(cell)) return 0;
  return MIXED.test(cell) ? [...cell].filter((mark) => FILLED.test(mark)).length : null;
}

/** The next cell with text, unless that is another label. */
function textAfter(cells: readonly string[], start: number): string {
  const text = cells.slice(start).find((cell) => cell !== "") ?? "";
  return findLabel(text) ? "" : text;
}
