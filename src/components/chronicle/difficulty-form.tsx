"use client";

import { useState } from "react";

import { setDifficultyAction } from "@/actions/rolls";
import type { SavedRoll } from "@/roller/saved-roll";
import { Stepper } from "@/components/ui/stepper";
import { buttonClass, ErrorNote, primaryClass } from "@/components/ui/forms";
import { useKeepFocus } from "@/components/ui/use-keep-focus";
import { isolate } from "@/text/plain-text";

/** Lets the Storyteller set, hide, reveal or remove the difficulty of a roll that was already made. */
export function DifficultyForm({ roll, onSaved }: { roll: SavedRoll; onSaved: (roll: SavedRoll) => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(difficulty: number, hide: boolean) {
    setPending(true);
    setError(null);
    try {
      const result = await setDifficultyAction(roll.id, difficulty, hide);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSaved(result.value);
      setOpen(false);
    } catch {
      setError("The difficulty was not saved. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  const { difficulty, difficultyHidden } = roll;
  const area = useKeepFocus<HTMLDivElement>(open);
  return (
    <div ref={area} tabIndex={-1} role="group" aria-label={`Difficulty for ${isolate(roll.characterName)}`} className="grid gap-3">
      {open ? (
        <form
          className="grid gap-3 border-2 border-line p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void save(value, hidden);
          }}
        >
          <Stepper label="Difficulty" value={value} min={0} max={20} zero="None" onChange={setValue} />
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className="size-5 accent-blood"
              checked={hidden}
              onChange={(event) => setHidden(event.target.checked)}
            />
            Hide it from the players
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={primaryClass} disabled={pending}>
              Save difficulty
            </button>
            <button type="button" className={buttonClass} disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={buttonClass}
            disabled={pending}
            onClick={() => {
              setValue(difficulty ?? 0);
              setHidden(difficultyHidden);
              setOpen(true);
            }}
          >
            {difficulty === null ? "Set difficulty" : "Change difficulty"}
          </button>
          {difficultyHidden && difficulty !== null && (
            <button type="button" className={buttonClass} disabled={pending} onClick={() => void save(difficulty, false)}>
              Reveal difficulty
            </button>
          )}
        </div>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  );
}
