"use client";

import { useState, useSyncExternalStore } from "react";

import { buttonClass, inputClass } from "@/components/ui/forms";

export function InviteLink({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  // The server does not know the address people reach it at.
  const origin = useSyncExternalStore(noUpdates, () => window.location.origin, () => "");
  const link = `${origin}/join/${code}`;
  return (
    <div className="flex gap-2">
      <input readOnly aria-label="Invite link" value={link} className={inputClass} onFocus={(event) => event.target.select()} />
      <button
        type="button"
        className={`${buttonClass} shrink-0`}
        onClick={async () => {
          await navigator.clipboard.writeText(link);
          setCopied(true);
        }}
      >
        {copied ? "Copied" : "Copy link"}
      </button>
      <span role="status" className="sr-only">
        {copied && "Invite link copied"}
      </span>
    </div>
  );
}

const noUpdates = () => () => {};
