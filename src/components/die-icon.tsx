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

const INK = "#f4f4f2";

/** A d10 seen from the front, solid red for Hunger, with our own drawing of the symbol it rolled. */
export function DieIcon({ die, ruleset }: { die: Die; ruleset: Ruleset }) {
  const hunger = die.kind === "hunger";
  const fill = hunger ? "#c4142a" : "#0c0c0e";
  const symbol = faceSymbol(die, ruleset);
  return (
    <svg
      viewBox="0 0 100 116"
      className="block w-full"
      aria-hidden="true"
      strokeLinejoin="round"
    >
      <path
        d="M50 2 96 53v10L50 114 4 63V53Z"
        fill={fill}
        stroke={hunger ? fill : INK}
        strokeWidth="3"
      />
      {/* The front face, and the edges that run from it to the outline. */}
      <path
        d="M50 2 87 66 50 93 13 66ZM4 63 13 66M96 63 87 66M50 93v21"
        fill="none"
        stroke={INK}
        strokeOpacity="0.5"
        strokeWidth="2"
      />
      {(symbol === "crit" || symbol === "fanged-crit") && (
        <path d="M50 2 87 66 50 93 13 66Z" fill="none" stroke={INK} strokeWidth="4" />
      )}
      <Symbol symbol={symbol} hole={fill} />
    </svg>
  );
}

/** Symbols sit in the middle of the front face. Crits sit higher: the stars and fangs add weight below. */
function Symbol({ symbol, hole }: { symbol: FaceSymbol; hole: string }) {
  switch (symbol) {
    case "blank":
      return null;
    case "skull":
      return (
        <g transform="translate(10 21.6) scale(0.8)">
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
        <g transform="translate(0 -4)">
          <Ankh />
          <path
            d="M37.5 60.5Q39.0 67.0 43.5 68.5 39.0 70.0 37.5 76.5 36.0 70.0 31.5 68.5 36.0 67.0 37.5 60.5ZM62.5 60.5Q64.0 67.0 68.5 68.5 64.0 70.0 62.5 76.5 61.0 70.0 56.5 68.5 61.0 67.0 62.5 60.5Z"
            fill={INK}
          />
        </g>
      );
    case "fanged-crit":
      return (
        <g transform="translate(0 -4)">
          <Ankh />
          <path
            d="M33.6 61.6C33.8 67.5 35.8 72.6 40.8 76.4 39.4 71 39.6 66 41.4 61.6ZM66.4 61.6C66.2 67.5 64.2 72.6 59.2 76.4 60.6 71 60.4 66 58.6 61.6Z"
            fill={INK}
          />
        </g>
      );
  }
}

function Ankh() {
  return (
    <g fill="none" stroke={INK} strokeWidth="5.4" strokeLinejoin="miter">
      <path d="M50 55c-5.8-5-7.6-8.6-7.6-12.1a7.6 7.6 0 0 1 15.2 0c0 3.5-1.8 7.1-7.6 12.1Z" />
      <path d="M50 53.6v23.8M35.6 56.4h28.8" />
    </g>
  );
}
