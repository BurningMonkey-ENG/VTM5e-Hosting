import { describe, expect, it } from "vitest";

import { cleanName, cleanText } from "./plain-text";

describe("typed text", () => {
  it.each([
    ["mathematical bold", "𝐌𝐚𝐫𝐚 𝟏𝟐", "Mara 12"],
    ["script, with letters from another block", "ℳ𝒶𝓇𝒶 ℋℯ𝓁𝓁", "Mara Hell"],
    ["blackletter", "𝕸𝖆𝖗𝖆 ℭ", "Mara C"],
    ["double-struck", "𝕄𝕒𝕣𝕒 ℝ", "Mara R"],
    ["fullwidth", "Ｍａｒａ　１２", "Mara　12"],
    ["circled", "Ⓜⓐⓡⓐ", "Mara"],
    ["in brackets", "⒨⒜🄐", "maA"],
    ["squared", "🄼🅰🆁🅰️", "MARA"],
    ["black circles", "🅜🅐", "MA"],
    ["small capitals", "ᴍᴀʀɪᴀ ꜰᴏx", "maria fox"],
    ["raised", "ᴹᵃʳⁱᵃ", "Maria"],
    ["joined letters from a PDF", "ﬁnd the oﬃce", "find the office"],
  ])("turns %s letters into plain ones", (_, fancy, plain) => expect(cleanText(fancy)).toBe(plain));

  it.each([
    ["Arabic with vowels", "مَارَا بِنْتُ اللَّيْلِ"],
    ["Persian, with a joiner inside a word", "می\u200cخواهم"],
    ["Hebrew with points and accents", "בְּרֵאשִׁ֖ית"],
    ["Hebrew and a direction mark", "מארה (V5)\u200f, לילה"],
    ["Hindi", "क्षत्रिय र्\u200dय"],
    ["Bengali", "রাত্রি"],
    ["Thai", "ที่นี่ น้ำ"],
    ["Burmese", "ကြွေးမြို့"],
    ["Tibetan", "བསྒྲུབས་ཧཱུྃ"],
    ["Vietnamese in separate marks", "Nguyễn Thị Diệu".normalize("NFD")],
    ["Ancient Greek in separate marks", "ᾧ ᾅδης".normalize("NFD")],
    ["Japanese", "吸血鬼、カーミラ（夜）　ｶﾅ 葛󠄀"],
    ["Korean", "뱀파이어"],
    ["Russian", "Мара Ночная"],
    ["Polish, Turkish and German", "Łódź, İstanbul, Weiß"],
    ["Hawaiian", "Hawaiʻi"],
    ["phonetics", "/ˈvæmpaɪər/ kʰ"],
    ["emoji", "🧛🏽‍♀️ 👨‍👩‍👧 ❤️‍🔥 1️⃣ 🏴‍☠️ 🇳🇱 🏴\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}"],
    ["signs", "½ m² ™ № ①②③ ●●○ “quotes” – €5 ª º"],
    ["lines and tabs", "one\n\ttwo"],
  ])("keeps %s", (_, text) => expect(cleanText(text)).toBe(text));

  it("takes away marks stacked on a letter, whatever the script", () => {
    expect(cleanText("M\u0300\u0301\u0302\u0303\u0304ara")).toBe("M\u0300\u0301\u0302ara");
    expect(cleanText("M\u0300\u0301\u0302\u200d\u0303\u200d\u0304")).toBe("M\u0300\u0301\u0302");
    expect(cleanText(`ด${"้".repeat(20)}`)).toBe("ด้้");
    expect(cleanText(`ب${"\u064e\u0651".repeat(20)}`)).toHaveLength(9);
  });

  it("takes away characters that nobody can see", () => {
    expect(cleanText("\ufeffM\0a\u0007r\u200b\u2060a\u00ad\u3164\u{e0041}\ue000\x9f")).toBe("Mara");
    // These can show the rest of a line backwards.
    expect(cleanText("\u202eMara\u202c \u2067x\u2069")).toBe("Mara x");
    // Joiners only do something between letters of some scripts and in emoji.
    expect(cleanText("\u200dMa\u200cra \u200dمی\u200c\u200cخ")).toBe("Mara می\u200cخ");
    expect(cleanText("\u200f\u200f\u200eמ")).toBe("\u200fמ");
    expect(cleanText("half \ud83e")).toBe("half ");
  });

  it("writes every line break the same way", () => {
    expect(cleanText("a\r\nb\rc\u2028d")).toBe("a\nb\nc\nd");
  });

  it("cuts to a length without leaving half an emoji", () => {
    expect(cleanText("ab🧛", 3)).toBe("ab");
    expect(cleanText("𝕸𝖆𝖗𝖆", 4)).toBe("Mara");
  });
});

describe("names", () => {
  it("have no spaces around them, and are empty when nothing shows", () => {
    expect(cleanName("  𝕸𝖆𝖗𝖆 ")).toBe("Mara");
    expect(cleanName("\u200f")).toBe("");
    expect(cleanName("ㅤ \u2800")).toBe("");
    expect(cleanName("🧛")).toBe("🧛");
  });
});
