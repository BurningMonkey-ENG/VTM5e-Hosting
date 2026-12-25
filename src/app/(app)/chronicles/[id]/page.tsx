import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { dismissNoticeAction } from "@/actions/characters";
import { removeMemberAction, resetInviteAction } from "@/actions/chronicles";
import { PLAYER_LEFT } from "@/character/player-left";
import { InviteLink } from "@/components/chronicle/invite-link";
import { RollLog } from "@/components/chronicle/roll-log";
import { StatusBadge } from "@/components/ui/status-badge";
import { ActionForm } from "@/components/ui/forms";
import { requireUser } from "@/db/auth";
import { getChronicle, listTableCharacters } from "@/db/chronicles";
import { listRolls } from "@/db/rolls";

export const metadata: Metadata = { title: "Chronicle" };

export default async function Page({ params }: PageProps<"/chronicles/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/chronicles/${id}`);
  const chronicle = await getChronicle(id);
  if (!chronicle) notFound();
  const [characters, rolls] = await Promise.all([listTableCharacters(id), listRolls(id)]);
  const storyteller = chronicle.storytellerId === user.id;
  const people = [{ id: chronicle.storytellerId, username: chronicle.storyteller }, ...chronicle.members];

  return (
    <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div className="grid content-start gap-8">
        <header>
          <h1 className="font-display text-5xl leading-none font-bold break-words">{chronicle.name}</h1>
          <p className="mt-2 text-lg text-ash">
            {storyteller ? "You are the Storyteller" : `Storyteller: ${chronicle.storyteller}`}
            {" · "}
            {chronicle.ruleset === "homebrew" ? "Homebrew dice" : "Default V5 dice"}
          </p>
        </header>

        {characters
          .filter((character) => character.notice)
          .map((character) => (
            <section key={character.id} aria-label="Notice" className="grid gap-3 border-2 border-bone p-4">
              <p className="break-words">
                <strong>{character.name}:</strong> {character.playerLeft && PLAYER_LEFT[character.playerLeft]} You keep
                the sheet as it last was. Open it to use or remove it.
              </p>
              <ActionForm action={dismissNoticeAction} submit="Got it" secondary hidden={{ character: character.id }} />
            </section>
          ))}

        {chronicle.inviteCode && (
          <section className="grid gap-3">
            <h2 className="text-2xl font-bold">Invite players</h2>
            <InviteLink code={chronicle.inviteCode} />
            <ActionForm
              action={resetInviteAction}
              submit="Replace the link"
              secondary
              confirm="Replace the invite link? The old one stops working."
              hidden={{ chronicle: id }}
            />
          </section>
        )}

        <section className="grid gap-2">
          <h2 className="text-2xl font-bold">{storyteller ? "Characters" : "My characters here"}</h2>
          {characters.length === 0 && (
            <p>
              {storyteller
                ? "No characters yet. Players send you theirs from the character's page."
                : "None yet. Open one of your characters and send it to this chronicle."}
            </p>
          )}
          <ul>
            {characters.map((character) => (
              <li key={character.id}>
                <Link
                  href={`/characters/${character.id}`}
                  className="flex min-h-14 items-center justify-between gap-3 border-b-2 border-line py-2 hover:bg-panel"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xl font-bold">{character.name}</span>
                    {storyteller && (
                      <span className="text-ash">
                        {people.find((person) => person.id === character.ownerId)?.username ??
                          (character.playerLeft === "taken_back" ? "Copy, taken back by the player" : "Former player")}
                      </span>
                    )}
                  </span>
                  <StatusBadge status={character.status} />
                </Link>
              </li>
            ))}
          </ul>
        </section>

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
                      secondary
                      confirm={
                        member.id === user.id
                          ? "Leave this chronicle? Your characters here become drafts. The Storyteller keeps a copy of the approved ones."
                          : `Remove ${member.username}? Their characters here become drafts.`
                      }
                      hidden={{ chronicle: id, member: member.id }}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <RollLog chronicleId={id} initial={rolls} people={people} storyteller={storyteller} />
    </div>
  );
}
