"use client";

import { addTableAction, deleteTableAction, renameTableAction } from "@/actions/chronicles";
import { ActionForm, Field } from "@/components/ui/forms";
import { isolate } from "@/text/plain-text";
import type { Table } from "@/db/chronicles";

/** For the Storyteller: rename the open table, add another, or delete one that was never used. */
export function ManageTables({ chronicleId, table, unused }: { chronicleId: string; table: Table; unused: boolean }) {
  return (
    <section className="grid gap-6">
      <h2 className="text-2xl font-bold">Tables</h2>
      <ActionForm
        action={renameTableAction}
        submit="Rename"
        secondary
        hidden={{ chronicle: chronicleId, table: table.id }}
      >
        {(values) => (
          <Field label="Name of this table" name="name" maxLength={80} defaultValue={values.name ?? table.name} />
        )}
      </ActionForm>
      {unused && (
        <ActionForm
          action={deleteTableAction}
          submit="Delete this table"
          secondary
          confirm={`Delete ${isolate(table.name)}? Its invite link stops working.`}
          hidden={{ chronicle: chronicleId, table: table.id }}
        />
      )}
      <ActionForm action={addTableAction} submit="Add table" secondary hidden={{ chronicle: chronicleId }}>
        {(values) => (
          <Field
            label="New table"
            name="name"
            maxLength={80}
            defaultValue={values.name}
            hint="Another group in the same chronicle, with its own players, invite and rolls. Players see only their own table."
          />
        )}
      </ActionForm>
    </section>
  );
}
