import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

test("no question goes through Lumiverse's dialog or the browser's", () => {
  const src = readFileSync(new URL("../src/frontend.ts", import.meta.url), "utf8");
  expect(src).toContain("function askBox(");
  expect(src).not.toContain(".showConfirm");
  expect(src).not.toMatch(/(^|[^.\w])(window\.|globalThis\.)?confirm\(/m);
});
