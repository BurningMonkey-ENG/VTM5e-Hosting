import { expect, it } from "vitest";

import { safePath } from "./safe-path";

it("keeps paths on this site and nothing else", () => {
  expect(safePath("/join/abc123")).toBe("/join/abc123");
  expect(safePath("/characters/00000000-0000-4000-8000-000000000001")).toMatch(/^\/characters\//);
  for (const bad of ["", "//evil.example", "/\\evil.example", "https://evil.example", "/a\t//b", "javascript:x", "/..//evil.example", "/.//evil.example", "/a//evil.example", "/join/../..//evil.example"]) {
    expect(safePath(bad)).toBe("/characters");
  }
});
