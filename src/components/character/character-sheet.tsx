"use client";

import { useEffect, useRef, useState } from "react";

import { healAction, remorseAction, saveSheetAction } from "@/actions/characters";
import { settleXpAction, spendXpAction, undoXpAction } from "@/actions/xp";
import type { Sheet } from "@/character/changes";
import { checkCreation, highestDots, ratingsLeft, type CreationArea } from "@/character/creation";
import { disciplineChoices } from "@/character/discipline-choices";
import { AGES, DISCIPLINES, readOrigin } from "@/character/origins";
import { isRolled, type PoolChoice } from "@/character/pool";
import {
  ATTRIBUTES,
  bloodValues,
  diceText,
  GROUPS,
  MAX_LIST,
  parseTraits,
  SKILLS,
  traitName,
  type Advantage,
  type Skill,
  type Trackers,
  type Traits,
} from "@/character/sheet";
import { specialtyPlaces } from "@/character/specialties";
import type { Xp, XpItem } from "@/character/xp";
import type { Result } from "@/actions/result";
import type { Character } from "@/db/characters";
import type { SavedRoll } from "@/roller/saved-roll";
import { useKeepFocus } from "@/components/ui/use-keep-focus";
import { isolate } from "@/text/plain-text";
import { buttonClass, ErrorNote, inputClass, primaryClass } from "@/components/ui/forms";
import { AdvantageFields } from "./advantage-fields";
import { LimitNote, LimitSummary } from "./creation-limits";
import { StepButtons, StepList, type CreationStep } from "./creation-steps";
import { DisciplinePicker } from "./discipline-picker";
import { Dots } from "./dots";
import { OriginFields } from "./origin-fields";
import { SheetRoller } from "./sheet-roller";
import { PowerPicker } from "./power-picker";
import { RatingsLeft } from "./ratings-left";
import { SkillBuildPicker } from "./skill-build-picker";
import { SpecialtyPicker } from "./specialty-picker";
import { SectionTitle, TraitRow } from "./trait-row";
import { TrackerPanel, type TrackerRollKind } from "./trackers";
import { useUnsavedWarning } from "./use-unsaved-warning";
import { XpPanel } from "./xp-panel";
import { XpTraits } from "./xp-traits";

/** Play has the trackers and rolls. XP has prices in their place, and the log. */
export type SheetMode = "play" | "xp";

type Draft = Pick<Character, "name" | "traits" | "story">;

export function CharacterSheet(props: {
  character: Character;
  dotsLocked: boolean;
  /** Stops dots at the creation limits. The Storyteller has none. */
  limited: boolean;
  userId: string;
  initialRoll: SavedRoll | null;
  /** Null until the character is approved. */
  xp: Xp | null;
  storyteller: boolean;
  /** The player's spends wait for the Storyteller. */
  spendsWait: boolean;
  initialMode: SheetMode;
}) {
  const { character, dotsLocked, limited, userId, initialRoll, xp, storyteller, spendsWait } = props;
  // One state for both, so a save can tell whether anything was typed since.
  const [{ saved, draft }, setSheet] = useState<{ saved: Draft; draft: Draft }>({ saved: character, draft: character });
  const setDraft = (next: Draft) => setSheet((sheet) => ({ ...sheet, draft: next }));
  const [trackers, setTrackers] = useState(character.trackers);
  const [editing, setEditing] = useState(character.status === "draft" && character.version === 1); // Never saved.
  const [mode, setMode] = useState<SheetMode>(xp ? props.initialMode : "play");
  const [buying, setBuying] = useState<XpItem | null>(null);
  const [freeSkill, setFreeSkill] = useState<Skill | null>(null);
  const [step, setStep] = useState<CreationStep>("origin");
  const stepList = useRef<HTMLElement>(null);
  const lastStep = useRef(step);
  const heading = useKeepFocus<HTMLHeadingElement>(editing);
  // The button that led here is gone or below, so the keyboard goes on from the new step.
  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    stepList.current?.querySelector<HTMLElement>("[aria-current]")?.focus({ preventScroll: true });
    stepList.current?.scrollIntoView();
  }, [step]);
  const [saving, setSaving] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [rollNote, setRollNote] = useState<{ kind: TrackerRollKind; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [choice, setChoice] = useState<PoolChoice>({
    attribute: null,
    skill: null,
    other: null,
    specialty: false,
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
    return change(() => saveSheetAction(character.id, base, edited), onSaved);
  }
  function change(work: () => Promise<Result<Sheet>>, onSaved: (sheet: Sheet) => void): Promise<boolean> {
    waiting.current += 1;
    queue.current = queue.current.then(async () => {
      let ok = false;
      try {
        const result = await work();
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
    // Picked Disciplines and merits are remembered by position, and these may have moved.
    const lists = (sheet: Traits) => JSON.stringify([sheet.disciplines, sheet.advantages]);
    if (lists(traits) !== lists(saved.traits)) setChoice((current) => ({ ...current, other: null, advantages: [] }));
  }

  function saveTrackers(next: Trackers) {
    setTrackers(next);
    setRollNote(null); // It described the roll before this change.
    void save({ trackers }, { trackers: next }, (sheet) => showSaved(sheet));
  }

  /** Rolls on the server for a tracker, and shows what the dice did. */
  async function rollTracker(kind: TrackerRollKind) {
    setRolling(true);
    const before = trackers;
    let faces: number[] = [];
    await change(
      async () => {
        const result = await (kind === "heal" ? healAction : remorseAction)(character.id);
        if (!result.ok) return result;
        faces = result.value.faces;
        return { ok: true, value: result.value.sheet };
      },
      (sheet) => {
        showSaved(sheet);
        setRollNote({ kind, text: rollText(kind, faces, before, sheet.trackers) });
      },
    );
    setRolling(false);
  }

  /** Spends, settles or undoes XP. The log and what is left come with the page. */
  async function changeXp(work: () => Promise<Result<Sheet>>) {
    setSaving(true);
    await change(work, (sheet) => {
      showSaved(sheet);
      setBuying(null);
    });
    setSaving(false);
  }

  async function saveDraft(): Promise<boolean> {
    if (!dirty) return true;
    const { name, traits, story } = draft;
    setSaving(true);
    const ok = await save(saved, dotsLocked ? { name, story } : { name, story, traits }, (sheet) => showSaved(sheet, draft));
    setSaving(false);
    return ok;
  }

  async function finishEditing() {
    if (await saveDraft()) setEditing(false);
  }

  async function goToStep(next: CreationStep) {
    if (saving || !(await saveDraft())) return;
    setStep(next);
  }

  const { traits, story } = draft;
  const setTraits = (change: Partial<Traits>) => setDraft({ ...draft, traits: { ...traits, ...change } });
  const setStory = (change: Partial<Draft["story"]>) => setDraft({ ...draft, story: { ...story, ...change } });
  const editDots = editing && !dotsLocked;
  const isNew = character.status !== "approved";
  // A player makes a new character one step at a time. The finished sheet shows everything.
  const stepping = editDots && limited;
  const spending = xp !== null && mode === "xp" && !editing;
  const shows = (part: CreationStep) => !spending && (!stepping || step === part);
  const creation = checkCreation(traits, story);
  const specialties = specialtyPlaces(traits, story, freeSkill);
  /** While reading, only what has to be fixed shows. */
  const limitNote = (area: CreationArea) => {
    const check = creation.checks.find((entry) => entry.area === area);
    return isNew && check && (editing || check.over) && <LimitNote check={check} />;
  };
  /** The highest rating a player can pick for a trait. `change` gives the traits with it at a rating. */
  const limit = (current: number, change: (dots: number) => Partial<Traits>, max = 5) =>
    editDots && limited ? highestDots(traits, story, current, max, (dots) => ({ ...traits, ...change(dots) })) : max;
  /** A new entry starts with 1 dot, or with none when the player has no dots left for it. */
  const firstDot = (change: (dots: number) => Partial<Traits>) =>
    limited && checkCreation({ ...traits, ...change(1) }, story).over ? 0 : 1;
  const approved = character.status === "approved";
  const picking = !editing;
  // A sheet that is still being made has no rolls. An approved one keeps its last roll in view.
  const canRoll = approved || !editing;
  /** Picks a Discipline, merit or background to roll in place of a skill, or leaves it out again. */
  const pickOther = (list: "disciplines" | "advantages", index: number) =>
    setChoice({ ...choice, skill: null, specialty: false, other: isRolled(choice, list, index) ? null : { list, index } });

  return (
    <div className={`grid gap-10 ${canRoll ? "xl:grid-cols-[minmax(0,1fr)_27rem] 2xl:grid-cols-[minmax(0,1fr)_42rem]" : ""}`}>
      <div className="grid min-w-0 content-start gap-10">
        <header className="grid gap-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h1
              ref={heading}
              tabIndex={-1}
              dir="auto"
              className={editing ? "sr-only" : "font-display text-5xl leading-none font-bold break-words md:text-6xl"}
            >
              {editing ? `Edit ${isolate(saved.name)}` : draft.name}
            </h1>
            {editing && (
              <label className="grid min-w-0 flex-1 gap-1.5">
                <span className="font-bold">Name</span>
                <input
                  dir="auto"
                  className={`${inputClass} text-2xl font-bold`}
                  value={draft.name}
                  maxLength={60}
                  onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                />
              </label>
            )}
            <div className="flex gap-2">
              {editing ? (
                <>
                  <button type="button" className={primaryClass} disabled={!dirty || saving} onClick={() => void finishEditing()}>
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
                // The key keeps React from turning it into the save button, which is off at first and would drop the focus.
                <button key="edit" type="button" className={buttonClass} onClick={() => setEditing(true)}>
                  Edit sheet
                </button>
              )}
            </div>
          </div>
          {editing && dotsLocked && (
            <p className="text-ash">Dots are locked because this character is approved. Your Storyteller can change them.</p>
          )}
          {error && !spending && <ErrorNote>{error}</ErrorNote>}
        </header>

        {stepping && (
          <StepList ref={stepList} current={step} checks={creation.checks} onPick={(next) => void goToStep(next)} />
        )}
        {editDots && shows("origin") && (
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
        {isNew && (
          <div className="grid gap-3">
            {(shows("origin") || creation.xp.start > 0 || creation.xp.spent > 0) && limitNote("Experience")}
            <LimitSummary checks={creation.checks} />
          </div>
        )}
        {xp && !editing && <ModeSwitch mode={mode} left={xp.left} onChange={setMode} />}
        {spending && (
          <XpTraits traits={saved.traits} story={saved.story} xp={xp} picked={buying} onPick={setBuying} />
        )}

        {!stepping && !spending && (
          <div className="grid gap-4">
            <TrackerPanel
              traits={saved.traits}
              trackers={trackers}
              onChange={saveTrackers}
              rolling={rolling}
              rollNote={rollNote}
              onRoll={(kind) => void rollTracker(kind)}
            />
            {limitNote("Humanity")}
          </div>
        )}

        {shows("attributes") && (
          <section className="grid gap-4">
            <SectionTitle hint={picking ? "Pick one to roll" : undefined}>Attributes</SectionTitle>
            {limitNote("Attributes")}
            {stepping && (
              <RatingsLeft
                kind="attribute"
                ratings={ratingsLeft(traits, story, "Attributes")}
                canClear={Object.values(traits.attributes).some((dots) => dots > 1)}
                onClear={() => setTraits({ attributes: parseTraits({}).attributes })}
              />
            )}
            <div className="grid gap-x-8 gap-y-4 md:grid-cols-3">
              {GROUPS.map((group) => (
                <div key={group}>
                  <h3 className="font-bold text-ash">{traitName(group)}</h3>
                  {ATTRIBUTES[group].map((key) => (
                    <TraitRow
                      key={key}
                      name={traitName(key)}
                      selected={picking && choice.attribute === key}
                      onPick={
                        picking
                          ? () => setChoice({ ...choice, attribute: choice.attribute === key ? null : key })
                          : undefined
                      }
                    >
                      <Dots
                        label={traitName(key)}
                        value={traits.attributes[key]}
                        min={1}
                        limit={limit(traits.attributes[key], (dots) => ({ attributes: { ...traits.attributes, [key]: dots } }))}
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
        )}

        {shows("skills") && (
          <section className="grid gap-4">
            <SectionTitle hint={picking ? "Pick one to add, or pick it again to leave it out" : undefined}>Skills</SectionTitle>
            {editDots && isNew && (
              <SkillBuildPicker value={story.skillBuild} onChange={(skillBuild) => setStory({ skillBuild })} />
            )}
            {limitNote("Skills")}
            {stepping && (
              <RatingsLeft
                kind="skill"
                ratings={ratingsLeft(traits, story, "Skills")}
                canClear={Object.values(traits.skills).some((skill) => skill.dots > 0)}
                onClear={() => setTraits({ skills: parseTraits({}).skills })}
              />
            )}
            {stepping && story.extraXp > 0 && (
              <p className="text-ash">
                With XP from earlier play, you can write specialties in every skill that has dots. Their XP is not counted here, so agree
                on them with your Storyteller.
              </p>
            )}
            {stepping && story.extraXp === 0 && (
              <SpecialtyPicker
                traits={traits}
                story={story}
                offered={specialties.offered}
                free={specialties.free}
                onPick={(next) => {
                  const old = specialties.free;
                  if (old) setTraits({ skills: { ...traits.skills, [old]: { ...traits.skills[old], specialties: "" } } });
                  setFreeSkill(next);
                }}
              />
            )}
            <div className="grid gap-x-8 gap-y-4 md:grid-cols-3">
              {GROUPS.map((group) => (
                <div key={group}>
                  <h3 className="font-bold text-ash">{traitName(group)}</h3>
                  {SKILLS[group].map((key) => {
                    const skill = traits.skills[key];
                    const withSkill = (change: Partial<typeof skill>) => ({
                      skills: { ...traits.skills, [key]: { ...skill, ...change } },
                    });
                    const setSkill = (change: Partial<typeof skill>) => setTraits(withSkill(change));
                    const needsBuild = limited && story.skillBuild === "";
                    return (
                      <TraitRow
                        key={key}
                        name={traitName(key)}
                        note={editDots ? undefined : skill.specialties}
                        selected={picking && choice.skill === key}
                        onPick={
                          picking ? () => setChoice({ ...choice, skill: choice.skill === key ? null : key, other: null, specialty: false }) : undefined
                        }
                        below={
                          editDots &&
                          skill.dots > 0 &&
                          (!limited || story.extraXp > 0 || specialties.shown.includes(key)) && (
                            <input
                              dir="auto"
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
                          limit={needsBuild ? 0 : limit(skill.dots, (dots) => withSkill({ dots }))}
                          onChange={editDots ? (dots) => setSkill(dots === 0 ? { dots, specialties: "" } : { dots }) : undefined}
                        />
                      </TraitRow>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>
        )}

        {(shows("disciplines") || shows("merits")) && (
          <div className={`grid gap-10 ${stepping ? "" : "md:grid-cols-2"}`}>
            {shows("disciplines") && (
              <section className="grid content-start gap-4">
                <SectionTitle hint={picking && traits.disciplines.length > 0 ? "Pick one to roll with" : undefined}>Disciplines</SectionTitle>
                {limitNote("Disciplines")}
                {traits.disciplines.length === 0 && !editDots && <p className="text-ash">None yet</p>}
                {stepping && (
                  <DisciplinePicker
                    disciplines={traits.disciplines}
                    {...disciplineChoices(traits, story)}
                    limit={(current, change) => limit(current, (dots) => ({ disciplines: change(dots) }))}
                    onChange={(disciplines) => setTraits({ disciplines })}
                  />
                )}
                {!stepping && traits.disciplines.map((discipline, index) => {
                  const changed = (change: Partial<typeof discipline>) => ({
                    disciplines: replaceAt(traits.disciplines, index, { ...discipline, ...change }),
                  });
                  const set = (change: Partial<typeof discipline>) => setTraits(changed(change));
                  return editDots ? (
                    <div key={index} className="grid gap-2 border-l-2 border-line pl-3">
                      <TextInput label="Discipline" options="disciplines" value={discipline.name} onChange={(name) => set({ name })} />
                      <div className="flex items-center justify-between">
                        <Dots
                          label={discipline.name || "Discipline"}
                          value={discipline.dots}
                          limit={limit(discipline.dots, (dots) => changed({ dots }))}
                          onChange={(dots) => set({ dots })}
                        />
                        <RemoveButton
                          name={discipline.name || "discipline"}
                          onClick={() => setTraits({ disciplines: removeAt(traits.disciplines, index) })}
                        />
                      </div>
                      <PowerPicker discipline={discipline} all={traits.disciplines} onChange={(powers) => set({ powers })} />
                    </div>
                  ) : (
                    <TraitRow
                      key={index}
                      name={discipline.name || "Unnamed"}
                      selected={picking && isRolled(choice, "disciplines", index)}
                      onPick={picking ? () => pickOther("disciplines", index) : undefined}
                      below={discipline.powers && <p dir="auto" className="px-2 whitespace-pre-line text-ash">{discipline.powers}</p>}
                    >
                      <Dots label={discipline.name || "Discipline"} value={discipline.dots} />
                    </TraitRow>
                  );
                })}
                <datalist id="disciplines">
                  {DISCIPLINES.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
                {editDots && !stepping && (
                  <button
                    type="button"
                    className={buttonClass}
                    disabled={traits.disciplines.length >= MAX_LIST}
                    onClick={() => {
                      const added = (dots: number) => ({ disciplines: [...traits.disciplines, { name: "", dots, powers: "" }] });
                      setTraits(added(firstDot(added)));
                    }}
                  >
                    Add discipline
                  </button>
                )}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3">
                  <h3 className="text-xl font-bold">Blood Potency</h3>
                  <Dots
                    label="Blood Potency"
                    max={10}
                    value={traits.bloodPotency}
                    limit={limit(traits.bloodPotency, (bloodPotency) => ({ bloodPotency }), 10)}
                    onChange={editDots ? (bloodPotency) => setTraits({ bloodPotency }) : undefined}
                  />
                </div>
                {limitNote("Blood Potency")}
                <BloodEffects potency={traits.bloodPotency} />
              </section>
            )}

            {shows("merits") && (
              <section className="grid content-start gap-4">
                <SectionTitle hint={picking && traits.advantages.length > 0 ? "Pick a merit or background to roll with" : undefined}>
                  Merits, backgrounds and flaws
                </SectionTitle>
                {limitNote("Merits and backgrounds")}
                {limitNote("Flaws")}
                {traits.advantages.length === 0 && !editDots && <p className="text-ash">None yet</p>}
                {traits.advantages.map((advantage, index) => {
                  const changed = (change: Partial<Advantage>) => ({
                    advantages: replaceAt(traits.advantages, index, { ...advantage, ...change }),
                  });
                  return editDots ? (
                    <AdvantageFields
                      // Removing one starts the rest over, because they are told apart by position.
                      key={`${traits.advantages.length} ${index}`}
                      advantage={advantage}
                      clan={story.clan}
                      limit={limit(advantage.dots, (dots) => changed({ dots }))}
                      onChange={(change) => setTraits(changed(change))}
                      onRemove={() => setTraits({ advantages: removeAt(traits.advantages, index) })}
                    />
                  ) : (
                    <TraitRow
                      key={index}
                      name={advantage.name || "Unnamed"}
                      note={[
                        traitName(advantage.kind),
                        advantage.dice !== 0 && `${diceText(advantage.dice)} ${Math.abs(advantage.dice) === 1 ? "die" : "dice"}`,
                        advantage.dice !== 0 && advantage.when && isolate(advantage.when),
                      ]
                        .filter(Boolean)
                        .join(", ")}
                      selected={picking && isRolled(choice, "advantages", index)}
                      onPick={picking && advantage.kind !== "flaw" ? () => pickOther("advantages", index) : undefined}
                    >
                      <Dots label={advantage.name || "Advantage"} value={advantage.dots} />
                    </TraitRow>
                  );
                })}
                {editDots && (
                  <div className="flex flex-wrap gap-2">
                    {(["merit", "background", "flaw"] as const).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        className={buttonClass}
                        disabled={traits.advantages.length >= MAX_LIST}
                        onClick={() => {
                          const added = (dots: number): Partial<Traits> => ({
                            advantages: [...traits.advantages, { name: "", kind, dots, dice: 0, when: "" }],
                          });
                          setTraits(added(firstDot(added)));
                        }}
                      >
                        Add {kind}
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {shows("story") && (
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
                    <p dir="auto" className="text-lg break-words whitespace-pre-line">{(key === "age" && story.age ? AGES[story.age].label : story[key]) || "–"}</p>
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
                  <bdi>{pair.conviction || "–"}</bdi> <span className="text-ash">Touchstone: <bdi>{pair.touchstone || "–"}</bdi></span>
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
        )}
        {stepping && (
          <StepButtons
            current={step}
            saving={saving}
            onPick={(next) => void goToStep(next)}
            onFinish={() => void finishEditing()}
          />
        )}
      </div>

      {spending && (
        <XpPanel
          character={{ id: character.id, name: saved.name }}
          traits={saved.traits}
          story={saved.story}
          xp={xp}
          storyteller={storyteller}
          waits={spendsWait && !storyteller}
          item={buying}
          saving={saving}
          error={error}
          onItem={setBuying}
          onSpend={(item, cost) => void changeXp(() => spendXpAction(character.id, item, cost))}
          onSettle={(entry, accept) => void changeXp(() => settleXpAction(character.id, entry, accept))}
          onUndo={(entry) => void changeXp(() => undoXpAction(character.id, entry))}
        />
      )}
      {/* Stays while spending XP, so the last roll is still there afterwards. */}
      {canRoll && (
        <div className={spending ? "hidden" : "contents"}>
          <SheetRoller
            characterId={character.id}
            tableId={character.tableId}
            traits={saved.traits}
            trackers={trackers}
            choice={choice}
            onChoice={setChoice}
            initialRoll={initialRoll}
            userId={userId}
            disabled={editing}
            practice={!approved}
            // Hunger must be saved before the server reads it for the roll.
            settled={async () => !approved || waiting.current === 0 || queue.current}
            onStep={(result) => {
              savedTrackers.current = result.trackers;
              setTrackers(result.trackers);
            }}
          />
        </div>
      )}
    </div>
  );
}

/** What Blood Potency does, for the rules that the app leaves to the table too. */
function BloodEffects({ potency }: { potency: number }) {
  const { surge, mend, bonus, reroll, bane, feeding } = bloodValues(potency);
  const feedingText = [
    feeding.bagged !== "full" && `Animal and bagged blood ${feeding.bagged === "half" ? "counts for half" : "does nothing"}.`,
    feeding.less > 0 && `Each human takes away ${feeding.less} less Hunger.`,
    feeding.killBelow > 0 && `Hunger goes below ${feeding.killBelow} only with a kill.`,
  ].filter(Boolean);
  const rows = [
    ["Blood Surge", surge === 0 ? "No extra dice" : `+${surge} ${surge === 1 ? "die" : "dice"}`],
    ["Mending", `${mend} superficial damage per Rouse check`],
    ["Discipline rolls", bonus === 0 ? "No extra dice" : `+${bonus} ${bonus === 1 ? "die" : "dice"}, added for you`],
    ["Rouse re-roll", reroll === 0 ? "None" : `Powers of level ${reroll === 1 ? "1" : `1 to ${reroll}`}`],
    ["Bane severity", String(bane)],
    ["Feeding", feedingText.join(" ") || "No penalty"],
  ];
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-ash">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ModeSwitch({ mode, left, onChange }: { mode: SheetMode; left: number; onChange: (mode: SheetMode) => void }) {
  return (
    <div role="group" aria-label="Sheet mode" className="grid max-w-md grid-cols-2 border-2 border-bone">
      {(["play", "xp"] as const).map((entry) => (
        <button
          key={entry}
          type="button"
          aria-pressed={mode === entry}
          onClick={() => onChange(entry)}
          className={`min-h-12 cursor-pointer px-3 text-lg font-bold ${mode === entry ? "bg-bone text-night" : "hover:bg-panel"}`}
        >
          {entry === "play" ? "Play" : `Spend XP (${left})`}
        </button>
      ))}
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


function rollText(kind: TrackerRollKind, faces: number[], before: Trackers, after: Trackers): string {
  const dice = faces.join(", ");
  if (kind === "heal") {
    const hunger = faces.every((face) => face <= 5) ? `Hunger goes up to ${after.hunger}` : "Hunger stays the same";
    return `Rouse check: ${dice}. ${hunger}. Healed ${before.health.superficial - after.health.superficial} superficial.`;
  }
  const humanity = faces.some((face) => face >= 6) ? "Humanity stays at" : "Humanity drops to";
  return `Remorse: ${dice}. ${humanity} ${after.humanity}. The stains are gone.`;
}

const replaceAt = <T,>(items: readonly T[], index: number, item: T) => items.map((old, i) => (i === index ? item : old));
const removeAt = <T,>(items: readonly T[], index: number) => items.filter((_, i) => i !== index);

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
          dir="auto"
          className={`${inputClass} min-h-24 py-2`}
          maxLength={600}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input dir="auto" className={inputClass} list={options} maxLength={120} value={value} onChange={(event) => onChange(event.target.value)} />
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
