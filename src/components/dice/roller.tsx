"use client";

import { useState } from "react";

import { scoreForPlayer, type Roll, type Ruleset } from "@/dice/engine";
import { MAX_POOL, type RollRequest } from "@/roller/request";
import { Stepper } from "@/components/ui/stepper";
import { Actions, Counts, Dice, Outcome, toggleDie } from "./roll-view";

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

  const score =
    roll && scoreForPlayer(roll, difficulty > 0 ? { value: difficulty, hidden: false } : null);

  return (
    <>
      <form
        data-bar="bottom"
        className="z-10 order-2 grid gap-3.5 border-t-2 border-line bg-night px-4 py-3.5 max-md:tall:sticky max-md:tall:bottom-0 md:order-none md:col-start-1 md:gap-4 md:border-0 md:px-8 md:pt-0 md:pb-8 lg:px-10"
        onSubmit={(event) => {
          event.preventDefault();
          if (pending) return;
          void send({ action: "roll", pool, hunger, ruleset });
        }}
      >
        <div className="grid grid-cols-3 gap-3 max-[22rem]:gap-2 md:grid-cols-1 md:gap-0">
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
            aria-disabled={pending}
            className="min-h-13 cursor-pointer bg-bone font-display text-[1.7rem] leading-none font-semibold whitespace-nowrap text-night hover:bg-white aria-disabled:cursor-wait md:min-h-18 md:text-4xl md:font-bold"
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
              <Dice key={rollCount} roll={roll} chosen={chosen} onToggle={(dieId) => setChosen((ids) => toggleDie(ids, dieId))} />
              <Actions
                roll={roll}
                chosen={chosen}
                pending={pending}
                onChoose={setChosen}
                onBonus={(dieId) => void send({ action: "bonus", roll, dieId })}
                onAllBonus={() => void send({ action: "all-bonus", roll })}
                onWillpower={(dieIds) => void send({ action: "willpower", roll, dieIds })}
              />
            </>
          )}
        </div>
      </section>
    </>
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
