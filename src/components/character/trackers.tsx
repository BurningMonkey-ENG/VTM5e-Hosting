"use client";

import { useState, type ReactNode } from "react";

import { healProblem } from "@/character/healing";
import { bloodValues, healthMax, undamaged, willpowerMax, type Damage, type Trackers, type Traits } from "@/character/sheet";
import { buttonClass } from "@/components/ui/forms";

/** Health, Willpower, Hunger and Humanity. Every change is saved at once. */
export function TrackerPanel(props: {
  traits: Traits;
  trackers: Trackers;
  onChange: (trackers: Trackers) => void;
  healing: boolean;
  /** What the last Rouse check for healing did. */
  healNote: string;
  onHeal: () => void;
}) {
  const { traits, trackers, onChange, healing, healNote, onHeal } = props;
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
        <button type="button" className={buttonClass} disabled={healing || healProblem(trackers) !== null} onClick={onHeal}>
          {healing ? "Healing…" : `Heal ${bloodValues(traits.bloodPotency).mend} with a Rouse check`}
        </button>
        <p role="status" className="text-sm text-ash">
          {tooHungry || healNote}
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
        <h3 className="text-xl font-bold">Hunger</h3>
        <Boxes marks={Array.from({ length: 5 }, (_, index) => (index < trackers.hunger ? "hunger" : "empty"))} />
        <Counter label="Hunger" value={trackers.hunger} max={5} onChange={(hunger) => set({ hunger })} />
      </div>
      <div className="grid content-start gap-2">
        <h3 className="text-xl font-bold">Humanity</h3>
        <Boxes
          marks={Array.from({ length: 10 }, (_, index) =>
            index >= trackers.humanity ? "empty" : index >= trackers.humanity - trackers.stains ? "stained" : "full",
          )}
        />
        <Counter
          label="Humanity"
          value={trackers.humanity}
          max={10}
          onChange={(humanity) => set({ humanity, stains: Math.min(trackers.stains, humanity) })}
        />
        <Counter
          label="Stains"
          value={trackers.stains}
          max={trackers.humanity}
          onChange={(stains) => set({ stains })}
        />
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
      <h3 className="text-xl font-bold">
        {label}{" "}
        <span className="font-normal text-ash">
          {free} of {max} undamaged
        </span>
      </h3>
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
type Mark = DamageMark | "full" | "stained" | "hunger";

function Boxes({ marks }: { marks: Mark[] }) {
  return (
    <div aria-hidden className="flex flex-wrap gap-1">
      {marks.map((mark, index) => (
        <Box key={index} mark={mark} />
      ))}
    </div>
  );
}

/** A slash is superficial, a cross is aggravated, as on the paper sheet. A stain is a slash over a Humanity box. */
function Box({ mark }: { mark: Mark }) {
  const filled = mark === "full" || mark === "stained";
  const slashed = mark === "superficial" || mark === "aggravated" || mark === "stained";
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-6">
      <rect
        x="1.5"
        y="1.5"
        width="21"
        height="21"
        strokeWidth="2.5"
        className={`stroke-bone ${mark === "hunger" ? "fill-blood" : filled ? "fill-bone" : "fill-none"}`}
      />
      {slashed && (
        <path
          d={`M5 19 19 5${mark === "aggravated" ? "M5 5l14 14" : ""}`}
          strokeWidth={mark === "stained" ? "5" : "3"}
          className={mark === "stained" ? "stroke-blood" : "stroke-bone"}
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
    "size-11 cursor-pointer border-2 border-line text-xl leading-none font-bold hover:border-bone disabled:cursor-default disabled:opacity-35";
  return (
    <div role="group" aria-label={name} className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <span className="flex items-center gap-2">
        <button
          type="button"
          className={button}
          aria-label={`Lower ${name}`}
          disabled={value <= 0}
          onClick={() => onChange(value - 1)}
        >
          −
        </button>
        <output className="w-8 text-center text-xl font-bold tabular-nums">{value}</output>
        <button
          type="button"
          className={button}
          aria-label={`Raise ${name}`}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          +
        </button>
      </span>
    </div>
  );
}
