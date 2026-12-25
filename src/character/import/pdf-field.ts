/** One box or line of a fillable PDF. A field with several boxes gives several of these with the same name. */
export interface PdfField {
  name: string;
  type: string;
  value: unknown;
  /** The value that this box gives the field when it is ticked. */
  exportValues?: unknown;
  /** The page, counted from 0, and the corners on it. */
  page?: number;
  rect?: number[];
}

/** The number at the end of a name, as in "Strength-3". */
const dotNumber = (field: PdfField) => Number(/\d+$/.exec(field.name)?.[0] ?? 1);

/**
 * Dots in a row of numbered boxes. The last ticked one counts, because some players tick only the fourth box for
 * 4 dots. Numbers can start at 0 or 1.
 */
export function dotsInRow(row: readonly PdfField[]): number {
  const first = Math.min(1, ...row.map(dotNumber));
  return Math.max(0, ...row.filter(isTicked).map((field) => dotNumber(field) - first + 1));
}

export const isTicked = (field: PdfField) =>
  (field.type === "checkbox" || field.type === "radiobutton") && field.value !== "Off" && field.value === field.exportValues;
