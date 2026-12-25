import Image from "next/image";
import Link from "next/link";

/** The credit line and logo that the Dark Pack terms require on every page, with the links to our own terms. */
export function Credits() {
  return (
    <>
      <Image
        src="/dark-pack-logo.png"
        alt="Dark Pack"
        width={84}
        height={84}
        className="size-17 shrink-0 md:size-21"
      />
      <div className="grid gap-1">
        <p>
          This is not official World of Darkness material. Portions of the materials are the
          copyrights and trademarks of Paradox Interactive AB, and are used with permission.
          All rights reserved. For more information please visit{" "}
          <a className="underline" href="https://www.worldofdarkness.com">
            worldofdarkness.com
          </a>
          .
        </p>
        <nav aria-label="Legal" className="flex flex-wrap gap-x-4 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:underline">
          <Link href="/privacy">Privacy policy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/accessibility">Accessibility</Link>
          <Link href="/contact">Contact</Link>
        </nav>
      </div>
    </>
  );
}
