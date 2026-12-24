import type { Metadata } from "next";
import Link from "next/link";

import { Credits } from "../../components/credits";
import { Roller } from "../../components/roller";
import { currentUser } from "../../db/auth";

export const metadata: Metadata = { title: "Dice roller" };

/** On phones: title, result, controls, footer. On wider screens the result takes the right side. */
export default async function Page() {
  const user = await currentUser();
  return (
    <div className="flex min-h-dvh flex-col md:grid md:grid-cols-[20rem_minmax(0,1fr)] md:grid-rows-[auto_auto_1fr] lg:grid-cols-[25rem_minmax(0,1fr)]">
      <header className="flex items-center justify-between gap-3 px-4 py-3 md:block md:px-8 md:pt-10 md:pb-2 lg:px-10">
        <h1 className="font-display text-[1.375rem] leading-none font-semibold md:text-4xl md:font-bold">
          V5 dice roller
        </h1>
        <Link href={user ? "/dashboard" : "/"} className="shrink-0 font-bold underline md:mt-3 md:inline-block md:text-lg">
          {user ? "My characters" : "Log in"}
        </Link>
      </header>
      <main className="contents">
        <Roller />
      </main>
      <footer className="order-3 flex items-center gap-3.5 px-4 pt-2 pb-3 text-sm leading-snug text-ash md:order-none md:col-start-1 md:row-start-3 md:self-end md:px-8 md:pb-7 lg:px-10">
        <Credits />
      </footer>
    </div>
  );
}
