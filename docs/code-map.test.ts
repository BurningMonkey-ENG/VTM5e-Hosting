import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

const root = new URL("../", import.meta.url);

/** Every source file that belongs in the map: no tests. */
function sourceFiles(): string[] {
  return ["src", "scripts"].flatMap((folder) =>
    readdirSync(new URL(`${folder}/`, root), { recursive: true, encoding: "utf8" })
      .map((name) => `${folder}/${name.replaceAll("\\", "/")}`)
      .filter((path) => /\.(tsx?|mjs|css)$/.test(path) && !path.includes(".test.")),
  );
}

it("the code map has one line for every source file, and none for a file that is gone", () => {
  const map = readFileSync(new URL("code-map.md", import.meta.url), "utf8");
  const listed = [...map.matchAll(/^\| `((?:src|scripts)\/[^`]+)` \|/gm)].map((match) => match[1]);
  expect(listed.sort()).toEqual(sourceFiles().sort());
});
