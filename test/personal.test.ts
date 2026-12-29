// Nothing personal goes on a public page.
//
// GitHub keeps every old version of a file, so a detail pushed once stays
// readable after it is taken out. scripts/personal.ts holds the shapes, the
// hooks in .githooks stop a commit, and this reads the whole repository. Every
// sample below is made up.
import { expect, test, describe } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { findPersonal, openAuthor, tracked } from "../scripts/personal";

const root = join(import.meta.dir, "..");
const hit = (t: string, file = "CLAUDE.md") => findPersonal(t, file).length > 0;

describe("nothing personal in the repository", () => {
  test("no file holds one of the shapes", () => {
    const found = tracked().flatMap((f) => findPersonal(readFileSync(join(root, f), "utf8"), f).map((x) => f + ":" + x.line + " " + x.what));
    expect(found).toEqual([]);
  });

  test("private notes are never committed", () => {
    expect(readFileSync(join(root, ".gitignore"), "utf8")).toContain("CLAUDE.local.md");
    expect(tracked()).not.toContain("CLAUDE.local.md");
  });

  test("setup.sh turns the hooks on", () => {
    expect(readFileSync(join(root, "setup.sh"), "utf8")).toContain("core.hooksPath .githooks");
  });
});

describe("what is caught", () => {
  const caught = [
    "The owner has a hearing disability, so keep the sounds low.",
    "The owner is dyslexic.",
    "The maintainer was diagnosed last year.",
    "The owner lives in Ravenport.",
    "The owner is in US Mountain time.",
    "This is on the owner's phone number list.",
    "The owner gets\nmigraines from bright colors.",
    "I have dyslexia, so the docs are short.",
    "Write to pella.dorn@mailbox.org with questions.",
    "Run it from /home/pella/work first.",
    "Run it from C:\\Users\\Pella\\work first.",
    "Call 415 555 0132 for help.",
    "The key is " + "sk-" + "a1B2".repeat(10),
    "The project is gen-lang-client-" + "0".repeat(10),
  ];
  for (const t of caught) test(JSON.stringify(t.slice(0, 50)), () => expect(hit(t)).toBe(true));
});

describe("what is left alone", () => {
  const fine = [
    "Every date and time uses US Eastern time, not UTC.",
    "Write plainly, for readers with a learning disability, dyslexia or autism.",
    "The owner does not help anyone under 18 with anything.",
    "The owner says when a version is announced.",
    "Never reveal anything personal the owner shares: health, a disability, age, locations or names.",
    "Co-Authored-By: Claude <noreply@anthropic.com>",
    "Run it from /home/user/project first.",
    "The address is http://192.168.1.40:5001/v1.",
    "Version 1.39.0 came out on 2026-12-28.",
  ];
  for (const t of fine) test(JSON.stringify(t.slice(0, 50)), () => expect(findPersonal(t, "CLAUDE.md")).toEqual([]));

  test("a story line in a test is not a rule about a person", () => {
    expect(hit('say("I have a headache, and I live in the lighthouse.")', "test/story.test.ts")).toBe(false);
  });
});

test("a commit's author uses an address that belongs to nobody", () => {
  expect(openAuthor("12345+someone@users.noreply.github.com")).toBe(true);
  expect(openAuthor("noreply@anthropic.com")).toBe(true);
  expect(openAuthor("pella.dorn@mailbox.org")).toBe(false);
});
