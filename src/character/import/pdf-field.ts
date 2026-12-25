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

export const isTicked = (field: PdfField) =>
  (field.type === "checkbox" || field.type === "radiobutton") && field.value !== "Off" && field.value === field.exportValues;
