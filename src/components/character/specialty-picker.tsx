import { inputClass } from "@/components/ui/forms";
import { ALL_SKILLS, traitName, type Skill, type Story, type Traits } from "@/character/sheet";
import { predatorSpecialties, skillNames, SPECIALTY_SKILLS } from "@/character/specialties";

/** Explains which skills give a specialty, and lets the player pick a skill for the free one. */
export function SpecialtyPicker(props: {
  traits: Traits;
  story: Story;
  offered: readonly Skill[];
  free: Skill | null;
  onPick: (skill: Skill | null) => void;
}) {
  const { traits, story, offered, free, onPick } = props;
  const predator = predatorSpecialties(story);
  return (
    <div className="grid gap-2 border-2 border-line px-3 py-2">
      <p className="font-bold">Specialties</p>
      <p className="text-sm text-ash">
        {skillNames(SPECIALTY_SKILLS, "and")} each give one.
        {predator.length > 0 && ` ${story.predatorType} gives one in ${skillNames(predator, "or")}.`} The skill needs at least 1 dot.
      </p>
      <label className="grid gap-1.5 md:max-w-80">
        <span>Free specialty, in any skill</span>
        <select className={inputClass} value={free ?? ""} onChange={(event) => onPick(ALL_SKILLS.find((skill) => skill === event.target.value) ?? null)}>
          <option value="">Not chosen</option>
          {ALL_SKILLS.filter((skill) => skill === free || (traits.skills[skill].dots > 0 && !offered.includes(skill))).map((skill) => (
            <option key={skill} value={skill}>
              {traitName(skill)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
