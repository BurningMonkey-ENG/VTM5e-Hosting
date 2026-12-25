"use server";

import { contactProblem } from "@/contact/message";
import { sendContact } from "@/contact/send";
import { currentUser } from "@/db/auth";
import { UserError } from "@/db/server";
import { cleanText } from "@/text/plain-text";
import type { FormState } from "./auth";
import { attempt, field } from "./result";

export async function contactAction(_: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").trim();
  const message = cleanText(field(form, "message")).trim();
  // People do not see this field, so whoever fills it in is a bot. It hears that all went well.
  if (field(form, "website") !== "") return { done: true };
  const result = await attempt(async () => {
    const problem = contactProblem({ email, message });
    if (problem) throw new UserError(problem);
    await sendContact({ email, message, username: (await currentUser())?.username ?? null });
  });
  return result.ok ? { done: true } : { error: result.error, values: { email, message } };
}
