"use client";

import { useState } from "react";

import {
  bonusOffers,
  canSpendWillpower,
  scoreForPlayer,
  type PlayerScore,
  type Roll,
  type Ruleset,
} from "../dice/engine";
import { MAX_POOL, type RollRequest } from "../roller/request";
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

  return (
    <div className="grid items-start gap-6 md:grid-cols-[18rem_1fr]">
      <form
        className="grid gap-5 rounded-lg bg-panel p-5"
        onSubmit={(event) => {
          event.preventDefault();
          void send({ action: "roll", pool, hunger, ruleset });
        }}
      >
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
        <fieldset>
          <legend className="mb-2">Rules</legend>
          <div className="grid grid-cols-2 gap-2">
            <RulesetOption value="homebrew" label="Homebrew" current={ruleset} onChange={setRuleset} />
            <RulesetOption value="default" label="Default V5" current={ruleset} onChange={setRuleset} />
          </div>
        </fieldset>
        <button
          type="submit"
          disabled={pending}
          className="min-h-12 cursor-pointer rounded-md bg-blood px-4 text-lg font-semibold hover:bg-[#b92237] disabled:cursor-wait"
        >
          {roll ? "Roll again" : "Roll the dice"}
        </button>
      </form>

      <section aria-label="Result" className="grid min-w-0 gap-6 md:px-2">
        {error && (
          <p role="alert" className="rounded-md border border-blood-light p-3">
            {error}
          </p>
        )}
        {roll ? (
          <>
            <Outcome
              score={scoreForPlayer(
                roll,
                difficulty > 0 ? { value: difficulty, hidden: false } : null,
              )}
            />
            <Dice key={rollCount} roll={roll} chosen={chosen} onToggle={toggle} />
            <Actions
              roll={roll}
              chosen={chosen}
              pending={pending}
              onChoose={setChosen}
              onSend={(request) => void send(request)}
            />
          </>
        ) : (
          <p className="py-6 text-ash">
            Set your pool and Hunger, then roll. Your dice land here.
          </p>
        )}
      </section>
    </div>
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
    "size-11 cursor-pointer rounded-md border border-line text-xl hover:border-ash disabled:cursor-default disabled:opacity-35";
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between">
      <span>{label}</span>
      <div className="flex items-center">
        <button
          type="button"
          className={button}
          aria-label={`Lower ${label}`}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          −
        </button>
        <output className="w-14 text-center text-lg font-semibold tabular-nums">
          {value === 0 && zero ? zero : value}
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
    <label className="grid min-h-11 cursor-pointer place-items-center rounded-md border border-line text-ash hover:border-ash has-checked:border-bone has-checked:text-bone has-focus-visible:outline-3 has-focus-visible:outline-bone">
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

function Outcome({ score }: { score: PlayerScore }) {
  const notes = [
    score.crit === "clean" && "Critical",
    score.crit === "messy" && "Messy critical",
    score.bestial && "Bestial",
  ].filter((note) => note !== false);
  return (
    <div aria-live="polite">
      <div className="flex items-center gap-5">
        <p className="font-display text-7xl leading-none font-semibold tabular-nums">
          <span className="sr-only">Net score </span>
          {String(score.net).replace("-", "−")}
        </p>
        <div>
          <p className="font-display text-3xl leading-tight font-medium">{outcomeText(score)}</p>
          {notes.length > 0 && (
            <p className={score.crit === "clean" && !score.bestial ? "" : "text-blood-light"}>
              {notes.join(" and ")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function outcomeText({ success, margin }: PlayerScore): string {
  if (margin === null) return success ? "Success" : "Failure";
  if (margin === 0) return "Passed exactly";
  return margin > 0 ? `Passed by ${margin}` : `Failed by ${-margin}`;
}

function Dice(props: {
  roll: Roll;
  chosen: readonly number[] | null;
  onToggle: (dieId: number) => void;
}) {
  const { roll, chosen, onToggle } = props;
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-x-3 gap-y-4 sm:grid-cols-[repeat(auto-fill,5.5rem)]">
      {roll.dice.map((die) => {
        const rerolls = roll.willpower.flat().filter((entry) => entry.dieId === die.id);
        const skulls =
          roll.ruleset === "homebrew" ? rerolls.filter((entry) => entry.from === 1).length : 0;
        const name = dieName(die, roll.ruleset);
        const picked = chosen?.includes(die.id) ?? false;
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
            {chosen && die.kind === "normal" ? (
              <button
                type="button"
                aria-pressed={picked}
                aria-label={name}
                disabled={!picked && chosen.length >= MAX_REROLLS}
                onClick={() => onToggle(die.id)}
                className="block w-full cursor-pointer rounded-lg outline-2 outline-offset-2 outline-line aria-pressed:outline-bone aria-pressed:outline-solid disabled:cursor-default disabled:opacity-50"
              >
                {icon}
              </button>
            ) : (
              <div role="img" aria-label={name} className={chosen ? "opacity-35" : ""}>
                {icon}
              </div>
            )}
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
    "min-h-11 cursor-pointer rounded-md border border-ash px-4 hover:border-bone disabled:cursor-default disabled:opacity-40";

  if (chosen) {
    return (
      <div className="grid gap-3">
        <p>
          Choose up to {MAX_REROLLS} normal dice to reroll. The new faces stand
          {roll.ruleset === "homebrew" && ", and a rerolled skull still costs 1"}.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className={`${button} bg-bone font-semibold text-night`}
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
  const spent = roll.willpower.length;
  return (
    <div className="flex flex-wrap items-center gap-3">
      {groups.map(({ kind, first, count }) => (
        <button
          key={kind}
          type="button"
          className={button}
          disabled={pending}
          onClick={() => onSend({ action: "bonus", roll, dieId: first.id })}
        >
          Roll a {kind} bonus die{count > 1 && ` (${count} left)`}
        </button>
      ))}
      {canSpendWillpower(roll) && (
        <button type="button" className={button} disabled={pending} onClick={() => onChoose([])}>
          {spent > 0 ? "Spend Willpower again" : "Spend Willpower"}
        </button>
      )}
      {spent > 0 && <p className="text-ash">Willpower spent: {spent}</p>}
    </div>
  );
}
