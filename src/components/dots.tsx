"use client";

/** A row of dots. With onChange, click a dot to set the rating, or the last filled one to lower it. */
export function Dots(props: {
  label: string;
  value: number;
  max?: number;
  min?: number;
  onChange?: ((value: number) => void) | undefined;
}) {
  const { label, value, max = 5, min = 0, onChange } = props;
  const dot = (filled: boolean) =>
    `block size-4 rounded-full border-2 border-bone ${filled ? "bg-bone" : ""}`;
  if (!onChange) {
    return (
      <span role="img" aria-label={`${label}: ${value} of ${max}`} className="flex gap-1">
        {Array.from({ length: max }, (_, index) => (
          <span key={index} className={dot(index < value)} />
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
            className="grid h-11 w-7 cursor-pointer place-items-center hover:bg-line"
            onClick={() => onChange(Math.max(min, rating === value ? value - 1 : rating))}
          >
            <span className={dot(rating <= value)} />
          </button>
        );
      })}
    </span>
  );
}
