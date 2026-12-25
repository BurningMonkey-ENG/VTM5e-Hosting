import Link from "next/link";
import type { ReactNode } from "react";

import type { Die } from "@/dice/engine";
import { DieIcon } from "@/components/dice/die-icon";

/** A roll to look at: a skull, a success and a pair of 10s that makes the crit messy. */
const DICE: readonly Die[] = [1, 7, 10, 10].map((face, id) => ({
  id,
  kind: id === 3 ? "hunger" : "normal",
  face,
  bonusFrom: null,
  bonusRolled: false,
}));

const TABS = [
  { href: "/login", label: "Log in" },
  { href: "/signup", label: "Create account" },
  { href: "/roller", label: "Dice tray" },
] as const;

/** The tabs a visitor without a login starts from. `next` is where they go after logging in. */
export function Welcome(props: { current: "/login" | "/signup"; next: string; children: ReactNode }) {
  const { current, next, children } = props;
  return (
    <div className="mx-auto grid max-w-md gap-x-16 gap-y-8 lg:max-w-5xl lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <section aria-label="About this app" className="grid content-start gap-4 lg:gap-6">
        <p className="font-display text-3xl leading-none font-bold lg:text-6xl">
          Vampire character sheets that roll their own dice
        </p>
        <p className="text-lg text-ash lg:text-xl">
          For tables that play Vampire: The Masquerade 5th Edition. Players keep their character here and roll straight from
          it. The Storyteller sees every roll as it lands.
        </p>
        <div aria-hidden="true" className="hidden max-w-md grid-cols-4 gap-4 lg:grid">
          {DICE.map((die) => (
            <DieIcon key={die.id} die={die} ruleset="homebrew" />
          ))}
        </div>
      </section>
      <div className="grid content-start gap-6">
        <nav aria-label="Start" className="grid grid-cols-3 border-2 border-bone">
          {TABS.map(({ href, label }) => (
            <Link
              key={href}
              href={next && href !== "/roller" ? `${href}?next=${encodeURIComponent(next)}` : href}
              aria-current={href === current ? "page" : undefined}
              className="grid min-h-12 place-items-center px-1 text-center font-bold not-aria-[current]:hover:bg-panel aria-[current]:bg-bone aria-[current]:text-night"
            >
              {label}
            </Link>
          ))}
        </nav>
        <h1 className="font-display text-5xl leading-none font-bold">
          {TABS.find((tab) => tab.href === current)?.label}
        </h1>
        {children}
      </div>
    </div>
  );
}
