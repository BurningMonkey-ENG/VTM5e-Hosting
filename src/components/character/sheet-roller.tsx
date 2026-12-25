"use client";

import { useEffect, useRef, useState } from "react";

import { rollAction, rollStepAction } from "@/actions/rolls";
import type { Result } from "@/actions/result";
import { buildPool, isRolled, MAX_MODIFIER, missingPick, specialtyOf, type PoolChoice } from "@/character/pool";
import { diceText, traitName, undamaged, willpowerMax, type Trackers, type Traits } from "@/character/sheet";
import type { RollStep, StepResult } from "@/db/rolls";
import { watchRolls } from "@/db/live-rolls";
import { newestRoll, scoreSaved, type SavedRoll } from "@/roller/saved-roll";
import { PoolBreakdown } from "@/components/dice/pool-breakdown";
import { Actions, Counts, Dice, Outcome, outcomeText, toggleDie } from "@/components/dice/roll-view";
import { isolate } from "@/text/plain-text";
import { Stepper } from "@/components/ui/stepper";
import { ErrorNote, primaryClass } from "@/components/ui/forms";
import { practiceRoll, practiceStep } from "./practice-roll";

/**
 * Rolls the pool picked on the sheet. For an approved character the server reads the dots and Hunger
 * from the saved sheet. A practice roll is for a sheet that is not approved, and nothing is saved.
 */
export function SheetRoller(props: {
  characterId: string;
  tableId: string | null;
  traits: Traits;
  trackers: Trackers;
  choice: PoolChoice;
  onChoice: (choice: PoolChoice) => void;
  initialRoll: SavedRoll | null;
  userId: string;
  disabled: boolean;
  practice: boolean;
  settled: () => Promise<boolean>;
  onStep: (result: StepResult) => void;
}) {
  const { characterId, tableId, traits, trackers, choice, onChoice, userId, disabled, practice, settled, onStep } = props;
  const [saved, setSaved] = useState(props.initialRoll);
  const [difficulty, setDifficulty] = useState(0);
  const [chosen, setChosen] = useState<readonly number[] | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Only matters below the xl width, where the panel folds away. */
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLElement>(null);

  // The Storyteller can set a difficulty after the roll.
  const update = (roll: SavedRoll) =>
    setSaved((known) => (known?.id === roll.id ? newestRoll(known, roll) : known));
  useEffect(() => (tableId ? watchRolls(tableId, update) : undefined), [tableId]);

  async function run<T>(work: () => Promise<Result<T>>, onDone: (value: T) => void) {
    setPending(true);
    setError(null);
    try {
      if (!(await settled())) {
        setError("Your last change to the sheet was not saved. Check the sheet, then roll again.");
        return;
      }
      const result = await work();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onDone(result.value);
      setChosen(null);
      // The panel scrolls on small screens, and the box around it on wide ones.
      panel.current?.scrollTo({ top: 0 });
      panel.current?.parentElement?.scrollTo({ top: 0 });
    } catch {
      setError("The roll did not reach the server. Check your connection and try again.");
    } finally {
      setOpen(true); // Also for an error, which shows in the panel.
      setPending(false);
    }
  }

  const missing = missingPick(choice);
  const pool = missing ? null : buildPool(traits, choice);
  const roll = () => {
    if (!pool || pending) return;
    void run(
      () =>
        practice
          ? practiceRoll({ userId, characterId, pool, hunger: trackers.hunger, difficulty })
          : rollAction(characterId, choice, difficulty),
      setSaved,
    );
  };
  const step = (rollStep: RollStep) => {
    if (!saved) return;
    if (practice) {
      void run(() => practiceStep(saved, rollStep), setSaved);
      return;
    }
    void run(
      () => rollStepAction(saved.id, saved.version, rollStep),
      (result) => {
        update(result.roll);
        onStep(result);
      },
    );
  };

  const specialty = specialtyOf(traits, choice.skill);
  const second = choice.skill
    ? traitName(choice.skill)
    : choice.other && (traits[choice.other.list][choice.other.index]?.name || "this");
  const text = pool?.parts.map((part) => `${isolate(part.label)} ${String(part.dots).replace("-", "−")}`).join(" + ");
  const advantages = traits.advantages
    .map((advantage, index) => ({ ...advantage, index }))
    .filter(({ dice, index }) => dice !== 0 && !isRolled(choice, "advantages", index));
  const score = saved && scoreSaved(saved);
  const result = score && outcomeText(score);
  const red = score?.bestial || score?.crit === "messy";

  return (
    // On wide screens the height leaves room for the menu and status above it, so the Roll button is on screen before any scrolling.
    <div
      data-bar="bottom"
      className="sticky bottom-0 z-10 -mx-4 [overflow-anchor:none] max-xl:[@media(height<22rem)]:static border-t-2 border-line bg-night md:-mx-8 xl:top-4 xl:bottom-auto xl:mx-0 xl:max-h-[calc(100dvh-13rem)] xl:scroll-pb-36 xl:self-start xl:overflow-y-auto xl:border-t-0"
    >
      <p role="status" className="sr-only">
        {result && `${result.headline}${result.detail ? `, ${result.detail}` : ""}, net score ${score?.net}`}
      </p>
      {/* On small screens the panel opens above the Roll button, so the sheet stays where it was. */}
      <button
        type="button"
        aria-expanded={open}
        aria-controls="roll-panel"
        onClick={() => setOpen(!open)}
        className={`flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 px-4 text-left font-bold md:px-8 xl:hidden ${open || !red ? "bg-panel" : "bg-blood"}`}
      >
        <span className="min-w-0 truncate">
          {!result ? "Modifier and difficulty" : open ? "Roll result" : `${result.headline} ${String(score?.net).replace("-", "−")}`}
        </span>
        <span className="shrink-0 underline">{open ? "Close" : result ? "Show roll" : "Open"}</span>
      </button>
      <aside
        id="roll-panel"
        ref={panel}
        aria-label="Roll"
        className={`min-w-0 max-xl:max-h-[55dvh] max-xl:overflow-y-auto ${open ? "" : "max-xl:hidden"}`}
      >
        <div className="xl:border-2 xl:border-line">
          <Outcome score={score} compact />
          <div className="grid gap-4 p-4 md:px-8 xl:px-4 2xl:grid-cols-[minmax(0,1fr)_15rem] 2xl:gap-x-6 2xl:*:col-span-2">
            {error && <ErrorNote>{error}</ErrorNote>}
            {saved && (
              <>
                <Counts roll={saved.roll} />
                <div className="2xl:col-span-1!">
                  <Dice
                    key={saved.id}
                    roll={saved.roll}
                    chosen={chosen}
                    onToggle={(dieId) => setChosen((ids) => toggleDie(ids, dieId))}
                  />
                </div>
                {saved.rollerId === userId && (
                  <Actions
                    roll={saved.roll}
                    chosen={chosen}
                    pending={pending || disabled}
                    willpowerLeft={Math.max(
                      0,
                      // The sheet does not mark what a practice roll spends.
                      undamaged(willpowerMax(traits), trackers.willpower) - (practice ? saved.roll.willpower.length : 0),
                    )}
                    onChoose={setChosen}
                    onBonus={(dieId) => step({ kind: "bonus", dieId })}
                    onAllBonus={() => step({ kind: "all-bonus" })}
                    onWillpower={(dieIds) => step({ kind: "willpower", dieIds })}
                  />
                )}
              </>
            )}
            {practice && <p className="text-ash">Practice rolls are not saved, and nobody else sees them.</p>}
            <div className="grid grid-cols-2 gap-3 border-t-2 border-line pt-4 xl:grid-cols-1 xl:gap-0 xl:pt-0 2xl:grid-cols-2 2xl:gap-x-8">
              <Stepper
                label="Modifier"
                value={choice.modifier}
                min={-MAX_MODIFIER}
                max={MAX_MODIFIER}
                onChange={(modifier) => onChoice({ ...choice, modifier })}
              />
              <Stepper label="Difficulty" value={difficulty} min={0} max={20} zero="None" onChange={setDifficulty} />
            </div>
            {advantages.length > 0 && (
              <fieldset>
                <legend className="font-bold">Merits and flaws that change this roll</legend>
                {advantages.map(({ index, name, kind, dice, when }) => (
                  <label key={index} className="flex min-h-11 items-center gap-3">
                    <input
                      type="checkbox"
                      className="size-5 accent-blood"
                      checked={choice.advantages.includes(index)}
                      onChange={(event) =>
                        onChoice({
                          ...choice,
                          advantages: event.target.checked
                            ? [...choice.advantages, index]
                            : choice.advantages.filter((other) => other !== index),
                        })
                      }
                    />
                    <span className="min-w-0 break-words">
                      <bdi>{name || "Unnamed"}</bdi> {diceText(dice)}{" "}
                      <span className="text-ash">
                        {traitName(kind)}
                        {when && `, ${isolate(when)}`}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
            {/* Next to the dice when there is room. Otherwise last, because it asks for nothing. */}
            {saved && (
              <div className="min-w-0 2xl:col-start-2! 2xl:row-start-2 2xl:col-span-1!">
                <PoolBreakdown pool={saved.pool} roll={saved.roll} />
              </div>
            )}
          </div>
        </div>
      </aside>
      <div className="flex items-center justify-between gap-3 border-line bg-night px-4 py-3 max-xl:border-t-2 md:px-8 xl:sticky xl:bottom-0 xl:border-2 xl:px-4">
        <div className="min-w-0 break-words">
          <span className="block font-bold">{text ?? missing}</span>
          <span className="text-ash">
            {pool
              ? `${pool.size} ${pool.size === 1 ? "die" : "dice"}, ${Math.min(pool.size, trackers.hunger)} from Hunger`
              : second
                ? `To roll with ${isolate(second)}`
                : "Then add a skill, Discipline or merit"}
          </span>
          {specialty && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-blood"
                checked={choice.specialty}
                onChange={(event) => onChoice({ ...choice, specialty: event.target.checked })}
              />
              <span className="min-w-0">
                <bdi>{specialty}</bdi> +1 <span className="text-ash">Specialty</span>
              </span>
            </label>
          )}
        </div>
        <button
          type="button"
          className={`${primaryClass} shrink-0 font-display text-2xl`}
          disabled={disabled || !pool}
          aria-disabled={pending}
          onClick={roll}
        >
          {saved ? "Roll again" : "Roll"}
        </button>
      </div>
    </div>
  );
}
