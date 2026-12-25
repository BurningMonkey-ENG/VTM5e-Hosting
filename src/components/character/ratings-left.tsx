import { buttonClass } from "@/components/ui/forms";

/** What is left to place at each level, and a way to start over. Stays in view while the list scrolls. */
export function RatingsLeft(props: {
  /** "attribute" or "skill". */
  kind: string;
  ratings: readonly { level: number; left: number }[];
  /** False when there is nothing to clear. */
  canClear: boolean;
  onClear: () => void;
}) {
  const { kind, ratings, canClear, onClear } = props;
  return (
    <div data-bar="top" className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b-2 border-line bg-night py-2">
      <div>
        <p className="text-sm text-ash">{ratings.length > 0 ? "Left to place" : "Pick a build first"}</p>
        <ul aria-label={`Left to place, ${kind}s`} className="flex flex-wrap gap-x-4">
          {ratings.map(({ level, left }) => (
            <li key={level} className={left === 0 ? "text-ash" : ""}>
              <span className="text-xl font-bold tabular-nums">{left}</span> at {level}
            </li>
          ))}
        </ul>
      </div>
      <button
        type="button"
        className={`${buttonClass} shrink-0`}
        disabled={!canClear}
        onClick={() => {
          if (window.confirm(`Clear all ${kind} dots and start over?`)) onClear();
        }}
      >
        Clear dots
      </button>
    </div>
  );
}
