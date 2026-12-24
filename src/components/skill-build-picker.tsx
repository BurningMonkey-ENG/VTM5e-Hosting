import { SKILL_SPREADS } from "../character/creation";
import type { Story } from "../character/sheet";

/** How the player spreads the free skill dots. */
export function SkillBuildPicker(props: { value: Story["skillBuild"]; onChange: (build: Story["skillBuild"]) => void }) {
  const { value, onChange } = props;
  return (
    <fieldset className="grid gap-3 md:grid-cols-3">
      <legend className="mb-2 font-bold">{value === "" ? "Pick a build to set your skills" : "Build"}</legend>
      {SKILL_SPREADS.map(({ build, name, rule }) => (
        <label
          key={build}
          className={`flex cursor-pointer gap-3 border-2 p-3 hover:bg-panel ${value === build ? "border-bone" : "border-line"}`}
        >
          <input
            type="radio"
            name="skill-build"
            className="mt-1 size-4 shrink-0 accent-blood"
            checked={value === build}
            onChange={() => onChange(build)}
          />
          <span>
            <span className="block font-bold">{name}</span>
            <span className="block text-sm text-ash first-letter:uppercase">{rule}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
