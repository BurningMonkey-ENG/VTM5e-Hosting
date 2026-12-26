"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { POLICY_VERSION } from "@/components/legal/policy-changes";
import {
  changePassword,
  confirmEmailLink,
  currentUser,
  deleteAccount,
  logIn,
  logOut,
  requestDeletion,
  requireUser,
  sendPasswordReset,
  signUp,
  type EmailLink,
} from "@/db/auth";
import { UserError } from "@/db/server";
import { attempt, field } from "./result";
import { safePath } from "./safe-path";

export interface FormState {
  error?: string;
  done?: boolean;
  /** What was typed, so a refused form keeps it. Never the password. */
  values?: Record<string, string>;
}

const MIN_PASSWORD = 8;
/** In bytes. Supabase refuses longer ones. */
const MAX_PASSWORD = 72;
/** Remembers an invite link while someone signs up and opens their email. */
const NEXT_COOKIE = "next-page";

export async function signUpAction(_: FormState, form: FormData): Promise<FormState> {
  const username = field(form, "username").trim();
  const email = field(form, "email").trim();
  const password = field(form, "password");
  const result = await attempt(async () => {
    if (!/^[A-Za-z0-9_-]{3,20}$/.test(username)) {
      throw new UserError("Usernames have 3 to 20 letters, numbers, dashes or underscores.");
    }
    if (!email.includes("@")) throw new UserError("Enter your email address.");
    checkPassword(password);
    if (field(form, "age") !== "on") throw new UserError("You need to be 16 or older to sign up.");
    await signUp({ username, email, password, policies: POLICY_VERSION });
  });
  if (!result.ok) return { error: result.error, values: { username, email } };
  const next = safePath(field(form, "next"));
  (await cookies()).set(NEXT_COOKIE, next, { httpOnly: true, sameSite: "lax", secure: isLive, maxAge: 86400, path: "/" });
  return { done: true, values: { email } };
}

export async function logInAction(_: FormState, form: FormData): Promise<FormState> {
  const login = field(form, "login").trim();
  const stay = field(form, "stay") === "on";
  const result = await attempt(() => logIn(login, field(form, "password"), stay));
  if (!result.ok) return { error: result.error, values: { login, stay: stay ? "on" : "" } };
  redirect(safePath(field(form, "next")));
}

export async function logOutAction(): Promise<void> {
  await logOut();
  redirect("/");
}

export async function forgotAction(_: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").trim();
  const result = await attempt(async () => {
    if (!email.includes("@")) throw new UserError("Enter the email address you signed up with.");
    await sendPasswordReset(email);
  });
  return result.ok ? { done: true, values: { email } } : { error: result.error, values: { email } };
}

export async function confirmAction(_: FormState, form: FormData): Promise<FormState> {
  const type: EmailLink = field(form, "type") === "recovery" ? "recovery" : "email";
  const result = await attempt(() => confirmEmailLink(field(form, "token"), type));
  if (!result.ok) return { error: result.error };
  if (type === "recovery") redirect("/reset");
  const store = await cookies();
  const next = safePath(store.get(NEXT_COOKIE)?.value ?? "");
  store.delete(NEXT_COOKIE);
  redirect(next);
}

export async function resetAction(_: FormState, form: FormData): Promise<FormState> {
  const password = field(form, "password");
  const result = await attempt(async () => {
    checkPassword(password);
    if (!(await currentUser())) throw new UserError("This link has expired. Ask for a new one.");
    await changePassword(password);
  });
  if (!result.ok) return { error: result.error };
  redirect("/characters");
}

export async function requestDeletionAction(): Promise<FormState> {
  await requireUser("/account");
  const result = await attempt(() => requestDeletion());
  return result.ok ? { done: true } : { error: result.error };
}

export async function deleteAccountAction(_: FormState, form: FormData): Promise<FormState> {
  const login = field(form, "login").trim();
  const askRemoval = field(form, "removal") === "on";
  const input = { token: field(form, "token"), login, password: field(form, "password"), askRemoval };
  const result = await attempt(() => deleteAccount(input));
  if (!result.ok) return { error: result.error, values: { login, removal: askRemoval ? "on" : "" } };
  redirect("/account/deleted");
}

function checkPassword(password: string) {
  if (password.length < MIN_PASSWORD) {
    throw new UserError(`Use at least ${MIN_PASSWORD} characters for the password.`);
  }
  if (new TextEncoder().encode(password).length > MAX_PASSWORD) {
    throw new UserError(`Use at most ${MAX_PASSWORD} characters for the password. Accents and emoji count as more than one.`);
  }
}

const isLive = process.env.NODE_ENV === "production";
