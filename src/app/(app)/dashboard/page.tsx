import type { Metadata } from "next";
import Link from "next/link";

import { NewCharacterForm } from "@/components/character/new-character-form";
import { NewChronicleForm } from "@/components/chronicle/new-chronicle-form";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireUser } from "@/db/auth";
import { listMyCharacters } from "@/db/characters";
import { listChronicles } from "@/db/chronicles";

export const metadata: Metadata = { title: "My characters" };

const row = "flex min-h-14 items-center justify-between gap-3 border-b-2 border-line py-2 hover:bg-panel";

export default async function Page() {
  const user = await requireUser("/dashboard");
  const [characters, chronicles] = await Promise.all([listMyCharacters(user.id), listChronicles()]);
  const chronicleName = (id: string | null) => chronicles.find((chronicle) => chronicle.id === id)?.name;
  return (
    <div className="mx-auto grid max-w-5xl gap-12 md:grid-cols-2">
      <section className="grid content-start gap-6">
        <h1 className="font-display text-4xl leading-none font-bold">My characters</h1>
        {characters.length === 0 && <p>You have no characters yet. Name one below to start its sheet.</p>}
        <ul>
          {characters.map((character) => (
            <li key={character.id}>
              <Link href={`/characters/${character.id}`} className={row}>
                <span className="min-w-0">
                  <span className="block truncate text-xl font-bold">{character.name}</span>
                  <span className="text-ash">{chronicleName(character.chronicleId) ?? "No chronicle"}</span>
                </span>
                <StatusBadge status={character.status} />
              </Link>
            </li>
          ))}
        </ul>
        <NewCharacterForm />
      </section>
      <section className="grid content-start gap-6">
        <h2 className="font-display text-4xl leading-none font-bold">Chronicles</h2>
        {chronicles.length === 0 && (
          <p>To join a chronicle, open the invite link from your Storyteller. To run one, create it below.</p>
        )}
        <ul>
          {chronicles.map((chronicle) => (
            <li key={chronicle.id}>
              <Link href={`/chronicles/${chronicle.id}`} className={row}>
                <span className="truncate text-xl font-bold">{chronicle.name}</span>
                <span className="text-ash">{chronicle.storytellerId === user.id ? "Storyteller" : "Player"}</span>
              </Link>
            </li>
          ))}
        </ul>
        <NewChronicleForm />
      </section>
    </div>
  );
}
