import { poolTotal, type Pool, type PoolPart } from "@/character/pool";
import { diceText } from "@/character/sheet";
import type { Roll } from "@/dice/engine";
import { MAX_POOL } from "@/roller/request";

const KIND_NAMES: Record<NonNullable<PoolPart["kind"]>, string> = {
  attribute: "Attribute",
  skill: "Skill",
  specialty: "Specialty",
  discipline: "Discipline",
  merit: "Merit",
  background: "Background",
  flaw: "Flaw",
  modifier: "", // Its label already says so.
};

/** What made up a roll's pool: the attribute and skill, then anything that added or took away dice. */
export function PoolBreakdown({ pool, roll }: { pool: Pool; roll: Roll }) {
  const hunger = roll.dice.filter((die) => die.kind === "hunger" && die.bonusFrom === null).length;
  const limited = poolTotal(pool.parts) !== pool.size;
  return (
    <section aria-label="What made this pool" className="min-w-0">
      <h3 className="font-bold">What made this pool</h3>
      <ul>
        {pool.parts.map((part, index) => {
          const kind = part.kind && KIND_NAMES[part.kind];
          const base = part.kind === "attribute" || part.kind === "skill" || part.kind === "discipline" || index === 0;
          return (
            <li key={index} className="flex items-baseline justify-between gap-3 border-b-2 border-line py-1">
              <span className="min-w-0 break-words">
                <bdi>{part.label}</bdi> {kind && <span className="text-sm text-ash">{kind}</span>}
              </span>
              <span className="shrink-0 text-lg font-bold tabular-nums">
                {base ? part.dots : diceText(part.dots)}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="flex items-baseline justify-between gap-3 py-1">
        <span>
          Dice rolled <span className="text-sm text-ash">{hunger} from Hunger</span>
        </span>
        <span className="text-lg font-bold tabular-nums">{pool.size}</span>
      </p>
      {limited && <p className="text-sm text-ash">A pool has at least 1 die and at most {MAX_POOL}.</p>}
    </section>
  );
}
