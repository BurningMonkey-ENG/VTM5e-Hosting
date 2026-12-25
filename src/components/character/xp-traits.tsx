"use client";

import { useState, type ReactNode } from "react";

import { advantageGroups, readAdvantage, type AdvantageOption } from "@/character/advantage-list";
import { ALL_SKILLS, ATTRIBUTES, GROUPS, MAX_LIST, SKILLS, traitName, type Advantage, type Story, type Traits } from "@/character/sheet";
import {
  MAX_XP_TEXT,
  newDisciplines,
  nextDot,
  RITUAL_NAMES,
  ritualName,
  sameTrait,
  xpPrice,
  type Xp,
  type XpItem,
} from "@/character/xp";
import { buttonClass, inputClass } from "@/components/ui/forms";
import { Dots } from "./dots";
import { SectionTitle, TraitRow } from "./trait-row";

/** The sheet with the price of each next dot. Picking one puts it in the panel, where it is paid. */
export function XpTraits(props: {
  traits: Traits;
  story: Story;
  xp: Xp;
  picked: XpItem | null;
  onPick: (item: XpItem | null) => void;
}) {
  const { traits, story, xp, picked, onPick } = props;
  const waiting = xp.log.flatMap((entry) => (entry.status === "pending" && entry.item ? [entry.item] : []));

  const row = (key: string, name: string, value: number, item: XpItem | null, max = 5) => {
    const waits = item !== null && waiting.some((entry) => sameTrait(entry, item));
    const price = item && xpPrice(item, story);
    const selected = item !== null && picked !== null && sameTrait(picked, item) && picked.from === item.from;
    const note = waits
      ? "Waits for the Storyteller"
      : price === null
        ? "Can't be raised with XP"
        : price > xp.left
          ? `${price} XP, ${price - xp.left} more needed`
          : `${price} XP`;
    return (
      <TraitRow
        key={key}
        name={name}
        note={note}
        selected={selected}
        disabled={item === null || waits || price === null || price > xp.left}
        onPick={() => onPick(selected ? null : item)}
      >
        <Dots label={name} value={value} max={max} preview={selected ? picked.to : 0} />
      </TraitRow>
    );
  };

  return (
    <div className="grid gap-10">
      <section className="grid gap-4">
        <SectionTitle hint="Pick a trait to raise by 1 dot">Attributes</SectionTitle>
        <Columns>
          {(group) =>
            ATTRIBUTES[group].map((key) =>
              row(key, traitName(key), traits.attributes[key], nextDot("attribute", key, traits.attributes[key], story)),
            )
          }
        </Columns>
      </section>
      <section className="grid gap-4">
        <SectionTitle>Skills</SectionTitle>
        <Columns>
          {(group) =>
            SKILLS[group].map((key) => row(key, traitName(key), traits.skills[key].dots, nextDot("skill", key, traits.skills[key].dots, story)))
          }
        </Columns>
        <AddSpecialty traits={traits} left={xp.left} onPick={onPick} />
      </section>
      <div className="grid gap-10 md:grid-cols-2">
        <section className="grid content-start gap-4">
          <SectionTitle>Disciplines</SectionTitle>
          <div>
            {traits.disciplines.map(({ name, dots }, index) =>
              row(String(index), name || "Unnamed", dots, nextDot("discipline", name, dots, story)),
            )}
            {row("potency", "Blood Potency", traits.bloodPotency, nextDot("bloodPotency", "", traits.bloodPotency, story), 10)}
          </div>
          <AddDiscipline traits={traits} story={story} left={xp.left} onPick={onPick} />
          <AddRitual traits={traits} left={xp.left} onPick={onPick} />
        </section>
        <section className="grid content-start gap-4">
          <SectionTitle>Merits and backgrounds</SectionTitle>
          <div>
            {traits.advantages.map(
              (advantage, index) =>
                advantage.kind !== "flaw" &&
                row(String(index), advantage.name || "Unnamed", advantage.dots, nextRating(advantage, story.clan)),
            )}
          </div>
          <AddAdvantage traits={traits} story={story} left={xp.left} onPick={onPick} />
        </section>
      </div>
    </div>
  );
}

/** Listed merits stop at their own highest rating, and some skip ratings below their lowest. */
function nextRating({ kind, name, dots }: Advantage, clan: string): XpItem | null {
  if (kind === "flaw" || name.trim() === "") return null;
  const option = readAdvantage(kind, clan, name)?.option;
  if (dots >= (option?.max ?? 5)) return null;
  return { kind, key: name, from: dots, to: Math.max(dots + 1, option?.min ?? 1), text: "" };
}

function Columns({ children }: { children: (group: (typeof GROUPS)[number]) => ReactNode }) {
  return (
    <div className="grid gap-x-8 gap-y-4 md:grid-cols-3">
      {GROUPS.map((group) => (
        <div key={group}>
          <h3 className="font-bold text-ash">{traitName(group)}</h3>
          {children(group)}
        </div>
      ))}
    </div>
  );
}

type AddProps = { left: number; onPick: (item: XpItem) => void };

/** Something the sheet does not have yet. The button only picks it, like a row above. */
function AddForm(props: { title: string; item: XpItem | null; price: number; left: number; onPick: (item: XpItem) => void; children: ReactNode }) {
  const { title, item, price, left, onPick, children } = props;
  return (
    <div role="group" aria-label={title} className="grid content-start gap-2 border-2 border-line p-3">
      <h3 className="font-bold">{title}</h3>
      {children}
      <button
        type="button"
        className={`${buttonClass} justify-self-start`}
        disabled={!item || price > left}
        onClick={() => item && onPick(item)}
      >
        {price > left ? `${price} XP, ${price - left} more needed` : `Pick for ${price} XP`}
      </button>
    </div>
  );
}

function AddSpecialty({ traits, left, onPick }: AddProps & { traits: Traits }) {
  const [skill, setSkill] = useState("");
  const [text, setText] = useState("");
  const item: XpItem | null = skill && text.trim() ? { kind: "specialty", key: skill, from: 0, to: 0, text: text.trim() } : null;
  return (
    <AddForm title="New specialty" item={item} price={3} left={left} onPick={onPick}>
      <div className="grid gap-2 sm:grid-cols-2">
        <select aria-label="Skill of the specialty" className={inputClass} value={skill} onChange={(event) => setSkill(event.target.value)}>
          <option value="">Pick a skill with dots</option>
          {ALL_SKILLS.filter((key) => traits.skills[key].dots > 0).map((key) => (
            <option key={key} value={key}>
              {traitName(key)}
            </option>
          ))}
        </select>
        <input
          aria-label="Specialty"
          dir="auto"
          placeholder="Specialty"
          className={inputClass}
          maxLength={60}
          value={text}
          onChange={(event) => setText(event.target.value.replaceAll(",", ""))}
        />
      </div>
    </AddForm>
  );
}

function AddDiscipline({ traits, story, left, onPick }: AddProps & { traits: Traits; story: Story }) {
  const [picked, setPicked] = useState("");
  const names = newDisciplines(traits, story);
  if (names.length === 0 || traits.disciplines.length >= MAX_LIST) return null;
  const name = names.includes(picked) ? picked : "";
  const toItem = (key: string): XpItem => ({ kind: "discipline", key, from: 0, to: 1, text: "" });
  return (
    <AddForm title="New Discipline" item={name ? toItem(name) : null} price={xpPrice(toItem(name || names[0]!), story)} left={left} onPick={onPick}>
      <select aria-label="New Discipline" className={inputClass} value={name} onChange={(event) => setPicked(event.target.value)}>
        <option value="">Pick one</option>
        {names.map((entry) => (
          <option key={entry} value={entry}>
            {entry} ({xpPrice(toItem(entry), story)} XP)
          </option>
        ))}
      </select>
    </AddForm>
  );
}

function AddRitual({ traits, left, onPick }: AddProps & { traits: Traits }) {
  const known = traits.disciplines.filter(
    ({ name, dots }) => dots > 0 && Object.keys(RITUAL_NAMES).some((entry) => entry.toLowerCase() === name.trim().toLowerCase()),
  );
  const [picked, setPicked] = useState(0);
  const [wanted, setLevel] = useState(1);
  const [text, setText] = useState("");
  const discipline = known[picked] ?? known[0];
  if (!discipline) return null;
  const level = Math.min(wanted, discipline.dots);
  const word = ritualName(discipline.name);
  const item: XpItem | null = text.trim() ? { kind: "ritual", key: discipline.name.trim(), from: 0, to: level, text: text.trim() } : null;
  return (
    <AddForm title={`New ${word}`} item={item} price={3 * level} left={left} onPick={onPick}>
      {known.length > 1 && (
        <select aria-label="Discipline" className={inputClass} value={picked} onChange={(event) => setPicked(Number(event.target.value))}>
          {known.map(({ name }, index) => (
            <option key={index} value={index}>
              {name}
            </option>
          ))}
        </select>
      )}
      <input
        aria-label={`Name of the ${word}`}
        dir="auto"
        placeholder="Name"
        className={inputClass}
        maxLength={MAX_XP_TEXT}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <select aria-label="Level" className={inputClass} value={level} onChange={(event) => setLevel(Number(event.target.value))}>
        {Array.from({ length: discipline.dots }, (_, index) => (
          <option key={index} value={index + 1}>
            Level {index + 1} ({3 * (index + 1)} XP)
          </option>
        ))}
      </select>
    </AddForm>
  );
}

const OWN = "own";
const ANY: AdvantageOption = { name: "", min: 1, max: 5 };

function AddAdvantage({ traits, story, left, onPick }: AddProps & { traits: Traits; story: Story }) {
  const [kind, setKind] = useState<"merit" | "background">("merit");
  const [picked, setPicked] = useState("");
  const [typed, setTyped] = useState("");
  const [wanted, setDots] = useState(1);
  if (traits.advantages.length >= MAX_LIST) return null;
  const groups = advantageGroups(kind, story.clan);
  const option = groups.flatMap((group) => group.options).find((entry) => entry.name === picked) ?? ANY;
  const dots = Math.min(option.max, Math.max(option.min, wanted));
  const name = picked === OWN ? typed.trim() : option.name;
  return (
    <AddForm
      title="New merit or background"
      item={name ? { kind, key: name, from: 0, to: dots, text: "" } : null}
      price={3 * dots}
      left={left}
      onPick={onPick}
    >
      <select
        aria-label="Merit or background"
        className={inputClass}
        value={kind}
        onChange={(event) => {
          setKind(event.target.value === "background" ? "background" : "merit");
          setPicked("");
        }}
      >
        <option value="merit">Merit</option>
        <option value="background">Background</option>
      </select>
      <select aria-label="Which one" className={inputClass} value={picked} onChange={(event) => setPicked(event.target.value)}>
        <option value="">Pick one</option>
        <option value={OWN}>Homebrew or not listed</option>
        {groups.map((group) => (
          <optgroup key={group.name} label={group.name}>
            {group.options.map((entry) => (
              <option key={entry.name} value={entry.name}>
                {entry.name} ({entry.min === entry.max ? entry.min : `${entry.min}–${entry.max}`})
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {picked === OWN && (
        <input
          aria-label="Name"
          dir="auto"
          placeholder="Name"
          className={inputClass}
          maxLength={MAX_XP_TEXT}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
      )}
      {option.min < option.max && (
        <select aria-label="Dots" className={inputClass} value={dots} onChange={(event) => setDots(Number(event.target.value))}>
          {Array.from({ length: option.max - option.min + 1 }, (_, index) => option.min + index).map((rating) => (
            <option key={rating} value={rating}>
              {rating} {rating === 1 ? "dot" : "dots"} ({3 * rating} XP)
            </option>
          ))}
        </select>
      )}
    </AddForm>
  );
}
