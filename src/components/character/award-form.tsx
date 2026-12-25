"use client";

import { awardXpAction } from "@/actions/xp";
import { MAX_AWARD, MAX_REASON } from "@/character/xp";
import { ActionForm, Field } from "@/components/ui/forms";

/** For the Storyteller. With more than one character, they are ticked to begin with. */
export function AwardForm({ characters }: { characters: readonly { id: string; name: string }[] }) {
  const [only] = characters;
  return (
    <ActionForm
      action={awardXpAction}
      submit="Award XP"
      secondary
      className="grid gap-3"
      hidden={characters.length === 1 && only ? { character: only.id } : {}}
    >
      {(values) => (
        <>
          {characters.length > 1 && (
            <fieldset>
              <legend className="font-bold">Who gets it</legend>
              {characters.map(({ id, name }) => (
                <label key={id} className="flex min-h-11 items-center gap-3">
                  <input type="checkbox" name="character" value={id} defaultChecked className="size-5 shrink-0 accent-blood" />
                  <span className="min-w-0 break-words"><bdi>{name}</bdi></span>
                </label>
              ))}
            </fieldset>
          )}
          <Field label={`XP to award (1 to ${MAX_AWARD})`} name="amount" type="number" defaultValue={values.amount} />
          <Field label="Reason" name="reason" maxLength={MAX_REASON} defaultValue={values.reason} />
          {values.awarded && <p role="status">Awarded {values.awarded} XP.</p>}
        </>
      )}
    </ActionForm>
  );
}
