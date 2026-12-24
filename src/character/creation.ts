import type { Traits } from "./sheet";

/**
 * Creation limits from docs/character-rules.md, shown on the sheet while a character is built.
 * The database enforces the same limits (private.within_creation_limits). Change both together.
 */

/** The most traits allowed at 1 dot or more, 2 dots or more, and so on up to 5. */
type Caps = readonly [number, number, number, number, number];

const ATTRIBUTE_CAPS: Caps = [9, 8, 4, 1, 0];
export const SKILL_SPREADS: readonly { name: string; rule: string; caps: Caps }[] = [
  { name: "Jack of all trades", rule: "one at 3, eight at 2, ten at 1", caps: [19, 9, 1, 0, 0] },
  { name: "Balanced", rule: "three at 3, five at 2, seven at 1", caps: [15, 8, 3, 0, 0] },
  { name: "Specialist", rule: "one at 4, three at 3, three at 2, three at 1", caps: [10, 7, 4, 1, 0] },
];
const DISCIPLINE_DOTS = 4;
const DISCIPLINE_MAX = 3;
const ADVANTAGE_DOTS = 7;
const PREDATOR_ADVANTAGE_DOTS = 3;
const FLAW_DOTS = 2;
const BLOOD_POTENCY = 1;

export interface CreationCheck {
  area: string;
  rule: string;
  status: string;
  /** Over the limit, so the character cannot be handed in. */
  over: boolean;
}

export function checkCreation(traits: Traits): CreationCheck[] {
  const attributes = Object.values(traits.attributes);
  const skills = Object.values(traits.skills).map((skill) => skill.dots);
  const disciplines = traits.disciplines.map((discipline) => discipline.dots);
  const flaws = sum(traits.advantages.filter((entry) => entry.kind === "flaw").map((entry) => entry.dots));
  const advantages = sum(traits.advantages.filter((entry) => entry.kind !== "flaw").map((entry) => entry.dots));
  const spreads = SKILL_SPREADS.filter((spread) => fits(skills, spread.caps));
  const highDiscipline = traits.disciplines.find((discipline) => discipline.dots > DISCIPLINE_MAX);
  const extra = advantages - ADVANTAGE_DOTS;

  return [
    {
      area: "Attributes",
      rule: "One at 4, three at 3, four at 2, one at 1",
      ...(fits(attributes, ATTRIBUTE_CAPS)
        ? ok(left(sum(ATTRIBUTE_CAPS) - sum(attributes)))
        : over(excess(attributes, ATTRIBUTE_CAPS))),
    },
    {
      area: "Skills",
      rule: SKILL_SPREADS.map((spread) => `${spread.name}: ${spread.rule}`).join(". "),
      ...(spreads.length > 0
        ? ok(spreads.map((spread) => `${spread.name}: ${left(sum(spread.caps) - sum(skills))}`).join(", "))
        : over("Fits none of the three spreads")),
    },
    {
      area: "Disciplines",
      rule: "2 dots in one and 1 in another, or 1 dot in three. Your predator type adds 1 dot",
      ...(highDiscipline
        ? over(`${highDiscipline.name || "A Discipline"} is above ${DISCIPLINE_MAX}`)
        : budget(sum(disciplines), DISCIPLINE_DOTS)),
    },
    {
      area: "Merits and backgrounds",
      rule: `${ADVANTAGE_DOTS} dots, homebrew merits included. Your predator type can add up to ${PREDATOR_ADVANTAGE_DOTS}`,
      ...(extra > 0 && extra <= PREDATOR_ADVANTAGE_DOTS
        ? ok(`${advantages} dots, so ${extra} must come from your predator type`)
        : budget(advantages, extra > 0 ? ADVANTAGE_DOTS + PREDATOR_ADVANTAGE_DOTS : ADVANTAGE_DOTS)),
    },
    {
      area: "Flaws",
      rule: `${FLAW_DOTS} dots, plus any from your predator type`,
      ...ok(flaws < FLAW_DOTS ? left(FLAW_DOTS - flaws) : count(flaws)),
    },
    {
      area: "Blood Potency",
      rule: `${BLOOD_POTENCY}, or 0 for a thin-blood. Your Storyteller can raise it for an older vampire`,
      ...(traits.bloodPotency > BLOOD_POTENCY
        ? over(`${traits.bloodPotency}, limit ${BLOOD_POTENCY}`)
        : ok(String(traits.bloodPotency))),
    },
  ];
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const atLeast = (dots: readonly number[], level: number) => dots.filter((value) => value >= level).length;
const fits = (dots: readonly number[], caps: Caps) => caps.every((cap, index) => atLeast(dots, index + 1) <= cap);
const count = (dots: number) => `${dots} ${dots === 1 ? "dot" : "dots"}`;
const left = (dots: number) => (dots === 0 ? "Complete" : `${count(dots)} left`);
const ok = (status: string) => ({ status, over: false });
const over = (status: string) => ({ status, over: true });
const budget = (used: number, limit: number) =>
  used > limit ? over(`${count(used)}, limit ${limit}`) : ok(left(limit - used));

/** Names the highest level with too many traits, such as "3 at 4 or higher, limit 1". */
function excess(dots: readonly number[], caps: Caps): string {
  const level = caps.findLastIndex((cap, index) => atLeast(dots, index + 1) > cap) + 1;
  const limit = caps[level - 1];
  return level === 5 ? "None can start at 5" : `${atLeast(dots, level)} at ${level} or higher, limit ${limit}`;
}
