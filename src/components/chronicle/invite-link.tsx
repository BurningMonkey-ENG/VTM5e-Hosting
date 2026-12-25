"use client";

import { useState } from "react";

import { buttonClass, inputClass } from "@/components/ui/forms";

export function InviteLink({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const path = `/join/${code}`;
  return (
    <div className="flex gap-2">
      <input readOnly aria-label="Invite link" value={path} className={inputClass} onFocus={(event) => event.target.select()} />
      <button
        type="button"
        className={`${buttonClass} shrink-0`}
        onClick={async () => {
          await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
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
