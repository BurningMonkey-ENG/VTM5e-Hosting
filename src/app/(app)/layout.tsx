import Link from "next/link";
import type { ReactNode } from "react";

import { logOutAction } from "../../actions/auth";
import { Credits } from "../../components/credits";
import { currentUser } from "../../db/auth";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await currentUser();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b-2 border-line px-4 py-2 md:px-8">
        <nav className="flex items-center gap-5 font-bold">
          {user ? (
            <>
              <Link href="/dashboard" className="inline-flex min-h-11 items-center hover:underline">
                My characters
              </Link>
              <Link href="/roller" className="inline-flex min-h-11 items-center hover:underline">
                Free roller
              </Link>
            </>
          ) : (
            <Link href="/" className="inline-flex min-h-11 items-center font-display text-xl">
              V5 table
            </Link>
          )}
        </nav>
        {user && (
          <form action={logOutAction} className="ml-auto flex items-center gap-3">
            <span className="text-ash">{user.username}</span>
            <button type="submit" className="min-h-11 cursor-pointer font-bold underline">
              Log out
            </button>
          </form>
        )}
      </header>
      <main className="flex-1 px-4 py-6 md:px-8 md:py-10">{children}</main>
      <footer className="flex items-center gap-3.5 border-t-2 border-line px-4 py-3 text-sm leading-snug text-ash md:px-8">
        <Credits />
      </footer>
    </div>
  );
}
