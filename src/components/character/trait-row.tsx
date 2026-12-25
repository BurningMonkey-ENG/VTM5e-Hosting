import type { ReactNode } from "react";

export function SectionTitle({ children, hint }: { children: string; hint?: string | undefined }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b-2 border-bone pb-1">
      <h2 className="font-display text-3xl leading-none font-bold">{children}</h2>
      {hint && <span className="text-ash">{hint}</span>}
    </div>
  );
}

/** A trait on the sheet. With onPick it is a button. */
export function TraitRow(props: {
  name: string;
  note?: string | undefined;
  selected: boolean;
  disabled?: boolean;
  onPick?: (() => void) | undefined;
  below?: ReactNode;
  children: ReactNode;
}) {
  const { name, note, selected, disabled, onPick, below, children } = props;
  const label = (
    <span className="min-w-0 text-left">
      <span className="block text-lg"><bdi>{name}</bdi></span>
      {note && <span className={`block text-sm break-words ${selected ? "" : "text-ash"}`}><bdi>{note}</bdi></span>}
    </span>
  );
  const row = "flex min-h-11 w-full items-center justify-between gap-2";
  return (
    <div className="border-b-2 border-line">
      {onPick ? (
        <button
          type="button"
          aria-pressed={selected}
          disabled={disabled}
          onClick={onPick}
          className={`${row} px-2 ${selected ? "cursor-pointer bg-blood" : "cursor-pointer hover:bg-panel disabled:cursor-default disabled:bg-transparent disabled:opacity-70"}`}
        >
          {label}
          {children}
        </button>
      ) : (
        <div className={row}>
          {label}
          {children}
        </div>
      )}
      {below && <div className="pb-2">{below}</div>}
    </div>
  );
}
