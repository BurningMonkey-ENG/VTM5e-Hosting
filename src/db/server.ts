import "server-only";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "./env";
import { loginCookie, STAY_COOKIE } from "./login-cookies";

/** Acts as the signed-in user, so the database's access rules apply. */
export async function userDb() {
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(updates) {
        try {
          // Next keeps a deleted cookie in here with an empty value, so `has` would say yes.
          const stay = Boolean(store.get(STAY_COOKIE)?.value);
          for (const { name, value, options } of updates) store.set(name, value, loginCookie(options, stay));
        } catch {
          // Pages cannot write cookies. src/proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

/** Bypasses the access rules. Check permissions before using it. */
export function adminDb() {
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** A refusal the person can act on. Its message is shown to them. */
export class UserError extends Error {
  override name = "UserError";
}

const MESSAGES: Record<string, string> = {
  not_allowed: "You can't do that here.",
  archived: "This table is archived, so nobody can play there. The Storyteller can restore it.",
  invite_not_found: "This invite link no longer works. Ask your Storyteller for a new one.",
  sheet_changed: "The sheet changed since you opened it. Reload the page and check it again.",
  dots_locked: "Dots are locked after approval. Ask your Storyteller to change them.",
  over_creation_limits: "This character is over the creation limits. Its sheet shows where.",
  table_in_use: "Only a table without players, characters and rolls can be deleted, and a chronicle keeps at least one.",
  text_not_plain: "This text has letters or hidden characters that the app does not take. Type it again in plain letters.",
  roll_changed: "This roll changed in another tab. Reload the page.",
  roll_finished: "A newer roll has been made, so this one is final.",
  no_willpower: "No undamaged Willpower is left.",
  xp_refused: "This character can't buy that with XP. Your Storyteller can change the sheet by hand.",
  xp_outdated: "The sheet changed in the meantime. Reload the page and pick it again.",
  xp_not_enough: "There is not enough XP left for that.",
  xp_no_clan: "Disciplines need a clan first, because it sets their price. Ask your Storyteller to add it.",
  xp_no_room: "There is no room left for that on the sheet.",
  xp_one_specialty: "Buy one specialty at a time, without a comma.",
  xp_waiting: "A raise of this already waits for your Storyteller.",
  xp_settled: "This was already dealt with. Reload the page to see the latest log.",
  xp_bad_award: "Give an amount from 1 to 500 XP and a reason of up to 200 characters.",
  xp_already_spent: "This XP is already spent. Undo a spend first.",
  xp_undo_later_first: "Something was bought on top of this. Undo that first.",
  xp_undo_outdated: "The sheet was changed by hand since, so this can't be undone. Use Edit sheet instead.",
};

/** Turns a database refusal into a UserError, and anything unexpected into a crash we can see in the logs. */
export function check<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  const { data, error } = result;
  if (error) {
    const message = MESSAGES[error.message];
    throw message ? new UserError(message) : new Error(`Database: ${error.message}`);
  }
  return data as NonNullable<T>;
}
