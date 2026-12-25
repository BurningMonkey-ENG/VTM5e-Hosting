import "server-only";

import { createTransport } from "nodemailer";

import { takeContactSlot } from "@/db/contact";
import { hasDatabase } from "@/db/env";
import { UserError } from "@/db/server";
import { contactEmail, type ContactMessage } from "./message";

/** Our mailbox. Its address stays on the server: never send it to the page or write it in the code. */
function mailbox(): { user: string; pass: string } | null {
  const user = process.env.CONTACT_EMAIL;
  const pass = process.env.CONTACT_EMAIL_PASSWORD;
  return user && pass ? { user, pass } : null;
}

/** False until the mailbox is set up. The contact page then says so. */
export function canSendContact(): boolean {
  return hasDatabase && mailbox() !== null;
}

export async function sendContact(message: ContactMessage): Promise<void> {
  const auth = mailbox();
  if (!auth || !canSendContact()) throw new UserError("The contact form does not work right now.");
  if (!(await takeContactSlot())) throw new UserError("Many messages came in just now. Try again in an hour.");
  try {
    await createTransport({ service: "gmail", auth }).sendMail(contactEmail(auth.user, message));
  } catch (error) {
    // Only the code: the rest can hold addresses.
    console.error("Contact message not sent", (error as { code?: string }).code);
    throw new UserError("Your message could not be sent. Try again later.");
  }
}
