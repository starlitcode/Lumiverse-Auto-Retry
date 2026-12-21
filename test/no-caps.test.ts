// A list a reader fills, such as tag names, words or saved prompts, is never
// cut short at a count. A cap drops entries with no warning, and a tracker
// or a word the reader added stops working with nothing to say why.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

test("no list is cut off once it reaches a fixed count", () => {
  const found: string[] = [];
  for (const f of ["src/frontend.ts", "src/backend.ts"]) {
    const lines = readFileSync(new URL("../" + f, import.meta.url), "utf8").split("\n");
    lines.forEach((l, i) => {
      if (/^\s*\/\//.test(l)) return;
      if (/\.length\s*>=?\s*\d{2,}\s*\)\s*break\b/.test(l)) found.push(f + ":" + (i + 1) + ": " + l.trim());
    });
  }
  expect(found).toEqual([]);
});
