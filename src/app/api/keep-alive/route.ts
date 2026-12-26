import { sendRemovalAnswers } from "@/contact/send";
import { removeUnanswered } from "@/db/characters";
import { hasDatabase } from "@/db/env";
import { adminDb, check } from "@/db/server";

export const dynamic = "force-dynamic";

/**
 * Runs from vercel.json every day, because Supabase pauses free databases that go a week with little use. It also
 * removes the characters whose Storyteller did not answer a request in 30 days, and emails the answers. Anyone can open this address, so
 * it only does what is due anyway.
 */
export async function GET(): Promise<Response> {
  if (!hasDatabase) return Response.json({ ok: false }, { status: 503 });
  const db = adminDb();
  for (const table of ["profiles", "chronicles", "characters", "rolls"]) {
    check(await db.from(table).select("*").limit(1));
  }
  await removeUnanswered();
  await sendRemovalAnswers();
  return Response.json({ ok: true });
}
