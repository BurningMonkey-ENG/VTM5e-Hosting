"use client";

export function Stepper(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  zero?: string;
  onChange: (value: number) => void;
}) {
  const { label, value, min, max, zero, onChange } = props;
  const button =
    "h-11 w-9 shrink-0 cursor-pointer border-2 border-bone text-xl leading-none font-bold hover:bg-panel disabled:cursor-default disabled:opacity-35 md:size-12";
  const word = value === 0 ? zero : undefined;
  return (
    <div
      role="group"
      aria-label={label}
      className="grid min-w-0 justify-items-center gap-1.5 md:flex md:items-center md:justify-between md:border-b-2 md:border-line md:py-3.5"
    >
      <span className="font-medium md:text-xl">{label}</span>
      <div className="flex w-full items-center justify-between md:w-auto">
        <button
          type="button"
          className={button}
          aria-label={`Lower ${label}`}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          −
        </button>
        <output
          className={`text-center leading-none font-bold tabular-nums md:w-20 ${word ? "text-[0.8125rem] md:text-2xl" : "text-[1.75rem] md:text-[3.375rem]"}`}
        >
          {word ?? value}
        </output>
        <button
          type="button"
          className={button}
          aria-label={`Raise ${label}`}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          +
        </button>
      </div>
    </div>
  );
}
