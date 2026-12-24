"use client";

import { createCharacterAction } from "@/actions/characters";
import { ActionForm, Field } from "@/components/ui/forms";

export function NewCharacterForm() {
  return (
    <ActionForm action={createCharacterAction} submit="Create character">
      {(values) => <Field label="New character" name="name" maxLength={60} defaultValue={values.name} />}
    </ActionForm>
  );
}
