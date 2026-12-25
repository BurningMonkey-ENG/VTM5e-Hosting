import { ImportError, NOT_A_SHEET } from "./file-error";
import { addRating, addText, findLabel, maxDots, noFindings, type Findings } from "./match-sheet";

/** One box or line of a fillable PDF. A field with several boxes gives several of these with the same name. */
export interface PdfField {
  name: string;
  type: string;
  value: unknown;
  /** The value that this box gives the field when it is ticked. */
  exportValues?: unknown;
}

/**
 * Reads the form fields of a PDF. Scripts in the PDF are never run: many fillable sheets have harmless ones that
 * add up numbers, so having them is no reason to refuse. Files packed inside the PDF are.
 */
export async function readPdfFields(bytes: Uint8Array): Promise<PdfField[]> {
  // The build for older browsers, loaded only when someone picks a PDF.
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  // Browsers read the file in a worker. Node, which runs the tests, has none.
  const port =
    typeof Worker === "undefined"
      ? null
      : new Worker(new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url), { type: "module" });
  // Its types leave out that a port can be a Worker.
  const worker = port && new pdfjs.PDFWorker({ port: port as unknown as null });
  const task = pdfjs.getDocument({ data: bytes, ...(worker && { worker }), enableXfa: false, verbosity: 0 });
  try {
    const pdf = await task.promise;
    const attachments = await pdf.getAttachments();
    if (attachments && [...(attachments instanceof Map ? attachments.keys() : Object.keys(attachments))].length > 0) {
      throw new ImportError("This PDF has other files packed inside it, so it was refused. Save a copy without them.");
    }
    const fields = await pdf.getFieldObjects();
    return Object.values(fields instanceof Map ? Object.fromEntries(fields) : (fields ?? {})).flat() as PdfField[];
  } catch (error) {
    if (error instanceof ImportError) throw error;
    if (error instanceof Error && error.name === "PasswordException") {
      throw new ImportError("This PDF has a password. Save a copy without one, and retry.");
    }
    throw new ImportError("This PDF is damaged, or not a PDF at all.");
  } finally {
    await task.destroy();
    worker?.destroy();
    port?.terminate();
  }
}

/** Matches fields by name: "Strength" with a number or choice, or boxes such as "Strength1" to "Strength5". */
export function readFields(fields: readonly PdfField[]): Findings {
  if (!fields.some((field) => field.type !== "" && field.type !== "button")) {
    throw new ImportError(
      `${NOT_A_SHEET} It has no form fields. A scan, a photo or a printed sheet cannot be read, only a PDF that you filled in on a computer.`,
    );
  }
  const findings = noFindings();
  const groups = new Map<string, PdfField[]>();
  for (const field of fields) {
    // "Strength_3" and "Strength.0" belong to Strength.
    const base = field.name.replace(/[\s._-]*\d+$/, "");
    groups.set(base, [...(groups.get(base) ?? []), field]);
  }
  for (const [base, group] of groups) {
    const label = findLabel(base);
    if (!label) continue;
    const max = maxDots(label);
    if (max === undefined) addText(findings, label, group.map(fieldText).find((value) => value !== "") ?? "");
    else addRating(findings, label, rating(group, max));
  }
  return findings;
}

function rating(group: readonly PdfField[], max: number): number | null {
  const boxes = group.filter((field) => field.type === "checkbox" || field.type === "radiobutton");
  if (boxes.length === 0) {
    const number = group.map(fieldText).find((value) => /^\d{1,2}$/.test(value));
    return number !== undefined && Number(number) <= max ? Number(number) : null;
  }
  const ticked = boxes.filter((field) => field.value !== "Off" && field.value === field.exportValues);
  // Boxes that share a name are one choice: the third one means 3 dots, whatever the others show.
  const oneChoice = boxes.length > 1 && boxes.every((field) => field.name === boxes[0]!.name);
  const dots = oneChoice ? Math.max(0, ...ticked.map((field) => boxes.indexOf(field) + 1)) : ticked.length;
  return dots <= max ? dots : null;
}

const fieldText = (field: PdfField) =>
  field.type !== "checkbox" && field.type !== "radiobutton" && typeof field.value === "string" ? field.value.trim() : "";
