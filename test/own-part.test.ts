import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";

// Lumiverse marks each extension's part with an install code in
// data-spindle-extension-root or data-spindle-ext, and the name in
// data-spindle-ext-id. isOwnPart must read the name, or taps on the own drawer
// are lost.
const src = readFileSync(new URL("../src/frontend.ts", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*\/\/.*$/gm, "");

test("no code compares Lumiverse's install code with the extension's name", () => {
  const wrong = src.match(/data-spindle-(?:extension-root|ext)["']\)[^;{}\n]*[!=]==\s*(?:["']auto_retry["']|OWN_ID)/g) || [];
  expect(wrong).toEqual([]);
});

test("isOwnPart reads the name Lumiverse writes", () => {
  const at = src.indexOf("function isOwnPart(");
  expect(at).toBeGreaterThan(-1);
  expect(src.slice(at, at + 400)).toContain("data-spindle-ext-id");
});
