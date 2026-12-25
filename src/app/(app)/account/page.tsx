import type { Metadata } from "next";
import Link from "next/link";

import { RequestDeletionForm } from "@/components/auth/auth-forms";
import { FormPage } from "@/components/ui/form-page";
import { requireUser } from "@/db/auth";
import { listChronicles } from "@/db/chronicles";

export const metadata: Metadata = { title: "Account" };

export default async function Page() {
  const user = await requireUser("/account");
  const run = (await listChronicles()).filter((chronicle) => chronicle.storytellerId === user.id);
  return (
    <FormPage title="Account">
      <p className="text-lg break-words">
        You are logged in as <strong>{user.username}</strong>. The{" "}
        <Link href="/privacy" className="underline">
          privacy policy
        </Link>{" "}
        says what we store about you.
      </p>
      <section className="grid gap-4 border-t-2 border-line pt-6">
        <h2 className="text-2xl font-bold">Delete account</h2>
        <p>We email you a link. On its page you confirm with your username and password. It cannot be undone, and deletes:</p>
        <ul className="ml-5 grid list-disc gap-2">
          <li>your login, email and username</li>
          <li>your characters, apart from those in other people’s chronicles</li>
          {run.length > 0 && (
            <li>
              the chronicles you run, with their roll logs. The players keep their characters, as drafts.
              <ul className="mt-2 ml-5 grid list-disc gap-1">
                {run.map((chronicle) => (
                  <li key={chronicle.id} className="font-bold break-words">
                    {chronicle.name}
                  </li>
                ))}
              </ul>
            </li>
          )}
        </ul>
        <p>
          In other people’s chronicles, your characters and their rolls stay with the Storyteller, without your name. That
          also goes for a character that you took out of a chronicle yourself.
        </p>
        <RequestDeletionForm />
      </section>
    </FormPage>
  );
}
