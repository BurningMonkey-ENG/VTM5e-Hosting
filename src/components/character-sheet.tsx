"use client";

import { useRef, useState, type ReactNode } from "react";

import { saveSheetAction } from "../actions/characters";
import type { Sheet } from "../character/changes";
import { savedXp } from "../character/creation";
import { AGES, DISCIPLINES, readOrigin } from "../character/origins";
import type { PoolChoice } from "../character/pool";
import {
  ATTRIBUTES,
  bloodValues,
  diceText,
  GROUPS,
  MAX_ADVANTAGE_DICE,
  MAX_LIST,
  SKILLS,
  traitName,
  type Advantage,
  type AdvantageKind,
  type Trackers,
  type Traits,
} from "../character/sheet";
import type { Character } from "../db/characters";
import type { SavedRoll } from "../roller/saved-roll";
import { CreationLimits } from "./creation-limits";
import { Dots } from "./dots";
import { OriginFields } from "./origin-fields";
import { SheetRoller } from "./sheet-roller";
import { TrackerPanel } from "./trackers";
import { buttonClass, ErrorNote, inputClass, primaryClass } from "./ui";
import { useUnsavedWarning } from "./use-unsaved-warning";

type Draft = Pick<Character, "name" | "traits" | "story">;

export function CharacterSheet(props: {
  character: Character;
  dotsLocked: boolean;
  userId: string;
  initialRoll: SavedRoll | null;
}) {
  const { character, dotsLocked, userId, initialRoll } = props;
  // One state for both, so a save can tell whether anything was typed since.
  const [{ saved, draft }, setSheet] = useState<{ saved: Draft; draft: Draft }>({ saved: character, draft: character });
  const setDraft = (next: Draft) => setSheet((sheet) => ({ ...sheet, draft: next }));
  const [trackers, setTrackers] = useState(character.trackers);
  const [editing, setEditing] = useState(character.status === "draft");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [choice, setChoice] = useState<PoolChoice>({
    attribute: "strength",
    skill: null,
    advantages: [],
    modifier: 0,
  });

  const dirty = draft !== saved;
  useUnsavedWarning(dirty);

  // Saves run one after another. Trackers show at once, and go back to the last saved ones when a save fails.
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const waiting = useRef(0);
  const savedTrackers = useRef(character.trackers);
  function save(base: Partial<Sheet>, edited: Partial<Sheet>, onSaved: (sheet: Sheet) => void): Promise<boolean> {
    waiting.current += 1;
    queue.current = queue.current.then(async () => {
      let ok = false;
      try {
        const result = await saveSheetAction(character.id, base, edited);
        ok = result.ok;
        setError(result.ok ? null : result.error);
        if (result.ok) {
          savedTrackers.current = result.value.trackers;
          onSaved(result.value);
        }
      } catch {
        setError("The change was not saved. Check your connection and try again.");
      }
      waiting.current -= 1;
      if (waiting.current === 0) setTrackers(savedTrackers.current); // Later clicks are still on their way otherwise.
      return ok;
    });
    return queue.current;
  }

  /** Shows a saved sheet. `typed` is the draft it came from, and anything typed after that stays. */
  function showSaved({ name, traits, story }: Sheet, typed?: Draft) {
    const fresh = { name, traits, story };
    setSheet((sheet) => {
      if (sheet.draft === sheet.saved || sheet.draft === typed) return { saved: fresh, draft: fresh };
      return typed ? { ...sheet, saved: fresh } : sheet;
    });
    // Ticked merits are remembered by position, and these may have moved.
    if (JSON.stringify(traits.advantages) !== JSON.stringify(saved.traits.advantages)) {
      setChoice((current) => ({ ...current, advantages: [] }));
    }
  }

  function saveTrackers(next: Trackers) {
    setTrackers(next);
    void save({ trackers }, { trackers: next }, (sheet) => showSaved(sheet));
  }

  async function saveDraft() {
    const { name, traits, story } = draft;
    setSaving(true);
    const ok = await save(saved, dotsLocked ? { name, story } : { name, story, traits }, (sheet) => showSaved(sheet, draft));
    setSaving(false);
    if (ok) setEditing(false);
  }

  const { traits, story } = draft;
  const setTraits = (change: Partial<Traits>) => setDraft({ ...draft, traits: { ...traits, ...change } });
  const setStory = (change: Partial<Draft["story"]>) => setDraft({ ...draft, story: { ...story, ...change } });
  const editDots = editing && !dotsLocked;
  const canRoll = character.status === "approved";
  const picking = canRoll && !editing;
  const unspent = savedXp(saved.traits, saved.story);
  const blood = bloodValues(traits.bloodPotency);

  return (
    <div className={`grid gap-10 ${canRoll ? "xl:grid-cols-[minmax(0,1fr)_27rem] 2xl:grid-cols-[minmax(0,1fr)_42rem]" : ""}`}>
      <div className="grid min-w-0 content-start gap-10">
        <header className="grid gap-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            {editing ? (
              <label className="grid min-w-0 flex-1 gap-1.5">
                <span className="font-bold">Name</span>
                <input
                  className={`${inputClass} text-2xl font-bold`}
                  value={draft.name}
                  maxLength={60}
                  onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                />
              </label>
            ) : (
              <h1 className="font-display text-5xl leading-none font-bold break-words md:text-6xl">{draft.name}</h1>
            )}
            <div className="flex gap-2">
              {editing ? (
                <>
                  <button type="button" className={primaryClass} disabled={!dirty || saving} onClick={() => void saveDraft()}>
                    {saving ? "Saving…" : "Save sheet"}
                  </button>
                  <button
                    type="button"
                    className={buttonClass}
                    disabled={saving}
                    onClick={() => {
                      setDraft(saved);
                      setEditing(false);
                    }}
                  >
                    {dirty ? "Discard changes" : "Done"}
                  </button>
                </>
              ) : (
                <button type="button" className={buttonClass} onClick={() => setEditing(true)}>
                  Edit sheet
                </button>
              )}
            </div>
          </div>
          {editing && dotsLocked && (
            <p className="text-ash">Dots are locked because this character is approved. Your Storyteller can change them.</p>
          )}
          {error && <ErrorNote>{error}</ErrorNote>}
        </header>

        {editDots && (
          <OriginFields
            story={story}
            onChange={(change) => {
              const next = { ...story, ...change };
              const { bloodPotency } = traits;
              // Blood Potency follows the choices until someone sets it by hand.
              const follows = bloodPotency === 0 || bloodPotency === readOrigin(story).bloodPotency;
              setDraft({
                ...draft,
                story: next,
                traits: follows ? { ...traits, bloodPotency: readOrigin(next).bloodPotency } : traits,
              });
            }}
          />
        )}
        {character.status !== "approved" ? (
          <CreationLimits traits={traits} story={story} />
        ) : (
          unspent > 0 && <p className="text-lg">{unspent} XP saved from character creation.</p>
        )}

        <TrackerPanel
          traits={saved.traits}
          trackers={trackers}
          onChange={saveTrackers}
        />

        <section className="grid gap-4">
          <SectionTitle hint={picking ? "Pick one to roll" : undefined}>Attributes</SectionTitle>
          <div className="grid gap-x-8 gap-y-4 md:grid-cols-3">
            {GROUPS.map((group) => (
              <div key={group}>
                <h3 className="font-bold text-ash">{traitName(group)}</h3>
                {ATTRIBUTES[group].map((key) => (
                  <TraitRow
                    key={key}
                    name={traitName(key)}
                    selected={picking && choice.attribute === key}
                    onPick={picking ? () => setChoice({ ...choice, attribute: key }) : undefined}
                  >
                    <Dots
                      label={traitName(key)}
                      value={traits.attributes[key]}
                      min={1}
                      onChange={
                        editDots
                          ? (value) => setTraits({ attributes: { ...traits.attributes, [key]: value } })
                          : undefined
                      }
                    />
                  </TraitRow>
                ))}
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-4">
          <SectionTitle hint={picking ? "Pick one to add, or pick it again to leave it out" : undefined}>Skills</SectionTitle>
          <div className="grid gap-x-8 gap-y-4 md:grid-cols-3">
            {GROUPS.map((group) => (
              <div key={group}>
                <h3 className="font-bold text-ash">{traitName(group)}</h3>
                {SKILLS[group].map((key) => {
                  const skill = traits.skills[key];
                  const setSkill = (change: Partial<typeof skill>) =>
                    setTraits({ skills: { ...traits.skills, [key]: { ...skill, ...change } } });
                  return (
                    <TraitRow
                      key={key}
                      name={traitName(key)}
                      note={editDots ? undefined : skill.specialties}
                      selected={picking && choice.skill === key}
                      onPick={
                        picking ? () => setChoice({ ...choice, skill: choice.skill === key ? null : key }) : undefined
                      }
                      below={
                        editDots &&
                        skill.dots > 0 && (
                          <input
                            className={inputClass}
                            aria-label={`${traitName(key)} specialties`}
                            placeholder="Specialties"
                            maxLength={120}
                            value={skill.specialties}
                            onChange={(event) => setSkill({ specialties: event.target.value })}
                          />
                        )
                      }
                    >
                      <Dots
                        label={traitName(key)}
                        value={skill.dots}
                        onChange={editDots ? (dots) => setSkill({ dots }) : undefined}
                      />
                    </TraitRow>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-10 md:grid-cols-2">
          <section className="grid content-start gap-4">
            <SectionTitle>Disciplines</SectionTitle>
            {traits.disciplines.length === 0 && !editDots && <p className="text-ash">None yet</p>}
            {traits.disciplines.map((discipline, index) => {
              const set = (change: Partial<typeof discipline>) =>
                setTraits({ disciplines: replaceAt(traits.disciplines, index, { ...discipline, ...change }) });
              return editDots ? (
                <div key={index} className="grid gap-2 border-l-2 border-line pl-3">
                  <TextInput label="Discipline" options="disciplines" value={discipline.name} onChange={(name) => set({ name })} />
                  <div className="flex items-center justify-between">
                    <Dots label={discipline.name || "Discipline"} value={discipline.dots} onChange={(dots) => set({ dots })} />
                    <RemoveButton
                      name={discipline.name || "discipline"}
                      onClick={() => setTraits({ disciplines: removeAt(traits.disciplines, index) })}
                    />
                  </div>
                  <TextInput label="Powers" long value={discipline.powers} onChange={(powers) => set({ powers })} />
                </div>
              ) : (
                <div key={index}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-lg font-bold">{discipline.name || "Unnamed"}</span>
                    <Dots label={discipline.name || "Discipline"} value={discipline.dots} />
                  </div>
                  <p className="whitespace-pre-line text-ash">{discipline.powers}</p>
                </div>
              );
            })}
            <datalist id="disciplines">
              {DISCIPLINES.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            {editDots && (
              <button
                type="button"
                className={buttonClass}
                disabled={traits.disciplines.length >= MAX_LIST}
                onClick={() => setTraits({ disciplines: [...traits.disciplines, { name: "", dots: 1, powers: "" }] })}
              >
                Add discipline
              </button>
            )}
            <div className="mt-2 flex items-center justify-between gap-3">
              <h3 className="text-xl font-bold">Blood Potency</h3>
              <Dots
                label="Blood Potency"
                max={10}
                value={traits.bloodPotency}
                onChange={editDots ? (bloodPotency) => setTraits({ bloodPotency }) : undefined}
              />
            </div>
            <p className="text-ash">
              Blood Surge adds {blood.surge} {blood.surge === 1 ? "die" : "dice"}. Mending heals {blood.mend} superficial.
              Discipline bonus is {blood.bonus}.
            </p>
          </section>

          <section className="grid content-start gap-4">
            <SectionTitle>Merits, backgrounds and flaws</SectionTitle>
            {traits.advantages.length === 0 && !editDots && <p className="text-ash">None yet</p>}
            {traits.advantages.map((advantage, index) => {
              const set = (change: Partial<Advantage>) =>
                setTraits({ advantages: replaceAt(traits.advantages, index, { ...advantage, ...change }) });
              return editDots ? (
                <div key={index} className="grid gap-2 border-l-2 border-line pl-3">
                  <TextInput label="Name" value={advantage.name} onChange={(name) => set({ name })} />
                  <select
                    aria-label="Type"
                    className={inputClass}
                    value={advantage.kind}
                    onChange={(event) => set({ kind: event.target.value as AdvantageKind })}
                  >
                    <option value="merit">Merit</option>
                    <option value="background">Background</option>
                    <option value="flaw">Flaw</option>
                  </select>
                  <div className="flex items-center justify-between">
                    <Dots label={advantage.name || "Advantage"} value={advantage.dots} onChange={(dots) => set({ dots })} />
                    <RemoveButton
                      name={advantage.name || "entry"}
                      onClick={() => setTraits({ advantages: removeAt(traits.advantages, index) })}
                    />
                  </div>
                  <label className="grid gap-1.5">
                    <span className="font-bold">Effect on rolls</span>
                    <select
                      className={inputClass}
                      value={advantage.dice}
                      onChange={(event) => set({ dice: Number(event.target.value) })}
                    >
                      {DICE_EFFECTS.map((dice) => (
                        <option key={dice} value={dice}>
                          {dice === 0 ? "None" : `${diceText(dice)} ${Math.abs(dice) === 1 ? "die" : "dice"}`}
                        </option>
                      ))}
                    </select>
                  </label>
                  {advantage.dice !== 0 && (
                    <TextInput label="Applies when" value={advantage.when} onChange={(when) => set({ when })} />
                  )}
                </div>
              ) : (
                <div key={index} className="flex items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="text-lg font-bold">{advantage.name || "Unnamed"}</span>{" "}
                    <span className="text-ash">{traitName(advantage.kind)}</span>
                    {advantage.dice !== 0 && (
                      <span className="block text-sm break-words text-ash">
                        {diceText(advantage.dice)} {Math.abs(advantage.dice) === 1 ? "die" : "dice"}
                        {advantage.when && `, ${advantage.when}`}
                      </span>
                    )}
                  </span>
                  <Dots label={advantage.name || "Advantage"} value={advantage.dots} />
                </div>
              );
            })}
            {editDots && (
              <button
                type="button"
                className={buttonClass}
                disabled={traits.advantages.length >= MAX_LIST}
                onClick={() => setTraits({ advantages: [...traits.advantages, { name: "", kind: "merit", dots: 1, dice: 0, when: "" }] })}
              >
                Add merit, background or flaw
              </button>
            )}
          </section>
        </div>

        <section className="grid gap-4">
          <SectionTitle>Story</SectionTitle>
          <div className="grid gap-4 md:grid-cols-2">
            {STORY_FIELDS.map(({ key, label, long }) =>
              editing ? (
                !ORIGIN_FIELDS.includes(key) && (
                  <TextInput
                    key={key}
                    label={label}
                    long={long}
                    value={story[key]}
                    onChange={(value) => setStory({ [key]: value })}
                  />
                )
              ) : (
                <div key={key}>
                  <h3 className="font-bold text-ash">{label}</h3>
                  <p className="text-lg break-words whitespace-pre-line">{(key === "age" && story.age ? AGES[story.age].label : story[key]) || "–"}</p>
                </div>
              ),
            )}
          </div>
          <h3 className="mt-2 text-xl font-bold">Convictions and touchstones</h3>
          {story.convictions.length === 0 && !editing && <p className="text-ash">None yet</p>}
          {story.convictions.map((pair, index) => {
            const set = (change: Partial<typeof pair>) =>
              setStory({ convictions: replaceAt(story.convictions, index, { ...pair, ...change }) });
            return editing ? (
              <div key={index} className="grid items-end gap-3 border-l-2 border-line pl-3 md:grid-cols-[1fr_1fr_auto]">
                <TextInput label="Conviction" value={pair.conviction} onChange={(conviction) => set({ conviction })} />
                <TextInput label="Touchstone" value={pair.touchstone} onChange={(touchstone) => set({ touchstone })} />
                <RemoveButton
                  name="conviction"
                  onClick={() => setStory({ convictions: removeAt(story.convictions, index) })}
                />
              </div>
            ) : (
              <p key={index} className="text-lg">
                {pair.conviction || "–"} <span className="text-ash">Touchstone: {pair.touchstone || "–"}</span>
              </p>
            );
          })}
          {editing && (
            <button
              type="button"
              className={`${buttonClass} justify-self-start`}
              disabled={story.convictions.length >= MAX_LIST}
              onClick={() => setStory({ convictions: [...story.convictions, { conviction: "", touchstone: "" }] })}
            >
              Add conviction
            </button>
          )}
        </section>
      </div>

      {canRoll && (
        <SheetRoller
          characterId={character.id}
          chronicleId={character.chronicleId}
          traits={saved.traits}
          trackers={trackers}
          choice={choice}
          onChoice={setChoice}
          initialRoll={initialRoll}
          userId={userId}
          disabled={editing}
          // Hunger must be saved before the server reads it for the roll.
          settled={async () => waiting.current === 0 || queue.current}
          onStep={(result) => {
            savedTrackers.current = result.trackers;
            setTrackers(result.trackers);
          }}
        />
      )}
    </div>
  );
}

/** Set in OriginFields, because they decide the free dots. */
const ORIGIN_FIELDS: readonly string[] = ["clan", "generation", "age", "predatorType"];
const STORY_FIELDS = [
  { key: "clan", label: "Clan", long: false },
  { key: "concept", label: "Concept", long: false },
  { key: "generation", label: "Generation", long: false },
  { key: "age", label: "Age", long: false },
  { key: "sire", label: "Sire", long: false },
  { key: "predatorType", label: "Predator type", long: false },
  { key: "ambition", label: "Ambition", long: true },
  { key: "desire", label: "Desire", long: true },
] as const;

const DICE_EFFECTS = Array.from({ length: 2 * MAX_ADVANTAGE_DICE + 1 }, (_, index) => MAX_ADVANTAGE_DICE - index);

const replaceAt = <T,>(items: readonly T[], index: number, item: T) => items.map((old, i) => (i === index ? item : old));
const removeAt = <T,>(items: readonly T[], index: number) => items.filter((_, i) => i !== index);

function SectionTitle({ children, hint }: { children: string; hint?: string | undefined }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b-2 border-bone pb-1">
      <h2 className="font-display text-3xl leading-none font-bold">{children}</h2>
      {hint && <span className="text-ash">{hint}</span>}
    </div>
  );
}

function TraitRow(props: {
  name: string;
  note?: string | undefined;
  selected: boolean;
  onPick?: (() => void) | undefined;
  below?: ReactNode;
  children: ReactNode;
}) {
  const { name, note, selected, onPick, below, children } = props;
  const label = (
    <span className="min-w-0 text-left">
      <span className="block text-lg">{name}</span>
      {note && <span className="block text-sm break-words opacity-75">{note}</span>}
    </span>
  );
  const row = "flex min-h-11 w-full items-center justify-between gap-2";
  return (
    <div className="border-b-2 border-line">
      {onPick ? (
        <button
          type="button"
          aria-pressed={selected}
          onClick={onPick}
          className={`${row} cursor-pointer px-2 ${selected ? "bg-blood" : "hover:bg-panel"}`}
        >
          {label}
          {children}
        </button>
      ) : (
        <div className={row}>
          {label}
          {children}
        </div>
      )}
      {below && <div className="pb-2">{below}</div>}
    </div>
  );
}

function TextInput(props: {
  label: string;
  value: string;
  long?: boolean;
  /** The id of a datalist with suggestions. */
  options?: string;
  onChange: (value: string) => void;
}) {
  const { label, value, long, options, onChange } = props;
  return (
    <label className="grid gap-1.5">
      <span className="font-bold">{label}</span>
      {long ? (
        <textarea
          className={`${inputClass} min-h-24 py-2`}
          maxLength={600}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input className={inputClass} list={options} maxLength={120} value={value} onChange={(event) => onChange(event.target.value)} />
      )}
    </label>
  );
}

function RemoveButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button type="button" className={buttonClass} aria-label={`Remove ${name}`} onClick={onClick}>
      Remove
    </button>
  );
}
