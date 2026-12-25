import type { Metadata } from "next";
import Link from "next/link";

import { FormPage } from "@/components/ui/form-page";

export const metadata: Metadata = { title: "Account deleted" };

export default function Page() {
  return (
    <FormPage title="Account deleted">
      <p className="text-lg">Your account and your characters are gone. Thank you for playing.</p>
      <Link href="/roller" className="font-bold underline">
        Go to the dice tray
      </Link>
    </FormPage>
  );
}
