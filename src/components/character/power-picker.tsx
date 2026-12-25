"use client";

import { useState } from "react";

import { fitsDots, powersOf, readPowers, writePowers, type Power } from "@/character/discipline-powers";
import type { Discipline } from "@/character/sheet";
import { inputClass } from "@/components/ui/forms";

/** Picks a Discipline's powers by name, one for each dot. Anything that is not listed is typed below them. */
export function PowerPicker(props: {
  discipline: Discipline;
  /** Every Discipline on the sheet, because some powers need a second one. */
  all: readonly Discipline[];
  onChange: (powers: string) => void;
}) {
  const { discipline, all, onChange } = props;
  // While typing, a line that happens to match a power stays in the text box.
  const [typing, setTyping] = useState<{ picked: Power[]; other: string } | null>(null);
  const { picked, other } = typing ?? readPowers(discipline.name, discipline.powers);
  const listed = powersOf(discipline.name);
  const label = discipline.name || "Discipline";
  const slots = listed.length === 0 ? 0 : Math.max(discipline.dots, picked.length);
  const missing = ({ needs }: Power) =>
    needs && !all.some((entry) => entry.name.trim().toLowerCase() === needs.discipline.toLowerCase() && entry.dots >= needs.dots)
      ? `, needs ${needs.discipline} ${needs.dots}`
      : "";

  return (
    <div className="grid gap-2">
      {Array.from({ length: slots }, (_, slot) => {
        const current = picked[slot];
        const rest = picked.filter((power) => power !== current);
        const offered = listed.filter(
          (power) => power.name === current?.name || (!rest.some((entry) => entry.name === power.name) && fitsDots([...rest, power], discipline.dots)),
        );
        // Only the first empty slot is open, so the powers stay in one block.
        if (slot > picked.length) return null;
        return (
          <select
            key={slot}
            className={inputClass}
            aria-label={`${label} power ${slot + 1}`}
            value={current?.name ?? ""}
            onChange={(event) => {
              const next = listed.find((power) => power.name === event.target.value);
              const powers = current ? picked.flatMap((power) => (power === current ? (next ?? []) : power)) : [...picked, ...(next ? [next] : [])];
              onChange(writePowers(powers, other));
            }}
          >
            <option value="">{current ? "Remove this power" : "Pick a power"}</option>
            {[1, 2, 3, 4, 5].map((level) => {
              const powers = offered.filter((power) => power.level === level);
              return (
                powers.length > 0 && (
                  <optgroup key={level} label={`Level ${level}`}>
                    {powers.map((power) => (
                      <option key={power.name} value={power.name} disabled={power.name !== current?.name && missing(power) !== ""}>
                        {power.name}
                        {missing(power)}
                      </option>
                    ))}
                  </optgroup>
                )
              );
            })}
          </select>
        );
      })}
      <textarea
        dir="auto"
        className={`${inputClass} py-2`}
        rows={2}
        aria-label={`${label}, other powers and rituals`}
        placeholder="Other powers and rituals"
        maxLength={Math.max(0, 600 - writePowers(picked, "").length - 1)}
        value={other}
        onChange={(event) => {
          setTyping({ picked, other: event.target.value });
          onChange(writePowers(picked, event.target.value));
        }}
        onBlur={() => setTyping(null)}
      />
    </div>
  );
}
