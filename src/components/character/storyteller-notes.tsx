"use client";

import { useActionState, useId } from "react";

import { saveNoteAction } from "@/actions/characters";
import { buttonClass, ErrorNote, inputClass } from "@/components/ui/forms";
import { MAX_NOTE } from "@/character/sheet";

/** Shown to the Storyteller only. The database keeps the note from everyone else. */
export function StorytellerNotes({ characterId, note }: { characterId: string; note: string }) {
  const [state, action, pending] = useActionState(saveNoteAction, {});
  const id = useId();
  return (
    <form action={action} className="grid gap-3 border-2 border-line p-4">
      <input type="hidden" name="character" value={characterId} />
      <div className="grid gap-1.5">
        <label htmlFor={id} className="text-2xl font-bold">
          Storyteller notes
        </label>
        <p id={`${id}-hint`} className="text-ash">
          Only you can read these. The player’s data download says that there are notes, but not what they say.
        </p>
        <textarea
          id={id}
          name="note"
          dir="auto"
          rows={5}
          maxLength={MAX_NOTE}
          defaultValue={state.values?.note ?? note}
          aria-describedby={`${id}-hint`}
          className={`${inputClass} py-2`}
        />
      </div>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={buttonClass}>
          Save notes
        </button>
        <p role="status">{state.done && !pending && "Saved"}</p>
      </div>
      {state.error && <ErrorNote>{state.error}</ErrorNote>}
    </form>
  );
}
