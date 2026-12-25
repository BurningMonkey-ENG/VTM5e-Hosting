import { ImportError } from "./file-error";
import { buildSheet, noFindings, type ImportedSheet } from "./match-sheet";
import { readFields, readPdfFields } from "./pdf";
import { readGrid } from "./read-grid";
import { readCsv, readWorkbook } from "./spreadsheet";

const MAX_BYTES = 10_000_000;

/**
 * Reads a character sheet from a file, in the browser of the person who picked it. The file itself is never sent.
 * What a file is comes from its first bytes, not from its name. Throws an ImportError when it is refused.
 */
export async function readSheetFile(file: { name: string; size: number; arrayBuffer: () => Promise<ArrayBuffer> }): Promise<ImportedSheet> {
  const extension = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase() ?? "";
  if (["xlsm", "xltm", "xlam", "xlsb", "xla", "xll", "xls", "xlt"].includes(extension)) {
    throw new ImportError(`Files that end in .${extension} can hold macros, so they are refused. Save a copy as .xlsx or .csv.`);
  }
  if (!["pdf", "xlsx", "csv"].includes(extension)) {
    throw new ImportError("Pick a PDF that was filled in on a computer, or an .xlsx or .csv spreadsheet.");
  }
  if (file.size === 0) throw new ImportError("This file is empty.");
  if (file.size > MAX_BYTES) throw new ImportError("This file is larger than 10 MB, which is too large for a character sheet.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const starts = (mark: string) => [...mark].every((letter, index) => bytes[index] === letter.charCodeAt(0));
  const matches = { pdf: starts("%PDF-"), xlsx: starts("PK\x03\x04"), csv: !starts("%PDF-") && !starts("PK") && !starts("MZ") };
  if (!matches[extension as keyof typeof matches]) {
    throw new ImportError(`This file ends in .${extension}, but it is something else inside.`);
  }

  if (extension === "pdf") return buildSheet(readFields(await readPdfFields(bytes)));
  const findings = noFindings();
  for (const rows of extension === "csv" ? [readCsv(bytes)] : readWorkbook(bytes)) readGrid(rows, findings);
  return buildSheet(findings);
}
