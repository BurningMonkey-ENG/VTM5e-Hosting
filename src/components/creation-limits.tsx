import type { CreationArea, CreationCheck } from "../character/creation";

/** A small window next to a part of the sheet, with what a new character has left there. */
export function LimitNote({ check }: { check: CreationCheck }) {
  const { area, rule, status, over } = check;
  return (
    <div
      role="group"
      aria-label={`${area} limit`}
      className={`border-2 px-3 py-2 ${over ? "border-blood" : "border-line"}`}
    >
      <p className={over ? "font-bold" : ""}>
        {over && <span className="mr-2 bg-blood px-1.5">Fix this</span>}
        <span className="font-bold">{area}:</span> {status}
      </p>
      <p className="text-sm text-ash">{rule}.</p>
    </div>
  );
}

/** Says which parts stop the character from being sent for approval. */
export function LimitSummary({ checks }: { checks: readonly CreationCheck[] }) {
  const areas: CreationArea[] = checks.filter((check) => check.over).map((check) => check.area);
  return (
    <p role="status" className={areas.length > 0 ? "border-2 border-blood px-3 py-2" : "sr-only"}>
      {areas.length > 0 && `Over the creation limits: ${areas.join(", ")}. Fix this before you send the character for approval.`}
    </p>
  );
}
