import type { Metadata } from "next";
import Link from "next/link";

import { RequestDeletionForm } from "@/components/auth/auth-forms";
import { buttonClass } from "@/components/ui/classes";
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
        <h2 className="text-2xl font-bold">Your data</h2>
        <p>
          A .zip file with what we store about you: your account, logins, characters, rolls, and the chronicles you run
          with your notes. Each character is also in it as a spreadsheet. It has your email and IP addresses in it, so
          take care who you share it with.
        </p>
        <a href="/account/data" download className={`${buttonClass} justify-self-start`}>
          Download my data
        </a>
      </section>
      <section className="grid gap-4 border-t-2 border-line pt-6">
        <h2 className="text-2xl font-bold">Delete account</h2>
        <p>We email you a link. On its page you confirm with your username or email, and your password. It cannot be undone, so download your data first if you want to keep it. It deletes:</p>
        <ul className="ml-5 grid list-disc gap-2">
          <li>your login, email and username</li>
          <li>your characters, apart from those in other people’s chronicles</li>
          {run.length > 0 && (
            <li>
              the chronicles you run, with their roll logs. The players keep their characters, as drafts.
              <ul className="mt-2 ml-5 grid list-disc gap-1">
                {run.map((chronicle) => (
                  <li key={chronicle.id} className="font-bold break-words">
                    <bdi>{chronicle.name}</bdi>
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
