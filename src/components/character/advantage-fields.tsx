"use client";

import { useState } from "react";

import { advantageGroups, readAdvantage, writeAdvantage, type AdvantageOption } from "@/character/advantage-list";
import { diceText, MAX_ADVANTAGE_DICE, traitName, type Advantage, type AdvantageKind } from "@/character/sheet";
import { buttonClass, inputClass } from "@/components/ui/forms";
import { Dots } from "./dots";

const DICE_EFFECTS = Array.from({ length: 2 * MAX_ADVANTAGE_DICE + 1 }, (_, index) => MAX_ADVANTAGE_DICE - index);
const OWN = "own";
const dotsText = ({ min, max }: AdvantageOption) => (min === max ? `${min}` : `${min}–${max}`);

/** Edits one merit, background or flaw. The name comes from a list, or is typed for homebrew. */
export function AdvantageFields(props: {
  advantage: Advantage;
  clan: string;
  /** The highest rating that can be paid for. */
  limit: number;
  onChange: (change: Partial<Advantage>) => void;
  onRemove: () => void;
}) {
  const { advantage, clan, limit, onChange, onRemove } = props;
  const { kind, name, dots, dice, when } = advantage;
  const [typed, setTyped] = useState<boolean | null>(null);
  const listed = readAdvantage(kind, clan, name);
  // Once the player chose to type, the name stays a text box, even while it matches a listed one.
  const own = typed ?? (name !== "" && !listed);
  const option = own ? undefined : listed?.option;
  const groups = advantageGroups(kind, clan);

  function pick(value: string) {
    setTyped(value === OWN);
    const next = groups.flatMap((group) => group.options).find((entry) => entry.name === value);
    if (next) onChange({ name: next.name, dots: Math.min(next.max, Math.max(next.min, dots)) });
    else onChange({ name: "" });
  }

  return (
    <div className="grid gap-2 border-l-2 border-line pl-3">
      <label className="grid gap-1.5">
        <span className="font-bold">{traitName(kind)}</span>
        <select aria-label={traitName(kind)} className={inputClass} value={own ? OWN : (option?.name ?? "")} onChange={(event) => pick(event.target.value)}>
          <option value="" disabled>
            Pick one
          </option>
          <option value={OWN}>Homebrew or not listed</option>
          {groups.map((group) => (
            <optgroup key={group.name} label={group.name}>
              {group.options.map((entry) => (
                <option key={entry.name} value={entry.name} disabled={entry.name !== option?.name && entry.min > limit && entry.min > dots}>
                  {entry.name} ({dotsText(entry)})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {own && (
        <>
          <Field label="Name" value={name} onChange={(next) => onChange({ name: next })} />
          <select
            aria-label="Type"
            className={inputClass}
            value={kind}
            onChange={(event) => {
              setTyped(true);
              onChange({ kind: event.target.value as AdvantageKind });
            }}
          >
            <option value="merit">Merit</option>
            <option value="background">Background</option>
            <option value="flaw">Flaw</option>
          </select>
        </>
      )}
      {option && (kind !== "merit" || listed?.detail) && (
        <Field
          label="Who or what (optional)"
          value={listed?.detail ?? ""}
          max={120 - option.name.length - 3}
          onChange={(detail) => onChange({ name: writeAdvantage(option.name, detail) })}
        />
      )}
      <div className="flex items-center justify-between">
        <Dots
          label={name || "Advantage"}
          value={dots}
          min={option?.min ?? 0}
          limit={Math.min(limit, option?.max ?? 5)}
          onChange={(next) => onChange({ dots: next })}
        />
        <button type="button" className={buttonClass} aria-label={`Remove ${name || "entry"}`} onClick={onRemove}>
          Remove
        </button>
      </div>
      <label className="grid gap-1.5">
        <span className="font-bold">Effect on rolls</span>
        <select className={inputClass} value={dice} onChange={(event) => onChange({ dice: Number(event.target.value) })}>
          {DICE_EFFECTS.map((entry) => (
            <option key={entry} value={entry}>
              {entry === 0 ? "None" : `${diceText(entry)} ${Math.abs(entry) === 1 ? "die" : "dice"}`}
            </option>
          ))}
        </select>
      </label>
      {dice !== 0 && <Field label="Applies when" value={when} onChange={(next) => onChange({ when: next })} />}
    </div>
  );
}

function Field(props: { label: string; value: string; max?: number; onChange: (value: string) => void }) {
  const { label, value, max = 120, onChange } = props;
  return (
    <label className="grid gap-1.5">
      <span className="font-bold">{label}</span>
      <input dir="auto" className={inputClass} maxLength={max} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
