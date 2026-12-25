import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");

function luminance(name: string): number {
  const hex = new RegExp(`--color-${name}: #([0-9a-f]{6});`).exec(css)?.[1];
  if (!hex) throw new Error(`No colour ${name}`);
  const [red = 0, green = 0, blue = 0] = [0, 2, 4].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(one: string, other: string): number {
  const [dark = 0, light = 0] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

describe("colours meet WCAG AA", () => {
  it.each([
    ["bone", "night"],
    ["bone", "panel"],
    ["bone", "blood"],
    ["ash", "night"],
    ["ash", "panel"],
    ["night", "bone"],
  ])("%s text on %s", (text, background) => expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5));

  it.each([
    ["edge", "night"],
    ["edge", "panel"],
    ["bone", "blood"],
    ["blood", "night"],
  ])("%s controls on %s", (control, background) => expect(contrast(control, background)).toBeGreaterThanOrEqual(3));
});
