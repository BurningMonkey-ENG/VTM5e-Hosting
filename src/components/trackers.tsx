"use client";

import { healthMax, undamaged, willpowerMax, type Damage, type Trackers, type Traits } from "../character/sheet";

/** Health, Willpower, Hunger and Humanity. Every change is saved at once. */
export function TrackerPanel(props: {
  traits: Traits;
  trackers: Trackers;
  onChange: (trackers: Trackers) => void;
}) {
  const { traits, trackers, onChange } = props;
  const set = (change: Partial<Trackers>) => onChange({ ...trackers, ...change });
  return (
    <section aria-label="Trackers" className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
      <DamageTrack
        label="Health"
        max={healthMax(traits)}
        damage={trackers.health}
        onChange={(health) => set({ health })}
      />
      <DamageTrack
        label="Willpower"
        max={willpowerMax(traits)}
        damage={trackers.willpower}
        onChange={(willpower) => set({ willpower })}
      />
      <div className="grid content-start gap-2">
        <h3 className="text-xl font-bold">Hunger</h3>
        <Boxes marks={Array.from({ length: 5 }, (_, index) => (index < trackers.hunger ? "hunger" : "empty"))} />
        <Counter label="Hunger" value={trackers.hunger} max={5} onChange={(hunger) => set({ hunger })} />
      </div>
      <div className="grid content-start gap-2">
        <h3 className="text-xl font-bold">Humanity</h3>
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
      </div>
    </section>
  );
}

function DamageTrack(props: { label: string; max: number; damage: Damage; onChange: (damage: Damage) => void }) {
  const { label, max, damage, onChange } = props;
  const free = undamaged(max, damage);
  return (
    <div className="grid content-start gap-2">
      <h3 className="text-xl font-bold">
        {label}{" "}
        <span className="font-normal text-ash">
          {free} of {max} undamaged
        </span>
      </h3>
      <Boxes
        marks={Array.from({ length: max }, (_, index) =>
          index < damage.aggravated
            ? "aggravated"
            : index < damage.aggravated + damage.superficial
              ? "superficial"
              : "empty",
        )}
      />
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
    </div>
  );
}

type Mark = "empty" | "full" | "superficial" | "aggravated" | "hunger";

/** A slash is superficial, a cross is aggravated, as on the paper sheet. */
function Boxes({ marks }: { marks: Mark[] }) {
  return (
    <div aria-hidden className="flex flex-wrap gap-1">
      {marks.map((mark, index) => (
        <svg key={index} viewBox="0 0 24 24" className="size-6">
          <rect
            x="1.5"
            y="1.5"
            width="21"
            height="21"
            strokeWidth="2.5"
            className={`stroke-bone ${mark === "hunger" ? "fill-blood" : mark === "full" ? "fill-bone" : "fill-none"}`}
          />
          {(mark === "superficial" || mark === "aggravated") && (
            <path d={`M5 19 19 5${mark === "aggravated" ? "M5 5l14 14" : ""}`} strokeWidth="3" className="stroke-bone" />
          )}
        </svg>
      ))}
    </div>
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
