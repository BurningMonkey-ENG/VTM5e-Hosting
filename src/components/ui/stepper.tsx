"use client";

import { useLayoutEffect, useRef, useState } from "react";

/** A number to raise, lower or type over. A typed number outside the limits becomes the nearest one allowed. */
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
    "h-11 w-9 shrink-0 max-[22rem]:w-7 cursor-pointer border-2 border-bone text-xl leading-none font-bold hover:bg-panel aria-disabled:cursor-default aria-disabled:opacity-35 md:size-12";
  // At a limit the buttons are not `disabled`, which would take the keyboard focus away.
  // What is being typed, which can be unfinished ("" or "−"). Null when not typing.
  const [typed, setTyped] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const typing = typed !== null;
  // Selected, so the first digit replaces the old number.
  useLayoutEffect(() => {
    if (typing) input.current?.select();
  }, [typing]);
  const word = value === 0 && !typing ? zero : undefined;
  const digits = String(Math.max(Math.abs(min), max)).length + (min < 0 ? 1 : 0);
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
          aria-disabled={value <= min}
          onClick={() => value > min && onChange(value - 1)}
        >
          −
        </button>
        <input
          ref={input}
          type="text"
          inputMode={min < 0 ? "text" : "numeric"}
          autoComplete="off"
          aria-label={label}
          maxLength={digits}
          value={typed ?? word ?? String(value).replace("-", "−")}
          onFocus={() => setTyped(String(value))}
          onClick={(event) => event.currentTarget.select()}
          onChange={(event) => {
            const text = event.target.value.replace("−", "-");
            if (!(min < 0 ? /^-?\d*$/ : /^\d*$/).test(text)) return;
            setTyped(text);
            if (/\d/.test(text)) onChange(Math.min(max, Math.max(min, Number(text))));
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") setTyped(String(value));
            const step = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0;
            if (step === 0) return;
            event.preventDefault();
            const next = Math.min(max, Math.max(min, value + step));
            setTyped(String(next));
            onChange(next);
          }}
          onBlur={() => setTyped(null)}
          className={`w-full min-w-0 cursor-text self-stretch bg-transparent text-center leading-none font-bold tabular-nums hover:bg-panel focus:bg-panel focus-visible:-outline-offset-2! focus-visible:outline-2! max-md:focus:text-xl md:w-20 ${word ? "text-[0.8125rem] md:text-2xl" : "text-[1.75rem] md:text-[3.375rem]"}`}
        />
        <button
          type="button"
          className={button}
          aria-label={`Raise ${label}`}
          aria-disabled={value >= max}
          onClick={() => value < max && onChange(value + 1)}
        >
          +
        </button>
      </div>
    </div>
  );
}
