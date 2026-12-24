import type { Metadata, Viewport } from "next";
import { Grenze } from "next/font/google";
import type { ReactNode } from "react";

import "./globals.css";

const grenze = Grenze({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-grenze",
});

export const metadata: Metadata = {
  title: "V5 dice roller",
  description:
    "Roll Vampire: The Masquerade 5th Edition dice with homebrew or default rules.",
};

export const viewport: Viewport = { themeColor: "#15161c" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={grenze.variable}>
      <body>{children}</body>
    </html>
  );
}
