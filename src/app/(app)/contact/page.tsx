import type { Metadata } from "next";
import Link from "next/link";

import { ContactForm } from "@/components/legal/contact-form";
import { FormPage } from "@/components/ui/form-page";
import { canSendContact } from "@/contact/send";
import { currentUser } from "@/db/auth";

export const metadata: Metadata = { title: "Contact" };

export default async function Page() {
  const user = await currentUser();
  return (
    <FormPage title="Contact">
      {canSendContact() ? (
        <>
          <p className="text-lg">
            Write to us about your data, a problem at a table or anything else.{" "}
            {user
              ? `Your username, ${user.username}, is sent along.`
              : "Is it about your account? Log in first, so we know it is yours."}
          </p>
          <ContactForm />
          <p>
            The{" "}
            <Link href="/privacy" className="underline">
              privacy policy
            </Link>{" "}
            says what happens with your message.
          </p>
        </>
      ) : (
        <p className="text-lg">The contact form does not work right now. Try again later.</p>
      )}
    </FormPage>
  );
}
