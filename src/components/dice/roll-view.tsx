"use client";

import { useEffect, useRef } from "react";

import { bonusOffers, canSpendWillpower, type PlayerScore, type Roll } from "@/dice/engine";
import { countFaces, totalSkulls } from "@/roller/symbols";
import { useKeepFocus } from "@/components/ui/use-keep-focus";
import { dieName, DieIcon } from "./die-icon";

export const MAX_REROLLS = 3;

/** Adds or removes a die from the ones picked for a reroll. */
export function toggleDie(ids: readonly number[] | null, dieId: number): readonly number[] | null {
  if (!ids) return ids;
  if (ids.includes(dieId)) return ids.filter((id) => id !== dieId);
  return ids.length < MAX_REROLLS ? [...ids, dieId] : ids;
}

/** The big panel: red when the Beast shows, white for a clean critical, grey otherwise. */
export function Outcome(props: {
  score: PlayerScore | null;
  /** For the sheet, which announces the result itself. */
  compact?: boolean;
}) {
  const { score, compact = false } = props;
  const { headline, detail } = score
    ? outcomeText(score)
    : { headline: "Ready to roll", detail: compact ? "Pick an attribute and a skill on the sheet." : "Set your pool and Hunger, then roll." };
  const net = score ? String(score.net).replace("-", "−") : null;
  const colour =
    score?.bestial || score?.crit === "messy"
      ? "bg-blood"
      : score?.crit === "clean"
        ? "bg-bone text-night"
        : "bg-panel";
  const headlineSize =
    compact
      ? headline.length > 14
        ? "text-4xl"
        : "text-5xl"
      : headline.length > 14
        ? "text-[2.5rem] lg:text-[5.5rem]"
        : "text-[3.375rem] lg:text-[8.5rem]";
  const netSize = compact
    ? net && net.length > 1
      ? "text-6xl"
      : "text-7xl"
    : net && net.length > 2
      ? "text-[4.75rem] lg:text-[11rem]"
      : net && net.length > 1
        ? "text-[6.5rem] lg:text-[16rem]"
        : "text-[9rem] lg:text-[24rem]";
  return (
    <div
      aria-live={compact ? undefined : "polite"}
      className={`flex items-center justify-between gap-3 px-4 py-3 ${compact ? "min-h-28" : "min-h-38 md:min-h-72 md:flex-1 md:px-8 md:py-6 lg:px-12"} ${colour}`}
    >
      <div className="min-w-0">
        <p className={`font-display leading-[0.86] font-bold ${headlineSize}`}>{headline}</p>
        {detail && <p className={`mt-2 text-lg font-bold ${compact ? "" : "md:mt-5 md:text-2xl"}`}>{detail}</p>}
      </div>
      {net !== null && (
        <p className={`shrink-0 font-display leading-[0.76] font-bold ${netSize}`}>
          <span className="sr-only">Net score </span>
          {net}
        </p>
      )}
    </div>
  );
}

export function outcomeText(score: PlayerScore): { headline: string; detail: string | null } {
  const { success, margin, crit, bestial } = score;
  const notes = [
    crit === "clean" && "Critical",
    crit === "messy" && "Messy critical",
    bestial && (crit === "none" ? "Bestial" : "bestial"),
  ].filter((note) => note !== false);
  if (success === null) {
    return { headline: notes.join(" and ") || "Hidden difficulty", detail: "Only the Storyteller knows the result" };
  }
  const result = success ? "Success" : "Failure";
  const passed =
    margin === null
      ? null
      : margin === 0
        ? "Passed exactly"
        : margin > 0
          ? `Passed by ${margin}`
          : `Failed by ${-margin}`;
  if (notes.length === 0) return { headline: result, detail: passed };
  return { headline: notes.join(" and "), detail: passed ?? result };
}

export function Counts({ roll }: { roll: Roll }) {
  const { successes, fails, skulls, crits } = countFaces(roll);
  const allSkulls = totalSkulls(roll);
  const counts = [
    { one: "success", many: "successes", count: successes },
    { one: "fail", many: "fails", count: fails },
    { one: "skull", many: "skulls", count: skulls, total: allSkulls },
    { one: "crit", many: "crits", count: crits },
  ];
  return (
    <ul
      aria-label="Dice count"
      className="flex justify-between gap-2 leading-none md:justify-start md:gap-8 md:text-xl"
    >
      {counts.map(({ one, many, count, total = count }) => (
        <li key={one} className={`whitespace-nowrap ${total === 0 ? "text-ash" : ""}`}>
          <span className="text-xl font-bold md:text-3xl">{count}</span>{" "}
          {total !== count && (
            <span className="font-bold md:text-2xl" title="With rerolled skulls">
              <span aria-hidden="true">[{total}]</span>
              <span className="sr-only">({total} with rerolled skulls)</span>{" "}
            </span>
          )}
          {count === 1 ? one : many}
        </li>
      ))}
    </ul>
  );
}

export function Dice(props: {
  roll: Roll;
  chosen: readonly number[] | null;
  onToggle: (dieId: number) => void;
}) {
  const { roll, chosen, onToggle } = props;
  const list = useRef<HTMLUListElement>(null);
  const lastIsBonus = roll.dice.at(-1)?.bonusFrom != null;

  // A new bonus die lands in the last row, which may be scrolled out of view.
  useEffect(() => {
    if (lastIsBonus) list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [roll.dice.length, lastIsBonus]);

  const full = chosen !== null && chosen.length >= MAX_REROLLS;
  return (
    <div className="dice-box min-w-0">
      <ul ref={list} className="dice-rows">
        {roll.dice.map((die) => {
          const rerolls = roll.willpower.flat().filter((entry) => entry.dieId === die.id);
          const skulls =
            roll.ruleset === "homebrew" ? rerolls.filter((entry) => entry.from === 1).length : 0;
          const name = dieName(die, roll.ruleset);
          const picked = chosen?.includes(die.id) ?? false;
          const choosable = chosen !== null && die.kind === "normal";
          const icon = (
            // The key replays the landing animation when Willpower changes the die.
            <span
              key={rerolls.length}
              className="block animate-land"
              style={{ animationDelay: die.bonusFrom === null && rerolls.length === 0 ? `${die.id * 35}ms` : "0ms" }}
            >
              <DieIcon die={die} ruleset={roll.ruleset} />
            </span>
          );
          return (
            <li key={die.id} className="text-center text-sm text-ash">
              {/* The button lies over the die, so choosing dice does not replay the animation. */}
              <div className="relative">
                <div
                  role="img"
                  aria-label={name}
                  aria-hidden={choosable}
                  className={chosen && !choosable ? "opacity-35" : full && !picked ? "opacity-50" : ""}
                >
                  {icon}
                </div>
                {choosable && (
                  <button
                    type="button"
                    aria-pressed={picked}
                    aria-label={name}
                    disabled={full && !picked}
                    onClick={() => onToggle(die.id)}
                    className="absolute inset-0 cursor-pointer outline-2 outline-offset-2 outline-edge aria-pressed:outline-bone aria-pressed:outline-solid disabled:cursor-default"
                  />
                )}
              </div>
              {die.bonusFrom !== null && <span className="mt-1 block">Bonus</span>}
              {rerolls.length > 0 && (
                <span className="mt-1 block">
                  {skulls > 0 ? `Rerolled ${skulls === 1 ? "skull" : `${skulls} skulls`}, −${skulls}` : "Rerolled"}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Actions(props: {
  roll: Roll;
  chosen: readonly number[] | null;
  pending: boolean;
  onChoose: (dieIds: readonly number[] | null) => void;
  onBonus: (dieId: number) => void;
  onAllBonus: () => void;
  onWillpower: (dieIds: number[]) => void;
  /** Undamaged Willpower on the sheet. Left out when rolling without one. */
  willpowerLeft?: number;
}) {
  const { roll, chosen, pending, onChoose, onBonus, onAllBonus, onWillpower, willpowerLeft } = props;
  const button =
    "min-h-11 cursor-pointer border-2 border-bone px-1.5 font-bold whitespace-nowrap hover:bg-panel disabled:cursor-default disabled:opacity-40 max-md:flex-1 md:min-h-12 md:px-5 md:text-lg";

  // Every one of these changes swaps the buttons.
  const group = useKeepFocus<HTMLDivElement>(`${chosen !== null} ${roll.dice.length} ${roll.willpower.length}`);

  if (chosen) {
    return (
      <div ref={group} tabIndex={-1} role="group" aria-label="Reroll with Willpower" className="grid gap-3">
        <p>
          Choose up to {MAX_REROLLS} normal dice to reroll. The new faces stand
          {roll.ruleset === "homebrew" && ", and a rerolled skull still costs 1"}.
        </p>
        <div className="flex flex-wrap gap-2 md:gap-3">
          <button
            type="button"
            className={`${button} bg-bone text-night hover:bg-white`}
            disabled={pending || chosen.length === 0}
            onClick={() => onWillpower([...chosen])}
          >
            Reroll {chosen.length} {chosen.length === 1 ? "die" : "dice"}
          </button>
          <button type="button" className={button} disabled={pending} onClick={() => onChoose(null)}>
            Keep these dice
          </button>
        </div>
      </div>
    );
  }

  const offers = bonusOffers(roll);
  const groups = (["normal", "hunger"] as const).flatMap((kind) => {
    const matching = offers.filter((die) => die.kind === kind);
    const first = matching[0];
    return first ? [{ kind, first, count: matching.length }] : [];
  });
  // With the "all" button there are up to four, and phones need them in one row.
  const several = offers.length > 1;
  const spent = roll.willpower.length;
  return (
    <div
      ref={group}
      tabIndex={-1}
      role="group"
      aria-label="After the roll"
      className={`flex flex-wrap items-center md:gap-3 ${several ? "gap-1.5 max-md:*:px-1 max-md:*:text-sm md:*:px-3.5 md:*:text-base" : "gap-2"}`}
    >
      {several && (
        <button
          type="button"
          className={`${button} bg-bone text-night hover:bg-white`}
          disabled={pending}
          onClick={() => onAllBonus()}
        >
          <span className="max-md:hidden">Roll all {offers.length} bonus dice</span>
          <span className="md:hidden">
            <span className="sr-only">Roll </span>
            <span className="inline-block first-letter:uppercase">all</span> bonus ({offers.length})
          </span>
        </button>
      )}
      {groups.map(({ kind, first, count }) => (
        <button
          key={kind}
          type="button"
          className={button}
          disabled={pending}
          onClick={() => onBonus(first.id)}
        >
          <span className="max-md:hidden">
            Roll a {kind} bonus die{count > 1 && ` (${count} left)`}
          </span>
          <span className="md:hidden">
            <span className="sr-only">Roll a </span>
            <span className="inline-block first-letter:uppercase">{kind}</span>
            <span className={several ? "sr-only" : ""}> bonus</span>
            {count > 1 && ` (${count})`}
          </span>
        </button>
      ))}
      {canSpendWillpower(roll) && (
        <button
          type="button"
          className={button}
          disabled={pending || willpowerLeft === 0}
          onClick={() => onChoose([])}
        >
          <span className="max-md:hidden">
            {spent > 0 ? "Spend Willpower again" : "Spend Willpower"}
          </span>
          <span className="md:hidden">
            <span className="sr-only">Spend </span>Willpower
          </span>
        </button>
      )}
      {spent > 0 && <p className="text-ash">Willpower spent: {spent}</p>}
      {willpowerLeft === 0 && canSpendWillpower(roll) && (
        <p className="text-ash">No undamaged Willpower left</p>
      )}
    </div>
  );
}
