import type { Metadata, Viewport } from "next";
import { Alegreya_Sans, Grenze } from "next/font/google";
import type { ReactNode } from "react";

import { CookieNotice } from "@/components/legal/cookie-notice";

import "./globals.css";

const grenze = Grenze({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-grenze",
});

const alegreyaSans = Alegreya_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-alegreya-sans",
});

export const metadata: Metadata = {
  openGraph: { type: "website", siteName: "V5 table" },
  title: { default: "V5 table", template: "%s · V5 table" },
  description:
    "Character sheets and dice for a Vampire: The Masquerade 5th Edition table, with homebrew or default rules.",
};

export const viewport: Viewport = { themeColor: "#0c0c0e" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${grenze.variable} ${alegreyaSans.variable}`}>
      <body>
        <CookieNotice />
        {children}
      </body>
    </html>
  );
}
