import Image from "next/image";

import { Roller } from "../components/roller";

/** On phones: title, result, controls, footer. On wider screens the result takes the right side. */
export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col md:grid md:grid-cols-[20rem_minmax(0,1fr)] md:grid-rows-[auto_auto_1fr] lg:grid-cols-[25rem_minmax(0,1fr)]">
      <header className="px-4 py-3 md:px-8 md:pt-10 md:pb-2 lg:px-10">
        <h1 className="font-display text-[1.375rem] leading-none font-semibold md:text-4xl md:font-bold">
          V5 dice roller
        </h1>
      </header>
      <main className="contents">
        <Roller />
      </main>
      <footer className="order-3 flex items-center gap-3.5 px-4 pt-2 pb-3 text-sm leading-snug text-ash md:order-none md:col-start-1 md:row-start-3 md:self-end md:px-8 md:pb-7 lg:px-10">
        {/* The Dark Pack terms require this official logo. */}
        <Image
          src="/dark-pack-logo.png"
          alt="Dark Pack"
          width={84}
          height={84}
          className="size-17 shrink-0 md:size-21"
        />
        <p>
          Unofficial fan project, not official World of Darkness material. Portions of the
          materials are the copyrights and trademarks of Paradox Interactive AB, and are
          used with permission. All rights reserved. For more information please visit{" "}
          <a className="underline" href="https://www.worldofdarkness.com">
            worldofdarkness.com
          </a>
          .
        </p>
      </footer>
    </div>
  );
}
