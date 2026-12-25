import { readOwnRows } from "../export/sheet-rows";
import { ImportError } from "./file-error";
import { buildSheet, type ImportedSheet } from "./match-sheet";
import { readFields, readPdfFields } from "./pdf";
import { readTabs } from "./read-grid";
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
  if (["ods", "numbers", "tsv", "txt"].includes(extension)) {
    throw new ImportError(`The app cannot read .${extension} files. Open it in your spreadsheet app and save a copy as .xlsx or .csv.`);
  }
  if (!["pdf", "xlsx", "csv"].includes(extension)) {
    throw new ImportError("Pick a PDF that was filled in on a computer, or an .xlsx or .csv spreadsheet.");
  }
  if (file.size === 0) throw new ImportError("This file is empty.");
  if (file.size > MAX_BYTES) throw new ImportError("This file is larger than 10 MB, which is too large for a character sheet.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const starts = (mark: string) => [...mark].every((letter, index) => bytes[index] === letter.charCodeAt(0));
  const matches = { pdf: starts("%PDF-"), xlsx: starts("PK\x03\x04"), csv: !starts("%PDF-") && !starts("PK") && !starts("MZ") };
  // Excel wraps a workbook with a password in its old file format.
  if (extension === "xlsx" && starts("\xd0\xcf\x11\xe0")) {
    throw new ImportError("This spreadsheet has a password, or is an old Excel file. Save a copy as a plain .xlsx without a password.");
  }
  if (!matches[extension as keyof typeof matches]) {
    throw new ImportError(`This file ends in .${extension}, but it is something else inside.`);
  }

  if (extension === "pdf") return buildSheet(readFields(await readPdfFields(bytes)));
  const tabs = extension === "csv" ? [readCsv(bytes)] : readWorkbook(bytes);
  return readOwnRows(tabs[0] ?? []) ?? buildSheet(readTabs(tabs));
}
