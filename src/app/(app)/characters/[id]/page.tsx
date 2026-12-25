import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { approveAction, deleteAction, releaseAction, submitAction } from "@/actions/characters";
import { CharacterSheet } from "@/components/character/character-sheet";
import { StatusBadge } from "@/components/ui/status-badge";
import { ActionForm, inputClass } from "@/components/ui/forms";
import { requireUser } from "@/db/auth";
import { getCharacter } from "@/db/characters";
import { listChronicles } from "@/db/chronicles";
import { latestRoll } from "@/db/rolls";

export const metadata: Metadata = { title: "Character" };

export default async function Page({ params }: PageProps<"/characters/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/characters/${id}`);
  const character = await getCharacter(id);
  if (!character) notFound();
  const [chronicles, roll] = await Promise.all([
    listChronicles(),
    character.status === "approved" ? latestRoll(id) : null,
  ]);
  const chronicle = chronicles.find((entry) => entry.id === character.chronicleId);
  const owner = character.ownerId === user.id;
  const storyteller = chronicle?.storytellerId === user.id;

  return (
    <div className="mx-auto grid max-w-7xl gap-8 2xl:max-w-[108rem]">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <StatusBadge status={character.status} />
        {chronicle && (
          <Link href={`/chronicles/${chronicle.id}`} className="text-lg font-bold underline">
            {chronicle.name}
          </Link>
        )}
        {owner && character.status === "draft" && (
          <>
            {chronicles.length > 0 ? (
              <ActionForm
                action={submitAction}
                submit="Send for approval"
                hidden={{ character: id }}
                className="flex flex-wrap items-center gap-2"
              >
                <select name="chronicle" aria-label="Chronicle" className={`${inputClass} w-auto max-w-60`}>
                  {chronicles.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name}
                    </option>
                  ))}
                </select>
              </ActionForm>
            ) : (
              <p>Join a chronicle with its invite link to play this character.</p>
            )}
            <ActionForm
              action={deleteAction}
              submit="Delete"
              secondary
              confirm={`Delete ${character.name} for good?`}
              hidden={{ character: id }}
            />
          </>
        )}
        {storyteller && character.status === "pending" && (
          <ActionForm
            action={approveAction}
            submit="Approve"
            hidden={{ character: id, version: character.version }}
            className="flex flex-wrap items-center gap-2"
          />
        )}
        {character.status !== "draft" && (owner || storyteller) && (
          <ActionForm
            action={releaseAction}
            submit={owner ? "Take back to draft" : "Send back"}
            secondary
            confirm="This character becomes a draft and has to be approved again before its rolls show in the log."
            hidden={{ character: id }}
            className="flex flex-wrap items-center gap-2"
          />
        )}
      </div>
      {storyteller && character.status === "pending" && character.story.extraXp > 0 && (
        <p className="border-2 border-bone p-4">
          <strong>{character.story.extraXp} XP from earlier play.</strong> The player added this for a character from before the app.
          Approving the character accepts it. To change it, use Edit sheet.
        </p>
      )}
      {character.status !== "approved" && (
        <p className="text-ash">
          Once the sheet is saved, you can roll from it for practice. Once a Storyteller approves the character, its rolls show in the
          chronicle’s log.
        </p>
      )}
      {/* The key starts the sheet afresh when its status changes, so it never holds stale rights. */}
      <CharacterSheet
        key={character.status}
        character={character}
        dotsLocked={character.status === "approved" && !storyteller}
        limited={character.status !== "approved" && !storyteller}
        userId={user.id}
        initialRoll={roll}
      />
    </div>
  );
}
