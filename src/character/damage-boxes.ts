import type { Damage } from "./sheet";

export type DamageMark = "empty" | "superficial" | "aggravated";

/** Counts of damage as marks, from the left. */
export const sortedMarks = (max: number, { superficial, aggravated }: Damage): DamageMark[] =>
  Array.from({ length: max }, (_, index) =>
    index < aggravated ? "aggravated" : index < aggravated + superficial ? "superficial" : "empty",
  );

export const countMarks = (marks: readonly DamageMark[]): Damage => ({
  superficial: marks.filter((mark) => mark === "superficial").length,
  aggravated: marks.filter((mark) => mark === "aggravated").length,
});

/**
 * The marks after a press on one box. An empty box takes superficial damage, together with every empty box before it.
 * Superficial damage turns aggravated, and aggravated damage clears.
 */
export function pressBox(marks: readonly DamageMark[], pressed: number): DamageMark[] {
  if (marks[pressed] === "empty") {
    return marks.map((mark, index) => (index <= pressed && mark === "empty" ? "superficial" : mark));
  }
  return marks.map((mark, index) => (index !== pressed ? mark : mark === "superficial" ? "aggravated" : "empty"));
}
