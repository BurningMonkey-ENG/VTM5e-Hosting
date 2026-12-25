"use client";

import { useState, type ReactNode } from "react";

import { clearStains, healProblem } from "@/character/healing";
import { bloodValues, healthMax, undamaged, willpowerMax, type Damage, type Trackers, type Traits } from "@/character/sheet";
import { buttonClass } from "@/components/ui/forms";

export type TrackerRollKind = "heal" | "remorse";

/** Health, Willpower, Hunger and Humanity. Every change is saved at once. */
export function TrackerPanel(props: {
  traits: Traits;
  trackers: Trackers;
  onChange: (trackers: Trackers) => void;
  /** True while the server rolls. */
  rolling: boolean;
  /** What the last roll did. */
  rollNote: { kind: TrackerRollKind; text: string } | null;
  onRoll: (kind: TrackerRollKind) => void;
}) {
  const { traits, trackers, onChange, rolling, rollNote, onRoll } = props;
  const tooHungry = trackers.health.superficial > 0 && healProblem(trackers);
  const set = (change: Partial<Trackers>) => onChange({ ...trackers, ...change });
  return (
    <section aria-label="Trackers" className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
      <DamageTrack
        label="Health"
        max={healthMax(traits)}
        damage={trackers.health}
        onChange={(health) => set({ health })}
      >
        <button type="button" className={buttonClass} disabled={rolling || healProblem(trackers) !== null} onClick={() => onRoll("heal")}>
          Heal {bloodValues(traits.bloodPotency).mend} with a Rouse check
        </button>
        <p role="status" className="text-sm text-ash">
          {tooHungry || (rollNote?.kind === "heal" && rollNote.text)}
        </p>
      </DamageTrack>
      <DamageTrack
        label="Willpower"
        max={willpowerMax(traits)}
        damage={trackers.willpower}
        onChange={(willpower) => set({ willpower })}
      >
        <button
          type="button"
          className={buttonClass}
          disabled={trackers.willpower.superficial === 0}
          onClick={() => set({ willpower: { ...trackers.willpower, superficial: 0 } })}
        >
          Reset after a day’s sleep
        </button>
      </DamageTrack>
      <div className="grid content-start gap-2">
        <h2 className="text-xl font-bold">Hunger</h2>
        <Boxes marks={Array.from({ length: 5 }, (_, index) => (index < trackers.hunger ? "hunger" : "empty"))} />
        <Counter label="Hunger" value={trackers.hunger} max={5} onChange={(hunger) => set({ hunger })} />
      </div>
      <div className="grid content-start gap-2">
        <h2 className="text-xl font-bold">Humanity</h2>
        <Boxes
          marks={Array.from({ length: 10 }, (_, index) =>
            index < trackers.humanity ? "full" : index >= 10 - trackers.stains ? "superficial" : "empty",
          )}
        />
        <Counter
          label="Humanity"
          value={trackers.humanity}
          max={10 - trackers.stains}
          onChange={(humanity) => set({ humanity })}
        />
        <Counter
          label="Stains"
          value={trackers.stains}
          max={10 - trackers.humanity}
          onChange={(stains) => set({ stains })}
        />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={buttonClass}
            disabled={rolling || trackers.stains === 0}
            onClick={() => onRoll("remorse")}
          >
            Roll Remorse
          </button>
          <button
            type="button"
            className={buttonClass}
            disabled={rolling || trackers.stains === 0}
            onClick={() => onChange(clearStains(trackers, false))}
          >
            Accept the loss
          </button>
        </div>
        <p role="status" className="text-sm text-ash">
          {rollNote?.kind === "remorse" && trackers.stains === 0
            ? rollNote.text
            : trackers.stains > 0 && "Remorse rolls to keep Humanity. Accepting gives up 1. Both clear the stains."}
        </p>
      </div>
    </section>
  );
}

/** Counts of damage as marks, from the left. */
const sortedMarks = (max: number, { superficial, aggravated }: Damage): DamageMark[] =>
  Array.from({ length: max }, (_, index) =>
    index < aggravated ? "aggravated" : index < aggravated + superficial ? "superficial" : "empty",
  );
const countMarks = (marks: readonly DamageMark[]): Damage => ({
  superficial: marks.filter((mark) => mark === "superficial").length,
  aggravated: marks.filter((mark) => mark === "aggravated").length,
});
const NEXT_MARK = { empty: "superficial", superficial: "aggravated", aggravated: "empty" } as const;

/** Click a box to mark superficial damage, again for aggravated, and again to clear it. */
function DamageTrack(props: {
  label: string;
  max: number;
  damage: Damage;
  onChange: (damage: Damage) => void;
  /** The button that restores it. */
  children?: ReactNode;
}) {
  const { label, max, damage, onChange, children } = props;
  const free = undamaged(max, damage);
  // Only the counts are saved. This remembers which boxes were clicked, for as long as the counts match.
  const [clicked, setClicked] = useState<DamageMark[]>([]);
  const counts = countMarks(clicked);
  const same =
    clicked.length === max && counts.superficial === damage.superficial && counts.aggravated === damage.aggravated;
  const marks = same ? clicked : sortedMarks(max, damage);
  return (
    <div className="grid content-start gap-2">
      <h2 className="text-xl font-bold">
        {label}{" "}
        <span className="font-normal text-ash">
          {free} of {max} undamaged
        </span>
      </h2>
      <div className="flex flex-wrap">
        {marks.map((mark, index) => (
          <button
            key={index}
            type="button"
            className="-ml-1.5 cursor-pointer p-1.5 hover:bg-line"
            aria-label={`${label} box ${index + 1}: ${mark}`}
            onClick={() => {
              const next = marks.map((old, place) => (place === index ? NEXT_MARK[old] : old));
              setClicked(next);
              onChange(countMarks(next));
            }}
          >
            <Box mark={mark} />
          </button>
        ))}
      </div>
      {(["superficial", "aggravated"] as const).map((kind) => (
        <Counter
          key={kind}
          label={kind === "superficial" ? "Superficial" : "Aggravated"}
          name={`${label} ${kind}`}
          value={damage[kind]}
          max={damage[kind] + free}
          onChange={(value) => onChange({ ...damage, [kind]: value })}
        />
      ))}
      {children}
    </div>
  );
}

type DamageMark = "empty" | "superficial" | "aggravated";
type Mark = DamageMark | "full" | "hunger";

function Boxes({ marks }: { marks: Mark[] }) {
  return (
    <div aria-hidden className="flex flex-wrap gap-1">
      {marks.map((mark, index) => (
        <Box key={index} mark={mark} />
      ))}
    </div>
  );
}

/** A slash is superficial, a cross is aggravated, as on the paper sheet. Stains are slashes too. */
function Box({ mark }: { mark: Mark }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-6">
      <rect
        x="1.5"
        y="1.5"
        width="21"
        height="21"
        strokeWidth="2.5"
        className={`stroke-bone ${mark === "hunger" ? "fill-blood" : mark === "full" ? "fill-bone" : "fill-none"}`}
      />
      {(mark === "superficial" || mark === "aggravated") && (
        <path
          d={`M5 19 19 5${mark === "aggravated" ? "M5 5l14 14" : ""}`}
          strokeWidth="3"
          className="stroke-bone"
        />
      )}
    </svg>
  );
}

function Counter(props: {
  label: string;
  /** For screen readers, when the label repeats on the page. */
  name?: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const { label, name = label, value, max, onChange } = props;
  const button =
    "size-11 cursor-pointer border-2 border-edge text-xl leading-none font-bold hover:border-bone aria-disabled:cursor-default aria-disabled:opacity-35";
  return (
    <div role="group" aria-label={name} className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <span className="flex items-center gap-2">
        <button
          type="button"
          className={button}
          aria-label={`Lower ${name}`}
          aria-disabled={value <= 0}
          onClick={() => value > 0 && onChange(value - 1)}
        >
          −
        </button>
        <output className="w-8 text-center text-xl font-bold tabular-nums">{value}</output>
        <button
          type="button"
          className={button}
          aria-label={`Raise ${name}`}
          aria-disabled={value >= max}
          onClick={() => value < max && onChange(value + 1)}
        >
          +
        </button>
      </span>
    </div>
  );
}
