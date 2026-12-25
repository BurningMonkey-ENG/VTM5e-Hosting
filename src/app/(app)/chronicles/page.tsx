import type { Metadata } from "next";
import Link from "next/link";

import { NewChronicleForm } from "@/components/chronicle/new-chronicle-form";
import { rowClass, SectionPage } from "@/components/ui/section-page";
import { requireUser } from "@/db/auth";
import { listChronicles, listNotices } from "@/db/chronicles";

export const metadata: Metadata = { title: "Chronicles" };

export default async function Page() {
  const user = await requireUser("/chronicles");
  const [chronicles, notices] = await Promise.all([listChronicles(), listNotices()]);
  return (
    <SectionPage title="Chronicles" form={<NewChronicleForm />}>
      {chronicles.length === 0 && (
        <p>To join a chronicle, open the invite link from your Storyteller. To run one, create it here.</p>
      )}
      <ul>
        {chronicles.map((chronicle) => (
          <li key={chronicle.id}>
            <Link href={`/chronicles/${chronicle.id}`} className={rowClass}>
              <span className="min-w-0">
                <span className="block truncate text-xl font-bold"><bdi>{chronicle.name}</bdi></span>
                {notices.includes(chronicle.id) && <span className="font-bold">A player left a character</span>}
              </span>
              <span className="text-ash">{chronicle.storytellerId === user.id ? "Storyteller" : "Player"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </SectionPage>
  );
}
