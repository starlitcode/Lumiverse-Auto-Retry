// How a note typed with Retry with a note is sent.
//
// Two settings decide it: Send your note as, a role, and Where your note goes,
// a place in the prompt. The place is its own setting, apart from Where the
// notes go, which is hidden while the refusal notes are off. A saved copy can
// hold anything, such as a hand-edited backup, so a role or a place that is
// not one falls back rather than going to the backend as it is.
//
// Run with: bun test

import { expect, test, describe } from "bun:test";
import { readFileSync } from "node:fs";
import { __testing } from "../src/frontend";

const { CONFIG, SCHEMA, handNoteSpec, carryHandNotePlace, NOTE_PLACE_OPTIONS } = __testing as any;
const SRC = readFileSync(new URL("../src/frontend.ts", import.meta.url), "utf8");

const field = (key: string) => {
  for (const g of SCHEMA) for (const f of g.fields) if (f.key === key) return f;
  return null;
};

describe("the role and the place of a note typed with Retry with a note", () => {
  test("by default it is a System note, after the last message", () => {
    expect(CONFIG.handNoteRole).toBe("system");
    expect(CONFIG.handNotePlacement).toBe("after");
    expect(handNoteSpec(CONFIG)).toEqual({ role: "system", placement: "after" });
  });

  test("each of the three roles is sent as it is", () => {
    for (const role of ["system", "user", "assistant"])
      expect(handNoteSpec({ ...CONFIG, handNoteRole: role }).role).toBe(role);
  });

  test("a role that is not one of the three is sent as System", () => {
    for (const role of ["narrator", "", "System", null, undefined, 3, {}])
      expect(handNoteSpec({ ...CONFIG, handNoteRole: role }).role).toBe("system");
  });

  test("each of the four places is sent as it is, whatever Where the notes go says", () => {
    for (const place of ["after", "before", "start", "end"])
      expect(handNoteSpec({ ...CONFIG, refusalNotePlacement: "before", handNotePlacement: place }).placement).toBe(place);
  });

  test("a place that is not one goes after the last message, the same as the backend", () => {
    for (const place of ["middle", "After", "", null, undefined, 0])
      expect(handNoteSpec({ ...CONFIG, refusalNotePlacement: "start", handNotePlacement: place }).placement).toBe("after");
    expect(handNoteSpec(null)).toEqual({ role: "system", placement: "after" });
  });
});

describe("settings saved with the old blank choice keep their place", () => {
  test("a blank place takes the refusal notes' place, or after the last message", () => {
    for (const shared of ["after", "before", "start", "end"])
      expect(carryHandNotePlace({ handNotePlacement: "", refusalNotePlacement: shared }).handNotePlacement).toBe(shared);
    expect(carryHandNotePlace({ handNotePlacement: "" }).handNotePlacement).toBe("after");
    expect(carryHandNotePlace({ handNotePlacement: "", refusalNotePlacement: "nowhere" }).handNotePlacement).toBe("after");
  });

  test("a place of its own is kept", () => {
    expect(carryHandNotePlace({ handNotePlacement: "start", refusalNotePlacement: "end" }).handNotePlacement).toBe("start");
  });

  test("settings saved before the setting existed take the refusal notes' place", () => {
    expect(carryHandNotePlace({ refusalNotePlacement: "end" }, true).handNotePlacement).toBe("end");
    expect("handNotePlacement" in carryHandNotePlace({ maxRetries: 3 }, true)).toBe(false);
  });

  test("a preset without the setting leaves the reader's own choice alone", () => {
    expect("handNotePlacement" in carryHandNotePlace({ refusalNotePlacement: "end" })).toBe(false);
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

  test("the place offers the same four places as Where the notes go, After the last message first", () => {
    expect(place.options).toEqual(NOTE_PLACE_OPTIONS);
    expect(place.options[0].value).toBe(CONFIG.handNotePlacement);
    expect(shared.options).toEqual(NOTE_PLACE_OPTIONS);
  });

  test("every place offered is one handNoteSpec sends as it is", () => {
    for (const o of place.options)
      expect(handNoteSpec({ handNotePlacement: o.value, refusalNotePlacement: "after" }).placement).toBe(o.value);
  });

  test("the rows sit together under the Retry with a note heading", () => {
    for (const key of ["handNoteRole", "handNotePlacement"])
      expect(field(key) && field(key).run).toBe("noteRetry");
  });

  test("it opens from the settings, the Extras menu and the floating button's menu, and not from the panel or a reply", () => {
    expect("noteRetryInExtras" in CONFIG).toBe(false);
    expect("noteRetryOnReply" in CONFIG).toBe(false);
    expect(SRC).not.toContain("data-ar-note-slot");
    expect(SRC).toContain('id: "auto-retry-note"');
    expect(SRC).toMatch(/key: "note", label: NOTE_RETRY_LABEL/);
    const opens = [...SRC.matchAll(/data-ar-note-open", "([a-z]+)"/g)].map((m) => m[1]).sort();
    expect(opens).toEqual(["settings"]);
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

  test("a note preset does not carry them", () => {
    const m = SRC.match(/only: \[([^\]]*)\]/);
    expect(m).toBeTruthy();
    const only = [...m![1].matchAll(/"([A-Za-z]+)"/g)].map((x) => x[1]);
    expect(only).toEqual(["refusalNotes", "refusalNotePlacement"]);
  });
});
