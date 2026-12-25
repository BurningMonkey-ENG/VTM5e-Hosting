"use client";

/** A row of dots. With onChange, click a dot to set the rating, or the last filled one to lower it. */
export function Dots(props: {
  label: string;
  value: number;
  max?: number;
  min?: number;
  /** The highest rating that can be picked now. */
  limit?: number | undefined;
  /** Half-filled dots up to here, for a raise that is picked but not paid. */
  preview?: number;
  onChange?: ((value: number) => void) | undefined;
}) {
  const { label, value, max = 5, min = 0, limit = max, preview = 0, onChange } = props;
  const dot = (filled: boolean) =>
    `block size-4 rounded-full border-2 border-bone ${filled ? "bg-bone forced-colors:bg-[CanvasText]" : ""}`;
  if (!onChange) {
    return (
      <span role="img" aria-label={`${label}: ${value} of ${max}`} className="flex gap-1">
        {Array.from({ length: max }, (_, index) => (
          <span key={index} className={index >= value && index < preview ? `${dot(false)} bg-bone/50` : dot(index < value)} />
        ))}
      </span>
    );
  }
  return (
    <span role="group" aria-label={`${label}: ${value} of ${max}`} className="flex">
      {Array.from({ length: max }, (_, index) => {
        const rating = index + 1;
        return (
          <button
            key={rating}
            type="button"
            aria-label={`${label} ${rating}`}
            aria-pressed={rating <= value}
            disabled={rating > limit && rating > value}
            className="grid h-11 w-7 cursor-pointer place-items-center hover:bg-line disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
            onClick={() => onChange(Math.max(min, rating === value ? value - 1 : rating))}
          >
            <span className={dot(rating <= value)} />
          </button>
        );
      })}
    </span>
  );
}
