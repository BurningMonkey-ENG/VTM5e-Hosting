import type { ReactNode } from "react";

export const rowClass =
  "flex min-h-14 items-center justify-between gap-3 border-b-2 border-line py-2 hover:bg-panel";

/** A list with the form that adds to it: below the list on phones, beside it on wider screens. */
export function SectionPage(props: { title: string; form: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto grid max-w-5xl gap-x-12 gap-y-6 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <h1 className="font-display text-5xl leading-none font-bold md:col-span-2">{props.title}</h1>
      <div className="grid content-start gap-6">{props.children}</div>
      {props.form}
    </div>
  );
}
