import { describe, expect, it } from "vitest";

import { countMarks, pressBox, sortedMarks } from "./damage-boxes";

describe("pressBox", () => {
  const none = sortedMarks(6, { superficial: 0, aggravated: 0 });

  it("jumps to any number of superficial damage", () => {
    expect(countMarks(pressBox(none, 3))).toEqual({ superficial: 4, aggravated: 0 });
    expect(countMarks(pressBox(none, 5))).toEqual({ superficial: 6, aggravated: 0 });
  });

  it("keeps the damage that is already there", () => {
    const hurt = sortedMarks(6, { superficial: 1, aggravated: 2 });
    expect(countMarks(pressBox(hurt, 4))).toEqual({ superficial: 3, aggravated: 2 });
  });

  it("turns one box aggravated, then clears it", () => {
    const aggravated = pressBox(pressBox(none, 3), 3);
    expect(countMarks(aggravated)).toEqual({ superficial: 3, aggravated: 1 });
    expect(countMarks(pressBox(aggravated, 3))).toEqual({ superficial: 3, aggravated: 0 });
  });
});
