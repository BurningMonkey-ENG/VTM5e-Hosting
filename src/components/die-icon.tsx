import type { Die, Ruleset } from "../dice/engine";
import { faceSymbol, type FaceSymbol } from "../roller/symbols";

const SYMBOL_NAMES: Record<FaceSymbol, string> = {
  blank: "blank",
  skull: "skull",
  ankh: "ankh",
  crit: "ankh crit",
  "fanged-crit": "ankh crit with fangs",
};

export function dieName(die: Die, ruleset: Ruleset): string {
  const symbol = SYMBOL_NAMES[faceSymbol(die, ruleset)];
  return `${die.kind === "hunger" ? "Hunger" : "Normal"} die, ${symbol}`;
}

/** A d10 seen from the front, with our own drawing of the symbol it rolled. */
export function DieIcon({ die, ruleset }: { die: Die; ruleset: Ruleset }) {
  const hunger = die.kind === "hunger";
  const body = hunger ? "#7d1020" : "#30333f";
  const face = hunger ? "#a3182b" : "#434756";
  const edge = hunger ? "#e0606b" : "#858a9c";
  return (
    <svg viewBox="0 0 100 108" className="block w-full" aria-hidden="true">
      <path
        d="M50 2 97 38v32L50 106 3 70V38Z"
        fill={body}
        stroke={edge}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M50 2 85 65 50 84 15 65Z"
        fill={face}
        stroke={edge}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M3 70 15 65M97 70 85 65M50 84v22"
        stroke={edge}
        strokeWidth="1.5"
      />
      <Symbol symbol={faceSymbol(die, ruleset)} hole={face} />
    </svg>
  );
}

const INK = "#fbf5e6";

function Symbol({ symbol, hole }: { symbol: FaceSymbol; hole: string }) {
  switch (symbol) {
    case "blank":
      return null;
    case "skull":
      return (
        <g>
          <path
            d="M50 29c-12 0-19 8-19 18 0 6 3 10 7 12v8h24v-8c4-2 7-6 7-12 0-10-7-18-19-18Z"
            fill={INK}
          />
          <circle cx="42.5" cy="48" r="5" fill={hole} />
          <circle cx="57.5" cy="48" r="5" fill={hole} />
          <path d="m50 53 3 6h-6Z" fill={hole} />
          <path d="M46 62v5M54 62v5" stroke={hole} strokeWidth="2" />
        </g>
      );
    case "ankh":
      return <Ankh />;
    case "crit":
      return (
        <g>
          <Rays />
          <Ankh />
        </g>
      );
    case "fanged-crit":
      return (
        <g>
          <Rays />
          <Ankh />
          <path
            d="M29 57h13l-6.5 17ZM58 57h13l-6.5 17Z"
            fill={INK}
          />
        </g>
      );
  }
}

function Ankh() {
  return (
    <g fill="none" stroke={INK} strokeWidth="6">
      <path d="M50 49c-6-6-9-10-9-15a9 9 0 0 1 18 0c0 5-3 9-9 15Z" />
      <path d="M50 48v28M34 52h32" />
    </g>
  );
}

function Rays() {
  return (
    <path
      d="M50 19v-9M36 24l-4-7M64 24l4-7M31 37l-8-2M69 37l8-2"
      stroke={INK}
      strokeWidth="4"
      strokeLinecap="round"
    />
  );
}
