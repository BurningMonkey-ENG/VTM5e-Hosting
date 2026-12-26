"use client";

import Link from "next/link";

import {
  confirmAction,
  deleteAccountAction,
  forgotAction,
  logInAction,
  requestDeletionAction,
  resetAction,
  signUpAction,
} from "@/actions/auth";
import { ActionForm, Field } from "@/components/ui/forms";

export function SignUpForm({ next }: { next: string }) {
  return (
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
            hint="The name the people in your chronicles see."
          />
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={values.email}
            hint="Only used to log in, verify your account and reset your password."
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
          <p>
            By creating an account you accept the{" "}
            <Link className="underline" href="/terms">
              terms
            </Link>
            . The{" "}
            <Link className="underline" href="/privacy">
              privacy policy
            </Link>{" "}
            says what we store.
          </p>
        </>
      )}
    </ActionForm>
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
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                name="stay"
                defaultChecked={values.stay === "on"}
                className="size-5 shrink-0 accent-blood"
              />
              Keep me logged in on this device (uses cookies)
            </label>
          </>
        )}
      </ActionForm>
      <p>
        <Link className="font-bold underline" href="/forgot">
          Forgot your password?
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

export function RequestDeletionForm() {
  return (
    <ActionForm
      action={requestDeletionAction}
      submit="Email me the link"
      done={
        <p className="text-lg">
          Check your email and open the link we sent to delete your account. It works for an hour, and it may land in
          spam.
        </p>
      }
    />
  );
}

/** The last step, from the link in the email. */
export function DeleteAccountForm({ token }: { token: string }) {
  return (
    <ActionForm action={deleteAccountAction} submit="Delete my account" hidden={{ token }}>
      {(values) => (
        <>
          <Field label="Username or email" name="login" autoComplete="username" defaultValue={values.login} />
          <Field label="Password" name="password" type="password" autoComplete="current-password" />
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              name="removal"
              defaultChecked={values.removal === "on"}
              className="size-5 shrink-0 accent-blood"
            />
            Ask my Storytellers to remove the characters I leave with them
          </label>
        </>
      )}
    </ActionForm>
  );
}
