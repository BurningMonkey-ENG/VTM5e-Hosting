"use client";

import { useSyncExternalStore } from "react";

/** The server does not know the reader's time zone, so the time appears once the page runs in the browser. */
export function LocalTime({ iso }: { iso: string }) {
  const inBrowser = useSyncExternalStore(noUpdates, () => true, () => false);
  return (
    <time dateTime={iso}>
      {inBrowser ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "…"}
    </time>
  );
}

const noUpdates = () => () => {};
