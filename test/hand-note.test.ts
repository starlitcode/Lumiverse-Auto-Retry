// How a note typed with Retry with a note is sent.
//
// Two settings decide it: Send your note as, a role, and Where your note goes,
// a place in the prompt. An empty place follows Where the notes go, which the
// refusal notes use. A saved copy can hold anything, such as a hand-edited
// backup, so a role or a place that is not one falls back rather than going
// to the backend as it is.
//
// Run with: bun test

import { expect, test, describe } from "bun:test";
import { readFileSync } from "node:fs";
import { __testing } from "../src/frontend";

const { CONFIG, SCHEMA, handNoteSpec, NOTE_PLACE_OPTIONS } = __testing as any;
const SRC = readFileSync(new URL("../src/frontend.ts", import.meta.url), "utf8");

const field = (key: string) => {
  for (const g of SCHEMA) for (const f of g.fields) if (f.key === key) return f;
  return null;
};

describe("the role and the place of a note typed with Retry with a note", () => {
  test("by default it is a System note, where Where the notes go puts the refusal notes", () => {
    expect(CONFIG.handNoteRole).toBe("system");
    expect(CONFIG.handNotePlacement).toBe("");
    expect(handNoteSpec(CONFIG)).toEqual({ role: "system", placement: CONFIG.refusalNotePlacement });
  });

  test("each of the three roles is sent as it is", () => {
    for (const role of ["system", "user", "assistant"])
      expect(handNoteSpec({ ...CONFIG, handNoteRole: role }).role).toBe(role);
  });

  test("a role that is not one of the three is sent as System", () => {
    for (const role of ["narrator", "", "System", null, undefined, 3, {}])
      expect(handNoteSpec({ ...CONFIG, handNoteRole: role }).role).toBe("system");
  });

  test("a place of its own wins over Where the notes go", () => {
    for (const place of ["after", "before", "start", "end"])
      expect(handNoteSpec({ ...CONFIG, refusalNotePlacement: "before", handNotePlacement: place }).placement).toBe(place);
  });

  test("an empty place follows Where the notes go", () => {
    for (const shared of ["after", "before", "start", "end"])
      expect(handNoteSpec({ ...CONFIG, refusalNotePlacement: shared, handNotePlacement: "" }).placement).toBe(shared);
  });

  test("a place that is not a place follows Where the notes go too", () => {
    for (const place of ["middle", "After", null, undefined, 0])
      expect(handNoteSpec({ ...CONFIG, refusalNotePlacement: "start", handNotePlacement: place }).placement).toBe("start");
  });

  test("with neither a place, it goes after the last message, the same as the backend", () => {
    expect(handNoteSpec({ handNotePlacement: "", refusalNotePlacement: "nowhere" }).placement).toBe("after");
    expect(handNoteSpec(null)).toEqual({ role: "system", placement: "after" });
  });
});

// A saved choice is held to the list of a pick when settings are loaded:
// anything not in it becomes the first entry. So the first entry has to be
// the default, and the lists have to hold exactly what handNoteSpec accepts.
describe("the two settings in the panel", () => {
  const role = field("handNoteRole");
  const place = field("handNotePlacement");
  const shared = field("refusalNotePlacement");

  test("both are picks", () => {
    expect(role && role.type).toBe("pick");
    expect(place && place.type).toBe("pick");
  });

  test("the role offers the three roles, System first", () => {
    expect(role.options.map((o: any) => o.value)).toEqual(["system", "user", "assistant"]);
    expect(role.options[0].value).toBe(CONFIG.handNoteRole);
  });

  test("the place offers Same as Where the notes go first, then the same places as Where the notes go", () => {
    expect(place.options[0]).toEqual({ value: "", label: "Same as Where the notes go" });
    expect(place.options[0].value).toBe(CONFIG.handNotePlacement);
    expect(place.options.slice(1)).toEqual(NOTE_PLACE_OPTIONS);
    expect(shared.options).toEqual(NOTE_PLACE_OPTIONS);
  });

  test("every place offered is one handNoteSpec sends as it is", () => {
    for (const o of place.options.slice(1))
      expect(handNoteSpec({ handNotePlacement: o.value, refusalNotePlacement: "after" }).placement).toBe(o.value);
  });

  test("the rows sit together under the Retry with a note heading, with the two switches", () => {
    for (const key of ["noteRetryInExtras", "noteRetryOnReply", "handNoteRole", "handNotePlacement"])
      expect(field(key) && field(key).run).toBe("noteRetry");
  });

  test("the two switches are on by default", () => {
    expect(CONFIG.noteRetryInExtras).toBe(true);
    expect(CONFIG.noteRetryOnReply).toBe(true);
  });
});

describe("where the settings are kept", () => {
  const cats = (() => {
    const i = SRC.indexOf("const EXPORT_CATEGORIES");
    const block = SRC.slice(i, SRC.indexOf("\n  ];", i));
    const out: Record<string, string[]> = {};
    for (const m of block.matchAll(/id: "([a-z]+)",[\s\S]*?keys: \[([\s\S]*?)\]/g))
      out[m[1]] = [...m[2].matchAll(/"([A-Za-z]+)"/g)].map((x) => x[1]);
    return out;
  })();

  test("the role and the place go with the other note settings in a backup", () => {
    expect(cats.refusal).toContain("handNoteRole");
    expect(cats.refusal).toContain("handNotePlacement");
    expect(cats.refusal).toContain("refusalNotePlacement");
  });

  test("the two switches go with the other ways to reach it", () => {
    expect(cats.retry).toContain("noteRetryInExtras");
    expect(cats.retry).toContain("noteRetryOnReply");
    expect(cats.retry).toContain("showExtrasToggle");
  });

  test("a note preset does not carry them", () => {
    const m = SRC.match(/only: \[([^\]]*)\]/);
    expect(m).toBeTruthy();
    const only = [...m![1].matchAll(/"([A-Za-z]+)"/g)].map((x) => x[1]);
    expect(only).toEqual(["refusalNotes", "refusalNotePlacement"]);
  });
});
