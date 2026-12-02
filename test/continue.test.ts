// With When a reply is cut off set to Continue it, a reply cut off in its text
// is continued, and one cut off in its thinking, or with no reply text after
// its thinking, is retried from the start. A continue of the thinking would
// only add to the thinking.
//
// These drive the same path the end of a reply takes: replyProblem says what
// is wrong, and continueVerdict says what a cut-off reply gets.
import { expect, test, describe } from "bun:test";
import { readFileSync } from "node:fs";
import { __testing } from "../src/frontend";

const { CONFIG, replyProblem, continueVerdict, noContinueSaid, setBoundThinkPairs } = __testing as any;

const PLAN = "Kestrel should hesitate before she answers.";
const CUT = "Kestrel set the lantern on the crate and turned toward the";

// Each thinking format with its opener and closer. The last one is a Prefix
// and Suffix saved on a connection, made up for this test.
const FORMATS: Array<{ name: string; open: string; close: string; bound?: boolean }> = [
  { name: "think tags", open: "<think>", close: "</think>" },
  { name: "Mistral", open: "[THINK]", close: "[/THINK]" },
  { name: "Seed-OSS", open: "<seed:think>", close: "</seed:think>" },
  { name: "Kimi", open: "◁think▷", close: "◁/think▷" },
  { name: "a connection's own Prefix and Suffix", open: "~~musing~~", close: "~~/musing~~", bound: true },
];

function verdict(text: string, over: any = {}) {
  const cfg = { ...CONFIG, cutOffAction: "continue", ...over };
  return continueVerdict(text, replyProblem(text, "", cfg), cfg);
}

for (const f of FORMATS) {
  describe(f.name, () => {
    const use = (fn: () => void) => () => {
      if (f.bound) setBoundThinkPairs([{ open: f.open, close: f.close }]);
      try {
        fn();
      } finally {
        if (f.bound) setBoundThinkPairs([]);
      }
    };

    test("cut off in the reply text: continued", use(() => {
      expect(verdict(f.open + PLAN + f.close + "\n\n" + CUT)).toBe("continue");
    }));

    test("cut off inside the thinking, with no closer: retried", use(() => {
      const text = f.open + PLAN + " Then she";
      expect(verdict(text)).toBe("thinking");
      // With blank replies not retried, the same reply is caught as cut off,
      // and is still retried rather than continued.
      expect(verdict(text, { retryOnEmpty: false })).toBe("thinking");
    }));

    test("thinking closed, no reply text after it: retried", use(() => {
      expect(verdict(f.open + PLAN + f.close)).toBe("empty");
      expect(verdict(f.open + PLAN + f.close + "\n  \n\t")).toBe("empty");
    }));
  });
}

describe("what it does not decide", () => {
  test("a reply with no thinking, cut off: continued", () => {
    expect(verdict(CUT)).toBe("continue");
  });

  test("a finished reply: nothing to do", () => {
    expect(verdict("Kestrel set the lantern on the crate.")).toBe("");
  });

  test("Retry it picked: never continued", () => {
    expect(verdict(CUT, { cutOffAction: "retry" })).toBe("");
    expect(verdict("<think>" + PLAN, { cutOffAction: "retry" })).toBe("");
  });

  test("the cut-off check off: never continued", () => {
    expect(verdict(CUT, { retryOnTruncated: false })).toBe("");
  });

  test("the model's separate thinking still coming when the reply ended: retried", () => {
    const cfg = { ...CONFIG, cutOffAction: "continue" };
    expect(continueVerdict("", "cut off mid-reasoning", cfg)).toBe("thinking");
    expect(continueVerdict("", "empty", cfg)).toBe("");
  });

  test("another problem, such as a refusal, is not a cut-off reply", () => {
    const cfg = { ...CONFIG, cutOffAction: "continue" };
    expect(continueVerdict(CUT, "refusal", cfg)).toBe("");
  });
});

describe("the Log says why it was retried and not continued", () => {
  test("cut off inside the thinking", () => {
    const said = noContinueSaid("thinking");
    expect(said).toContain("cut off inside its thinking");
    expect(said).toContain("retried from the start instead of continued");
  });
  test("no reply text after the thinking", () => {
    const said = noContinueSaid("empty");
    expect(said).toContain("after its thinking, with no reply text");
    expect(said).toContain("retried from the start instead of continued");
  });
  test("nothing for a reply that is continued", () => {
    expect(noContinueSaid("continue")).toBe("");
    expect(noContinueSaid("")).toBe("");
  });
});

// Auto Retry's presets carry refusal notes only. The cut-off settings belong
// to the same part as the cut-off switch, for import, export and reset, and
// no preset carries them, so loading one never turns continuing on.
describe("which part the settings belong to", () => {
  const SRC = readFileSync(new URL("../src/frontend.ts", import.meta.url), "utf8");
  const exportBlock = SRC.slice(
    SRC.indexOf("const EXPORT_CATEGORIES: Array<{"),
    SRC.indexOf("\n  const fieldByKey", SRC.indexOf("const EXPORT_CATEGORIES: Array<{")),
  );
  const partOf = (key: string): string[] =>
    [...exportBlock.matchAll(/id: "([a-z]+)",\s*\n?\s*label: "[^"]+",\s*\n?\s*keys: \[([^\]]*)\]/g)]
      .filter((m) => new RegExp('"' + key + '"').test(m[2]))
      .map((m) => m[1]);

  test("each is in exactly one part, the cut-off switch's", () => {
    const home = partOf("retryOnTruncated");
    expect(home.length).toBe(1);
    for (const key of ["cutOffAction", "continueMax"]) expect(partOf(key)).toEqual(home);
    expect(partOf("continueSelector")).toEqual(partOf("regenerateSelector"));
  });

  test("no preset carries them", () => {
    const kinds = SRC.slice(SRC.indexOf("const PRESET_KINDS"), SRC.indexOf("function keysForKind"));
    const only = [...kinds.matchAll(/only: \[([^\]]*)\]/g)].map((m) => m[1]);
    expect(only.length).toBeGreaterThan(0);
    for (const list of only)
      for (const key of ["cutOffAction", "continueMax", "continueSelector", "retryOnTruncated"])
        expect(list).not.toContain('"' + key + '"');
    // Every preset kind names what it keeps, so a setting added later is not
    // carried by one unless someone puts it there.
    expect([...kinds.matchAll(/catId: "/g)].length).toBe(only.length);
  });
});
