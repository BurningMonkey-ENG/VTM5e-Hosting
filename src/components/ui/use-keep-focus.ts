import { useEffect, useRef } from "react";

/**
 * Pressing a button can remove that same button, and the keyboard focus with it. Put the returned ref on what
 * takes its place, with tabIndex -1: it gets the focus when `change` changes and nothing else has it.
 */
export function useKeepFocus<T extends HTMLElement>(change: unknown) {
  const target = useRef<T>(null);
  const last = useRef(change);
  useEffect(() => {
    if (Object.is(last.current, change)) return;
    last.current = change;
    const { activeElement } = document;
    if (!activeElement || activeElement === document.body) target.current?.focus({ preventScroll: true });
  }, [change]);
  return target;
}
