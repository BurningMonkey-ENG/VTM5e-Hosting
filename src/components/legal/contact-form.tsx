"use client";

import { useId } from "react";

import { contactAction } from "@/actions/contact";
import { ActionForm, Field, inputClass } from "@/components/ui/forms";
import { MAX_MESSAGE } from "@/contact/message";

export function ContactForm() {
  const id = useId();
  return (
    <ActionForm
      action={contactAction}
      submit="Send message"
      done={<p className="text-lg">Your message is sent. The answer comes to your email.</p>}
    >
      {(values) => (
        <>
          <Field
            label="Your email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={values.email}
            maxLength={254}
            hint="Only used to answer you."
          />
          <div className="grid gap-1.5">
            <label htmlFor={id} className="font-bold">
              Message
            </label>
            <textarea
              id={id}
              name="message"
              dir="auto"
              required
              rows={8}
              maxLength={MAX_MESSAGE}
              defaultValue={values.message}
              className={`${inputClass} py-2`}
            />
          </div>
          {/* A trap for bots, which fill in every field. */}
          <div hidden>
            <input name="website" aria-label="Leave this empty" tabIndex={-1} autoComplete="off" />
          </div>
        </>
      )}
    </ActionForm>
  );
}
