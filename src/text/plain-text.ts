/**
 * What people may type: every language, in both directions, but no letters that only imitate a font, no marks
 * piled up on a letter, and no characters that nobody can see. Pure module.
 * The database refuses the same characters (`private.is_plain`). A test in src/db/schema.test.ts compares the two.
 */

/** Small capitals of phonetic alphabets, which are not meant for whole words. */
const SMALL_CAPITALS: Record<string, string> = {
  "ᴀ": "a", "ᴁ": "æ", "ʙ": "b", "ᴃ": "b", "ᴄ": "c", "ᴅ": "d", "ᴆ": "ð", "ᴇ": "e", "ꜰ": "f", "ɢ": "g", "ʜ": "h", "ɪ": "i",
  "ᴊ": "j", "ᴋ": "k", "ʟ": "l", "ᴌ": "ł", "ᴍ": "m", "ɴ": "n", "ᴏ": "o", "ᴘ": "p", "ꞯ": "q", "ʀ": "r", "ꜱ": "s", "ᴛ": "t",
  "ᴜ": "u", "ᴠ": "v", "ᴡ": "w", "ʏ": "y", "ᴢ": "z",
};

/** Letters and digits that Unicode has once more in another font, in a circle or box, or raised. */
const FANCY = new RegExp(
  "[" +
    "\\uff10-\\uff19\\uff21-\\uff3a\\uff41-\\uff5a" + // Fullwidth. Its punctuation is normal in Chinese and Japanese.
    "\\u{1d400}-\\u{1d7ff}" + // Bold, italic, script, blackletter and so on, for formulas.
    "\\u2102\\u210a-\\u2113\\u2115\\u2119-\\u211d\\u2124\\u2128\\u212c\\u212d\\u212f-\\u2131\\u2133\\u2134\\u213c-\\u213f\\u2145-\\u2149" +
    "\\u249c-\\u24e9\\u{1f110}-\\u{1f129}\\u{1f130}-\\u{1f149}\\u{1f150}-\\u{1f169}\\u{1f170}-\\u{1f189}" + // Circles and boxes.
    "\\u1d2c-\\u1d2e\\u1d30-\\u1d3a\\u1d3c-\\u1d4d\\u1d4f-\\u1d6a\\u2090-\\u209c" + // Raised and lowered.
    "\\ufb00-\\ufb06" + // Joined letters such as ﬁ, which PDFs use.
    "ᴀᴁᴃᴄᴅᴆᴇꜰᴊᴋᴌᴍᴏᴘꞯꜱᴛᴜᴠᴡᴢ" +
    "]\\ufe0f?",
  "gu",
);

/** These have a use of their own, in phonetics for example. They only count as fancy next to letters that do. */
const FANCY_IN_WORD = /[ʙɢʜɪʟɴʀʏʰʲʳʷˣʸˡˢⁱⁿ]/gu;
const FANCY_WORD = /[\u1d00-\u1d6aꜰꞯꜱ]/u;

/**
 * Control characters, fillers that show as nothing, switches that turn the text after them around, private characters
 * that need a font of their own, and halves of a character. A flag such as Scotland's spells its name in hidden letters.
 */
const HIDDEN =
  /(\u{1f3f4}[\u{e0020}-\u{e007e}]+\u{e007f})|[\0-\x08\x0b-\x1f\x7f-\x9f\xad\u034f\u180e\u200b\u202a-\u202e\u2060-\u206f\u2800\u3164\ufeff\uffa0\ufff0-\uffff\ue000-\uf8ff\u{e0000}-\u{e00ff}\u{f0000}-\u{10ffff}\p{Cs}]/gu;

/** Joiners shape words in Persian and Indic scripts, and make one emoji of several. After other characters they do nothing. */
const LOOSE_JOINER = /(?<![^\0-\u024f\u200c-\u200f\u061c])[\u200c\u200d]/gu;
/** Direction marks help in lines with both directions. One is enough. */
const EXTRA_DIRECTION = /(?<=[\u200c-\u200f\u061c])[\u200e\u200f\u061c]/gu;

/** Accents for any letter, which is what piled-up text is made of. Vietnamese and Ancient Greek need up to 3. */
const ACCENT = "[\\u0300-\\u036f\\u1ab0-\\u1aff\\u1dc0-\\u1dff\\u20d0-\\u20ff\\ufe20-\\ufe2f]";
const BEFORE_ACCENT = new RegExp(`[\\u200c-\\u200f\\u061c](?=${ACCENT})`, "gu");
const PILED_ACCENTS = new RegExp(`(${ACCENT}{3})${ACCENT}+`, "gu");

/** Makes typed text plain. `max` is the most characters to keep. */
export function cleanText(value: string, max = Infinity): string {
  return value
    .replace(/\r\n?|[\x85\u2028\u2029]/g, "\n")
    .replace(/[\p{L}\p{M}]+/gu, (word) => (FANCY_WORD.test(word) ? word.replace(FANCY_IN_WORD, plainLetter) : word))
    .replace(FANCY, plainLetter)
    .replace(HIDDEN, "$1")
    .replace(LOOSE_JOINER, "")
    .replace(EXTRA_DIRECTION, "")
    .replace(BEFORE_ACCENT, "")
    .replace(/(\p{M})\1{2,}/gu, "$1$1")
    .replace(/(\p{M}{8})\p{M}+/gu, "$1") // Burmese and Tibetan pile up more than most.
    .replace(PILED_ACCENTS, "$1")
    .slice(0, max)
    .replace(/\p{Cs}/gu, ""); // The cut can go through an emoji.
}

/** A name without spaces around it. Empty when it has nothing to see. */
export function cleanName(value: string): string {
  const name = cleanText(value).trim();
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(name) ? name : "";
}

/** Keeps a name from changing the direction of a sentence around it, where the page cannot use <bdi>. */
export const isolate = (text: string) => `\u2068${text}\u2069`;

function plainLetter(fancy: string): string {
  const letter = String.fromCodePoint(fancy.codePointAt(0)!);
  const code = letter.codePointAt(0)!;
  if (SMALL_CAPITALS[letter]) return SMALL_CAPITALS[letter];
  // Four alphabets of capitals in brackets, circles and boxes, 32 places apart.
  if (code >= 0x1f110 && code <= 0x1f189) return String.fromCharCode(65 + ((code - 0x1f110) % 32));
  const plain = letter.normalize("NFKC").replace(/[()]/g, "");
  return plain === letter ? "" : plain; // The formula alphabets have a few empty places.
}
