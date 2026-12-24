import { expect, it } from "vitest";

import { safePath } from "./safe-path";

it("keeps paths on this site and nothing else", () => {
  expect(safePath("/join/abc123")).toBe("/join/abc123");
  for (const bad of ["", "//evil.example", "/\\evil.example", "https://evil.example", "/a\t//b", "javascript:x"]) {
    expect(safePath(bad)).toBe("/dashboard");
  }
});
