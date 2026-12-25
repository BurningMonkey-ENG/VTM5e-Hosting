import { Suspense, type ReactNode } from "react";

import { PolicyNotice } from "@/components/legal/policy-notice";
import { Credits } from "@/components/ui/credits";
import { SiteHeader } from "@/components/ui/site-header";
import { currentUser } from "@/db/auth";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await currentUser();
  return (
    <div className="flex min-h-dvh flex-col">
      {user && (
        <Suspense>
          <PolicyNotice userId={user.id} />
        </Suspense>
      )}
      <SiteHeader user={user} />
      <main id="content" tabIndex={-1} className="flex-1 px-4 py-6 md:px-8 md:py-10">{children}</main>
      <footer className="flex items-center gap-3.5 border-t-2 border-line px-4 py-3 text-sm leading-snug text-ash md:px-8">
        <Credits />
      </footer>
    </div>
  );
}
