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

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-3 [&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_ul]:grid [&_ul]:gap-2">
      <h2 className="text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

/** Where people send questions and requests. The privacy policy and the terms both show it. */
export function Contact() {
  return (
    <p>
      Open an issue on the <a href="https://github.com/BurningMonkey-ENG/VTM5e-Hosting/issues">project’s GitHub page</a>.
      Issues are public, so leave personal details out. We will agree there on a private way to go on.
    </p>
  );
}
