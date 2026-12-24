"use client";

import { useActionState, useId, type ReactNode } from "react";

import type { FormState } from "../actions/auth";

export const buttonClass =
  "inline-flex min-h-11 cursor-pointer items-center justify-center border-2 border-bone px-4 font-bold hover:bg-panel disabled:cursor-default disabled:opacity-40";
export const primaryClass = `${buttonClass} bg-bone text-night hover:bg-white`;
export const inputClass =
  "min-h-11 w-full border-2 border-line bg-night px-3 text-bone placeholder:text-ash focus:border-bone";

type FormAction = (state: FormState, form: FormData) => Promise<FormState>;

/** A form that shows what went wrong, keeps what was typed and can be replaced by a message once done. */
export function ActionForm(props: {
  action: FormAction;
  submit: string;
  hidden?: Record<string, string | number>;
  secondary?: boolean;
  /** Asked before submitting, for steps that are hard to undo. */
  confirm?: string;
  done?: ReactNode;
  className?: string;
  children?: ReactNode | ((values: Record<string, string>) => ReactNode);
}) {
  const [state, action, pending] = useActionState(props.action, {});
  if (state.done && props.done) return <div role="status">{props.done}</div>;
  const values = state.values ?? {};
  return (
    <form
      action={action}
      className={props.className ?? "grid gap-4"}
      onSubmit={(event) => {
        if (props.confirm && !window.confirm(props.confirm)) event.preventDefault();
      }}
    >
      {Object.entries(props.hidden ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {typeof props.children === "function" ? props.children(values) : props.children}
      <button type="submit" disabled={pending} className={props.secondary ? buttonClass : primaryClass}>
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
      <input {...input} id={id} aria-describedby={hint && `${id}-hint`} required className={inputClass} />
      {hint && (
        <p id={`${id}-hint`} className="text-ash">
          {hint}
        </p>
      )}
    </div>
  );
}
