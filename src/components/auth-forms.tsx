"use client";

import Link from "next/link";

import { confirmAction, forgotAction, logInAction, resetAction, signUpAction } from "../actions/auth";
import { ActionForm, Field } from "./ui";

const withNext = (path: string, next: string) => (next ? `${path}?next=${encodeURIComponent(next)}` : path);

export function SignUpForm({ next }: { next: string }) {
  return (
    <>
      <ActionForm
        action={signUpAction}
        submit="Create account"
        hidden={{ next }}
        done={
          <p className="text-lg">
            Check your email and open the link we sent to finish signing up. It can take a minute, and it may land in
            spam.
          </p>
        }
      >
        {(values) => (
          <>
            <Field
              label="Username"
              name="username"
              autoComplete="username"
              defaultValue={values.username}
              minLength={3}
              maxLength={20}
              hint="This is the only thing other players see."
            />
            <Field
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={values.email}
              hint="Only used to verify your account and reset your password."
            />
            <Field
              label="Password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              hint="At least 8 characters."
            />
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" name="age" required className="size-5 accent-blood" />I am 16 or older
            </label>
          </>
        )}
      </ActionForm>
      <p>
        Already have an account?{" "}
        <Link className="font-bold underline" href={withNext("/login", next)}>
          Log in
        </Link>
      </p>
    </>
  );
}

export function LogInForm({ next }: { next: string }) {
  return (
    <>
      <ActionForm action={logInAction} submit="Log in" hidden={{ next }}>
        {(values) => (
          <>
            <Field label="Username or email" name="login" autoComplete="username" defaultValue={values.login} />
            <Field label="Password" name="password" type="password" autoComplete="current-password" />
          </>
        )}
      </ActionForm>
      <p>
        <Link className="font-bold underline" href="/forgot">
          Forgot your password?
        </Link>
      </p>
      <p>
        New here?{" "}
        <Link className="font-bold underline" href={withNext("/signup", next)}>
          Create an account
        </Link>
      </p>
    </>
  );
}

export function ForgotForm() {
  return (
    <ActionForm
      action={forgotAction}
      submit="Send reset link"
      done={<p className="text-lg">If that address has an account, a reset link is on its way.</p>}
    >
      {(values) => <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={values.email} />}
    </ActionForm>
  );
}

/** A button, because some mail programs open links by themselves and would use up the one-time code. */
export function ConfirmForm({ token, type }: { token: string; type: string }) {
  return (
    <ActionForm
      action={confirmAction}
      submit={type === "recovery" ? "Choose a new password" : "Verify my email"}
      hidden={{ token, type }}
    />
  );
}

export function ResetForm() {
  return (
    <ActionForm action={resetAction} submit="Save password">
      <Field
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        hint="At least 8 characters."
      />
    </ActionForm>
  );
}
