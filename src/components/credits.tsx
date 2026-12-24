import Image from "next/image";

/** The credit line and logo that the Dark Pack terms require on every page. */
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
      <p>
        Unofficial fan project, not official World of Darkness material. Portions of the
        materials are the copyrights and trademarks of Paradox Interactive AB, and are
        used with permission. All rights reserved. For more information please visit{" "}
        <a className="underline" href="https://www.worldofdarkness.com">
          worldofdarkness.com
        </a>
        .
      </p>
    </>
  );
}
