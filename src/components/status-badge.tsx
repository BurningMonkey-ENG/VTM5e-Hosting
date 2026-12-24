import type { CharacterStatus } from "../character/sheet";

const LABELS: Record<CharacterStatus, string> = {
  draft: "Draft",
  pending: "Waiting for approval",
  approved: "Approved",
};

export function StatusBadge({ status }: { status: CharacterStatus }) {
  const colour = status === "approved" ? "border-bone bg-bone text-night" : "border-line text-ash";
  return <span className={`shrink-0 border-2 px-2 py-0.5 text-sm font-bold ${colour}`}>{LABELS[status]}</span>;
}
