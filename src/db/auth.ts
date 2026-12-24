import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { hasDatabase } from "./env";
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

export async function signUp(input: { username: string; email: string; password: string }): Promise<void> {
  const db = await userDb();
  if (!check(await db.rpc("username_available", { p_username: input.username }))) {
    throw new UserError("That username is taken.");
  }
  const { error } = await db.auth.signUp({
    email: input.email,
    password: input.password,
    options: { data: { username: input.username } },
  });
  if (error) throw authError(error);
}

export async function logIn(login: string, password: string): Promise<void> {
  const wrong = new UserError("Wrong username, email or password.");
  const email = login.includes("@")
    ? login
    : check(await adminDb().rpc("email_for_username", { p_username: login }));
  if (!email) throw wrong;
  const db = await userDb();
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error?.code === "invalid_credentials") throw wrong;
  if (error) throw authError(error);
}

export async function logOut(): Promise<void> {
  await (await userDb()).auth.signOut({ scope: "local" });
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
