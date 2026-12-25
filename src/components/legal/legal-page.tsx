import Link from "next/link";
import type { ReactNode } from "react";

/** A long page of text, with the date it last changed. */
export function LegalPage(props: { title: string; updated: string; children: ReactNode }) {
  return (
    <article className="mx-auto grid max-w-2xl gap-8 text-lg">
      <header className="grid gap-2">
        <h1 className="font-display text-5xl leading-none font-bold">{props.title}</h1>
        <p className="text-ash">Last changed on {props.updated}</p>
      </header>
      {props.children}
    </article>
  );
}

export function LegalSection({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="grid gap-3 [&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_ul]:grid [&_ul]:gap-2">
      <h2 className="text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

/** One kind of data within a section. */
export function LegalItem({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid gap-2 border-l-2 border-line pl-4">
      <h3 className="text-xl font-bold">{title}</h3>
      {children}
    </div>
  );
}

/** The privacy policy and the terms both end with it. */
export function Contact() {
  return (
    <p>
      Write to us with the <Link href="/contact">contact form</Link>. We answer by email.
    </p>
  );
}
