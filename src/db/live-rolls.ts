"use client";

import { createBrowserClient, parseCookieHeader, serializeCookieHeader, type CookieOptions } from "@supabase/ssr";

import { savedRoll, type RollRow, type SavedRoll } from "@/roller/saved-roll";
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "./env";
import { loginCookie, STAY_COOKIE } from "./login-cookies";

/** This client can renew the login by itself, so it has to keep to the same lifetime as the server. */
const cookies = {
  getAll: () => parseCookieHeader(document.cookie).map(({ name, value }) => ({ name, value: value ?? "" })),
  setAll(updates: { name: string; value: string; options: CookieOptions }[]) {
    const stay = parseCookieHeader(document.cookie).some(({ name }) => name === STAY_COOKIE);
    for (const { name, value, options } of updates) {
      document.cookie = serializeCookieHeader(name, value, loginCookie(options, stay));
    }
  },
};

/** Calls back for every roll made or changed in a chronicle. Returns a function that stops listening. */
export function watchRolls(chronicleId: string, onRoll: (roll: SavedRoll) => void): () => void {
  const db = createBrowserClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, { cookies });
  const channel = db.channel(`rolls:${chronicleId}`).on(
    "postgres_changes",
    { event: "*", schema: "public", table: "rolls", filter: `chronicle_id=eq.${chronicleId}` },
    (change) => {
      if (change.eventType !== "DELETE") onRoll(savedRoll(change.new as RollRow));
    },
  );
  let stopped = false;
  // Without the user's token the access rules would hide every roll.
  void db.realtime.setAuth().then(() => {
    if (!stopped) channel.subscribe();
  });
  return () => {
    stopped = true;
    void db.removeChannel(channel);
  };
}
