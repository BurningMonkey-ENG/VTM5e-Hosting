import type { Ref } from "react";

import type { CreationArea, CreationCheck } from "@/character/creation";
import { buttonClass, primaryClass } from "@/components/ui/forms";

/** The steps of character creation, with the limits each one shows. */
export const CREATION_STEPS = [
  { key: "origin", name: "Origin", areas: [] },
  { key: "attributes", name: "Attributes", areas: ["Attributes"] },
  { key: "skills", name: "Skills", areas: ["Skills"] },
  { key: "disciplines", name: "Disciplines", areas: ["Disciplines", "Blood Potency"] },
  { key: "merits", name: "Merits", areas: ["Merits and backgrounds", "Flaws"] },
  { key: "story", name: "Story", areas: [] },
] as const satisfies readonly { key: string; name: string; areas: readonly CreationArea[] }[];
export type CreationStep = (typeof CREATION_STEPS)[number]["key"];

/** Every step, so a player can jump back to one. Marks the steps that are over their limits. */
export function StepList(props: {
  ref: Ref<HTMLElement>;
  current: CreationStep;
  checks: readonly CreationCheck[];
  onPick: (step: CreationStep) => void;
}) {
  const { ref, current, checks, onPick } = props;
  return (
    <nav ref={ref} aria-label="Creation steps" className="scroll-mt-4">
      <ol className="grid grid-cols-3 gap-2 md:grid-cols-6">
        {CREATION_STEPS.map(({ key, name, areas }, index) => {
          const over = checks.some((check) => check.over && areas.some((area) => area === check.area));
          return (
            <li key={key}>
              <button
                type="button"
                aria-current={key === current ? "step" : undefined}
                className={`h-full min-h-11 w-full cursor-pointer border-b-4 px-1 text-left hover:bg-panel ${
                  key === current ? "border-bone font-bold" : "border-line text-ash"
                }`}
                onClick={() => onPick(key)}
              >
                {index + 1}. {name}
                {over && <span className="ml-1 bg-blood px-1 text-sm text-bone">Fix</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Moves between steps. The sheet is saved on the way. */
export function StepButtons(props: {
  current: CreationStep;
  saving: boolean;
  onPick: (step: CreationStep) => void;
  onFinish: () => void;
}) {
  const { current, saving, onPick, onFinish } = props;
  const index = CREATION_STEPS.findIndex((step) => step.key === current);
  const back = CREATION_STEPS[index - 1];
  const next = CREATION_STEPS[index + 1];
  return (
    <div className="flex flex-wrap justify-between gap-3">
      {back ? (
        <button type="button" className={buttonClass} disabled={saving} onClick={() => onPick(back.key)}>
          Back
        </button>
      ) : (
        <span />
      )}
      <button type="button" className={primaryClass} disabled={saving} onClick={() => (next ? onPick(next.key) : onFinish())}>
        {saving ? "Saving…" : next ? `Next: ${next.name}` : "Finish"}
      </button>
    </div>
  );
}
