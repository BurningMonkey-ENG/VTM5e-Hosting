import { readOrigin, type Origin } from "./origins";
import type { SkillBuild, Story, Traits } from "./sheet";

/**
 * Creation limits from docs/character-rules.md. Free dots come first, and starting XP pays for the rest.
 * The database enforces the same sums (private.creation_xp). Change both together.
 */

const ATTRIBUTES = [4, 3, 3, 3, 2, 2, 2, 2, 1];
export const SKILL_SPREADS: readonly { build: SkillBuild; name: string; rule: string; dots: readonly number[] }[] = [
  { build: "jack", name: "Jack of all trades", rule: "one at 3, eight at 2, ten at 1", dots: spread([3, 1], [2, 8], [1, 10]) },
  { build: "balanced", name: "Balanced", rule: "three at 3, five at 2, seven at 1", dots: spread([3, 3], [2, 5], [1, 7]) },
  { build: "specialist", name: "Specialist", rule: "one at 4, three at 3, three at 2, three at 1", dots: spread([4, 1], [3, 3], [2, 3], [1, 3]) },
];
const PRICE = { attribute: 5, skill: 3, advantage: 3, bloodPotency: 10 };

export type CreationArea =
  | "Experience"
  | "Attributes"
  | "Skills"
  | "Disciplines"
  | "Blood Potency"
  | "Merits and backgrounds"
  | "Flaws"
  | "Humanity";
export interface CreationCheck {
  area: CreationArea;
  rule: string;
  status: string;
  over: boolean;
}
export interface Creation {
  checks: CreationCheck[];
  xp: { start: number; spent: number };
  /** True when the character cannot be handed in. */
  over: boolean;
}

export function checkCreation(traits: Traits, story: Story): Creation {
  const origin = readOrigin(story);
  const attributes = Object.values(traits.attributes);
  const skills = Object.values(traits.skills).map((skill) => skill.dots);
  const advantages = sum(traits.advantages.filter((entry) => entry.kind !== "flaw").map((entry) => entry.dots));
  const flaws = sum(traits.advantages.filter((entry) => entry.kind === "flaw").map((entry) => entry.dots));
  const disciplines = sum(traits.disciplines.map((discipline) => discipline.dots));

  // Without a chosen build, the one that fits the skills best counts.
  const builds = SKILL_SPREADS.filter((entry) => story.skillBuild === "" || entry.build === story.skillBuild);
  const spreads = builds.map((entry) => ({
    ...entry,
    cost: upgradeCost(skills, entry.dots, PRICE.skill),
    left: sum(entry.dots) - sum(skills),
  }));
  const skillCost = Math.min(...spreads.map((entry) => entry.cost));
  const cost = {
    attributes: upgradeCost(attributes, ATTRIBUTES, PRICE.attribute),
    skills: skillCost,
    disciplines: disciplineCost(traits, origin),
    advantages: Math.max(0, advantages - origin.advantages) * PRICE.advantage,
    bloodPotency: upgradeCost([traits.bloodPotency], [origin.bloodPotency], PRICE.bloodPotency),
  };
  const spent = sum(Object.values(cost));
  const tooMuch = spent > origin.xp;
  const names = traits.disciplines.map((discipline) => plainName(discipline.name)).filter(Boolean);
  const repeated = names.find((name, index) => names.indexOf(name) !== index);
  const noClan = origin.clanDisciplines.length === 0 && disciplines > 0;
  const tooPotent = story.predatorType === "Farmer" && traits.bloodPotency >= 3;
  const paid = (price: number, free: string) =>
    price > 0 ? { status: `${price} XP on top of the free dots`, over: tooMuch } : { status: free, over: false };

  const checks: CreationCheck[] = [
    {
      area: "Experience",
      rule: "Childer start with 0 XP, neonates with 15 and ancillae with 35. XP from earlier play adds to that. You can save it for later",
      status: origin.problem ?? `${spent} of ${origin.xp} XP spent${spent < origin.xp ? `, ${origin.xp - spent} saved` : ""}`,
      over: tooMuch || origin.problem !== null,
    },
    {
      area: "Attributes",
      rule: "One at 4, three at 3, four at 2, one at 1. Raising one costs 5 XP × the new level",
      ...paid(cost.attributes, left(sum(ATTRIBUTES) - sum(attributes))),
    },
    {
      area: "Skills",
      rule: "Raising one past your build costs 3 XP × the new level",
      ...paid(
        cost.skills,
        story.skillBuild === "" ? "No build picked" : left(Math.min(...spreads.filter((entry) => entry.cost === 0).map((entry) => entry.left))),
      ),
    },
    {
      area: "Disciplines",
      rule: disciplineRule(story, origin),
      ...(noClan
        ? { status: "Pick a clan first", over: true }
        : repeated !== undefined
          ? { status: "The same Discipline is listed twice", over: true }
          : paid(cost.disciplines, count(disciplines))),
    },
    {
      area: "Merits and backgrounds",
      rule: `${origin.advantages} dots, with homebrew merits and predator type included. More cost 3 XP each`,
      ...paid(cost.advantages, left(origin.advantages - advantages)),
    },
    {
      area: "Flaws",
      rule: `${origin.flaws} dots, with predator type included`,
      status: flaws < origin.flaws ? left(origin.flaws - flaws) : count(flaws),
      over: false,
    },
    {
      area: "Blood Potency",
      rule: `Starts at ${origin.bloodPotency}. Raising it costs 10 XP × the new level`,
      ...(tooPotent
        ? { status: "Farmers stay below Blood Potency 3", over: true }
        : paid(cost.bloodPotency, String(traits.bloodPotency))),
    },
    { area: "Humanity", rule: "Set by age and predator type", status: `Starts at ${origin.humanity}`, over: false },
  ];
  return { checks, xp: { start: origin.xp, spent }, over: checks.some((check) => check.over) };
}

/** Starting XP and XP from earlier play that is not spent yet, or 0. */
export function savedXp(traits: Traits, story: Story): number {
  const { xp } = checkCreation(traits, story);
  return Math.max(0, xp.start - xp.spent);
}

/**
 * How far a player can raise one trait: up to what the free dots and starting XP pay for.
 * `change` gives the sheet with that trait at a rating. The current rating is always allowed.
 */
export function highestDots(
  traits: Traits,
  story: Story,
  current: number,
  max: number,
  change: (dots: number) => Traits,
): number {
  const problems = (creation: Creation) => creation.checks.filter((check) => check.over).length;
  const now = checkCreation(traits, story);
  // A sheet that is already over somewhere can still take free dots elsewhere.
  const budget = Math.max(now.xp.start, now.xp.spent);
  for (let dots = max; dots > current; dots--) {
    const next = checkCreation(change(dots), story);
    if (next.xp.spent <= budget && problems(next) <= problems(now)) return dots;
  }
  return current;
}

/** How many free ratings of each level are still open, highest level first. Empty while no skill build is picked. */
export function ratingsLeft(traits: Traits, story: Story, area: "Attributes" | "Skills"): { level: number; left: number }[] {
  if (area === "Attributes") {
    // Every attribute starts at 1, so 1 means that it is not placed yet.
    const placed = (dots: readonly number[]) => dots.filter((value) => value > 1);
    return openRatings(placed(Object.values(traits.attributes)), placed(ATTRIBUTES));
  }
  const build = SKILL_SPREADS.find((entry) => entry.build === story.skillBuild);
  return build ? openRatings(Object.values(traits.skills).map((skill) => skill.dots), build.dots) : [];
}

function openRatings(dots: readonly number[], free: readonly number[]) {
  const levels = [...new Set(free)].sort((a, b) => a - b).map((level) => ({
    level,
    left: free.filter((rating) => rating === level).length,
  }));
  // A trait takes a rating of its own level, or else the next higher one that is open.
  let extra = 0;
  for (const [index, entry] of levels.entries()) {
    const above = levels[index + 1]?.level ?? Infinity;
    const wanting = extra + dots.filter((value) => value >= entry.level && value < above).length;
    const taken = Math.min(wanting, entry.left);
    entry.left -= taken;
    extra = wanting - taken;
  }
  // Traits raised with XP started from a lower rating.
  for (const entry of levels.reverse()) {
    const taken = Math.min(extra, entry.left);
    entry.left -= taken;
    extra -= taken;
  }
  return levels;
}

/** The cheapest way to reach `dots` from the free `spread`: the highest trait takes the highest free rating. */
function upgradeCost(dots: readonly number[], free: readonly number[], price: number): number {
  const sorted = [...dots].sort((a, b) => b - a);
  return sum(sorted.map((value, index) => Math.max(0, levelsCost(value) - levelsCost(free[index] ?? 0)) * price));
}

/** Tries every place for the free clan dots and the predator type's dot, and returns the lowest price. */
function disciplineCost(traits: Traits, origin: Origin): number {
  const isIn = (list: readonly string[], name: string) =>
    list.some((entry) => plainName(entry) === plainName(name));
  const entries = traits.disciplines
    .map(({ name, dots }) => ({
      dots,
      inClan: isIn(origin.clanDisciplines, name),
      predator: isIn(origin.predatorDisciplines, name),
    }))
    .sort((a, b) => b.dots - a.dots);
  const targets = [null, ...entries.filter((entry) => entry.predator)];

  const costs = origin.disciplineSpreads.flatMap((spread) =>
    targets.flatMap((target) =>
      // Without `target`, the highest rating takes the most free dots. `target` can take any share.
      [0, 1, 2, 3].map((share) => {
        const shares = target?.inClan ? spread.filter((_, index) => index !== share) : [...spread];
        return sum(
          entries.map((entry) => {
            const { dots, inClan } = entry;
            const clanDots = !inClan ? 0 : ((entry === target ? spread[share] : shares.shift()) ?? 0);
            const free = Math.min(dots, clanDots + (entry === target ? 1 : 0));
            return (levelsCost(dots) - levelsCost(free)) * (inClan ? origin.prices.clan : origin.prices.other);
          }),
        );
      }),
    ),
  );
  return Math.min(...costs);
}

function disciplineRule(story: Story, origin: Origin): string {
  const names = (list: readonly string[]) => list.join(", ");
  const clan =
    story.clan === "Thin-blood"
      ? "1 dot of Thin-Blood Alchemy, with its merit"
      : `2 dots in one clan Discipline and 1 in another, or 1 dot in three${
          story.clan === "Caitiff" || origin.clanDisciplines.length === 0 ? "" : ` (${names(origin.clanDisciplines)})`
        }`;
  const predator =
    origin.predatorDisciplines.length > 0 ? `. ${story.predatorType} adds 1 dot in one of ${names(origin.predatorDisciplines)}` : "";
  const prices = story.clan === "Caitiff" ? "6 XP × the new level" : "5 XP × the new level, or 7 out of clan";
  return `${clan}${predator}. Raising one costs ${prices}`;
}

const plainName = (name: string) => name.trim().toLowerCase();
/** 1 + 2 + … up to `level`. Times the price, it is the XP to buy a trait from nothing. */
const levelsCost = (level: number) => (level * (level + 1)) / 2;
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const count = (dots: number) => `${dots} ${dots === 1 ? "dot" : "dots"}`;
const left = (dots: number) => (dots <= 0 ? "Complete" : `${count(dots)} left`);
function spread(...parts: [dots: number, times: number][]): number[] {
  return parts.flatMap(([dots, times]) => Array<number>(times).fill(dots));
}
