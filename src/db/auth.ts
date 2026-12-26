import "server-only";

import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { hasDatabase, SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "./env";
import { STAY_COOKIE, STAY_SECONDS } from "./login-cookies";
import { adminDb, check, userDb, UserError } from "./server";

export interface User {
  id: string;
  username: string;
}

export const currentUser = cache(async (): Promise<User | null> => {
  if (!hasDatabase) return null;
  const db = await userDb();
  const { data } = await db.auth.getClaims();
  if (!data) return null;
  const id = data.claims.sub;
  const { data: profile } = await db.from("profiles").select("username").eq("id", id).maybeSingle();
  return profile ? { id, username: profile.username as string } : null;
});

/** Sends visitors to the login page, and back to `path` afterwards. */
export async function requireUser(path: string): Promise<User> {
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(path)}`);
  return user;
}

/** `policies` is the version of the privacy policy and terms that the sign-up form linked to. */
export async function signUp(input: {
  username: string;
  email: string;
  password: string;
  policies: number;
}): Promise<void> {
  const db = await userDb();
  if (!check(await db.rpc("username_available", { p_username: input.username }))) {
    throw new UserError("That username is taken.");
  }
  const { error } = await db.auth.signUp({
    email: input.email,
    password: input.password,
    options: { data: { username: input.username, policies: input.policies } },
  });
  if (error) throw authError(error);
}

const wrongLogin = () => new UserError("Wrong username, email or password.");

/** People log in with either one. Null when nobody has that username. */
async function emailFor(login: string): Promise<string | null> {
  return login.includes("@") ? login : check(await adminDb().rpc("email_for_username", { p_username: login }));
}

/** With `stay`, the login outlasts the browser session. */
export async function logIn(login: string, password: string, stay: boolean): Promise<void> {
  const email = await emailFor(login);
  if (!email) throw wrongLogin();
  // Before the login itself, which looks at it to choose how long its cookies last.
  const store = await cookies();
  if (stay) {
    const secure = process.env.NODE_ENV === "production";
    store.set(STAY_COOKIE, "1", { sameSite: "lax", secure, maxAge: STAY_SECONDS, path: "/" });
  } else store.delete(STAY_COOKIE);
  const db = await userDb();
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error?.code === "invalid_credentials") throw wrongLogin();
  if (error) throw authError(error);
}

export async function logOut(): Promise<void> {
  await (await userDb()).auth.signOut({ scope: "local" });
  (await cookies()).delete(STAY_COOKIE);
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { error } = await (await userDb()).auth.resetPasswordForEmail(email);
  if (error) throw authError(error);
}

export type EmailLink = "email" | "recovery";

/** Uses up the one-time code from an email and signs the person in. */
export async function confirmEmailLink(token: string, type: EmailLink): Promise<void> {
  const { error } = await (await userDb()).auth.verifyOtp({ token_hash: token, type });
  if (error) throw new UserError("This link has expired or was already used.");
}

export async function changePassword(password: string): Promise<void> {
  const { error } = await (await userDb()).auth.updateUser({ password });
  if (error) throw authError(error);
}

/** Emails the signed-in user a link that deletes their account. Nothing is deleted yet. */
export async function requestDeletion(): Promise<void> {
  const db = await userDb();
  const { data } = await db.auth.getClaims();
  if (!data?.claims.email) throw new UserError("Log in again first.");
  // Supabase calls this a login link. The app uses it only here, so its template is about deletion.
  const { error } = await linkDb().auth.signInWithOtp({
    email: data.claims.email,
    options: { shouldCreateUser: false },
  });
  if (error) throw authError(error);
  check(await db.rpc("request_deletion"));
}

/**
 * Deletes an account for good. It takes the emailed link, the username or email, and the password, all of
 * the same account. It also works on a device that is not logged in.
 */
export async function deleteAccount(input: {
  token: string;
  login: string;
  password: string;
  /** Ask the Storytellers to remove the characters that stay with them. */
  askRemoval: boolean;
}): Promise<void> {
  // Before the link, which works only once: after a typing mistake the person can try again.
  const email = await emailFor(input.login);
  if (!email) throw wrongLogin();
  const login = await linkDb().auth.signInWithPassword({ email, password: input.password });
  if (login.error?.code === "invalid_credentials") throw wrongLogin();
  if (login.error) throw authError(login.error);
  const { id } = login.data.user;

  const expired = new UserError("This link has expired or was already used. Ask for a new one on your account page.");
  const { data, error: refused } = await linkDb().auth.verifyOtp({ token_hash: input.token, type: "email" });
  if (refused || data.user?.id !== id) throw expired;

  const admin = adminDb();
  if (!check(await admin.rpc("take_deletion_request", { p_user: id, p_ask_removal: input.askRemoval }))) throw expired;
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) throw authError(error);
  // The account is gone by now, so a failure here is for our logs and not for the person.
  const { error: kept } = await admin.rpc("forget_login_records", { p_user: id });
  if (kept) console.error("Login records were not cleared", kept.message);

  const { data: here } = await (await userDb()).auth.getClaims();
  if (here?.claims.sub === id) await logOut();
}

/** Apart from userDb, so that a link from an email leaves this browser's login as it is. */
function linkDb() {
  return createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

function authError(error: { code?: string | undefined; message: string }): Error {
  switch (error.code) {
    case "email_not_confirmed":
      return new UserError("Verify your email first. The link is in the message we sent you.");
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return new UserError("Too many tries. Wait a few minutes and try again.");
    case "user_already_exists":
    case "email_exists":
      return new UserError("That email already has an account. Log in, or reset your password.");
    case "email_address_invalid":
    case "email_address_not_authorized":
      return new UserError("We can't send email to that address.");
    case "weak_password":
      return new UserError("Pick a stronger password.");
    case "same_password":
      return new UserError("That is already your password. Pick a new one.");
    default:
      console.error("Auth error", error.code, error.message);
      return new UserError("Something went wrong on our side. Try again in a few minutes.");
  }
}
