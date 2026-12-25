"use client";

import { useActionState, useId, type ReactNode } from "react";

import type { FormState } from "@/actions/auth";
import { buttonClass, inputClass, primaryClass } from "./classes";
import { useKeepFocus } from "./use-keep-focus";

export { buttonClass, inputClass, primaryClass };

type FormAction = (state: FormState, form: FormData) => Promise<FormState>;

/** A form that shows what went wrong, keeps what was typed and can be replaced by a message once done. */
export function ActionForm(props: {
  action: FormAction;
  submit: string;
  /** For screen readers, when several buttons on the page say the same. Starts with the text of `submit`. */
  submitLabel?: string;
  hidden?: Record<string, string | number>;
  secondary?: boolean;
  /** Asked before submitting, for steps that are hard to undo. */
  confirm?: string;
  done?: ReactNode;
  className?: string;
  children?: ReactNode | ((values: Record<string, string>) => ReactNode);
}) {
  const [state, action, pending] = useActionState(props.action, {});
  const done = useKeepFocus<HTMLDivElement>(state.done);
  if (state.done && props.done) {
    return (
      <div ref={done} tabIndex={-1} role="status">
        {props.done}
      </div>
    );
  }
  const values = state.values ?? {};
  return (
    <form
      action={action}
      className={props.className ?? "grid gap-4"}
      onSubmit={(event) => {
        if (pending || (props.confirm && !window.confirm(props.confirm))) event.preventDefault();
      }}
    >
      {Object.entries(props.hidden ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {typeof props.children === "function" ? props.children(values) : props.children}
      {/* Not `disabled`, which would take the keyboard focus away. */}
      <button type="submit" aria-disabled={pending} aria-label={props.submitLabel} className={props.secondary ? buttonClass : primaryClass}>
        {props.submit}
      </button>
      {state.error && <ErrorNote>{state.error}</ErrorNote>}
    </form>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="border-2 border-blood p-3">
      {children}
    </p>
  );
}

export function Field(props: {
  label: string;
  name: string;
  type?: string;
  hint?: string;
  autoComplete?: string;
  defaultValue?: string | undefined;
  maxLength?: number;
  minLength?: number;
}) {
  const { label, hint, ...input } = props;
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      <input dir="auto" {...input} id={id} aria-describedby={hint && `${id}-hint`} required className={inputClass} />
      {hint && (
        <p id={`${id}-hint`} className="text-ash">
          {hint}
        </p>
      )}
    </div>
  );
}
