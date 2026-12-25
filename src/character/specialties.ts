import { PREDATOR_TYPES } from "./origins";
import { ALL_SKILLS, traitName, type Skill, type Story, type Traits } from "./sheet";

/** Skills that give a specialty with their first dot. */
export const SPECIALTY_SKILLS: readonly Skill[] = ["academics", "craft", "performance", "science"];

export const predatorSpecialties = (story: Pick<Story, "predatorType">): readonly Skill[] =>
  Object.hasOwn(PREDATOR_TYPES, story.predatorType) ? PREDATOR_TYPES[story.predatorType]!.specialties : [];

/** "Occult or Medicine". */
export const skillNames = (skills: readonly Skill[], last: "and" | "or") =>
  skills.map(traitName).join(", ").replace(/, ([^,]*)$/, ` ${last} $1`);

/**
 * Where a new character can write a specialty (docs/character-rules.md).
 * `offered` are the skills that give one. `free` is the skill that holds the free pick, if there is one yet.
 * `shown` also has every skill that already holds a specialty, so nothing gets lost.
 */
export function specialtyPlaces(
  traits: Traits,
  story: Pick<Story, "predatorType">,
  picked: Skill | null,
): { offered: Skill[]; free: Skill | null; shown: Skill[] } {
  const known = ALL_SKILLS.filter((skill) => traits.skills[skill].dots > 0);
  const filled = known.filter((skill) => traits.skills[skill].specialties.trim() !== "");
  const fromPredator = predatorSpecialties(story).filter((skill) => !SPECIALTY_SKILLS.includes(skill));
  // The predator type gives one specialty, so its other skills close once one is written.
  const used = fromPredator.find((skill) => filled.includes(skill) && skill !== picked);
  const offered = known.filter(
    (skill) => SPECIALTY_SKILLS.includes(skill) || (used ? skill === used : fromPredator.includes(skill) && skill !== picked),
  );
  const free = [picked, ...filled].find((skill) => skill !== null && known.includes(skill) && !offered.includes(skill)) ?? null;
  return { offered, free, shown: known.filter((skill) => offered.includes(skill) || filled.includes(skill) || skill === free) };
}
