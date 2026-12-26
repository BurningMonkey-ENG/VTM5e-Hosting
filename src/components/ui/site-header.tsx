import Link from "next/link";

import type { User } from "@/db/auth";
import { SkipLink } from "./skip-link";
import { AccountLink, LogOutButton, PrivacyLink, SideMenu, SiteLinks } from "./site-menu";

/** A bar with every section on wide screens. On phones the sections sit in a side menu. */
export function SiteHeader({ user }: { user: User | null }) {
  return (
    <header className="flex items-center gap-8 border-b-2 border-line px-4 py-2 md:px-8">
      <SkipLink />
      <Link href="/" className="inline-flex min-h-11 items-center font-display text-xl font-bold">
        V5 table
      </Link>
      {user && (
        <>
          <nav aria-label="Main" className="hidden gap-6 self-stretch md:flex">
            <SiteLinks className="inline-flex min-h-11 items-center border-b-2 border-transparent font-bold hover:border-line aria-[current]:border-bone" />
          </nav>
          <div className="ml-auto hidden min-w-0 items-center gap-4 md:flex">
            <PrivacyLink />
            <AccountLink username={user.username} />
            <LogOutButton />
          </div>
          <SideMenu username={user.username} />
        </>
      )}
    </header>
  );
}
