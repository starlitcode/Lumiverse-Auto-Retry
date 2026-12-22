// A list a reader fills, such as tag names, words or saved prompts, is never
// cut short at a count. A cap drops entries with no warning, and a tracker
// or a word the reader added stops working with nothing to say why.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

test("no list is cut off once it reaches a fixed count", () => {
  const found: string[] = [];
  for (const f of ["src/frontend.ts", "src/backend.ts"]) {
    const text = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    // A saved list cleaned and then cut, a list walked only part-way, and the
    // oldest entries dropped as a new one is added.
    for (const cut of [/\.filter\([^\n]*\)\n\s*\.slice\((?:0, ?|-)\d+\)/g, /\bof (?:list|got|raw)\.slice\(0, ?\d+\)/g, /\b(presets|setups) = \1\.slice\(-\d+\)/g])
      for (const m of text.matchAll(cut)) found.push(f + ":" + text.slice(0, m.index).split("\n").length + ": " + m[0].trim());
    const lines = text.split("\n");
    lines.forEach((l, i) => {
      if (/^\s*\/\//.test(l)) return;
      if (/\.length\s*>=?\s*\d{2,}\s*\)\s*break\b/.test(l)) found.push(f + ":" + (i + 1) + ": " + l.trim());
    });
  }
  expect(found).toEqual([]);
});
