import { strFromU8, unzipSync } from "fflate";
import { XMLParser } from "fast-xml-parser";

import { ImportError } from "./file-error";

type Rows = string[][];

/** Limits that no character sheet comes near. */
const MAX_UNPACKED = 20_000_000;
const MAX_ROWS = 2000;
const MAX_COLUMNS = 200;
const MAX_TABS = 20;

/** Parts of a workbook that can run code, or reach other files and programs. */
const ACTIVE_PARTS = /vbaproject|macrosheets|dialogsheets|activex|embeddings|externallinks|customui|webextensions|\.bin$|connections\.xml$/i;
/** Excel writes this one for printers. It holds settings only. */
const HARMLESS_PARTS = /^xl\/printersettings\/[^/]+\.bin$/i;
const ACTIVE_TYPES = /macroenabled|vbaproject|ms-excel\.(macrosheet|intlmacrosheet)|activex|oleobject/i;

/** Reads the cells of an .xlsx file, one list of rows for each tab. Formulas are never run: only the result that Excel saved is read. */
export function readWorkbook(bytes: Uint8Array): Rows[] {
  const names: string[] = [];
  let unpacked = 0;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: ({ name, originalSize }) => {
        names.push(name);
        if (!/^(\[content_types\]\.xml|xl\/(workbook|sharedstrings)\.xml|xl\/worksheets\/[^/]+\.xml)$/i.test(name)) return false;
        unpacked += originalSize;
        if (unpacked > MAX_UNPACKED) throw new ImportError("This spreadsheet is too large for a character sheet.");
        return true;
      },
    });
  } catch (error) {
    if (error instanceof ImportError) throw error;
    throw new ImportError("This spreadsheet is damaged or has a password. Save it again without one, and retry.");
  }

  const part = (wanted: string) => {
    const name = Object.keys(files).find((entry) => entry.toLowerCase() === wanted);
    return name === undefined ? undefined : strFromU8(files[name]!);
  };
  const types = part("[content_types].xml");
  if (types === undefined || part("xl/workbook.xml") === undefined) {
    throw new ImportError("This file is not an Excel spreadsheet, whatever its name says.");
  }
  if (ACTIVE_TYPES.test(types) || names.some((name) => ACTIVE_PARTS.test(name) && !HARMLESS_PARTS.test(name))) {
    throw new ImportError(
      "This spreadsheet holds macros, or links to other files or programs, so it was refused. Save a copy as a plain .xlsx or .csv file.",
    );
  }

  const shared = list(record(parseXml(part("xl/sharedstrings.xml") ?? "").sst).si).map(richText);
  const tabs = Object.keys(files)
    .filter((name) => /^xl\/worksheets\//i.test(name))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  if (tabs.length > MAX_TABS) throw new ImportError("This spreadsheet has too many tabs for a character sheet.");
  return tabs.map((name) => readTab(strFromU8(files[name]!), shared));
}

function readTab(xml: string, shared: readonly string[]): Rows {
  const rows = list(record(record(parseXml(xml).worksheet).sheetData).row);
  return rows.slice(0, MAX_ROWS).map((row) => {
    const cells: string[] = [];
    for (const [index, value] of list(record(row).c).entries()) {
      const cell = record(value);
      const column = columnNumber(String(cell["@r"] ?? "")) ?? index;
      if (column < MAX_COLUMNS) cells[column] = cellText(cell, shared);
    }
    return Array.from(cells, (cell) => cell ?? "");
  });
}

function cellText(cell: Record<string, unknown>, shared: readonly string[]): string {
  const value = text(cell.v);
  if (cell["@t"] === "s") return shared[Number(value)] ?? "";
  if (cell["@t"] === "inlineStr") return richText(cell.is);
  if (cell["@t"] === "b") return value === "1" ? "TRUE" : "FALSE";
  return cell["@t"] === "e" ? "" : value;
}

/** "C7" is column 2. */
function columnNumber(reference: string): number | null {
  const letters = /^[A-Z]{1,3}/.exec(reference)?.[0];
  if (letters === undefined) return null;
  return [...letters].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0) - 1;
}

/** Text with more than one font comes in runs. */
function richText(value: unknown): string {
  const entry = record(value);
  return text(entry.t) + list(entry.r).map((run) => text(record(run).t)).join("");
}

function parseXml(xml: string): Record<string, unknown> {
  // Excel never writes a DOCTYPE, which is how XML files attack their reader.
  if (/<!DOCTYPE/i.test(xml)) throw new ImportError("This spreadsheet is not one that Excel or Google Sheets made.");
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@",
    parseTagValue: false,
    parseAttributeValue: false,
    trimValues: false,
    removeNSPrefix: true,
    htmlEntities: true,
  });
  try {
    return record(parser.parse(xml));
  } catch {
    throw new ImportError("This spreadsheet is damaged. Save it again and retry.");
  }
}

/** Reads a .csv file. The separator is a comma, a semicolon (Excel in much of Europe) or a tab. */
export function readCsv(bytes: Uint8Array): Rows {
  let source: string;
  try {
    // Excel saves "Unicode text" as UTF-16, which starts with these two bytes.
    const wide = bytes[0] === 0xff && bytes[1] === 0xfe;
    source = new TextDecoder(wide ? "utf-16le" : "utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Older Excel versions save CSV files this way.
    source = new TextDecoder("windows-1252").decode(bytes);
  }
  if (/[\0-\x08\x0e-\x1f]/.test(source)) throw new ImportError("This file is not a text spreadsheet, whatever its name says.");
  const separator = [",", ";", "\t"]
    .map((mark) => ({ mark, count: source.split(mark).length }))
    .reduce((best, next) => (next.count > best.count ? next : best)).mark;

  const rows: Rows = [[]];
  let cell = "";
  let quoted = false;
  const endCell = () => {
    rows.at(-1)!.push(cell);
    cell = "";
  };
  for (let at = 0; at < source.length; at++) {
    const letter = source[at]!;
    if (quoted) {
      if (letter !== '"') cell += letter;
      else if (source[at + 1] === '"') cell += source[++at];
      else quoted = false;
    } else if (letter === '"' && cell === "") quoted = true;
    else if (letter === separator) endCell();
    else if (letter === "\n") {
      endCell();
      if (rows.length >= MAX_ROWS) return rows;
      rows.push([]);
    } else if (letter !== "\r") cell += letter;
  }
  endCell();
  return rows;
}

/** The text of a tag. One with attributes comes as an object. */
function text(value: unknown): string {
  const content = typeof value === "object" ? record(value)["#text"] : value;
  return typeof content === "string" ? content : "";
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

/** The parser gives a tag that occurs once on its own, and otherwise a list. */
function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : value === undefined ? [] : [value];
}
