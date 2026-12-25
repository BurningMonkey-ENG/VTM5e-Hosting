import { accountZip } from "@/character/export/account-zip";
import { download } from "@/character/export/download";
import { parseStory, parseTrackers, parseTraits } from "@/character/sheet";
import { currentUser } from "@/db/auth";
import { exportMyData } from "@/db/export";

/** All data of the signed-in user, as a .zip. */
export async function GET(): Promise<Response> {
  // Not the login page, because the browser would save that as the file.
  if (!(await currentUser())) return new Response("Log in first.", { status: 401 });
  const data = await exportMyData();
  const sheets = data.characters.map((row) => {
    const traits = parseTraits(row.traits);
    return { name: String(row.name), traits, trackers: parseTrackers(row.trackers, traits), story: parseStory(row.story) };
  });
  return download(accountZip(data, sheets), "v5-table-data.zip", "application/zip");
}
