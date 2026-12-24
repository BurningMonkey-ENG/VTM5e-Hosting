"use client";

import { useEffect } from "react";

const QUESTION = "Your changes to this sheet are not saved. Continue without them?";

/** Asks before a link, a form, the back button or closing the tab throws away unsaved changes. */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const controller = new AbortController();
    const { signal } = controller;

    window.addEventListener("beforeunload", (event) => event.preventDefault(), { signal });

    // Links and forms do not reload the page here, so the browser's own warning never shows.
    // Capturing on the document runs before Next.js and React see the event.
    const ask = (event: Event) => {
      if (window.confirm(QUESTION)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    document.addEventListener("submit", ask, { capture: true, signal });
    document.addEventListener(
      "click",
      (event) => {
        const link = event.target instanceof Element ? event.target.closest("a") : null;
        const newTab = event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
        if (link && !newTab && link.target !== "_blank" && link.origin === location.origin) ask(event);
      },
      { capture: true, signal },
    );

    // Only newer browsers can stop the back button.
    const { navigation } = window as { navigation?: EventTarget };
    navigation?.addEventListener(
      "navigate",
      (event) => {
        if ((event as Event & { navigationType: string }).navigationType === "traverse" && event.cancelable) ask(event);
      },
      { signal },
    );
    return () => controller.abort();
  }, [dirty]);
}
