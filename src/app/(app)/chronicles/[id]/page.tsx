import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { dismissNoticeAction } from "@/actions/characters";
import { removeMemberAction, resetInviteAction } from "@/actions/chronicles";
import { setApproveSpendsAction } from "@/actions/xp";
import { PLAYER_LEFT } from "@/character/player-left";
import { AnswerRemoval, RemovedNotices } from "@/components/character/removal-request";
import { AwardForm } from "@/components/character/award-form";
import { ArchiveButton, ArchiveOrDelete } from "@/components/chronicle/archive-chronicle";
import { InviteLink } from "@/components/chronicle/invite-link";
import { RollLog } from "@/components/chronicle/roll-log";
import { ManageTables } from "@/components/chronicle/manage-tables";
import { TableTabs } from "@/components/chronicle/table-tabs";
import { StatusBadge } from "@/components/ui/status-badge";
import { ActionForm } from "@/components/ui/forms";
import { currentUser, requireUser } from "@/db/auth";
import { listRemovalNotices } from "@/db/characters";
import { getChronicle, isArchived, listChronicleCharacters } from "@/db/chronicles";
import { listRolls } from "@/db/rolls";
import { countWaitingSpends } from "@/db/xp";
import { isolate } from "@/text/plain-text";

export async function generateMetadata({ params }: PageProps<"/chronicles/[id]">): Promise<Metadata> {
  const chronicle = (await currentUser()) && (await getChronicle((await params).id));
  return { title: chronicle ? isolate(chronicle.name) : "Chronicle" };
}

export default async function Page({ params, searchParams }: PageProps<"/chronicles/[id]">) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  const wanted = typeof search.table === "string" ? search.table : undefined;
  const user = await requireUser(`/chronicles/${id}${wanted ? `?table=${encodeURIComponent(wanted)}` : ""}`);
  const chronicle = await getChronicle(id, wanted);
  if (!chronicle) notFound();
  const { table, tables } = chronicle;
  const [everyone, rolls] = await Promise.all([listChronicleCharacters(id), listRolls(table.id)]);
  const characters = everyone.filter((character) => character.tableId === table.id);
  const storyteller = chronicle.storytellerId === user.id;
  const archived = isArchived(chronicle, table);
  const removed = storyteller ? await listRemovalNotices({ chronicle: id }) : [];
  const waiting = new Map<string, number>();
  for (const { status, tableId } of storyteller ? everyone : []) {
    if (status === "pending") waiting.set(tableId, (waiting.get(tableId) ?? 0) + 1);
  }
  const approved = characters.filter((character) => character.status === "approved");
  const spends = storyteller ? await countWaitingSpends(everyone.map((character) => character.id)) : new Map<string, number>();
  for (const { id: characterId, tableId } of everyone) {
    if (spends.has(characterId)) waiting.set(tableId, (waiting.get(tableId) ?? 0) + spends.get(characterId)!);
  }
  const unused = tables.length > 1 && chronicle.members.length + characters.length + rolls.length === 0;
  const people = [{ id: chronicle.storytellerId, username: chronicle.storyteller }, ...chronicle.members];

  const invite = chronicle.inviteCode && !archived && (
    <section className="grid gap-3">
      <h2 className="text-2xl font-bold">Invite players</h2>
      <InviteLink code={chronicle.inviteCode} />
      <ActionForm
        action={resetInviteAction}
        submit="Replace the link"
        secondary
        confirm="Replace the invite link? The old one stops working."
        hidden={{ chronicle: id, table: table.id }}
      />
    </section>
  );

  return (
    <div className="mx-auto grid max-w-6xl gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:grid-rows-[auto_1fr]">
      <div className="grid content-start gap-8">
        <header>
          <h1 dir="auto" className="font-display text-5xl leading-none font-bold break-words">{chronicle.name}</h1>
          <p className="mt-2 text-lg text-ash">
            {storyteller ? "You are the Storyteller" : `Storyteller: ${chronicle.storyteller}`}
            {" · "}
            {chronicle.ruleset === "homebrew" ? "Homebrew dice" : "Default V5 dice"}
            {tables.length === 1 && ` · ${isolate(table.name)}`}
          </p>
        </header>

        {tables.length > 1 && <TableTabs chronicleId={id} tables={tables} current={table.id} waiting={waiting} />}

        {archived && (
          <section aria-label="Archived" className="grid gap-3 border-2 border-bone p-4">
            <p>
              <strong>This {chronicle.archived ? "chronicle" : "table"} is archived.</strong> You can still read everything,
              but nobody can join, send characters, roll or use XP here.
            </p>
            {storyteller && (
              <ArchiveButton
                key={chronicle.archived ? id : table.id}
                chronicleId={id}
                {...(!chronicle.archived && { tableId: table.id })}
                archived
                submit={chronicle.archived ? "Restore chronicle" : "Restore table"}
              />
            )}
          </section>
        )}
        <RemovedNotices notices={removed} />
        {/* From every table, so none is missed. */}
        {everyone
          .filter((character) => character.notice || character.removal === "asked")
          .map((character) => (
            <section key={character.id} aria-label="Notice" className="grid gap-3 border-2 border-bone p-4">
              <p className="break-words">
                <strong><bdi>{character.name}</bdi>:</strong> {character.playerLeft && PLAYER_LEFT[character.playerLeft]} You keep
                the sheet as it last was. Open it to use or remove it.
              </p>
              {/* A request stays until the Storyteller answers it. */}
              {character.removal === "asked" && character.removalAskedAt ? (
                <AnswerRemoval id={character.id} name={character.name} askedAt={character.removalAskedAt} />
              ) : (
                <ActionForm action={dismissNoticeAction} submit="Got it" secondary hidden={{ character: character.id }} />
              )}
            </section>
          ))}
        {chronicle.members.length === 0 && invite}
      </div>

      {/* On phones the rolls come before the lists and settings. */}
      <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <RollLog key={table.id} tableId={table.id} initial={rolls} people={people} storyteller={storyteller} />
      </div>

      <div className="grid min-w-0 content-start gap-8">
        <section className="grid gap-2">
          <h2 className="text-2xl font-bold">{storyteller ? "Characters" : "My characters here"}</h2>
          {characters.length === 0 && (
            <p>
              {storyteller
                ? "No characters yet. Players send you theirs from the character's page."
                : "None yet. Open one of your characters and send it to this table."}
            </p>
          )}
          <ul>
            {characters.map((character) => (
              <li key={character.id}>
                <Link
                  href={`/characters/${character.id}${spends.has(character.id) ? "?mode=xp" : ""}`}
                  className="flex min-h-14 items-center justify-between gap-3 border-b-2 border-line py-2 hover:bg-panel"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xl font-bold"><bdi>{character.name}</bdi></span>
                    {storyteller && (
                      <span className="text-ash">
                        {people.find((person) => person.id === character.ownerId)?.username ??
                          (character.playerLeft === "taken_back" ? "Copy, taken back by the player" : "Former player")}
                      </span>
                    )}
                    {spends.has(character.id) && (
                      <span className="block font-bold">
                        {spends.get(character.id) === 1 ? "1 XP spend waits" : `${spends.get(character.id)} XP spends wait`} for you
                      </span>
                    )}
                  </span>
                  <StatusBadge status={character.status} />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {storyteller && !archived && (
          <section className="grid gap-4">
            <h2 className="text-2xl font-bold">XP</h2>
            {approved.length > 0 ? (
              // The key ticks a character that was approved in the meantime.
              <AwardForm key={approved.map((character) => character.id).join()} characters={approved} />
            ) : (
              <p>Once you approve a character, you can award it XP here.</p>
            )}
            <div className="grid gap-2">
              <p>
                {chronicle.approveSpends
                  ? "Players’ spends wait until you accept them."
                  : "Players spend their XP right away. You can undo a spend on their sheet."}
              </p>
              <ActionForm
                action={setApproveSpendsAction}
                submit={chronicle.approveSpends ? "Let players spend right away" : "Ask me before each spend"}
                secondary
                hidden={{ chronicle: id, approve: chronicle.approveSpends ? "no" : "yes" }}
              />
            </div>
          </section>
        )}

        <section className="grid gap-2">
          <h2 className="text-2xl font-bold">Players</h2>
          {chronicle.members.length === 0 && <p>Nobody has joined yet.</p>}
          <ul>
            {chronicle.members.map((member) => {
              const ready = characters.some((entry) => entry.ownerId === member.id && entry.status === "approved");
              return (
                <li key={member.id} className="flex min-h-14 items-center justify-between gap-3 border-b-2 border-line py-2">
                  <span>
                    {member.username}
                    {storyteller && !ready && <span className="block text-ash">No approved character yet</span>}
                  </span>
                  {(storyteller || member.id === user.id) && (
                    <ActionForm
                      action={removeMemberAction}
                      submit={member.id === user.id ? "Leave" : "Remove"}
                      submitLabel={member.id === user.id ? "Leave this table" : `Remove ${member.username}`}
                      secondary
                      confirm={
                        member.id === user.id
                          ? "Leave this table? Your characters here become drafts. The Storyteller keeps a copy of the approved ones."
                          : `Remove ${member.username}? Their characters here become drafts.`
                      }
                      hidden={{ chronicle: id, table: table.id, member: member.id }}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        {chronicle.members.length > 0 && invite}

        {storyteller && <ManageTables key={table.id} chronicleId={id} table={table} only={tables.length === 1} unused={unused} />}
        {storyteller && <ArchiveOrDelete chronicleId={id} name={chronicle.name} archived={chronicle.archived} />}
      </div>
    </div>
  );
}
