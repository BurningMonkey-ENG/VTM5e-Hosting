import type { ReactNode } from "react";

import { Credits } from "./credits";

/** A page with only a message, for when something is missing or broken. It has no menu, but keeps the legal links. */
export function MessagePage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto grid w-full max-w-md flex-1 content-center justify-items-start gap-4 px-4 py-10">
        <h1 className="font-display text-5xl leading-none font-bold">{title}</h1>
        {children}
      </main>
      <footer className="flex items-center gap-3.5 border-t-2 border-line px-4 py-3 text-sm leading-snug text-ash md:px-8">
        <Credits />
      </footer>
    </div>
  );
}
