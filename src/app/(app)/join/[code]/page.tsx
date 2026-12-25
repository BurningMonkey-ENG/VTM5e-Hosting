import type { Metadata } from "next";

import { joinAction } from "@/actions/chronicles";
import { FormPage } from "@/components/ui/form-page";
import { ActionForm } from "@/components/ui/forms";
import { requireUser } from "@/db/auth";
import { findInvite } from "@/db/chronicles";

export const metadata: Metadata = { title: "Join a chronicle" };

export default async function Page({ params }: PageProps<"/join/[code]">) {
  const { code } = await params;
  await requireUser(`/join/${code}`);
  const invite = await findInvite(code);
  if (!invite) {
    return (
      <FormPage title="Invite not found">
        <p>This invite link no longer works. Ask your Storyteller for a new one.</p>
      </FormPage>
    );
  }
  return (
    <FormPage title={invite.chronicle}>
      <p className="text-lg break-words">
        You&apos;re invited to a table in this chronicle: <strong><bdi>{invite.table.name}</bdi></strong>. Its Storyteller sees the sheets you bring to it.
      </p>
      <ActionForm action={joinAction} submit="Join" hidden={{ code }} />
    </FormPage>
  );
}
