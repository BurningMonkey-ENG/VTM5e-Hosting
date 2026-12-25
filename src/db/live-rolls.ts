"use client";

import { createBrowserClient } from "@supabase/ssr";

import { savedRoll, type RollRow, type SavedRoll } from "@/roller/saved-roll";
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "./env";

/** Calls back for every roll made or changed at a table. Returns a function that stops listening. */
export function watchRolls(tableId: string, onRoll: (roll: SavedRoll) => void): () => void {
  const db = createBrowserClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
  const channel = db.channel(`rolls:${tableId}`).on(
    "postgres_changes",
    { event: "*", schema: "public", table: "rolls", filter: `table_id=eq.${tableId}` },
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
