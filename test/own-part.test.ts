import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";

// Lumiverse marks each extension's part of the page with a code for the
// install, in data-spindle-extension-root or data-spindle-ext, and puts the
// extension's name in data-spindle-ext-id. A check that compared the code
// with the name took the extension's own drawer for another extension's
// part, and no tap on a phone pressed a key. isOwnPart is the one place
// that decides, and it reads the name.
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
