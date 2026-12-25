import { ImportError, NOT_A_SHEET } from "./file-error";
import { addRating, addText, findLabel, maxDots, noFindings, type Findings } from "./match-sheet";
import { dotsInRow, isTicked, type PdfField } from "./pdf-field";
import { isHumanityButton, knownSheet, readLines, renameFields } from "./known-sheets";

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
    const found = await pdf.getFieldObjects();
    const fields = Object.values(found instanceof Map ? Object.fromEntries(found) : (found ?? {})).flat() as PdfField[];
    return await tickDrawnBoxes(fields, async (page) => drawnMarks(await (await pdf.getPage(page + 1)).getOperatorList(), pdfjs.OPS));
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

/**
 * Humanity can be a row of buttons, which have no value. Some exports draw a tick on the page over each one, and
 * the official sheet writes a tick on the button itself. This turns those buttons into boxes. Without any tick they
 * stay buttons, because their state is not known then.
 */
async function tickDrawnBoxes(fields: PdfField[], marksOn: (page: number) => Promise<Point[]>): Promise<PdfField[]> {
  const sheet = knownSheet(fields);
  const isBox = (field: PdfField) => sheet !== undefined && isHumanityButton(sheet, field);
  const first = fields.find(isBox);
  if (!first) return fields;
  const marks = await marksOn(first.page ?? 0);
  const covered = ({ rect }: PdfField) => {
    const [left, bottom, right, top] = rect as [number, number, number, number];
    return marks.some(([x, y]) => x > left && x < right && y > bottom && y < top);
  };
  if (!fields.some((field) => isBox(field) && covered(field))) return fields;
  return fields.map((field) =>
    isBox(field) ? { ...field, type: "checkbox", value: covered(field) ? "Yes" : "Off", exportValues: "Yes" } : field,
  );
}

type Point = [x: number, y: number];
type Matrix = [number, number, number, number, number, number];

/** The middle of every image on a page, apart from those in a form field, and of every form field that shows a ✔. */
function drawnMarks(list: { fnArray: number[]; argsArray: unknown[] }, ops: Record<string, number>): Point[] {
  const points: Point[] = [];
  const saved: Matrix[] = [];
  let now: Matrix = [1, 0, 0, 1, 0, 0];
  let field: Point | undefined;
  for (const [index, op] of list.fnArray.entries()) {
    if (op === ops.beginAnnotation) {
      const [left, bottom, right, top] = (list.argsArray[index] as [string, number[]])[1] as Matrix;
      field = [(left + right) / 2, (bottom + top) / 2];
    } else if (op === ops.endAnnotation) field = undefined;
    else if (field) {
      if (op === ops.showText && showsTick(list.argsArray[index])) points.push(field);
    }
    else if (op === ops.save) saved.push(now);
    else if (op === ops.restore) now = saved.pop() ?? now;
    else if (op === ops.transform) {
      const [a, b, c, d, e, f] = now;
      const [g, h, i, j, k, l] = list.argsArray[index] as Matrix;
      now = [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
    } else if (op === ops.paintImageXObject || op === ops.paintInlineImageXObject) {
      // An image fills the square from 0 to 1.
      points.push([(now[0] + now[2]) / 2 + now[4], (now[1] + now[3]) / 2 + now[5]]);
    }
  }
  return points;
}

/** The other mark that the official sheet can write is a ✕, which is not a dot of Humanity. */
const showsTick = (args: unknown) =>
  (args as [(number | { fontChar?: string; unicode?: string } | null)[]])[0].some(
    // Which of the two holds the mark depends on how the PDF names its symbol font.
    (glyph) => typeof glyph === "object" && (glyph?.fontChar === "✔" || glyph?.unicode === "✔"),
  );

/** Matches fields by name: "Strength" with a number or choice, or boxes such as "Strength1" to "Strength5". */
export function readFields(found: readonly PdfField[]): Findings {
  const known = knownSheet(found);
  const fields = known ? renameFields(known, found) : found;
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
    const label = fieldLabel(base);
    if (!label) continue;
    const max = maxDots(label);
    if (max === undefined) addText(findings, label, group.map(fieldText).find((value) => value !== "") ?? "");
    else addRating(findings, label, rating(group, max));
  }
  if (known) readLines(known, found, findings);
  if (findings.seen.size === 0) {
    throw new ImportError(
      "The app does not know the form fields of this PDF, so nothing was imported. If it is a V5 sheet, fill in the empty spreadsheet instead.",
    );
  }
  return findings;
}

/** "Page1.Strength" and "dots_Strength" are Strength. Only for dots, because "Player Name" is not the character's name. */
function fieldLabel(base: string) {
  const whole = findLabel(base);
  if (whole) return whole;
  const parts = base.split(/[^\p{L}]+/u).filter(Boolean);
  for (let start = 1; start < parts.length; start++) {
    const label = findLabel(parts.slice(start).join(" "));
    if (label && maxDots(label) !== undefined) return label;
  }
  return undefined;
}

function rating(group: readonly PdfField[], max: number): number | null {
  const boxes = group.filter((field) => field.type === "checkbox" || field.type === "radiobutton");
  if (boxes.length === 0) {
    const number = group.map(fieldText).find((value) => /^\d{1,2}$/.test(value));
    return number !== undefined && Number(number) <= max ? Number(number) : null;
  }
  const ticked = boxes.filter(isTicked);
  // Boxes that share a name are one choice: the third one means 3 dots, whatever the others show.
  const oneChoice = boxes.length > 1 && boxes.every((field) => field.name === boxes[0]!.name);
  const dots = oneChoice ? Math.max(0, ...ticked.map((field) => boxes.indexOf(field) + 1)) : dotsInRow(boxes);
  return dots <= max ? dots : null;
}

const fieldText = (field: PdfField) =>
  field.type !== "checkbox" && field.type !== "radiobutton" && typeof field.value === "string" ? field.value.trim() : "";
