import type { DisciplineChoice } from "@/character/discipline-choices";
import { keepFitting, readPowers, writePowers } from "@/character/discipline-powers";
import type { Discipline } from "@/character/sheet";
import { Dots } from "./dots";
import { PowerPicker } from "./power-picker";

/** The Disciplines a player can pick for a new character. Setting dots adds one to the sheet, and 0 dots removes it. */
export function DisciplinePicker(props: {
  disciplines: readonly Discipline[];
  offered: readonly DisciplineChoice[];
  others: readonly number[];
  /** The highest rating that the player can pick. `change` gives the list with a rating. */
  limit: (current: number, change: (dots: number) => Discipline[]) => number;
  onChange: (disciplines: Discipline[]) => void;
}) {
  const { disciplines, offered, others, limit, onChange } = props;

  const row = (name: string, note: string, index: number, canRaise: boolean) => {
    const current = disciplines[index] ?? { name, dots: 0, powers: "" };
    const put = (next: Discipline) =>
      index < 0 ? [...disciplines, next] : disciplines.map((entry, place) => (place === index ? next : entry));
    const withDots = (dots: number) => {
      const { picked, other } = readPowers(name, current.powers);
      return put({ ...current, dots, powers: writePowers(keepFitting(picked, dots), other) });
    };
    return (
      <div key={canRaise ? name : index} className="grid gap-2 border-b-2 border-line py-2">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-bold break-words"><bdi>{name}</bdi></p>
            <p className="text-sm text-ash">{note}</p>
          </div>
          <Dots
            label={name}
            value={current.dots}
            limit={canRaise ? limit(current.dots, withDots) : current.dots}
            onChange={(dots) => onChange(dots === 0 ? disciplines.filter((_, place) => place !== index) : withDots(dots))}
          />
        </div>
        {index >= 0 && canRaise && (
          <PowerPicker discipline={current} all={disciplines} onChange={(powers) => onChange(put({ ...current, powers }))} />
        )}
        {!canRaise && current.powers && <p dir="auto" className="whitespace-pre-line text-ash">{current.powers}</p>}
        {!canRaise && (
          <button
            type="button"
            className="min-h-11 cursor-pointer justify-self-start underline"
            onClick={() => onChange(disciplines.filter((_, place) => place !== index))}
          >
            Remove <bdi>{name}</bdi>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="grid">
      {offered.length === 0 && <p className="text-ash">Pick a clan in the Origin step to see its Disciplines.</p>}
      {offered.map((choice) => row(choice.name, choice.from, choice.index, true))}
      {others.map((index) => row(disciplines[index]?.name || "Unnamed", "Not from your clan or predator type", index, false))}
    </div>
  );
}
