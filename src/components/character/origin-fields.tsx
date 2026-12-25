import { AGES, GENERATIONS, PREDATOR_TYPES, type Age } from "@/character/origins";
import { CLANS, MAX_EXTRA_XP, type Story } from "@/character/sheet";
import { predatorSpecialties, skillNames } from "@/character/specialties";
import { inputClass } from "@/components/ui/forms";

/** The choices that decide a character's free dots, Blood Potency and starting XP. */
export function OriginFields({ story, onChange }: { story: Story; onChange: (change: Partial<Story>) => void }) {
  return (
    <section aria-label="Origin" className="grid gap-4 md:grid-cols-2">
      <Choice label="Clan" value={story.clan} options={CLANS} onChange={(clan) => onChange({ clan })} />
      <Choice
        label="Generation"
        value={story.generation}
        options={GENERATIONS}
        onChange={(generation) => onChange({ generation })}
      />
      <label className="grid content-start gap-1.5">
        <span className="font-bold">Age</span>
        <select
          className={inputClass}
          value={story.age}
          onChange={(event) => onChange({ age: event.target.value as Story["age"] })}
        >
          <option value="">Not chosen</option>
          {(Object.keys(AGES) as Age[]).map((age) => (
            <option key={age} value={age}>
              {AGES[age].label}, {AGES[age].xp} XP to spend
            </option>
          ))}
        </select>
      </label>
      <Choice
        label="Predator type"
        value={story.predatorType}
        options={Object.keys(PREDATOR_TYPES)}
        hint={
          Object.hasOwn(PREDATOR_TYPES, story.predatorType)
            ? `${PREDATOR_TYPES[story.predatorType]?.gives}. Specialty in ${skillNames(predatorSpecialties(story), "or")}. Add these to the sheet yourself.`
            : undefined
        }
        onChange={(predatorType) => onChange({ predatorType })}
      />
      <label className="grid content-start gap-1.5">
        <span className="font-bold">XP from earlier play</span>
        <input
          className={inputClass}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          value={story.extraXp || ""}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "");
            onChange({ extraXp: Math.min(MAX_EXTRA_XP, Number(digits)) });
          }}
        />
        <span className="text-sm text-ash">
          Only for a character you already played: all the XP it earned, spent or not. The Storyteller sees it before approving.
        </span>
      </label>
    </section>
  );
}

function Choice(props: {
  label: string;
  value: string;
  options: readonly string[];
  hint?: string | undefined;
  onChange: (value: string) => void;
}) {
  const { label, value, options, hint, onChange } = props;
  return (
    <label className="grid content-start gap-1.5">
      <span className="font-bold">{label}</span>
      <select className={inputClass} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Not chosen</option>
        {/* Older sheets can hold text typed by hand. */}
        {value !== "" && !options.includes(value) && <option>{value}</option>}
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
      {hint && <span className="text-sm text-ash">{hint}</span>}
    </label>
  );
}
