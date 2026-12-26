"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { logOutAction } from "@/actions/auth";
import { buttonClass } from "./forms";

const SECTIONS = [
  { href: "/characters", label: "Characters" },
  { href: "/chronicles", label: "Chronicles" },
  { href: "/roller", label: "Dice tray" },
] as const;

/** Links to each section. The one on screen, or the one its page belongs to, is marked. */
export function SiteLinks({ className }: { className: string }) {
  const path = usePathname();
  return SECTIONS.map(({ href, label }) => (
    <Link
      key={href}
      href={href}
      aria-current={path === href ? "page" : path.startsWith(`${href}/`) ? "true" : undefined}
      className={className}
    >
      {label}
    </Link>
  ));
}

/** The username, which opens the account page. */
export function AccountLink({ username, onClick }: { username: string; onClick?: () => void }) {
  return (
    <Link
      href="/account"
      onClick={onClick}
      aria-label={`Account of ${username}`}
      className="inline-flex min-h-11 min-w-0 items-center text-ash underline hover:text-bone"
    >
      <span className="truncate">{username}</span>
    </Link>
  );
}

/** Also in the footer, but a long sheet puts that far away. */
export function PrivacyLink({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      href="/privacy"
      onClick={onClick}
      className="inline-flex min-h-11 items-center whitespace-nowrap text-ash underline hover:text-bone"
    >
      Privacy policy
    </Link>
  );
}

export function LogOutButton() {
  return (
    <form action={logOutAction}>
      <button type="submit" className="min-h-11 cursor-pointer font-bold whitespace-nowrap underline">
        Log out
      </button>
    </form>
  );
}

/** The menu on phones. As a modal dialog it holds the keyboard focus and closes with Escape. */
export function SideMenu({ username }: { username: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  const close = () => dialog.current?.close();

  // Also closes when the browser's back button changes the page.
  useEffect(close, [path]);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className={`${buttonClass} ml-auto gap-2.5 md:hidden`}
      >
        <svg viewBox="0 0 18 14" className="w-4.5" aria-hidden="true">
          <path d="M0 1h18M0 7h18M0 13h18" stroke="currentColor" strokeWidth="2" />
        </svg>
        Menu
      </button>
      <dialog
        ref={dialog}
        aria-label="Menu"
        // The panel covers the dialog, so a click on the dialog itself landed outside the panel.
        onClick={(event) => event.target === event.currentTarget && close()}
        className="mr-0 ml-auto h-dvh max-h-none w-72 max-w-[85vw] animate-slide-in border-l-2 border-line bg-night text-bone backdrop:bg-black/70"
      >
        <div className="flex min-h-full flex-col px-4 py-2">
          <button type="button" onClick={close} className={`${buttonClass} self-end`}>
            Close
          </button>
          <nav aria-label="Main" className="mt-4 grid" onClick={close}>
            <SiteLinks className="flex min-h-14 items-center border-b-2 border-line px-3 text-xl font-bold hover:bg-panel aria-[current]:bg-bone aria-[current]:text-night" />
          </nav>
          <div className="mt-auto pt-6">
            <PrivacyLink onClick={close} />
          </div>
          <div className="flex items-center justify-between gap-4 pb-2">
            <AccountLink username={username} onClick={close} />
            <LogOutButton />
          </div>
        </div>
      </dialog>
    </>
  );
}
