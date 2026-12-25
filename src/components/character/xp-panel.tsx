"use client";

import { fitsDots, powersOf, readPowers } from "@/character/discipline-powers";
import { traitName, type Story, type Traits } from "@/character/sheet";
import { givesSpecialty, MAX_XP_TEXT, xpItemName, xpPrice, type Xp, type XpEntry, type XpItem } from "@/character/xp";
import { buttonClass, ErrorNote, inputClass, primaryClass } from "@/components/ui/forms";
import { useKeepFocus } from "@/components/ui/use-keep-focus";
import { LocalTime } from "@/components/ui/local-time";
import { AwardForm } from "./award-form";

/** What is left, what is about to be bought, and the log. Takes the place of the dice while spending XP. */
export function XpPanel(props: {
  character: { id: string; name: string };
  traits: Traits;
  story: Story;
  xp: Xp;
  storyteller: boolean;
  /** This person's spends wait for the Storyteller. */
  waits: boolean;
  item: XpItem | null;
  saving: boolean;
  error: string | null;
  onItem: (item: XpItem | null) => void;
  onSpend: (item: XpItem, cost: number) => void;
  onSettle: (entry: number, accept: boolean) => void;
  onUndo: (entry: number) => void;
}) {
  const { character, traits, story, xp, storyteller, waits, item, saving, error, onItem, onSpend, onSettle, onUndo } = props;
  const price = item && xpPrice(item, story);
  const canSpend = item !== null && price !== null && price <= xp.left && !saving;
  const bar = useKeepFocus<HTMLDivElement>(item);
  return (
    <div className="contents xl:sticky xl:top-4 xl:block xl:max-h-[calc(100dvh-13rem)] xl:self-start xl:overflow-y-auto">
      <aside aria-label="XP" className="grid min-w-0 gap-6 border-2 border-line p-4">
        <p className="text-xl">
          <span className="font-display text-5xl leading-none font-bold">{xp.left}</span> XP left
        </p>
        {storyteller && <AwardForm characters={[character]} />}
        <section className="grid gap-2">
          <h2 className="text-2xl font-bold">XP log</h2>
          {xp.log.length === 0 && <p className="text-ash">Nothing awarded or spent since the character was approved.</p>}
          <ol>
            {xp.log.map((entry) => (
              <LogEntry
                key={entry.id}
                entry={entry}
                storyteller={storyteller}
                disabled={saving}
                onSettle={(accept) => onSettle(entry.id, accept)}
                onUndo={() => onUndo(entry.id)}
              />
            ))}
          </ol>
        </section>
      </aside>
      {/* Stays in reach, like the bar with the pool while playing. */}
      <div ref={bar} tabIndex={-1} data-bar="bottom" className="sticky bottom-0 z-10 -mx-4 max-xl:[@media(height<22rem)]:static grid gap-3 border-t-2 border-line bg-night px-4 py-3 md:-mx-8 md:px-8 xl:mx-0 xl:border-2 xl:border-t-0 xl:px-4">
        {error && <ErrorNote>{error}</ErrorNote>}
        {item && price !== null && <Extra key={`${item.kind} ${item.key} ${item.to}`} item={item} traits={traits} onItem={onItem} />}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 break-words" role="status">
            <span className="block font-bold">{item ? xpItemName(item) : "Pick something to buy"}</span>
            <span className="text-ash">
              {price === null
                ? `${xp.left} XP left`
                : `${price} XP, leaves ${xp.left - price}${waits ? ". Your Storyteller has to accept it" : ""}`}
            </span>
          </div>
          <div className="flex shrink-0 gap-2">
            {item && (
              <button type="button" className={buttonClass} aria-disabled={saving} onClick={() => !saving && onItem(null)}>
                Cancel
              </button>
            )}
            <button
              type="button"
              className={`${primaryClass} font-display text-2xl`}
              aria-disabled={!canSpend}
              onClick={() => canSpend && onSpend(item, price)}
            >
              {saving ? "Saving…" : waits ? "Ask" : "Spend"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** What comes with the dot: a Discipline's power, or the free specialty of some skills. */
function Extra({ item, traits, onItem }: { item: XpItem; traits: Traits; onItem: (item: XpItem) => void }) {
  const setText = (text: string) => onItem({ ...item, text });
  if (givesSpecialty(item)) {
    return (
      <label className="grid gap-1.5">
        <span>Free specialty in {traitName(item.key)}</span>
        <input dir="auto" className={inputClass} maxLength={60} value={item.text} onChange={(event) => setText(event.target.value.replaceAll(",", ""))} />
      </label>
    );
  }
  if (item.kind !== "discipline") return null;
  const listed = powersOf(item.key);
  if (listed.length === 0) {
    return (
      <label className="grid gap-1.5">
        <span>Power that comes with it</span>
        <input dir="auto" className={inputClass} maxLength={MAX_XP_TEXT} value={item.text} onChange={(event) => setText(event.target.value)} />
      </label>
    );
  }
  const sheetEntry = traits.disciplines.find((entry) => entry.name.trim().toLowerCase() === item.key.trim().toLowerCase());
  const { picked } = readPowers(item.key, sheetEntry?.powers ?? "");
  const has = (name: string, dots: number) =>
    traits.disciplines.some((entry) => entry.name.trim().toLowerCase() === name.toLowerCase() && entry.dots >= dots);
  const offered = listed.filter(
    (power) => !picked.some((entry) => entry.name === power.name) && fitsDots([...picked, power], item.to),
  );
  return (
    <label className="grid gap-1.5">
      <span>Power that comes with it</span>
      <select className={inputClass} value={item.text} onChange={(event) => setText(event.target.value)}>
        <option value="">Decide later with the Storyteller</option>
        {offered.map(({ name, level, needs }) => {
          const missing = needs && !has(needs.discipline, needs.dots);
          return (
            <option key={name} value={name} disabled={missing}>
              {name} (level {level}
              {missing && `, needs ${needs.discipline} ${needs.dots}`})
            </option>
          );
        })}
      </select>
    </label>
  );
}

const STATUS = {
  applied: "",
  pending: "Waits for the Storyteller",
  declined: "Not accepted",
  undone: "Undone",
} as const;

function LogEntry(props: {
  entry: XpEntry;
  storyteller: boolean;
  disabled: boolean;
  onSettle: (accept: boolean) => void;
  onUndo: () => void;
}) {
  const { entry, storyteller, disabled, onSettle, onUndo } = props;
  const { kind, amount, reason, item, status, createdAt } = entry;
  const off = status === "declined" || status === "undone";
  const name = item ? xpItemName(item) : reason;
  // Its buttons go away once it is dealt with.
  const line = useKeepFocus<HTMLLIElement>(status);
  return (
    <li ref={line} tabIndex={-1} className="grid gap-2 border-b-2 border-line py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p dir="auto" className={`text-lg break-words ${off ? "text-ash line-through" : ""}`}>{name}</p>
          <p className="text-sm text-ash">
            {STATUS[status] && <strong className="text-bone">{STATUS[status]}. </strong>}
            <LocalTime iso={createdAt} />
          </p>
        </div>
        <span className={`shrink-0 text-xl font-bold tabular-nums ${off ? "text-ash line-through" : ""}`}>
          {kind === "award" ? "+" : "−"}
          {amount}
        </span>
      </div>
      {status === "pending" && (
        <div className="flex flex-wrap gap-2">
          {storyteller && (
            <button type="button" className={buttonClass} aria-disabled={disabled} aria-label={`Accept ${name}`} onClick={() => !disabled && onSettle(true)}>
              Accept
            </button>
          )}
          <button
            type="button"
            className={buttonClass}
            aria-disabled={disabled}
            aria-label={`${storyteller ? "Decline" : "Take back"} ${name}`}
            onClick={() => !disabled && onSettle(false)}
          >
            {storyteller ? "Decline" : "Take back"}
          </button>
        </div>
      )}
      {storyteller && status === "applied" && (
        <button type="button" className={`${buttonClass} justify-self-start`} aria-disabled={disabled} aria-label={`Undo ${name}`} onClick={() => !disabled && onUndo()}>
          Undo
        </button>
      )}
    </li>
  );
}
