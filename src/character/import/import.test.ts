import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { ALL_ATTRIBUTES, ALL_SKILLS, traitName } from "../sheet";
import { readSheetFile } from "./read-file";
import { templateCsv } from "./template";

const read = (name: string, content: Uint8Array | string) => {
  const bytes = typeof content === "string" ? strToU8(content) : content;
  return readSheetFile({ name, size: bytes.length, arrayBuffer: async () => bytes.slice().buffer as ArrayBuffer });
};

type Cell = string | number | boolean | undefined;
const BASIC: Cell[][] = [...ALL_ATTRIBUTES, ...ALL_SKILLS].map((name) => [traitName(name), 2]);
const csv = (rows: Cell[][], separator = ",") =>
  rows.map((row) => row.map((cell) => (cell === true ? "TRUE" : cell === false ? "FALSE" : `"${cell ?? ""}"`)).join(separator)).join("\r\n");

/** A small .xlsx, with shared strings, a rich text one and a formula, the way Excel writes them. */
function workbook(rows: Cell[][], extra: Record<string, string> = {}, types = "spreadsheetml.sheet.main+xml") {
  const strings: string[] = [];
  const cells = (row: Cell[], line: number) =>
    row.map((cell, index) => {
      const at = `${String.fromCharCode(65 + index)}${line + 1}`;
      if (cell === undefined) return "";
      if (typeof cell === "number") return `<c r="${at}"><f>1+1</f><v>${cell}</v></c>`;
      if (typeof cell === "boolean") return `<c r="${at}" t="b"><v>${Number(cell)}</v></c>`;
      strings.push(cell.replace("&", "&amp;"));
      return `<c r="${at}" t="s"><v>${strings.length - 1}</v></c>`;
    });
  const sheet = `<worksheet><sheetData>${rows.map((row, line) => `<row r="${line + 1}">${cells(row, line).join("")}</row>`).join("")}</sheetData></worksheet>`;
  const files = {
    "[Content_Types].xml": `<Types><Override PartName="/xl/workbook.xml" ContentType="application/vnd.${types}"/></Types>`,
    "xl/workbook.xml": "<workbook/>",
    "xl/sharedStrings.xml": `<sst>${strings.map((text) => `<si><r><t xml:space="preserve">${text.slice(0, 2)}</t></r><r><t>${text.slice(2)}</t></r></si>`).join("")}</sst>`,
    "xl/worksheets/sheet1.xml": sheet,
    ...extra,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])));
}

describe("spreadsheets", () => {
  it("read dots as numbers, marks and ticked cells", async () => {
    const rows = BASIC.slice(5);
    rows.unshift(
      ["Strength", "●●●○○"], ["Dexterity", true, true, true, true, false], ["Stamina:", "x", "", "x"], ["charisma", "•", "•"],
      ["Manipulation", undefined, 1],
    );
    for (const file of [await read("a.csv", csv(rows)), await read("a.xlsx", workbook(rows))]) {
      expect(file.sheet.traits.attributes).toMatchObject({ strength: 3, dexterity: 4, stamina: 2, charisma: 2, manipulation: 1, wits: 2 });
    }
  });

  it("read several columns of traits side by side, with specialties", async () => {
    const rows: Cell[][] = [];
    for (let at = 0; at < BASIC.length; at += 3) rows.push([...BASIC[at]!, ...BASIC[at + 1]!, ...BASIC[at + 2]!]);
    rows[3] = ["Athletics", 3, "Parkour", "Brawl", 0, "Craft", 1];
    const { sheet } = await read("wide.csv", csv(rows, ";"));
    expect(sheet.traits.skills.athletics).toEqual({ dots: 3, specialties: "Parkour" });
    expect(sheet.traits.skills.brawl).toEqual({ dots: 0, specialties: "" });
    expect(sheet.traits.skills.craft).toEqual({ dots: 1, specialties: "" });
  });

  it("read other ways to write dots, and other places for them", async () => {
    const all = [...ALL_ATTRIBUTES, ...ALL_SKILLS].map(traitName);
    const three = async (rows: Cell[][]) => {
      const { traits } = (await read("a.csv", csv(rows))).sheet;
      expect([traits.attributes.strength, traits.attributes.resolve, traits.skills.brawl.dots, traits.skills.technology.dots]).toEqual([3, 3, 3, 3]);
      return traits;
    };
    for (const dots of ["3/5", "3.0", "⚫⚫⚫⚪⚪", "★★★☆☆", "◆◆◆◇◇", "***", "● ● ● ○ ○", "✔️✔️✔️"]) await three(all.map((name) => [name, dots]));
    await three(all.map((name) => [`${name}: 3`]));
    await three(all.map((name) => [`${name} ●●●○○`]));
    await three(all.map((name) => [3, name]));
    const below: Cell[][] = [];
    for (let at = 0; at < all.length; at += 6) below.push(all.slice(at, at + 6), all.slice(at, at + 6).map(() => 3));
    await three(below);
    const traits = await three(all.map((name) => (name === "Brawl" ? ["Brawl (Knives)", 3] : name === "Stealth" ? ["Stealth (Crowds) ●●"] : [name, 3])));
    expect(traits.skills.brawl.specialties).toBe("Knives");
    expect(traits.skills.stealth).toEqual({ dots: 2, specialties: "Crowds" });
  });

  it("turn letters that imitate a font into plain ones, and keep other languages", async () => {
    const rows = [["𝕹𝖆𝖒𝖊", "Ｍａｒａ"], ["Clan", "𝓑𝓻𝓾𝓳𝓪𝓱"], ["Sire", "ليلى"], ["Ambition", "𝐑𝐮𝐥𝐞"], ["𝐒𝐭𝐫𝐞𝐧𝐠𝐭𝐡", "３"], ...BASIC.slice(1)];
    const { sheet } = await read("a.csv", csv(rows));
    expect(sheet).toMatchObject({ name: "Mara", story: { clan: "Brujah", sire: "ليلى", ambition: "Rule" } });
    expect(sheet.traits.attributes.strength).toBe(3);
  });

  it("say which ratings could not be read", async () => {
    const { missing } = await read("a.csv", csv(BASIC.map(([name, dots]) => [name, name === "Brawl" ? "good" : dots])));
    expect(missing).toContain("Brawl (“good”)");
  });

  it("read what Excel saves as Unicode text, and workbooks with tick boxes", async () => {
    const text = `\ufeff${BASIC.map((row) => row.join("\t")).join("\n")}`;
    const bytes = new Uint8Array(new Uint16Array([...text].map((letter) => letter.charCodeAt(0))).buffer);
    expect((await read("a.csv", bytes)).sheet.traits.attributes.wits).toBe(2);
    await read("a.xlsx", workbook(BASIC, { "xl/ctrlProps/ctrlProp1.xml": "<formControlPr/>" }));
    await expect(read("a.xlsx", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]))).rejects.toThrow("has a password");
    await expect(read("a.ods", "PK")).rejects.toThrow("save a copy as .xlsx");
  });

  it("read the rest of the sheet, and say what is missing or unknown", async () => {
    const { sheet, missing } = await read("full.xlsx", workbook([
      ...BASIC,
      ["Name", "Mara & Co"], ["Clan", "The Ministry"], ["Generation", "12"], ["Predator type", "Unheard of"], ["Age", "neonate"],
      ["Auspex", 3, "Heightened Senses"], ["Potence", 0], ["Merit", "Iron Gullet", 3], ["Flaw", "Enemy", 1], ["Merit", "", ""],
      ["Humanity", 6], ["Blood Potency", 2], ["XP from earlier play", 120],
    ]));
    expect(sheet.name).toBe("Mara & Co");
    expect(sheet.story).toMatchObject({ clan: "Ministry", generation: "12th", predatorType: "", age: "neonate", extraXp: 120 });
    expect(sheet.traits.disciplines).toEqual([{ name: "Auspex", dots: 3, powers: "Heightened Senses" }]);
    expect(sheet.traits.advantages.map((entry) => [entry.kind, entry.name, entry.dots])).toEqual([["merit", "Iron Gullet", 3], ["flaw", "Enemy", 1]]);
    expect(sheet.trackers.humanity).toBe(6);
    expect(sheet.traits.bloodPotency).toBe(2);
    expect(missing).toEqual(["Predator type (“Unheard of”)"]);
  });

  it("read the template, but refuse it while it is empty", async () => {
    await expect(read("template.csv", templateCsv())).rejects.toThrow("0 of 9 attributes with dots and 27 of 27 skills");
    const filled = templateCsv().split("\r\n").map((line) => (ALL_ATTRIBUTES.some((name) => line === `${traitName(name)},`) ? `${line}3` : line));
    const { sheet, missing } = await read("template.csv", `\ufeff${filled.join("\r\n")}`);
    expect(sheet.name).toBe("");
    expect(sheet.traits.attributes.resolve).toBe(3);
    expect(sheet.traits.advantages).toEqual([]);
    expect(missing).toContain("Clan");
  });

  it("refuse workbooks that can run code or reach other files, also when renamed", async () => {
    const refused = "holds macros, or links to other files";
    await expect(read("a.xlsm", workbook(BASIC))).rejects.toThrow("can hold macros");
    await expect(read("a.xls", "\xd0\xcf")).rejects.toThrow("can hold macros");
    await expect(read("a.xlsx", workbook(BASIC, {}, "ms-excel.sheet.macroEnabled.main+xml"))).rejects.toThrow(refused);
    for (const part of [
      "xl/vbaProject.bin", "xl/macrosheets/sheet1.xml", "xl/activeX/activeX1.xml", "xl/embeddings/oleObject1.bin",
      "xl/externalLinks/externalLink1.xml", "xl/connections.xml",
    ]) {
      await expect(read("a.xlsx", workbook(BASIC, { [part]: "x" })), part).rejects.toThrow(refused);
    }
    await read("a.xlsx", workbook(BASIC, { "xl/printerSettings/printerSettings1.bin": "x" }));
  });

  it("refuse files that are something else", async () => {
    await expect(read("invoice.csv", "Item,Price\nCoffee,3")).rejects.toThrow("does not look like a V5 character sheet");
    await expect(read("half.csv", csv(BASIC.slice(0, 20)))).rejects.toThrow("9 of 9 attributes with dots and 11 of 27 skills");
    await expect(read("program.csv", "MZ\x90\0")).rejects.toThrow("something else inside");
    await expect(read("program.xlsx", "MZ")).rejects.toThrow("something else inside");
    await expect(read("binary.csv", "a,b\0")).rejects.toThrow("not a text spreadsheet");
    await expect(read("document.xlsx", zipSync({ "word/document.xml": strToU8("<x/>") }))).rejects.toThrow("not an Excel spreadsheet");
    await expect(read("broken.xlsx", "PK\x03\x04 broken")).rejects.toThrow("damaged");
    await expect(read("picture.png", "x")).rejects.toThrow("Pick a PDF");
    await expect(read("empty.csv", "")).rejects.toThrow("empty");
    await expect(readSheetFile({ name: "big.csv", size: 1e8, arrayBuffer: async () => new ArrayBuffer(0) })).rejects.toThrow("10 MB");
    await expect(read("bomb.xlsx", workbook(BASIC, { "xl/worksheets/sheet2.xml": " ".repeat(21_000_000) }))).rejects.toThrow("too large");
    await expect(read("a.xlsx", workbook(BASIC, { "xl/worksheets/sheet2.xml": '<!DOCTYPE a [<!ENTITY b "c">]><a/>' }))).rejects.toThrow("not one that Excel");
  });
});

/** A PDF with these form fields. A box is [name, ticked], a line is [name, text], a button is [name, place from the left]. */
type PdfInput = [name: string, value: string | boolean | number, rect?: string];
/** The marks that a button can show, as characters of the symbol font. */
const MARKS: Record<string, string> = { "✔": "4", "✕": "5" };
function pdf(fields: PdfInput[], root = "", drawn = "") {
  const look = (code: string) => {
    const text = `BT /F 9 Tf 1 1 Td (${code}) Tj ET`;
    return `<< /Type /XObject /Subtype /Form /BBox [0 0 9 9] /Resources << /Font << /F << /Type /Font /Subtype /Type1 /BaseFont /ZapfDingbats >> >> >> /Length ${text.length} >>\nstream\n${text}\nendstream`;
  };
  const marks = Object.values(MARKS);
  const objects = fields.map(([name, value, rect = "0 0 9 9"]) =>
    typeof value === "string" && Object.hasOwn(MARKS, value)
      ? `<< /Type /Annot /Subtype /Widget /FT /Btn /Ff 65536 /T (${name}) /AP << /N ${fields.length + 6 + marks.indexOf(MARKS[value]!)} 0 R >> /Rect [${rect}] /P 3 0 R >>`
      : typeof value === "number"
      ? `<< /Type /Annot /Subtype /Widget /FT /Btn /Ff 65536 /T (${name}) /Rect [${value} 50 ${value + 9} 59] /P 3 0 R >>`
      : typeof value === "string"
      ? `<< /Type /Annot /Subtype /Widget /FT /Tx /T (${name}) /V (${value}) /Rect [${rect}] /P 3 0 R >>`
      : `<< /Type /Annot /Subtype /Widget /FT /Btn /T (${name}) /V /${value ? "Yes" : "Off"} /AS /${value ? "Yes" : "Off"} /AP << /N << /Yes 4 0 R /Off 4 0 R >> >> /Rect [${rect}] /P 3 0 R >>`,
  );
  const list = objects.map((_, index) => `${index + 5} 0 R`).join(" ");
  const all = [
    `<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [${list}] >> ${root} >>`,
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 99 99] /Annots [${list}] /Contents ${objects.length + 5} 0 R >>`,
    "<< /Type /XObject /Subtype /Form /BBox [0 0 9 9] /Length 0 >>\nstream\n\nendstream",
    ...objects,
    `<< /Length ${drawn.length} >>\nstream\n${drawn}\nendstream`,
    ...marks.map(look),
  ];
  return `%PDF-1.7\n${all.map((body, index) => `${index + 1} 0 obj\n${body}\nendobj\n`).join("")}trailer\n<< /Root 1 0 R /Size ${all.length + 1} >>\n%%EOF`;
}

describe("PDFs", () => {
  const boxes = (name: string, dots: number) => [1, 2, 3, 4, 5].map((dot): [string, boolean] => [`${name}${dot}`, dot <= dots]);
  const fields: [string, string | boolean][] = [
    ...ALL_ATTRIBUTES.flatMap((name) => boxes(traitName(name), 3)),
    ...ALL_SKILLS.map((name): [string, string] => [name, "1"]),
    ["Name", "Mara"],
    ["Clan", "Brujah"],
  ];

  it("read boxes and numbers by the name of their field", async () => {
    const { sheet } = await read("sheet.pdf", pdf(fields));
    expect(sheet.name).toBe("Mara");
    expect(sheet.story.clan).toBe("Brujah");
    expect(sheet.traits.attributes.wits).toBe(3);
    expect(sheet.traits.skills.animalKen.dots).toBe(1);
  });

  it("read field names with something in front, but not the player's name", async () => {
    const { sheet } = await read("sheet.pdf", pdf([
      ...fields.filter(([name]) => name !== "Name").map(([name, value]): [string, string | boolean] => [`Page1_${name}`, value]),
      ["Player Name", "Dana"],
    ]));
    expect(sheet.traits.attributes.wits).toBe(3);
    expect(sheet.name).toBe("");
  });

  it("read a sheet with short field names", async () => {
    const short = "Str Dex Sta Cha Man Com Int Wit Res Ath Bra Cra Dri Fri Lar Mel Ste Sur AniKen Etiq Insi Inti Lead Perf Pers Stre Subt Acad Awar Fina Inve Medi Occu Poli Scie Tech";
    const dashed = (name: string, dots: number) => boxes(`${name}-`, dots);
    const fan: [string, string | boolean | number][] = [
      ...short.split(" ").flatMap((name, index) => dashed(name, 1 + (index % 4))),
      ["Name", "Mara"], ["Clan", "Brujah"], ["Title", "12"], ["Age", "140"], ["tEXP", "40 XP"], ["pcConcept", "Courier"],
      ["specFir", "Rifles"], ["specStree", "Rumours"],
      ["Disc1", "Potence"], ...dashed("Disc1", 2), ["Disc1_Ability1", "Lethal Body: a summary"], ["Disc1_Ability2", "My own power"],
      ["Disc2", "Homebrewing"], ...dashed("Disc2", 1), ["Disc3", ""], ...dashed("Disc3", 0),
      ["Merit1", "Resources: a summary"], ...dashed("Merit1", 2), ["Merit2", "stigmata"], ...dashed("Merit2", 1),
      ["Merit3", "Good Boots: homebrew"], ...dashed("Merit3", 1), ["Merit12", "Contacts (a nurse)"], ...dashed("Merit12", 3),
      ["Convictions", "First one\\n\\nSecond one"], ["touchstoneNotes", "Talia"], ...dashed("dH", 0),
      ...Array.from({ length: 10 }, (_, index): [string, number] => [`Humanity-${index + 1}`, index * 9]),
    ];
    // Ticks over the first six boxes, and one picture somewhere else.
    const tick = (x: number, y: number) => `q 8 0 0 8 ${x} ${y} cm BI /W 1 /H 1 /CS /G /BPC 8 ID a EI Q`;
    const ticks = [0, 9, 18, 27, 36, 45].map((x) => tick(x + 0.5, 50.5));
    const { sheet, missing } = await read("fan.pdf", pdf(fan, "", [...ticks, tick(60, 5)].join("\n")));
    expect(sheet.traits.attributes).toMatchObject({ strength: 1, dexterity: 2, stamina: 3, charisma: 4, resolve: 1 });
    expect(sheet.traits.skills).toMatchObject({
      athletics: { dots: 2 }, firearms: { dots: 2, specialties: "Rifles" }, streetwise: { dots: 2, specialties: "Rumours" }, technology: { dots: 4 },
    });
    expect(sheet.traits.disciplines).toEqual([{ name: "Potence", dots: 2, powers: "Lethal Body\nMy own power" }]);
    expect(sheet.traits.advantages.map((entry) => [entry.kind, entry.name, entry.dots])).toEqual([
      ["background", "Resources", 2], ["flaw", "Stigmata", 1], ["merit", "Good Boots", 1], ["background", "Contacts (a nurse)", 3],
    ]);
    expect(sheet.trackers).toMatchObject({ humanity: 6, hunger: 1 });
    expect(sheet.story).toMatchObject({
      clan: "Brujah", generation: "12th", age: "", concept: "Courier",
      convictions: [{ conviction: "First one", touchstone: "Talia" }, { conviction: "Second one", touchstone: "" }],
    });
    expect(missing).toEqual([
      "Predator type", "Age (childer, neonate or ancilla)", "Blood Potency", "Discipline “Homebrewing”", "“Good Boots” (not on the app’s lists, so it comes in as a merit)",
      "XP from earlier play (the sheet says “40 XP” in total, so fill in only what is above the starting XP)",
    ]);
    const untouched = await read("fan.pdf", pdf(fan));
    expect(untouched.missing).toContain("Humanity");
  });

  it("read the official sheet", async () => {
    const official: PdfInput[] = [
      ...[...ALL_ATTRIBUTES, ...ALL_SKILLS].flatMap((name) => boxes(name.toLowerCase(), 2)).filter(([name]) => !/^(wits|brawl|stealth)/.test(name)),
      // Only the last dot is ticked here.
      ...boxes("wits", 0).map(([name]): PdfInput => [name, name === "wits4"]),
      ...boxes("brawl", 3).map(([name, on], index): PdfInput => [name, on, `${20 + index * 9} 80 ${28 + index * 9} 88`]),
      ...boxes("stealth", 1).map(([name, on], index): PdfInput => [name, on, `${20 + index * 9} 60 ${28 + index * 9} 68`]),
      ["AT.1.1", "Grappling", "1 79 19 89"], ["AT.0.2", "Crowds", "1 59 19 69"],
      ["Main1", "Presence"], ...boxes("main1-", 3), ["Row1", "Awe"], ["Main2", "Auspex"], ...boxes("main2-", 1), ["Row1_2", "Premonition"],
      ["adflaw1", "Resources"], ...boxes("adflaw1-", 2), ["adflaw11", "Stigmata"], ...boxes("adflaw11-", 1),
      ...boxes("potency", 2), ["Touchstones Convictions", "First one\\n\\nTalia"], ["totalxp", "60"],
      // Buttons with a ✔ for Humanity, and a ✕ in the last one.
      ...Array.from({ length: 10 }, (_, index): PdfInput => [`Button7.${index}`, index < 6 ? "✔" : index === 9 ? "✕" : index * 9, `${index * 9} 50 ${index * 9 + 9} 59`]),
    ];
    const { sheet, missing } = await read("official.pdf", pdf(official));
    expect(sheet.traits.attributes).toMatchObject({ strength: 2, wits: 4 });
    expect(sheet.traits.skills).toMatchObject({
      animalKen: { dots: 2 }, brawl: { dots: 3, specialties: "Grappling" }, stealth: { dots: 1, specialties: "Crowds" },
    });
    expect(sheet.traits.disciplines).toEqual([{ name: "Auspex", dots: 1, powers: "Premonition" }, { name: "Presence", dots: 3, powers: "Awe" }]);
    expect(sheet.traits.advantages.map((entry) => [entry.kind, entry.name, entry.dots])).toEqual([["background", "Resources", 2], ["flaw", "Stigmata", 1]]);
    expect(sheet.traits.bloodPotency).toBe(2);
    expect(sheet.trackers.humanity).toBe(6);
    expect(sheet.story.convictions.map((entry) => entry.conviction)).toEqual(["First one", "Talia"]);
    expect(missing.join()).toContain("one box for both");
    expect(missing).not.toContain("Humanity");
  });

  it("ignore scripts, and refuse files packed inside", async () => {
    await read("script.pdf", pdf(fields, "/OpenAction << /S /JavaScript /JS (throw 1) >>"));
    const packed = "/Names << /EmbeddedFiles << /Names [(a.exe) << /Type /Filespec /F (a.exe) /EF << /F 4 0 R >> >>] >> >>";
    await expect(read("packed.pdf", pdf(fields, packed))).rejects.toThrow("other files packed inside");
  });

  it("refuse a PDF without fields, or one of something else", async () => {
    await expect(read("scan.pdf", pdf([]))).rejects.toThrow("has no form fields");
    await expect(read("tax.pdf", pdf([["Income", "100"]]))).rejects.toThrow("does not know the form fields");
    await expect(read("blank.pdf", pdf(fields.map(([name, value]) => [name, typeof value === "string" ? "" : false])))).rejects.toThrow("no dots are filled in");
    await expect(read("broken.pdf", "%PDF- nothing")).rejects.toThrow("damaged");
  });
});
