"use client";

import { archiveAction, deleteChronicleAction } from "@/actions/chronicles";
import { ActionForm, Field } from "@/components/ui/forms";

/** Archives a chronicle or one table, or restores it. */
export function ArchiveButton(props: { chronicleId: string; tableId?: string; archived: boolean; submit: string }) {
  const { chronicleId, tableId, archived, submit } = props;
  return (
    <ActionForm
      action={archiveAction}
      submit={submit}
      secondary
      hidden={{ chronicle: chronicleId, archive: archived ? "no" : "yes", ...(tableId && { table: tableId }) }}
    />
  );
}

/** For the Storyteller. To delete, they type the name first, because every table's rolls go too and nothing brings them back. */
export function ArchiveOrDelete({ chronicleId, name, archived }: { chronicleId: string; name: string; archived: boolean }) {
  return (
    <>
      {!archived && (
        <section className="grid gap-4 border-t-2 border-line pt-6">
          <h2 className="text-2xl font-bold">Archive chronicle</h2>
          <p>
            For a chronicle that you no longer play. You and your players can still read everything in it, but nobody can
            join, send characters, roll or use XP. You can restore it at any time.
          </p>
          <ArchiveButton chronicleId={chronicleId} archived={false} submit="Archive chronicle" />
        </section>
      )}
      <section className="grid gap-4 border-t-2 border-line pt-6">
        <h2 className="text-2xl font-bold">Delete chronicle</h2>
        <p>It cannot be undone. The players’ own characters stay with them and become drafts. This is deleted:</p>
        <ul className="ml-5 grid list-disc gap-2">
          <li>every table, with its roll log and invite link</li>
          <li>your notes on its characters</li>
          <li>characters without a player, such as the copies you kept</li>
        </ul>
        <ActionForm action={deleteChronicleAction} submit="Delete chronicle" secondary hidden={{ chronicle: chronicleId }}>
          {(values) => (
            <>
              <p className="break-words">
                To confirm, type its name: <strong><bdi>{name}</bdi></strong>
              </p>
              <Field label="Name of the chronicle" name="name" autoComplete="off" defaultValue={values.name} />
            </>
          )}
        </ActionForm>
      </section>
    </>
  );
}
