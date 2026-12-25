import { download, fileName } from "@/character/export/download";
import { sheetWorkbook } from "@/character/export/sheet-rows";
import { currentUser } from "@/db/auth";
import { getCharacter } from "@/db/characters";

/** The last saved sheet as an .xlsx that the import reads. For its player only. */
export async function GET(_: Request, { params }: RouteContext<"/characters/[id]/spreadsheet">): Promise<Response> {
  const user = await currentUser();
  // Not the login page, because the browser would save that as the file.
  if (!user) return new Response("Log in first.", { status: 401 });
  const character = await getCharacter((await params).id);
  if (!character || character.ownerId !== user.id) return new Response("Not found.", { status: 404 });
  return download(
    sheetWorkbook(character),
    fileName(character.name, "xlsx"),
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
}
