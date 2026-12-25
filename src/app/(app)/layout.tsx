import type { ReactNode } from "react";

import { Credits } from "@/components/ui/credits";
import { SiteHeader } from "@/components/ui/site-header";
import { currentUser } from "@/db/auth";

export default async function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader user={await currentUser()} />
      <main id="content" tabIndex={-1} className="flex-1 px-4 py-6 md:px-8 md:py-10">{children}</main>
      <footer className="flex items-center gap-3.5 border-t-2 border-line px-4 py-3 text-sm leading-snug text-ash md:px-8">
        <Credits />
      </footer>
    </div>
  );
}
