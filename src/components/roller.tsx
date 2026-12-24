"use client";

import { useEffect, useRef, useState } from "react";

import {
  bonusOffers,
  canSpendWillpower,
  scoreForPlayer,
  type PlayerScore,
  type Roll,
  type Ruleset,
} from "../dice/engine";
import { MAX_POOL, type RollRequest } from "../roller/request";
import { countFaces } from "../roller/symbols";
import { dieName, DieIcon } from "./die-icon";

const MAX_REROLLS = 3;

export function Roller() {
  const [pool, setPool] = useState(5);
  const [hunger, setHunger] = useState(1);
  const [difficulty, setDifficulty] = useState(0);
  const [ruleset, setRuleset] = useState<Ruleset>("homebrew");

  const [roll, setRoll] = useState<Roll | null>(null);
  const [rollCount, setRollCount] = useState(0);
  const [chosen, setChosen] = useState<readonly number[] | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(request: RollRequest) {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/roll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      const result = (await response.json()) as { roll: Roll } | { error: string };
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setRoll(result.roll);
      setChosen(null);
      if (request.action === "roll") setRollCount((count) => count + 1);
    } catch {
      setError("The roll did not reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  function toggle(dieId: number) {
    setChosen((ids) => {
      if (!ids) return ids;
      if (ids.includes(dieId)) return ids.filter((id) => id !== dieId);
      return ids.length < MAX_REROLLS ? [...ids, dieId] : ids;
    });
  }

  const score =
    roll && scoreForPlayer(roll, difficulty > 0 ? { value: difficulty, hidden: false } : null);

  return (
    <>
      <form
        className="z-10 order-2 grid gap-3.5 border-t-2 border-line bg-night px-4 py-3.5 max-md:tall:sticky max-md:tall:bottom-0 md:order-none md:col-start-1 md:gap-4 md:border-0 md:px-8 md:pt-0 md:pb-8 lg:px-10"
        onSubmit={(event) => {
          event.preventDefault();
          void send({ action: "roll", pool, hunger, ruleset });
        }}
      >
        <div className="grid grid-cols-3 gap-3 md:grid-cols-1 md:gap-0">
          <Stepper label="Dice pool" value={pool} min={1} max={MAX_POOL} onChange={setPool} />
          <Stepper label="Hunger" value={hunger} min={0} max={5} onChange={setHunger} />
          <Stepper
            label="Difficulty"
            value={difficulty}
            min={0}
            max={20}
            zero="None"
            onChange={setDifficulty}
          />
        </div>
        <div className="grid grid-cols-[1.25fr_1fr] gap-2.5 md:grid-cols-1 md:gap-4">
          <fieldset className="min-w-0">
            <legend className="sr-only">Rules</legend>
            <div className="grid grid-cols-2 border-2 border-bone">
              <RulesetOption value="homebrew" label="Homebrew" current={ruleset} onChange={setRuleset} />
              <RulesetOption value="default" label="Default V5" current={ruleset} onChange={setRuleset} />
            </div>
          </fieldset>
          <button
            type="submit"
            disabled={pending}
            className="min-h-13 cursor-pointer bg-bone font-display text-[1.7rem] leading-none font-semibold whitespace-nowrap text-night hover:bg-white disabled:cursor-wait md:min-h-18 md:text-4xl md:font-bold"
          >
            {roll ? "Roll again" : "Roll"}
          </button>
        </div>
      </form>

      <section
        aria-label="Result"
        className="order-1 flex min-w-0 flex-col max-md:flex-1 md:order-none md:col-start-2 md:row-span-3 md:row-start-1 md:border-l-2 md:border-line"
      >
        <Outcome score={score} />
        <div className="grid gap-3.5 px-4 py-3.5 empty:hidden md:gap-5 md:px-8 md:py-7 lg:px-12">
          {error && (
            <p role="alert" className="border-2 border-bone p-3">
              {error}
            </p>
          )}
          {roll && (
            <>
              <Counts roll={roll} />
              <Dice key={rollCount} roll={roll} chosen={chosen} onToggle={toggle} />
              <Actions
                roll={roll}
                chosen={chosen}
                pending={pending}
                onChoose={setChosen}
                onSend={(request) => void send(request)}
              />
            </>
          )}
        </div>
      </section>
    </>
  );
}

function Stepper(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  zero?: string;
  onChange: (value: number) => void;
}) {
  const { label, value, min, max, zero, onChange } = props;
  const button =
    "h-11 w-9 shrink-0 cursor-pointer border-2 border-bone text-xl leading-none font-bold hover:bg-panel disabled:cursor-default disabled:opacity-35 md:size-12";
  const word = value === 0 ? zero : undefined;
  return (
    <div
      role="group"
      aria-label={label}
      className="grid min-w-0 justify-items-center gap-1.5 md:flex md:items-center md:justify-between md:border-b-2 md:border-line md:py-3.5"
    >
      <span className="font-medium md:text-xl">{label}</span>
      <div className="flex w-full items-center justify-between md:w-auto">
        <button
          type="button"
          className={button}
          aria-label={`Lower ${label}`}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          −
        </button>
        <output
          className={`text-center leading-none font-bold tabular-nums md:w-20 ${word ? "text-[0.8125rem] md:text-2xl" : "text-[1.75rem] md:text-[3.375rem]"}`}
        >
          {word ?? value}
        </output>
        <button
          type="button"
          className={button}
          aria-label={`Raise ${label}`}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          +
        </button>
      </div>
    </div>
  );
}

function RulesetOption(props: {
  value: Ruleset;
  label: string;
  current: Ruleset;
  onChange: (value: Ruleset) => void;
}) {
  return (
    <label className="grid min-h-12 cursor-pointer place-items-center font-bold whitespace-nowrap not-has-checked:hover:bg-panel has-checked:bg-bone has-checked:text-night has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-bone md:text-lg">
      <input
        type="radio"
        name="ruleset"
        className="sr-only"
        checked={props.current === props.value}
        onChange={() => props.onChange(props.value)}
      />
      {props.label}
    </label>
  );
}

/** The big panel: red when the Beast shows, white for a clean critical, grey otherwise. */
function Outcome({ score }: { score: PlayerScore | null }) {
  const { headline, detail } = score
    ? outcomeText(score)
    : { headline: "Ready to roll", detail: "Set your pool and Hunger, then roll." };
  const net = score ? String(score.net).replace("-", "−") : null;
  const colour =
    score?.bestial || score?.crit === "messy"
      ? "bg-blood"
      : score?.crit === "clean"
        ? "bg-bone text-night"
        : "bg-panel";
  const headlineSize =
    headline.length > 14
      ? "text-[2.5rem] lg:text-[5.5rem]"
      : "text-[3.375rem] lg:text-[8.5rem]";
  const netSize =
    net && net.length > 2
      ? "text-[4.75rem] lg:text-[11rem]"
      : net && net.length > 1
        ? "text-[6.5rem] lg:text-[16rem]"
        : "text-[9rem] lg:text-[24rem]";
  return (
    <div
      aria-live="polite"
      className={`flex min-h-38 items-center justify-between gap-3 px-4 py-3 md:min-h-72 md:flex-1 md:px-8 md:py-6 lg:px-12 ${colour}`}
    >
      <div className="min-w-0">
        <p className={`font-display leading-[0.86] font-bold ${headlineSize}`}>{headline}</p>
        {detail && <p className="mt-2 text-lg font-bold md:mt-5 md:text-2xl">{detail}</p>}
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

function outcomeText(score: PlayerScore): { headline: string; detail: string | null } {
  const { success, margin, crit, bestial } = score;
  const notes = [
    crit === "clean" && "Critical",
    crit === "messy" && "Messy critical",
    bestial && (crit === "none" ? "Bestial" : "bestial"),
  ].filter((note) => note !== false);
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

function Counts({ roll }: { roll: Roll }) {
  const { successes, fails, skulls, crits } = countFaces(roll);
  const counts = [
    { one: "success", many: "successes", count: successes },
    { one: "fail", many: "fails", count: fails },
    { one: "skull", many: "skulls", count: skulls },
    { one: "crit", many: "crits", count: crits },
  ];
  return (
    <ul
      aria-label="Dice count"
      className="flex justify-between gap-2 leading-none md:justify-start md:gap-8 md:text-xl"
    >
      {counts.map(({ one, many, count }) => (
        <li key={one} className={`whitespace-nowrap ${count === 0 ? "text-ash" : ""}`}>
          <span className="text-xl font-bold md:text-3xl">{count}</span> {count === 1 ? one : many}
        </li>
      ))}
    </ul>
  );
}

function Dice(props: {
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
                  className="absolute inset-0 cursor-pointer outline-2 outline-offset-2 outline-line aria-pressed:outline-bone aria-pressed:outline-solid disabled:cursor-default"
                />
              )}
            </div>
            {die.bonusFrom !== null && <span className="mt-1 block">Bonus</span>}
            {rerolls.length > 0 && (
              <span className="mt-1 block">
                {skulls > 0 ? `Rerolled skull, −${skulls}` : "Rerolled"}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Actions(props: {
  roll: Roll;
  chosen: readonly number[] | null;
  pending: boolean;
  onChoose: (dieIds: readonly number[] | null) => void;
  onSend: (request: RollRequest) => void;
}) {
  const { roll, chosen, pending, onChoose, onSend } = props;
  const button =
    "min-h-11 cursor-pointer border-2 border-bone px-1.5 font-bold whitespace-nowrap hover:bg-panel disabled:cursor-default disabled:opacity-40 max-md:flex-1 md:min-h-12 md:px-5 md:text-lg";

  if (chosen) {
    return (
      <div className="grid gap-3">
        <p>
          Choose up to {MAX_REROLLS} normal dice to reroll. The new faces stand
          {roll.ruleset === "homebrew" && ", and a rerolled skull still costs 1"}.
        </p>
        <div className="flex flex-wrap gap-2 md:gap-3">
          <button
            type="button"
            className={`${button} bg-bone text-night hover:bg-white`}
            disabled={pending || chosen.length === 0}
            onClick={() => onSend({ action: "willpower", roll, dieIds: [...chosen] })}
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
      className={`flex flex-wrap items-center md:gap-3 ${several ? "gap-1.5 max-md:*:px-1 max-md:*:text-sm md:*:px-3.5 md:*:text-base" : "gap-2"}`}
    >
      {several && (
        <button
          type="button"
          className={`${button} bg-bone text-night hover:bg-white`}
          disabled={pending}
          onClick={() => onSend({ action: "all-bonus", roll })}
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
          onClick={() => onSend({ action: "bonus", roll, dieId: first.id })}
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
        <button type="button" className={button} disabled={pending} onClick={() => onChoose([])}>
          <span className="max-md:hidden">
            {spent > 0 ? "Spend Willpower again" : "Spend Willpower"}
          </span>
          <span className="md:hidden">
            <span className="sr-only">Spend </span>Willpower
          </span>
        </button>
      )}
      {spent > 0 && <p className="text-ash">Willpower spent: {spent}</p>}
    </div>
  );
}
