import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { approveAction, deleteAction, releaseAction, submitAction } from "@/actions/characters";
import { PLAYER_LEFT } from "@/character/player-left";
import { CharacterSheet } from "@/components/character/character-sheet";
import { StorytellerNotes } from "@/components/character/storyteller-notes";
import { tablePath } from "@/components/chronicle/table-tabs";
import { StatusBadge } from "@/components/ui/status-badge";
import { buttonClass, inputClass } from "@/components/ui/classes";
import { ActionForm } from "@/components/ui/forms";
import { currentUser, requireUser } from "@/db/auth";
import { getCharacter, getStorytellerNote } from "@/db/characters";
import { listChronicles } from "@/db/chronicles";
import { latestRoll } from "@/db/rolls";
import { getXp } from "@/db/xp";
import { isolate } from "@/text/plain-text";

export async function generateMetadata({ params }: PageProps<"/characters/[id]">): Promise<Metadata> {
  const character = (await currentUser()) && (await getCharacter((await params).id));
  return { title: character ? isolate(character.name) : "Character" };
}

export default async function Page({ params, searchParams }: PageProps<"/characters/[id]">) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/characters/${id}`);
  const character = await getCharacter(id);
  if (!character) notFound();
  const [chronicles, roll, xp] = await Promise.all([
    listChronicles(),
    character.status === "approved" ? latestRoll(id) : null,
    character.status === "approved" || character.approvedBefore ? getXp(id) : null,
  ]);
  const chronicle = chronicles.find((entry) => entry.id === character.chronicleId);
  const table = chronicle?.tables.find((entry) => entry.id === character.tableId);
  const owner = character.ownerId === user.id;
  const playerLeft = character.playerLeft !== null;
  const storyteller = chronicle?.storytellerId === user.id;
  const awarded = (xp?.log ?? []).reduce(
    (sum, entry) => sum + (entry.kind === "award" && entry.status === "applied" ? entry.amount : 0),
    0,
  );
  const note = chronicle && storyteller ? await getStorytellerNote(id, chronicle.id) : null;
  // The Storyteller answers a waiting character at the top. Every other step back sits below the sheet.
  const reviewing = storyteller && !owner && character.status === "pending";
  const release = character.status !== "draft" && (owner || storyteller) && (
    <ActionForm
      action={releaseAction}
      submit={playerLeft ? "Remove" : owner ? "Take back to draft" : "Send back"}
      secondary
      confirm={
        playerLeft
          ? `Delete ${isolate(character.name)} for good? Its rolls stay in the log.`
          : owner && !storyteller && character.status === "approved"
            ? "This character becomes a draft and has to be approved again before its rolls show in the log. Your Storyteller keeps a copy of the sheet as it is now."
            : "This character becomes a draft and has to be approved again before its rolls show in the log."
      }
      hidden={{ character: id }}
      className="flex flex-wrap items-center gap-2"
    />
  );

  return (
    <div className="mx-auto grid max-w-7xl gap-x-8 gap-y-4 2xl:max-w-[108rem]">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <StatusBadge status={character.status} />
        {chronicle && table && (
          <Link href={tablePath(chronicle.id, table.id)} className="text-lg font-bold underline">
            <bdi>{chronicle.name}</bdi>
            {chronicle.tables.length > 1 && `, ${isolate(table.name)}`}
          </Link>
        )}
        {owner &&
          character.status === "draft" &&
          (chronicles.length > 0 ? (
            <ActionForm
              action={submitAction}
              submit="Send for approval"
              hidden={{ character: id }}
              className="flex flex-wrap items-center gap-2"
            >
              <div className="w-60 max-w-full">
                <select name="table" aria-label="Chronicle and table" className={inputClass}>
                  {chronicles.flatMap((entry) =>
                    entry.tables.map((option) => (
                      <option key={option.id} value={option.id}>
                        {entry.tables.length > 1 ? `${isolate(entry.name)}, ${isolate(option.name)}` : entry.name}
                      </option>
                    )),
                  )}
                </select>
              </div>
            </ActionForm>
          ) : (
            <p>Join a chronicle with its invite link to play this character.</p>
          ))}
        {storyteller && character.status === "pending" && (
          <ActionForm
            action={approveAction}
            submit="Approve"
            hidden={{ character: id, version: character.version }}
            className="flex flex-wrap items-center gap-2"
          />
        )}
        {reviewing && release}
      </div>
      {storyteller && character.status === "pending" && character.story.extraXp > 0 && (
        <p className="border-2 border-bone p-4">
          <strong>{character.story.extraXp} XP from earlier play.</strong> The player added this for a character from before the app.
          Approving the character accepts it. To change it, use Edit sheet.
        </p>
      )}
      {character.playerLeft && (
        <p className="text-ash">
          {PLAYER_LEFT[character.playerLeft]} You keep this sheet as it last was, and can go on using it or remove it.
        </p>
      )}
      {character.status !== "approved" && (
        <p className="text-ash">
          Once the sheet is saved, you can roll from it for practice. Once a Storyteller approves the character, its rolls show in the
          table’s log.
        </p>
      )}
      {owner && character.status === "draft" && awarded > 0 && (
        <p className="text-ash">
          This character was awarded {awarded} XP in play. If you leave its dots and origin as they are and return to the same
          chronicle, it keeps that XP and its log. If you change them or go to another chronicle, add the {awarded} XP to “XP from
          earlier play” in the origin step.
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
        xp={character.status === "approved" ? xp : null}
        storyteller={storyteller}
        spendsWait={chronicle?.approveSpends ?? false}
        initialMode={search.mode === "xp" ? "xp" : "play"}
      />
      {note !== null && <StorytellerNotes characterId={id} note={note} />}
      {(owner || (release && !reviewing)) && (
        <section className="mt-6 grid gap-4 border-t-2 border-line pt-6">
          <h2 className="text-2xl font-bold">Manage this character</h2>
          <div className="flex flex-wrap gap-3">
            {owner && (
              <a href={`/characters/${id}/spreadsheet`} download className={buttonClass}>
                Download spreadsheet
              </a>
            )}
            {!reviewing && release}
            {owner && character.status === "draft" && (
              <ActionForm
                action={deleteAction}
                submit="Delete"
                secondary
                confirm={
                  character.approvedBefore
                    ? `Delete ${isolate(character.name)} for good? A Storyteller you took it back from keeps their copy.`
                    : `Delete ${isolate(character.name)} for good?`
                }
                hidden={{ character: id }}
              />
            )}
          </div>
        </section>
      )}
    </div>
  );
}
