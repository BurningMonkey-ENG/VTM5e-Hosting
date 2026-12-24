"use client";

import { useRef, useState } from "react";

import { rollAction, rollStepAction } from "../actions/rolls";
import type { Result } from "../actions/result";
import { buildPool, MAX_MODIFIER, type PoolChoice } from "../character/pool";
import { undamaged, willpowerMax, type Trackers, type Traits } from "../character/sheet";
import type { RollStep, StepResult } from "../db/rolls";
import { scoreForPlayer } from "../dice/engine";
import type { SavedRoll } from "../roller/saved-roll";
import { Actions, Counts, Dice, Outcome, toggleDie } from "./roll-view";
import { Stepper } from "./stepper";
import { ErrorNote, primaryClass } from "./ui";

/** Rolls the pool picked on the sheet. The server reads the dots and Hunger from the saved sheet. */
export function SheetRoller(props: {
  characterId: string;
  traits: Traits;
  trackers: Trackers;
  choice: PoolChoice;
  onChoice: (choice: PoolChoice) => void;
  initialRoll: SavedRoll | null;
  userId: string;
  disabled: boolean;
  settled: () => Promise<boolean>;
  onStep: (result: StepResult) => void;
}) {
  const { characterId, traits, trackers, choice, onChoice, userId, disabled, settled, onStep } = props;
  const [saved, setSaved] = useState(props.initialRoll);
  const [difficulty, setDifficulty] = useState(0);
  const [chosen, setChosen] = useState<readonly number[] | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const panel = useRef<HTMLElement>(null);

  async function run<T>(work: () => Promise<Result<T>>, onDone: (value: T) => void) {
    setPending(true);
    setError(null);
    try {
      if (!(await settled())) {
        setError("The sheet has a change that was not saved. Reload the page first.");
        return;
      }
      const result = await work();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onDone(result.value);
      setChosen(null);
      panel.current?.scrollIntoView({ block: "nearest" });
    } catch {
      setError("The roll did not reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  const roll = () => run(() => rollAction(characterId, choice, difficulty), setSaved);
  const step = (rollStep: RollStep) => {
    if (!saved) return;
    void run(
      () => rollStepAction(saved.id, saved.version, rollStep),
      (result) => {
        setSaved(result.roll);
        onStep(result);
      },
    );
  };

  const pool = buildPool(traits, choice);
  const text = pool.parts.map((part) => `${part.label} ${String(part.dots).replace("-", "−")}`).join(" + ");
  const merits = traits.advantages.flatMap((advantage, index) =>
    advantage.kind === "flaw" ? [] : [{ ...advantage, index }],
  );
  const score =
    saved &&
    scoreForPlayer(saved.roll, saved.difficulty === null ? null : { value: saved.difficulty, hidden: false });

  return (
    <div className="contents xl:sticky xl:top-4 xl:block xl:max-h-[calc(100dvh-2rem)] xl:self-start xl:overflow-y-auto">
      <aside ref={panel} aria-label="Roll" className="min-w-0">
        <div className="border-2 border-line">
          <Outcome score={score} compact />
          <div className="grid gap-4 p-4">
            {error && <ErrorNote>{error}</ErrorNote>}
            {saved && (
              <>
                <Counts roll={saved.roll} />
                <Dice
                  key={saved.id}
                  roll={saved.roll}
                  chosen={chosen}
                  onToggle={(dieId) => setChosen((ids) => toggleDie(ids, dieId))}
                />
                {saved.rollerId === userId && (
                  <Actions
                    roll={saved.roll}
                    chosen={chosen}
                    pending={pending || disabled}
                    willpowerLeft={undamaged(willpowerMax(traits), trackers.willpower)}
                    onChoose={setChosen}
                    onBonus={(dieId) => step({ kind: "bonus", dieId })}
                    onAllBonus={() => step({ kind: "all-bonus" })}
                    onWillpower={(dieIds) => step({ kind: "willpower", dieIds })}
                  />
                )}
              </>
            )}
            <div className="grid grid-cols-2 gap-3 border-t-2 border-line pt-4 xl:grid-cols-1 xl:gap-0 xl:pt-0">
              <Stepper
                label="Modifier"
                value={choice.modifier}
                min={-MAX_MODIFIER}
                max={MAX_MODIFIER}
                onChange={(modifier) => onChoice({ ...choice, modifier })}
              />
              <Stepper label="Difficulty" value={difficulty} min={0} max={20} zero="None" onChange={setDifficulty} />
            </div>
            {merits.length > 0 && (
              <fieldset>
                <legend className="font-bold">Merits that add dice</legend>
                {merits.map((merit) => (
                  <label key={merit.index} className="flex min-h-11 items-center gap-3">
                    <input
                      type="checkbox"
                      className="size-5 accent-blood"
                      checked={choice.advantages.includes(merit.index)}
                      onChange={(event) =>
                        onChoice({
                          ...choice,
                          advantages: event.target.checked
                            ? [...choice.advantages, merit.index]
                            : choice.advantages.filter((index) => index !== merit.index),
                        })
                      }
                    />
                    {merit.name || "Unnamed"} +{merit.dots}
                  </label>
                ))}
              </fieldset>
            )}
          </div>
        </div>
      </aside>
      {/* Stays in reach, so a pool can be picked and rolled from anywhere on the sheet. */}
      <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-between gap-3 border-t-2 border-line bg-night px-4 py-3 md:-mx-8 md:px-8 xl:mx-0 xl:border-2 xl:border-t-0 xl:px-4">
        <p className="min-w-0">
          <span className="block font-bold">{text}</span>
          <span className="text-ash">
            {pool.size} {pool.size === 1 ? "die" : "dice"}, {Math.min(pool.size, trackers.hunger)} from Hunger
          </span>
        </p>
        <button
          type="button"
          className={`${primaryClass} shrink-0 font-display text-2xl`}
          disabled={pending || disabled}
          onClick={() => void roll()}
        >
          {saved ? "Roll again" : "Roll"}
        </button>
      </div>
    </div>
  );
}
