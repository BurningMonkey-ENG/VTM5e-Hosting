import Link from "next/link";

import { MessagePage } from "@/components/ui/message-page";

export default function NotFound() {
  return (
    <MessagePage title="Not found">
      <p className="text-lg">This page does not exist, or it belongs to someone else.</p>
      <Link href="/characters" className="font-bold underline">
        Go to characters
      </Link>
    </MessagePage>
  );
}
