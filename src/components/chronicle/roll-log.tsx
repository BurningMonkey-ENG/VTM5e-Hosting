"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { watchRolls } from "@/db/live-rolls";
import { mergeRoll, scoreSaved, type SavedRoll } from "@/roller/saved-roll";
import { isolate } from "@/text/plain-text";
import { DieIcon, dieName } from "@/components/dice/die-icon";
import { outcomeText } from "@/components/dice/roll-view";
import { buttonClass } from "@/components/ui/classes";
import { DifficultyForm } from "./difficulty-form";

/** Rolls shown on a phone, where the characters and settings come below them. */
const SHORT_LOG = 5;

/** The table's rolls, newest first. New ones appear without a reload. */
export function RollLog(props: {
  tableId: string;
  initial: readonly SavedRoll[];
  people: readonly { id: string; username: string }[];
  storyteller: boolean;
}) {
  const { tableId, initial, people, storyteller } = props;
  const [log, setLog] = useState<readonly SavedRoll[]>(initial);
  const [all, setAll] = useState(false);
  // Read out for screen readers. The whole list would be too much.
  const [news, setNews] = useState("");
  const update = (roll: SavedRoll) => {
    setLog((current) => mergeRoll(current, roll));
    const score = scoreSaved(roll);
    const { headline, detail } = outcomeText(score);
    setNews(`${isolate(roll.characterName)}: ${[headline, detail].filter(Boolean).join(", ")}, net score ${score.net}`);
  };
  useEffect(() => watchRolls(tableId, update), [tableId]);

  return (
    <section className="grid content-start gap-2">
      <h2 className="text-2xl font-bold">Rolls</h2>
      {log.length === 0 && <p>No rolls yet. Approved characters roll from their sheet, and the results show here.</p>}
      <p role="status" className="sr-only">
        {news}
      </p>
      <ol>
        {log.map((entry, index) => (
          <LogEntry
            key={entry.id}
            older={index >= SHORT_LOG && !all}
            entry={entry}
            roller={people.find((person) => person.id === entry.rollerId)?.username ?? "Former player"}
            onDifficulty={storyteller ? update : undefined}
          />
        ))}
      </ol>
      {log.length > SHORT_LOG && (
        <button
          type="button"
          aria-expanded={all}
          className={`${buttonClass} mt-2 justify-self-start lg:hidden`}
          onClick={() => setAll(!all)}
        >
          {all ? "Show only the last rolls" : `Show all ${log.length} rolls`}
        </button>
      )}
    </section>
  );
}

function LogEntry(props: {
  entry: SavedRoll;
  /** Hidden on phones until the reader asks for all rolls. */
  older: boolean;
  roller: string;
  /** Given to the Storyteller, who may change the difficulty. */
  onDifficulty?: ((roll: SavedRoll) => void) | undefined;
}) {
  const { entry, older, roller, onDifficulty } = props;
  const { roll, pool, difficulty, difficultyHidden } = entry;
  const score = scoreSaved(entry);
  const { headline, detail } = outcomeText(score);
  const red = score.bestial || score.crit === "messy";
  return (
    <li className={`grid gap-2 border-b-2 border-line py-4 ${older ? "max-lg:hidden" : ""}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xl font-bold break-words"><bdi>{entry.characterName}</bdi></p>
          <p className="text-ash">
            {pool.parts.map((part) => `${isolate(part.label)} ${String(part.dots).replace("-", "−")}`).join(" + ")}
            {difficulty !== null && `, difficulty ${difficulty}${difficultyHidden ? " (hidden from players)" : ""}`}
          </p>
        </div>
        <p className={`shrink-0 px-3 py-1 text-right font-bold ${red ? "bg-blood" : "bg-panel"}`}>
          {headline} <span className="font-display text-2xl">{String(score.net).replace("-", "−")}</span>
          {detail && <span className="block text-sm font-normal">{detail}</span>}
        </p>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {roll.dice.map((die) => (
          <li key={die.id} className="w-8">
            <div role="img" aria-label={dieName(die, roll.ruleset)}>
              <DieIcon die={die} ruleset={roll.ruleset} />
            </div>
          </li>
        ))}
      </ul>
      <p className="text-sm text-ash">
        {roller}, <LocalTime iso={entry.createdAt} />
        {roll.willpower.length > 0 && `, Willpower spent: ${roll.willpower.length}`}
      </p>
      {onDifficulty && <DifficultyForm roll={entry} onSaved={onDifficulty} />}
    </li>
  );
}

/** The server does not know the reader's time zone, so the time appears once the page runs in the browser. */
function LocalTime({ iso }: { iso: string }) {
  const inBrowser = useSyncExternalStore(noUpdates, () => true, () => false);
  return (
    <time dateTime={iso}>
      {inBrowser ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "…"}
    </time>
  );
}

const noUpdates = () => () => {};
