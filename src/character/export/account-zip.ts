import { strToU8, zipSync } from "fflate";

import type { Sheet } from "../changes";
import { fileName } from "./download";
import { sheetWorkbook } from "./sheet-rows";

/** What the download leaves out, in the file itself, so nobody takes it for everything there is. */
const ABOUT = {
  what: "What V5 table stores about your account. Each of your characters is also in the characters folder, as a spreadsheet that the app can import.",
  notIncluded: [
    "Your password. We only have a scrambled code of it.",
    "What other people at your tables made: their usernames, characters and rolls.",
    "The text of notes that a Storyteller wrote about your characters, and difficulties that they hid. storytellerHasNotes says which characters have notes.",
    "The sheets and XP logs that a Storyteller kept of characters you took back. keptCopies says which ones there are.",
    "Messages you sent with the contact form. They are in our mailbox and not in the app.",
    "The technical logs of the companies that run the app.",
  ],
  questions: "Use the contact form to ask about any of these.",
};

/** One file with all the data, and a spreadsheet for each character. */
export function accountZip(data: Record<string, unknown>, characters: readonly Sheet[]): Uint8Array {
  const files: Record<string, Uint8Array> = { "data.json": strToU8(JSON.stringify({ about: ABOUT, ...data }, null, 2)) };
  const taken = new Set<string>();
  for (const sheet of characters) {
    // Some systems see "Mara" and "mara" as the same file.
    let name = fileName(sheet.name, "xlsx");
    for (let count = 2; taken.has(name.toLowerCase()); count++) name = fileName(`${sheet.name} (${count})`, "xlsx");
    taken.add(name.toLowerCase());
    files[`characters/${name}`] = sheetWorkbook(sheet);
  }
  return zipSync(files);
}
