import { Roller } from "../components/roller";

export default function Home() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 py-6 sm:px-6 sm:py-10">
      <header className="mb-6">
        <h1 className="font-display text-4xl font-semibold">V5 dice roller</h1>
      </header>
      <main className="flex-1">
        <Roller />
      </main>
      <footer className="mt-12 max-w-prose text-sm text-ash">
        Unofficial fan project, not official World of Darkness material. Portions of the
        materials are the copyrights and trademarks of Paradox Interactive AB, and are
        used with permission. All rights reserved. For more information please visit{" "}
        <a className="underline" href="https://www.worldofdarkness.com">
          worldofdarkness.com
        </a>
        .
      </footer>
    </div>
  );
}
