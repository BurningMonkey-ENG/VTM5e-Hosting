import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DeleteAccountForm } from "@/components/auth/auth-forms";
import { FormPage, queryValue } from "@/components/ui/form-page";

export const metadata: Metadata = { title: "Delete account", referrer: "no-referrer" };

/** Only for the link in the deletion email, which people ask for on the account page. See supabase/templates/delete-account.html. */
export default async function Page({ searchParams }: PageProps<"/account/delete">) {
  const token = await queryValue(searchParams, "token_hash");
  if (!token) redirect("/account");
  return (
    <FormPage title="Delete account">
      <p className="text-lg">
        This deletes your account, the chronicles you run, and your characters that are not in someone else’s
        chronicle. Nobody can bring them back.
        Enter your username or email, and your password, to confirm.
      </p>
      <p>
        Characters in someone else’s chronicle stay with the Storyteller, without your name. You can ask for them to be
        removed. The Storyteller decides, and after 30 days without an answer the app removes them.
        If you ask, we keep your email address for up to 31 days, only to tell you the answer.
      </p>
      <DeleteAccountForm token={token} />
    </FormPage>
  );
}
