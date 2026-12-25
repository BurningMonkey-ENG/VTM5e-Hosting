import { DISCIPLINES, readOrigin, type DisciplineName } from "./origins";
import type { Story, Traits } from "./sheet";

export interface DisciplineChoice {
  name: DisciplineName;
  /** Where it comes from: the clan, the predator type or both. */
  from: string;
  /** Its place in traits.disciplines, or -1 while the character does not have it. */
  index: number;
}

/**
 * The Disciplines that a new character is offered: the clan's, then the predator type's (docs/character-rules.md).
 * `others` are the places of the ones on the sheet that come from neither, such as after a change of clan.
 */
export function disciplineChoices(traits: Traits, story: Story): { offered: DisciplineChoice[]; others: number[] } {
  const { clanDisciplines, predatorDisciplines } = readOrigin(story);
  const names = traits.disciplines.map((entry) => entry.name.trim().toLowerCase());
  const offered = [
    ...clanDisciplines,
    ...DISCIPLINES.filter((name) => predatorDisciplines.includes(name) && !clanDisciplines.includes(name)),
  ].map((name) => ({
    name,
    from: [clanDisciplines.includes(name) && story.clan, predatorDisciplines.includes(name) && story.predatorType]
      .filter(Boolean)
      .join(" and "),
    index: names.indexOf(name.toLowerCase()),
  }));
  const others = [...names.keys()].filter((index) => !offered.some((choice) => choice.index === index));
  return { offered, others };
}
