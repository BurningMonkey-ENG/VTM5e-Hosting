import { hasDatabase } from "../../../db/env";
import { adminDb, check } from "../../../db/server";

export const dynamic = "force-dynamic";

/** Runs from vercel.json every day, because Supabase pauses free databases that go a week with little use. */
export async function GET(): Promise<Response> {
  if (!hasDatabase) return Response.json({ ok: false }, { status: 503 });
  const db = adminDb();
  for (const table of ["profiles", "chronicles", "characters", "rolls"]) {
    check(await db.from(table).select("*").limit(1));
  }
  return Response.json({ ok: true });
}
