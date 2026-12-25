import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";

import type { Sheet } from "../changes";
import { readSheetFile } from "../import/read-file";
import { ALL_ATTRIBUTES, ALL_SKILLS, MAX_LIST, parseStory, parseTrackers, parseTraits } from "../sheet";
import { accountZip } from "./account-zip";
import { download, fileName } from "./download";
import { sheetRows, sheetWorkbook } from "./sheet-rows";

const read = (name: string, bytes: Uint8Array) =>
  readSheetFile({ name, size: bytes.length, arrayBuffer: async () => bytes.slice().buffer as ArrayBuffer });

function sheet(name: string, input: { traits?: unknown; trackers?: unknown; story?: unknown } = {}): Sheet {
  const traits = parseTraits(input.traits);
  return { name, traits, trackers: parseTrackers(input.trackers, traits), story: parseStory(input.story) };
}

/** Text that a spreadsheet, XML or the reader of other people's sheets could trip over. */
const AWKWARD = ' =1+1, "Élodie" & <b>&amp; &#65; &lt;\n\nStrength\r\n; 血 🩸 ';
const FULL = sheet('=HYPERLINK("https://example.com") & Mara', {
  traits: {
    attributes: Object.fromEntries(ALL_ATTRIBUTES.map((key, index) => [key, 1 + (index % 5)])),
    skills: Object.fromEntries(ALL_SKILLS.map((key, index) => [key, { dots: index % 6, specialties: index % 2 ? AWKWARD : "" }])),
    disciplines: [
      { name: "Auspex", dots: 3, powers: "Heightened Senses\nPremonition" },
      { name: "Skills", dots: 0, powers: "Dots" }, { name: AWKWARD, dots: 5, powers: AWKWARD }, { name: "", dots: 0, powers: "" },
    ],
    advantages: [
      { kind: "merit", name: "Iron Gullet", dots: 3, dice: 0, when: "" }, { kind: "flaw", name: "Enemy", dots: 0, dice: -5, when: AWKWARD },
      { kind: "background", name: "", dots: 2, dice: 2, when: "Strength" },
    ],
    bloodPotency: 4,
  },
  trackers: { health: { superficial: 2, aggravated: 1 }, willpower: { superficial: 1, aggravated: 2 }, hunger: 0, humanity: 4, stains: 3 },
  story: {
    age: "ancilla", extraXp: 120, concept: "Strength", clan: "My own clan", generation: "9th", sire: "Clan", predatorType: "Unheard of",
    skillBuild: "specialist", ambition: AWKWARD, desire: "007",
    convictions: [{ conviction: AWKWARD, touchstone: "Talia" }, { conviction: "", touchstone: "" }],
  },
});

describe("an exported sheet", () => {
  it("imports as the same sheet", async () => {
    expect(await read("full.xlsx", sheetWorkbook(FULL))).toEqual({ sheet: FULL, missing: [] });
    expect(await read("new.xlsx", sheetWorkbook(sheet("New")))).toEqual({ sheet: sheet("New"), missing: [] });
  });

  it("imports as the same sheet when it is as long as a sheet can be", async () => {
    const many = <T>(entry: T) => Array<T>(MAX_LIST).fill(entry);
    const long = "&<".repeat(300);
    const largest = sheet("&".repeat(60), {
      traits: { disciplines: many({ name: long, dots: 5, powers: long }), advantages: many({ kind: "flaw", name: long, dots: 5, dice: 1, when: long }) },
      story: { ambition: long, convictions: many({ conviction: long, touchstone: long }) },
    });
    expect((await read("long.xlsx", sheetWorkbook(largest))).sheet).toEqual(largest);
  });

  it("imports after a spreadsheet app saved it as .csv, with changes", async () => {
    const rows = sheetRows(FULL).map((row) => row.map(String));
    rows.find(([label]) => label === "Strength")![1] = "4.0";
    rows.find(([label]) => label === "Brawl")![1] = "good";
    rows.find(([label]) => label === "Hunger")![1] = "99";
    rows.splice(rows.findIndex(([label]) => label === "Stealth"), 1);
    const text = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(";")).join("\r\n");
    const { sheet: found, missing } = await read("full.csv", new TextEncoder().encode(`\ufeff${text}`));
    expect(found.traits.attributes.strength).toBe(4);
    expect(found.trackers.hunger).toBe(5);
    expect(found.traits.disciplines).toEqual(FULL.traits.disciplines);
    expect(missing).toEqual(["Brawl (“good”)", "Stealth"]);
  });

  it("has a file name that every system accepts, also in the header", () => {
    expect(fileName(' ../a:b"c.', "xlsx")).toBe("-a-b-c.xlsx");
    expect(fileName("...", "xlsx")).toBe("character.xlsx");
    const header = download(new Uint8Array(), fileName("Zoë 🩸\ud800'", "xlsx"), "x").headers.get("Content-Disposition");
    expect(header).toBe("attachment; filename=\"Zo_ ___'.xlsx\"; filename*=UTF-8''Zo%C3%AB%20%F0%9F%A9%B8%EF%BF%BD%27.xlsx");
  });
});

it("puts all data and every character in one .zip, also when names repeat", async () => {
  const files = unzipSync(accountZip({ account: { username: "Ana" } }, [FULL, sheet("Mara"), sheet("mara")]));
  expect(Object.keys(files)).toEqual([
    "data.json", "characters/=HYPERLINK(-https---example.com-) & Mara.xlsx", "characters/Mara.xlsx", "characters/mara (2).xlsx",
  ]);
  const data = JSON.parse(strFromU8(files["data.json"]!));
  expect(data.account).toEqual({ username: "Ana" });
  expect(data.about.notIncluded.join()).toContain("The text of notes that a Storyteller wrote");
  expect((await read("a.xlsx", files["characters/mara (2).xlsx"]!)).sheet.name).toBe("mara");
});
