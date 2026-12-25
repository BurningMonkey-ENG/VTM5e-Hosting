import Link from "next/link";

import { markPoliciesSeenAction } from "@/actions/policies";
import { ActionForm } from "@/components/ui/forms";
import { policiesSeen } from "@/db/policies";
import { POLICY_VERSION, unseenChanges } from "./policy-changes";

/** Tells someone with an account what changed in the policies since they last closed this. */
export async function PolicyNotice({ userId }: { userId: string }) {
  const changes = unseenChanges(await policiesSeen(userId));
  if (changes.length === 0) return null;
  return (
    <section
      aria-label="Policy changes"
      className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b-2 border-line bg-panel px-4 py-3 md:px-8 [&_a]:underline"
    >
      <div className="grid min-w-0 flex-1 basis-72 gap-1">
        {changes.map((change) => (
          <p key={change.text}>
            <strong>{change.date}:</strong> {change.text}
          </p>
        ))}
        <p>
          Read the <Link href="/privacy">privacy policy</Link> and the <Link href="/terms">terms</Link>.
        </p>
      </div>
      <ActionForm action={markPoliciesSeenAction} submit="Got it" secondary hidden={{ version: POLICY_VERSION }} />
    </section>
  );
}
