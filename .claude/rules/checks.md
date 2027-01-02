---
paths:
  - "test/**"
  - "scripts/**"
  - "setup.sh"
  - ".github/**"
---

# Checks

Read this when asked to double check, and before a push to `stable`.

## A double check

- A double check covers more than the code just changed. It also covers the
  places that are easy to miss:
  - `setup.sh` and the workflow in `.github`.
  - `bun scripts/personal.ts --all`, and a read of the change for private names.
  - `SECURITY.md` and `docs/privacy.md`, against the permissions in
    `spindle.json`.
  - Every link and anchor in the docs.
  - Comments, tests and docs that still describe something removed.
  - After a rename shown to people, the old name in comments, docs, the unit
    tests and the browser checks. A test that matches a label by its text
    fails only when it runs.
  - Names that nothing uses, and names only the tests use.
  - The README and the descriptions in `spindle.json` and `package.json`.
  - How the two extensions work together, such as the event Auto Retry sends
    when it adds a reroll, and whether Auto Foley plays a reply Auto Refine is
    still rewriting.
  - How it behaves with another extension's panel, widget or pop-up open.
  - Every retry path: the number of tries sent against the setting, Stop
    before, during and between tries, a chat switch or a reload in the middle,
    and nothing paid for twice.
  - Counts, lists and saved markers after a delete, an undo or a reload, and
    with two tabs, two devices or two accounts.
  - A read that fails and a save right after it.
  - A question of our own left open while what it asks about changes.
  - Odd text and old files: empty, very long, emoji, right-to-left, languages
    with no spaces, regex characters in a name, a wrong type in a saved file.
  - Every button that replaces or deletes something the user wrote. It asks
    first.
- Look in places nobody asked about, even when a problem there is unlikely.

## The browser checks

- The browser checks load Lumiverse's own page-wide CSS, `HOST_CSS` in
  `test/ui.mjs`, copied from `frontend/src/theme/reset.css` and `global.css`
  in `~/lumiverse-src`. Lumiverse styles some elements everywhere, such as
  sliders, and text boxes on a phone. A rule for one of those needs a selector
  that outranks Lumiverse's. When the Lumiverse copy changes, compare
  `HOST_CSS` with those two files.
- A check of how something looks reads what is drawn, from a screenshot, not
  the value the code set. A slider's track and knob are the usual case. To
  read an edge or a shadow, draw the element twice, once with that effect
  turned off, and count what differs. A box at a fractional position puts its
  border in a different row each time, so rows read by position mislead. A
  check that presses a button moves the pointer off it before letting go, so
  the press does nothing.
- `test/lumiverse-themes.json` holds the colors Lumiverse's own theme engine
  writes, dark and light. `bun scripts/engine-themes.ts` writes it again from
  a Lumiverse clone, which `setup.sh` puts in `~/lumiverse-src`.

## Tests

- `test/preset-shapes.test.ts` holds whole replies in the shapes presets and
  other extensions have a model write, and finished and cut replies in 14
  languages. The replies are the same in all three extensions. Every release
  passes it. When a preset, a tracker or another extension comes up, look up
  the exact text it asks the model for, in its own file or source, and add its
  shape here with made-up names and words. Try it closed, left open, with the
  closer or the opener missing, with spaces in the names, first, last and in
  the middle, and next to toned dialogue.
- Before a release that changes how a reply is read, run the blocks of real
  presets, when the owner has passed any on, through all three: whole, cut at
  several places, with either tag missing, first, last and in the middle. The
  presets' own words never go in the repository. Run what other extensions ask
  the model for too, such as scene cues, choices and styled words, and the
  usual status panels. Read the format in the extension's own source first.
- A new check has to be seen failing: break the rule it guards in `dist`,
  watch that check fail, then put `dist` back.
- Never swap `dist` for an old copy while a long suite runs on it. The suite
  reads `dist` as it goes, and reports the old copy's failures as real. Run a
  failure from a full run again on its own before treating it as a bug.
- Test fixtures use their own made-up characters and their own thinking
  format. Do not copy the owner's character names or thinking format into
  tests.
- Refusal and cut-off detection has corpus tests in
  `test/detection-corpus.test.ts` and `test/truncation-corpus.test.ts`. A new
  pattern gets a line in the corpus that it catches and one close to it that
  it must not.
