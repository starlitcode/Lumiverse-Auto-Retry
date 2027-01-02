// Text that looks broken to a pattern and is not: a question mark that looks
// like a semicolon, a face made of marks, a picture written out as letters.

import { expect, test, describe } from "bun:test";
import { __testing as t } from "../src/frontend.ts";

const cfg = (over: any = {}) => Object.assign({}, t.CONFIG, over);
const problem = (text: string, over?: any) => t.replyProblem(text, "", cfg(over));
const SCENE = "Marisol set the lantern down and looked out over the harbor. The gulls had gone quiet.";

describe("unlikely text", () => {
  test("a Greek question ends its sentence", () => {
    expect(problem("Η Μαρία κοίταξε τη θάλασσα. Θα έρθεις μαζί μου;")).toBe("");
    expect(problem("Η Μαρία κοίταξε. «Θα έρθεις;»")).toBe("");
  });
  test("a semicolon or comma elsewhere is still a cut", () => {
    expect(problem(SCENE + " She reached for the rope;")).toBe("cut off");
    expect(problem(SCENE + " She reached for the rope,")).toBe("cut off");
    expect(problem("Η Μαρία κοίταξε τη θάλασσα και μετά,")).toBe("cut off");
  });
  test("a backtick in a face is not open code, and a lone one still is", () => {
    expect(problem(SCENE + " Good night (´ω`)")).toBe("");
    expect(problem(SCENE + " She typed `harbor")).toBe("cut off");
  });
  test("a reply can end on a web address", () => {
    expect(problem(SCENE + "\n\nhttps://example.com/map")).toBe("");
    expect(problem(SCENE + "\n\nhttps://exam")).toBe("cut off");
  });
  test("characters that show nothing make a blank reply", () => {
    for (const c of ["\u200b", "\u2060", "\u3164", "\u200b\n\u200b"]) expect(problem(c)).toBe("empty");
    expect(problem("\u200b", { retryOnEmpty: false })).not.toBe("empty");
    expect(problem(SCENE + "\u200b")).toBe("");
  });
  test("a picture written out as text is not broken text, and is read quickly", () => {
    const letters = Array.from({ length: 50000 }, (_, i) => "ABCDEFGHijklmnopQRSTuvwx0123456789+/"[(i * 7 + (i >> 3)) % 36]).join("");
    const before = performance.now();
    expect(problem(SCENE + "\n\n![map](data:image/png;base64," + letters + ")")).toBe("");
    expect(performance.now() - before).toBeLessThan(500);
  });
});
