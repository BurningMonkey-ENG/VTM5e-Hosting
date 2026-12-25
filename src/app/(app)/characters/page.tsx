import type { Metadata } from "next";
import Link from "next/link";

import { ImportCharacter } from "@/components/character/import-character";
import { NewCharacterForm } from "@/components/character/new-character-form";
import { rowClass, SectionPage } from "@/components/ui/section-page";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireUser } from "@/db/auth";
import { listMyCharacters } from "@/db/characters";
import { listChronicles } from "@/db/chronicles";

export const metadata: Metadata = { title: "Characters" };

export default async function Page() {
  const user = await requireUser("/characters");
  const [characters, chronicles] = await Promise.all([listMyCharacters(user.id), listChronicles()]);
  const chronicleName = (id: string | null) => chronicles.find((chronicle) => chronicle.id === id)?.name;
  return (
    <SectionPage title="Characters" form={
        <div className="grid content-start gap-10">
          <NewCharacterForm />
          <ImportCharacter />
        </div>
      }>
      {characters.length === 0 && <p>You have no characters yet. Name one to start its sheet, or import a sheet you already have.</p>}
      <ul>
        {characters.map((character) => (
          <li key={character.id}>
            <Link href={`/characters/${character.id}`} className={rowClass}>
              <span className="min-w-0">
                <span className="block truncate text-xl font-bold"><bdi>{character.name}</bdi></span>
                <span className="text-ash"><bdi>{chronicleName(character.chronicleId) ?? "No chronicle"}</bdi></span>
              </span>
              <StatusBadge status={character.status} />
            </Link>
          </li>
        ))}
      </ul>
    </SectionPage>
  );
}
