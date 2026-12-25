"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

import { buttonClass } from "@/components/ui/forms";

const KEY = "cookie-notice";
const noUpdates = () => () => {};

/** Browsers can block storage. The notice then comes back on the next visit. */
function wasRead(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * Tells about the cookies. It asks for nothing, because the app only sets cookies it cannot work without,
 * and staying logged in is a choice on the login form.
 * A cookie for anything else, such as statistics, needs a real choice here before it is set.
 * It sits in the page's flow, so it never covers the roll button at the bottom of a phone.
 */
export function CookieNotice() {
  const read = useSyncExternalStore(noUpdates, wasRead, () => true);
  const [closed, setClosed] = useState(false);
  if (read || closed) return null;

  function close() {
    setClosed(true);
    try {
      localStorage.setItem(KEY, "read");
    } catch {}
  }

  return (
    <section
      aria-label="Cookies"
      className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b-2 border-line bg-panel px-4 py-3 md:px-8"
    >
      <p className="min-w-0 flex-1 basis-72">
        We only use cookies for logging in and signing up. No ads, no tracking.{" "}
        <Link href="/privacy#cookies" className="underline">
          More about cookies
        </Link>
      </p>
      <button type="button" onClick={close} className={buttonClass}>
        Got it, don’t show again
      </button>
    </section>
  );
}
