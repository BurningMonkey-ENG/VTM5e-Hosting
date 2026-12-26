"use client";

import { primaryClass } from "@/components/ui/forms";
import { MessagePage } from "@/components/ui/message-page";

/** Shows when a page crashes. What went wrong is in the server's logs. */
export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <MessagePage title="Something went wrong">
      <p className="text-lg">This page could not load. Try again in a moment.</p>
      <button type="button" onClick={retry} className={primaryClass}>
        Try again
      </button>
    </MessagePage>
  );
}
