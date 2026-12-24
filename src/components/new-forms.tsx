"use client";

import { createCharacterAction } from "../actions/characters";
import { createChronicleAction } from "../actions/chronicles";
import { ActionForm, Field } from "./ui";

export function NewCharacterForm() {
  return (
    <ActionForm action={createCharacterAction} submit="Create character">
      {(values) => <Field label="New character" name="name" maxLength={60} defaultValue={values.name} />}
    </ActionForm>
  );
}

export function NewChronicleForm() {
  return (
    <ActionForm action={createChronicleAction} submit="Create chronicle">
      {(values) => (
        <>
          <Field label="New chronicle" name="name" maxLength={80} defaultValue={values.name} />
          <fieldset className="grid gap-1">
            <legend className="mb-1 font-bold">Dice rules</legend>
            {[
              ["homebrew", "Homebrew"],
              ["default", "Default V5"],
            ].map(([value, label]) => (
              <label key={value} className="flex min-h-11 items-center gap-3">
                <input
                  type="radio"
                  name="ruleset"
                  value={value}
                  defaultChecked={value === "homebrew"}
                  className="size-5 accent-blood"
                />
                {label}
              </label>
            ))}
          </fieldset>
        </>
      )}
    </ActionForm>
  );
}
