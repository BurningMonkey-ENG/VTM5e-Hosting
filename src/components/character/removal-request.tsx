import { askRemovalAction, dismissRemovalAction, keepAction, releaseAction } from "@/actions/characters";
import type { Removal, RemovalNotice } from "@/db/characters";
import { ActionForm } from "@/components/ui/forms";
import { isolate } from "@/text/plain-text";

/** The same number as in `remove_unanswered`. */
const DAYS_TO_ANSWER = 30;

/** For the Storyteller, until they answer. */
export function AnswerRemoval({ id, name, askedAt }: { id: string; name: string; askedAt: string }) {
  const last = new Date(Date.parse(askedAt) + DAYS_TO_ANSWER * 86_400_000);
  const date = last.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <div className="grid gap-3">
      <p>
        <strong>The player asks you to remove this character.</strong> You decide. Without an answer by {date}, the app
        removes it.
      </p>
      <div className="flex flex-wrap gap-3">
        <ActionForm action={keepAction} submit="Keep" submitLabel={`Keep ${isolate(name)}`} secondary hidden={{ character: id }} />
        <ActionForm
          action={releaseAction}
          submit="Remove"
          submitLabel={`Remove ${isolate(name)}`}
          secondary
          confirm={`Delete ${isolate(name)} for good? Its rolls stay in the log.`}
          hidden={{ character: id }}
        />
      </div>
    </div>
  );
}

/** After the app removed characters because of no answer. For the Storyteller, and for the player on their own character. */
export function RemovedNotices({ notices, forPlayer = false }: { notices: RemovalNotice[]; forPlayer?: boolean }) {
  return notices.map((notice) => (
    <section key={notice.id} aria-label="Notice" className="grid gap-3 border-2 border-bone p-4">
      <p className="break-words">
        <strong><bdi>{notice.name}</bdi>:</strong>{" "}
        {forPlayer
          ? `Your Storyteller did not answer your request within ${DAYS_TO_ANSWER} days, so the app removed their copy. Your own character is still here.`
          : `The app removed this character, because the player asked for that and there was no answer within ${DAYS_TO_ANSWER} days. Its rolls stay in the log.`}
      </p>
      <ActionForm action={dismissRemovalAction} submit="Got it" secondary hidden={{ notice: notice.id }} />
    </section>
  ));
}

/** For the player, on their own character, while a Storyteller has a copy. */
export function AskRemoval({ id, state }: { id: string; state: Removal | "none" }) {
  return (
    <div className="grid justify-items-start gap-3">
      <h3 className="text-xl font-bold">Your Storyteller’s copy</h3>
      {state === "none" && (
        <p>
          A Storyteller you took this character back from has a copy. You can ask them to remove it. They decide, and
          after {DAYS_TO_ANSWER} days without an answer the app removes it.
        </p>
      )}
      {state === "asked" && (
        <p>
          You asked your Storyteller to remove their copy. They decide, and after {DAYS_TO_ANSWER} days without an
          answer the app removes it.
        </p>
      )}
      {state === "kept" && <p>You asked your Storyteller to remove their copy, and they chose to keep it.</p>}
      {state !== "kept" && (
        <ActionForm
          key={state}
          action={askRemovalAction}
          submit={state === "none" ? "Ask to remove the copy" : "Take back the request"}
          secondary
          hidden={{ character: id, ask: state === "none" ? "yes" : "no" }}
        />
      )}
    </div>
  );
}
