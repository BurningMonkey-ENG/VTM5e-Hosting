import Link from "next/link";
import type { ReactNode } from "react";

const TABS = [
  { href: "/login", label: "Log in" },
  { href: "/signup", label: "Create account" },
  { href: "/roller", label: "Free roller" },
] as const;

/** The tabs a visitor without a login starts from. `next` is where they go after logging in. */
export function Welcome(props: { current: "/login" | "/signup"; next: string; children: ReactNode }) {
  const { current, next, children } = props;
  return (
    <div className="mx-auto grid max-w-md gap-6">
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
  );
}
