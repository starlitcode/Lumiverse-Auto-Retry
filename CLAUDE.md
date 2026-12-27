# Working on Auto Retry

Auto Retry is a Lumiverse extension built on Spindle. Its sister extensions are
[Auto Refine](https://github.com/starlitcode/Lumiverse-Auto-Refine) and
[Auto Foley](https://github.com/starlitcode/Lumiverse-Auto-Foley), and the three
are kept in step: a fix to something they share, such as how a switch or a
field row behaves, goes into all of them. Auto Refine is the closest twin. Treat them as twins: the same thing has the same name,
the same wording and the same behavior in both, such as **Extra thinking tag
names**, the thinking formats, the put-back and replaced-reply storage, and the
motion of bulk buttons.

## Branches and releases

- Work happens on `testing`. `stable` is what users install, and it only moves when
  the owner says to release.
- `testing` is the default branch. Commit straight to it. When the owner says
  to push to `stable`, push to `stable`.
- Do not make any other branch, such as a
  `claude/...` branch, unless the owner asks for one. This holds even when a
  session names a branch to work on.
- After a release, bring `stable` into `testing` with a merge. Never reset or
  force-push `testing`. People install from it, and Lumiverse cannot update a copy
  whose branch history was replaced.
- A release is dated the day the owner releases it to the public, which is
  the day the owner says it is announced. It is not dated by the day it goes
  to `stable`. Until the owner says it is announced, its date is the day it
  went to `stable`, and it moves to the announced day once the owner says so.
  Use US Eastern time (America/New_York), not UTC.
- Every date and time uses US Eastern time (America/New_York), not UTC.
  Make every commit with `TZ=America/New_York`, so its time is Eastern.
- Versions follow semver. A patch only fixes things. Adding anything is a minor
  version. Bump `spindle.json`, `package.json` and the `VERSION` constants together.
- A version is released once the owner says it is announced, not when it goes to
  `stable`. Until then, new work joins that same version and its changelog entry,
  even if it is already on `stable`. Only start a new version after the owner
  says the last one is announced.
- When the owner says a version is released, that means it is announced. Work
  after that goes into the next version, even on the same day.

## Skills

Two skills are available. Load them before starting work.

- `lumiverse-extension-creator`: for anything about the extension itself, such
  as Spindle, the manifest, the panel, the backend, storage and the tests.
- `code-helper`: for any code work, such as fixing bugs, reviews, tests,
  comments and the changelog.

## Build and checks

- The extension is built and tested against Lumiverse's `staging` version,
  which gets fixes and features before `main`. `setup.sh` clones `staging` to
  `~/lumiverse-src`, and a check against the host reads that branch. The
  README's Install section and the first answer in `docs/questions.md` say
  that `staging` is needed and that a problem from something `main` lacks
  is not supported.
- On a server that runs `main`, `stagingNotice` shows a window once with the
  steps to switch, for a phone or a computer, and a small drawn screen that
  acts them out. In that drawing, what a step points at, such as the sparkle
  tab, the gear and Switch to staging, is drawn with detail, and the rest
  stays plain boxes. Its colors come from the theme, so it is light in a
  light theme and dark in a dark one. The sparkle tab hangs off the drawer,
  as in Lumiverse, so it stays in sight once the drawer is open. The pointer
  is aimed by measuring its target, dips as it presses, and what it presses
  goes down with it. On a step that only reads, it presses nothing. The mark
  between **On a phone** and **On a computer** flows. Its words take the
  page's own font and Lumiverse's font size setting. It fades in and out with
  `easeModal`, one frame at a time, as every pop-up in Lumiverse's own window
  does. It warns and never stops the extension. Escape closes it too, and
  the key stops there: Lumiverse closes an extension's window only with its
  X or a tap outside, and leaves Escape to the extension.
  The branch comes from the backend (`lumiverse_branch`,
  `spindle.version.getBranch`). Lumiverse Desktop and the Android app with
  its own server are not told, since they cannot switch. Its read mark,
  `stagingSeen`, follows the account. The window is shared with other
  extensions through the `data-lv-staging-guide` marker and the `.others`
  line in its open shadow root, so keep both. The code is the same in all
  three extensions: a change goes into all of them. The idea and the shared
  window are from Mousepad's Lumiverse update guard, credited in the README.
- `src/` is the source. `dist/` is committed, readable, and is what Lumiverse
  loads. `bun run build` makes `dist` from `src`, and both go in the same commit.
  Never edit `dist` by hand.
- `setup.sh` gets a cloud session ready: packages, Eastern time, a Lumiverse
  source copy, and checks on the branch and on `dist`. A cloud session with only
  this repo runs it by itself when it starts. A session with both extensions
  does not, so run `bash setup.sh` in each repo first. It only runs in the
  cloud, never on your own computer.
- `bun run check` is types and the unit tests. The backend tests run
  `dist/backend.js` in a sandbox, so build before testing.
- `bun run test:ui` drives the built `dist/frontend.js` in headless Chromium.
- `bun run test:ui:only "name"` runs only the browser check sections whose title
  holds that name. The full suite takes several minutes. Run the full suite
  before anything goes to `stable`.
- The browser checks load Lumiverse's own page-wide CSS, `HOST_CSS` in
  `test/ui.mjs`, copied from `frontend/src/theme/reset.css` and `global.css`
  in `~/lumiverse-src`. Lumiverse styles some elements everywhere, such as
  sliders, and text boxes on a phone. A rule for one of those needs a
  selector that outranks Lumiverse's. When the Lumiverse copy changes,
  compare `HOST_CSS` with those two files.
- A check of how something looks reads what is drawn, from a screenshot,
  not the value the code set. A slider's track and knob are the usual case.
  To read an edge or a shadow, draw the element twice, once with that effect
  turned off, and count what differs. A box at a fractional position puts
  its border in a different row each time, so rows read by position mislead.
  A check that presses a button moves the pointer off it before letting go,
  so the press does nothing.
- `test/lumiverse-themes.json` holds the colors Lumiverse's own theme engine
  writes, dark and light. `bun scripts/engine-themes.ts` writes it again from a
  Lumiverse clone, which `setup.sh` puts in `~/lumiverse-src`.
- A double check covers more than the code just changed. It also covers the
  places that are easy to miss:
  - `setup.sh` and the workflow in `.github`.
  - `SECURITY.md` and `docs/privacy.md`, against the permissions in `spindle.json`.
  - Every link and anchor in the docs.
  - Comments, tests and docs that still describe something removed.
  - After a rename shown to people, the old name in comments, docs, the
    unit tests and the browser checks. A test that matches a label by its
    text fails only when it runs.
  - Names that nothing uses, and names only the tests use.
  - The README and the descriptions in `spindle.json` and `package.json`.
  - How the two extensions work together, such as the event Auto Retry sends
    when it adds a reroll.
  - How it behaves with another extension's panel, widget or pop-up open.
- Anything a person sets, picks to switch off, or has already answered
  follows the account, written with `spindle.userStorage` under their user
  id: settings, presets, prompts, the chats switched off, and the marks for
  notices already read. Only what belongs to one screen stays in the browser,
  such as where the panel sits. The browser's copy is used until the
  account answers, then the account's copy replaces it, and nothing is
  written to the account before that answer.
- Nothing reads, writes or presses inside another extension's part of the
  page. Lumiverse marks every such part with `data-spindle-extension-root`,
  `data-spindle-ext` or `data-spindle-modal`, and `OTHER_UI` holds those
  marks. Those marks hold a code for the install, not the extension's
  name. The name is in `data-spindle-ext-id`, and `isOwnPart` reads it, so
  the extension's own drawer, widget and pop-ups count as its own. The
  test pages mark the drawer the same way, with a code and the name. Another extension can draw its own chat, with its own input box and
  its own Regenerate button.
  - A tap on another extension's part of the page goes through, even when
    it also closes something of ours, such as a description.
  - Escape stops a reply only when Lumiverse used it. The key is read once
    every handler has had it (`defaultPrevented`), since another extension
    can take Escape for itself, such as a reader or a game closing.
  - A button inside a `<dialog>` that is not Lumiverse's own is never
    pressed. A window that holds nothing to answer is never hidden.
  - Another extension can hold a reply in a pop-up before it is sent. A
    reply waiting on one is not stuck, and an error that says the request
    was canceled is a stop.
  - Another extension can take its own block out of a reply after it is
    written. A write reads the message again first, and a hidden part that
    is gone is left out of the new text too.
- A file for the reader to save uses the page's own download, with a type
  that matches its name, as Lumiverse saves its own exports.
  `ctx.files.download` is not used: a Lumiverse Android app from before
  December 13, 2026 saves those files as their id with `.bin`.
- An update never breaks something that worked in the last one. Before a
  change to shared code is committed:
  - Work out who relies on the old behavior, and which switches lead to it.
    Test it with each of those switches on and off, not only as set by
    default.
  - Run the same inputs through the last announced build and the new one.
    Anything that worked in the old one still works in the new one.
  - A problem a user reported gets a test made from its shape, with made-up
    words. That test is never taken out or loosened to let a later change
    through.
- `test/preset-shapes.test.ts` holds whole replies in the shapes presets and
  other extensions have a model write, and finished and cut replies in 14
  languages. The replies are the same in all three extensions. Every release
  passes it. When a preset, a tracker or another extension comes up, look up
  the exact text it asks the model for, in its own file or source, and add
  its shape here with made-up names and words. Try it closed, left open, with
  the closer or the opener missing, with spaces in the names, first, last and
  in the middle, and next to toned dialogue.
- Before a release that changes how a reply is read, run the blocks of real
  presets, when the owner has passed any on, through all three: whole, cut at
  several places, with either tag missing, first, last and in the middle. The
  presets' own words never go in the repository.
  Run what other extensions ask the model for too, such as scene cues,
  choices and styled words, and the usual status panels. Read the format in
  the extension's own source first.
- A blank Braille character, U+2800, between words is a space: some presets
  have the model write one for every space. German and Czech close a
  quotation with the mark that opens one in English, and `evenMarks` turns
  such a pair into the English one, in place, before quote marks are counted.
- A new check has to be seen failing: break the rule it guards in `dist`, watch
  that check fail, then put `dist` back.
- A part that opens or closes with its height is moved by `stepFold`, one
  frame at a time. It is never a CSS transition. A transition runs on the
  clock: when the page is busy for a moment just after a tap, the next
  frame shows where the clock says the part should be, often the end, and
  the rows under it jump there. `stepFold` moves each frame by the time
  since the last one, but never by more than `FOLD_FRAME_MS`, so a busy
  moment only pauses the move. The busy moment can come from Lumiverse,
  another extension or the browser, even on a fast phone. The browser
  check "rows under a switch keep moving after a busy moment" holds the page busy after a tap and reads where the rows
  are on every frame.
- `stepFold` moves only the part that can be seen (`seenRoom`). A part
  taller than the room below its top, such as a section taller than a
  pop-up, opens mostly out of sight, and moved over its whole height the
  part in sight jumps. The rest of the height is set at once, out of sight.
  A browser check opens a tall part and reads what is in sight every frame.
  The cap only applies when less than half the move is in sight. A row
  added or removed by a press, such as a new note or a Log line, passes
  `whole` and moves over its whole height. Parts moving at the same time
  are kept in `moving`, so a row opening while rows above it close is
  measured with the room they give up.
- A part that closes past the end of its scroll box moves the box's scroll
  from the same step as its height (`drive` in `stepFold`), so the rows
  above come down while the rows below come up. The panel's root has
  `overflow-anchor: none`: left on, the browser moves the scroll by itself
  to hold a row in place, the rows above an opening part rise, and they jump
  when it lets go. The checks close a part near the end and open it again
  with the button focused, as a tap does.
- A press never reads the page and writes to it once for each row of a list.
  Each read after a write makes the browser lay the whole page out again,
  which can hold a phone still for up to a second. Read everything first,
  then write. The check "no press lays the page out again and again" presses
  every control in the settings and counts.
- A part opens over 300 ms and closes over 220 ms, both with the ease-out
  curve `[0, 0, 0.58, 1]`. A curve that moves a quarter of the way on the
  first frame reads as a jump, even when the rest is smooth. The last frame
  is drawn at the end itself and let go on the next, so the height lands
  exactly and the box does not step its last pixel or two when let go.
- `stepFold` sets the fade and the 4 pixel slide from the same step as the
  height. Opacity and transform are never left to a transition of their
  own: Chrome runs that on its own and keeps going while the page is busy,
  so the words fade out while the space stays open. The browser check
  "the words fade with the height, even on a busy page" reads the frames Chrome draws.
- Nothing a person writes has a character limit: notes, phrases and
  patterns are kept and sent whole.
- A list a person fills, such as tag names, words, swaps or saved prompts,
  is never cut off at a count. A cap drops entries with no warning.
  `test/no-caps.test.ts` fails on a list that stops at a fixed count. The panel and the
  server each clean a list, so a cap is taken out of both. A cap
  found anywhere else is reported to the owner, not left in place.
  The one exception is the retry notes, which stop at 10 (`MAX_NOTES`). The
  panel and the docs say so, and the owner is fine with it.
- `test/host-calls.test.ts` needs a `try {` within 60 lines above every
  `spindle.x.y(` call. Keep comments above the `try`, not between it and the call.
- Every built-in text sent to a model, prompts, notes and checks alike,
  uses none of the words or phrases it tells the model to cut, such as
  "just", "actually" or a stock phrase. A model copies the words it is
  given. A sentence that asks the model for nothing is cut. Built-in text
  works for a model that thinks and one that does not, and for a small
  local model as well as a large one.
- The built-in retry notes carry a mark worked out from their text. Changing
  their text tells every user who took them that they have changed, so do it on
  purpose.
- Any other default that changes after it was released goes in
  `MOVED_DEFAULTS`. A user still on the old one is then told, and can take the
  new one. A setting added in the version being written has no old value, so
  it is not listed.
- Refusal and cut-off detection has corpus tests in `test/detection-corpus.test.ts`
  and `test/truncation-corpus.test.ts`. A new pattern gets a line in the corpus
  that it catches and one close to it that it must not.
- A failed read of the account is not the same as nothing saved. A read that
  fails never leads to a write. A list or setting counts as read only after a
  read that worked. The panel warns once and tries the read again.
- A failed read or save of the account passes on what Lumiverse said, and
  the Log and the warning add it: "Lumiverse said: the disk is full."
- Lumiverse can drop a message from the panel to the backend with no error:
  while the backend restarts for an update, while the page has no
  connection, and in a tab that is not the active one. So:
  - a save or a removal carries an id, and the backend answers once it is
    kept;
  - until then the panel keeps it in the browser and sends it again;
  - at the next load, a change that never reached the account is sent up,
    unless another device saved since;
  - a request the panel waits on has a time limit, and says when it gives up.
- Never swap `dist` for an old copy while a long suite runs on it. The suite
  reads `dist` as it goes, and reports the old copy's failures as real. Run
  a failure from a full run again on its own before treating it as a bug.

## Thinking formats

- A block in one of the reader's **Extra thinking tag names** can be a
  tracker a preset writes at the end of the reply. A block counts as
  thinking in front of the reply only when words follow it (`wordsIn`).
  Comments, tags, blocks with a hyphen or a colon and blocks in these names are not
  words. Auto Refine uses the same rule. A quotation in a tag with a colon in
  its name, `<copper:low>"..."</copper:low>`, is words: the tag sets its color
  and tone.
  A closer in one of these names with no opener and no words after it, at
  the end of the reply, is a tracker whose opener the model left out: only
  the closer goes, and the story stays. A thinking closer with words after
  it still ends the thinking.
- A closer counts only for its own block. `thinkOpenedNeverClosed` takes the
  finished blocks out before it looks for one left open, since thinking that
  closed would otherwise hide a tracker the reply stopped inside.
- A tag on its own line with no closing tag counts as cut off, even one that
  only holds settings, such as `<relay-mark ref="k22">`. This is on purpose:
  the extension that asked for it may not read it without its closer. A
  reply that stopped inside a tag counts as cut off too (`markupLeftOpen`).
- A block a closed tag wraps is left out of the cut-off counts, such as
  quote marks and asterisks, whether its tag is HTML or one somebody
  invented (`withoutClosedContainers`).
- What a tracker holds is notes, never judged as story. `storyOf` takes
  finished trackers, comments, `<details>` panels and code blocks out before
  the refusal, loop and garbled checks. A thought in a tracker can read as a
  refusal, and like lines as a loop. A reply with nothing outside them is
  judged whole. A new check on the reply's text goes through `storyOf` too.
- Both extensions recognize the same thinking formats. A new one goes into both,
  with a test for it closed and a test for it opened with no closer, and a row
  in both docs tables (`docs/detection.md` in Auto Retry, `docs/prompt.md` in
  Auto Refine).
- A Prefix and Suffix saved on a connection in Lumiverse's Reasoning settings
  are read with `spindle.connections.list`, from `reasoning_bindings.settings`.
  The global Reasoning settings cannot be read by an extension.

## Writing

This covers code comments, docs, the changelog, the README, and every word
shown in Lumiverse.

- American spelling everywhere: color, gray, behavior, recognize, judgment,
  canceled, labeled, center. Never British spelling, in code, comments, tests,
  docs, the changelog, commit messages or panel text. Two exceptions, each
  with a comment saying why: a pattern that has to match what a model writes
  takes both spellings, such as `fulfill?`, and the old name of a saved
  setting is read once to move it to its new name.
- No em dashes, and no en dash used as one.
- No comma before a short tail that reads the same without it: "under 18
  with anything", "the Mixer on the Stage tab". Keep the comma where the
  tail belongs to the whole clause, or where it would read wrong without it.
- No list where every item starts with "a" or "an", such as "a person, a
  mood, a sound". Write "a person, mood or sound", or reword. A quoted
  phrase and a list of literal clichés stay as written.
- No clichés, no metaphors, no grand phrasing.
- Never the word "ship", in any form.
- Units are whole words in labels, hints, messages, the Log and Debug
  info: milliseconds, seconds, minutes, pixels, decibels. A label puts the
  unit in brackets, such as "Volume (decibels)". The percent sign stays,
  as in "(%)". A counter that ticks while something waits may use the short
  form, as "Retrying in 1m 30s" and "Writing, 4 s" do.
- No contractions in docs, the changelog, the README or text shown in the panel.
  The one exception is `docs/safety.md` in Auto Retry, which uses them.
- Comments describe the code as it is and why. They are not change notes.
- A hint under a field is one line, two at most. Detail goes in `docs/`.
- Text that only explains a part is help, and **Show help** hides it. It
  goes through `helpNote` in Auto Refine, `sectionDesc` or a field's hint in
  Auto Retry, and `hint` in Auto Foley. A status line or an empty list is
  not help: it uses `note` in Auto Refine or `plainNote` in Auto Foley,
  which always show.
- A warning or an error is always in a colored box with a "!" in front:
  orange for something to know, red for something that did not work. It is
  never plain gray words. This covers the line that answers a press, such as
  a name left empty. Use `data-ar-warned` for a warning on the
  panel, and `sayWrong` for the answer to a press. Good news and a count stay
  plain. The check "problems are said in a colored box" guards this.
- Write plainly and literally, for readers with a learning disability,
  dyslexia or autism: short sentences, one idea each, steps and bullets over long
  paragraphs. No figurative words such as "quietly", "hammers" or "breathes".
  This covers words borrowed from other crafts, such as "beats" for the events
  in a scene. Say "events" or "what happens".
- No clichés such as "deliberate", and no grand, old-fashioned or showy words.
- No dry, generic AI phrasing and no filler. Say the fact and stop.
- No opinions, moral or otherwise, in code, comments or docs. State what the
  code does. Advice that helps a user is fine.
- No announcements in comments. A comment never says what is new or what
  something used to do.
- Keep the panel and GitHub pages organized: short sections with headings,
  and detail in `docs/` rather than in the README.
- A complex feature is explained plainly, in this order: an **In short**
  list, then the steps in order, then what it sends, then one example with
  made-up names that follows a real case from start to end. Detail, limits
  and edge cases come after. Run every example through the real code before
  it goes in. The panel hint for the feature uses the same plain words.
- A setting that only matters while one switch is on sits straight under
  that switch, and shows only while it is on. It is not a card of its own.
- The README lists the docs in three groups: **Start here**, **Going
  further** and **About it**.
- When docs are trimmed, a sentence repeated on more than one page is kept in
  one place and linked from the others. Text that answers a real question
  stays, even when it is long.
- Every host call and every outside call handles failure and says what went
  wrong in words a user understands.
- Docs are for people who are not programmers. A technical word, such as
  token, selector or proxy, is said in plain words, or explained in a few
  words where it first appears on a page.
- `docs/questions.md`, **Questions people ask**, holds a short answer to each
  question people ask most, with a link to the detail. It is laid out the
  same in all three: one plain opening line, "Please read this page before
  you ask for help. Each answer is short, and links to the page with the
  detail." Each question is a bold line that ends with a question mark. The
  answer follows, and ends with "See [page](link)." on the same line, or on
  its own line after a list. No other lines point the reader elsewhere. When the owner passes
  on a question from a user, its answer goes there too. So does a question
  the owner asks while working on it. A question about a problem that has
  been fixed comes out with the fix, along with any section that only
  explains it. Before a push to `stable`, read every answer against the
  code, and fix or take out one that no longer matches. A problem with one
  cause and one fix is a question there. A problem with several causes to
  check in order goes on a troubleshooting page, as Auto Retry's
  `docs/troubleshooting.md` does. The README links it
  near the top and first under **Start here**. The panel's **Questions**
  link opens it, and shows with **Show help** on or off.

## The changelog

- Only released behavior. A bug that was made and fixed between two releases
  never reached anyone and is not listed.
- Before writing "Fixed" or "Changed", check the thing existed in the last
  announced version. Something added in this version is described as it is
  now, under "Added", never as a fix to something users had before.
- To check, read the code of the last announced version with `git show`,
  or run the check for the bug against that version's `dist`. If the bug is
  not in that version, it is not a fix. The same goes for the Discord post.
- Versions announced at the same time count as one release. A bug made in
  one of them and fixed in a later one of them never reached anyone, so it
  is not a fix. Check against the version announced before them.
- An announced entry keeps what it says. Wording in it that breaks the
  writing rules can be fixed at any time, as long as the facts stay the
  same. A correction of fact goes in the next version.
- An entry names a button, heading or setting as it was called in that
  version, even when the name holds a word the writing rules now ban, such
  as "Ships with it". A later rename goes in the version that made it.
- A fix that an announced version claimed and that did not work is listed
  again in the next version, as "Fixed again", saying which version claimed
  it and what it missed. The Discord post uses "Fixed again" as its lead.
- Credit for a report goes in the changelog, for example "Reported by a Discord
  user". Credit goes only to people the owner names.
- Whenever the owner passes on something from a user, such as a report, a
  request, a suggestion or a question, every changelog entry it leads to ends
  with the credit: "Reported by a Discord user." for a problem, "Suggested by
  a Discord user." for something new, "Asked about by a Discord user." for a
  question. Write it in the same commit as the entry. This covers every entry
  that comes from it:
  - the fix or the feature itself;
  - the same change made in the other extension;
  - a feature added after a user's question, even when the owner asks for it
    in their own words.
  Before a push to `stable`, read the owner's messages since the last release
  for anything that came from a user, and check each entry it led to.
- When a user opens a pull request, from Discord or anywhere else, the credit
  links that pull request instead of naming a Discord user. This gives them
  credit on GitHub. Use "Reported in", "Suggested in" or "Asked about in",
  such as "Reported in [pull request #12](https://github.com/starlitcode/Lumiverse-Auto-Retry/pull/12)."
  Add "which also suggested the fix" when it did. This holds whether or not
  the pull request is merged, and for every entry it leads to, in both
  extensions.

## Discord posts

A code block, in this shape and nothing else:

```
**Auto Retry vX.Y.Z**
- **Added: bold lead.** Plain prose.
- **Fixed: bold lead.** Plain prose.
- **Fixed again: bold lead.** Plain prose.
- **Changed: bold lead.** Plain prose.
```

No credits in the Discord post. They stay in the changelog.

The Discord post never mentions minors, age, or changes to the safety wording
and the **Made for adults** section. Those stay in the docs and the changelog.

Keep the post short, but give each line enough to be understood. Each line
says what changed and what the user will notice, in two plain sentences, three
at most. Leave out background, lists of colors or options, and other detail
the changelog already explains.

Write the Discord post each time a version is pushed to `stable`, and give it
to the owner in the reply. A push that changes nothing users see, such as a
change to CLAUDE.md, has no post.

The Discord post never mentions GitHub unless the owner asks for it. It says
only what users see in Lumiverse. A change that is only in the docs, the
README or anything else on GitHub has no line in the post. It stays in the
changelog.

## Phones and laptops

Every change to the panel or the page has to work on a phone and on a laptop.

- Check it at a phone width (about 360 to 420 pixels, touch) and at a laptop
  width (about 1280 pixels, mouse). A browser check or a screenshot at each
  counts. Say which was done.
- Nothing may run off the side, overlap, or need sideways scrolling.
- Tap targets on a phone are at least 32 pixels high.
- A row of tabs never cuts a name short. When the names do not fit on
  one line, as on a phone that draws text wider or in a narrow drawer,
  `fitTabs` puts the tabs in two rows of equal columns, or more. Each
  name is measured from its text, so a tab the row stretched does not
  count as needing room. The row is fitted again when it comes back into
  the page, since Lumiverse takes the drawer tab out while its Settings, where
  UI Scale is changed, is open.
- Words that do not fit their line wrap to a second line, on a phone and
  on a laptop. Nothing is cut off with "…" (`text-overflow: ellipsis`) or
  hidden past the edge. A dropdown, which cannot wrap, and a tab's name,
  which `fitTabs` makes room for, are the only exceptions. The browser
  checks look for words cut off with dots.
- Use hover where hover helps on a laptop, such as a highlight or a title on a
  button. Hover is only ever an extra. Phones have no hover, so everything a
  hover shows or does must also work with a click or a tap.
- Use a click or a tap for anything that does something or opens something.
- A number is typed in a box, held to its range when the box is left, the
  same in all three extensions. A slider is only for a value set by eye or
  by ear: the hue, saturation and lightness of a color, a picture's zoom,
  and a volume, such as Auto Foley's Mixer and floating player.
- **Debug info** is laid out the same in all three. A control for each
  part, whose name says everything in that part: a switch in Auto Refine
  and Auto Foley, as on the rest of their panels, and a tick box in Auto
  Retry. Each keeps its own look on purpose. Then **Build preview**,
  **Expand** and **Copy** in one row, with Copy as the main button. Then the
  report in a box of 8 lines that can be edited, kept when the panel is
  drawn again. Then a line that says how a press went, including a copy
  that failed. Only Build preview builds the report: Expand opens the
  box as it is, even empty, and Copy on an empty box says to build first.
- The Log has its Copy and clear buttons at its top. **Show in the Log**
  is a fold in Auto Refine and Auto Foley, and settings in Auto Retry.
- Every dropdown filled from the reader's things is organized under
  headings. Connections go under their provider, as **Which connection**
  does. A list of presets puts the built-in ones under **Comes with it** and
  the reader's own under **Yours**. Things the reader keeps in folders or
  groups, such as saved audio or the cast, go under those. Check every new
  dropdown for this before it is called done.
- Settings, prompts and presets move between devices and people only through
  **Export to file** and **Import from file**. No part of the panel has a
  share or add-from-file button of its own.
- Every dropdown has the drawn arrow: a small rotated square with two
  borders, in the theme's muted text color, on a box around the dropdown.
  Folds and section headings use the triangles ▶ and ▼. The browser's own
  dropdown arrow and the smaller ▸ and ▾ are not used.
- Each entry an extension adds to a menu Lumiverse draws, such as the
  Extras menu, has a mark of its own. All three extensions put entries in
  the same menu, so two entries with one mark are hard to tell apart. Only
  the entry that is the extension itself, such as Auto Retry settings, Auto
  Refine's Refine the latest reply or Auto Foley's tab, carries the
  extension's own mark. An on/off entry shows the power sign, with a line
  through it while off. A floating button keeps the extension's mark, with
  a line through it while off, since it has no label to say so. The switch
  for the chat on screen is a speech bubble with the power sign in it, with
  a line through it while that chat is off: square in Auto Retry, round in
  Auto Refine, and with sound waves beside it in Auto Foley. It is in the
  Extras menu on the same terms as the extension's other entries there, and
  in the floating button's menu.
- Lumiverse's **UI Scale** zooms the whole page. A size read with
  `getBoundingClientRect` is in zoomed screen pixels, and a size written to a
  style is in CSS pixels. Convert before writing one back, as `cssHeight`
  does, or a row opens to the wrong height and jumps at the end. Browser
  checks for size and motion run at zoom 1, 1.25 and 0.85.
- The scale itself is in `--lumiverse-ui-scale` on `<html>`, and `uiScale`
  reads it. The zoom is on the body, so the zoom of `<html>` always reads
  as 1. A floating widget is placed and sized in CSS pixels: the screen is
  `window.innerWidth` divided by `uiScale()`, and a place read off the
  screen is divided by it before it is kept. Lumiverse draws a widget at
  least 12 pixels from every edge.
- A box fitted to a measured height leaves one pixel spare. Heights are read
  as rounded whole numbers, and with UI Scale on the real height can have a
  fraction in it. A box fitted exactly can then overflow by less than a pixel
  and scroll, with a second scroll bar. A check for this sets `scrollTop` very
  high and reads it back as 0, at every UI Scale step from 50% to 150%. It
  never compares `scrollHeight` with `clientHeight`, which can read as equal
  while the box still scrolls.
- No text box, text area or number box is focused by the code on a touch
  screen. Focus opens the phone's keyboard. With a mouse, focus can go where it
  helps.
- Lumiverse's **Glass effects** puts `data-glass` on `<html>`, and
  **Liquid glass** adds `data-liquid-glass`. The panel follows Lumiverse:
  - A pop-up follows Lumiverse's own. Under Glass effects it stays solid
    with the larger shadow, and the dim shade behind it is blurred. Under
    Liquid glass it takes the liquid tint, a blur of at least 10 pixels and
    the light edge. A pop-up is not sticky, so its blur is safe.
  - The settings window is Lumiverse's own frame around the panel. It is
    marked so it turns to glass with Liquid glass, as Lumiverse's pop-ups do.
- A big editor, opened with Expand, keeps what was typed when it is closed
  by a tap outside the box or by Escape, as Done does. Only Cancel throws
  the text away, so a stray tap never loses an edit. The check "the full-size
  editor keeps what was typed unless Cancel is pressed" guards this.
- Each part of the panel has one scroll area at most. A box whose content fits
  never scrolls. Where scrolling is needed, the bar is thin and takes no space.
- Every "?" description opens next to its own row. A row is never built inside
  another row's element. If it is, the "?" finds the outer row, and the
  description opens above the whole block, far from the button.

## Motion

Motion stays calm: nothing flashes, and nothing moves busily. The rules below
are the defaults. An effect the owner asks for overrides them.

- The dim behind a pop-up or a big editor fades its color, never its
  opacity, and its blur is on a layer of its own (`::before`) that grows
  from nothing at the same pace. While a box's opacity moves, Chrome draws
  it as a layer of its own, and a blur in it comes on all at once at the end.
- Fades and slides come first. Anything that appears or goes, such as
  a pop-up, a card, an editor, a notice or a description, fades in and out
  and slides a little. It never grows or zooms.
- Toggles, such as a switch or a tick box, may zoom, bounce or use whatever
  effect the owner asks for.
- Widgets, such as the floating button, are more complex, and these rules do
  not bind them. The owner decides how they move. Without a request, choose
  what suits the widget.
- A glow or a light-up is slow and runs once, so it reads as a glow and
  never as a blink. Nothing flashes more than once.
- Something that comes and goes with a switch opens and closes smoothly. Its
  space opens and closes over several frames, so the rows under it move with
  it, and it fades and slides 4 pixels. Nothing pops in or out between two
  frames.
- A line that says how a press went, such as "Nothing changed.", goes at
  the next press in its area once that press is over, after its click. A
  press that says the same words again leaves the line where it is, and new
  words take its place without the rows under it jumping. Taken away as the
  finger landed, the line closed and opened again at every tap.
- Reduce motion, from the panel or the device, turns all of it off. A part
  that would change size keeps its size, since a size change with no movement
  is a jump.
- Move opacity and position where possible, which is cheap to draw.
- Buttons and the open tab are raised like keys, the same in all three
  extensions. A button has a 2 pixel edge along its bottom in its own text
  color at 30%. The open tab has a 1 pixel accent edge and a 3 pixel bottom
  edge in the accent's text color. Pressed, either goes down 2 pixels over
  60 ms, with its edge as it is: an edge that changed with the press went
  off and on in one frame on a phone, which read as a flicker. Let go, it
  comes back over 180 ms with a small spring. The press
  rules sit inside `@media (prefers-reduced-motion: no-preference)` and
  behind the Reduce motion attribute, so either setting keeps the edge and
  stops the movement. A menu entry, which is a row of a list, stays flat.
  A tapped tab springs back up as it opens, even where the panel is drawn
  again. The values live in one place in each extension: the `KEY_*`
  constants, with Auto Retry's `[data-ar-btn]` rule beside them. A button
  at the bottom edge of a box that clips needs 3 pixels under it, or its
  edge is cut off while held. The check "no pressed button is cut off"
  guards this.
- The mark on the open tab of the Log, its fill and edge, flows to the tab
  picked (`flowMark`), as the owner asked, the same in all three extensions:
  the near side goes first and the far side follows, like water. It is one
  piece moved by the code, one frame at a time. While it moves, no tab draws a mark of its own. A fill that
  fades while the edge moves at once shows two tabs half marked, which reads
  as a flicker. The check "the open tab's mark flows to the tab picked"
  guards this.
- Nothing that fades or slides in a box that fills the drawer goes below its
  own place, not by one pixel, or the drawer's scroll bar shows for a moment.
  The check "Clear on the Log shows no scroll bar" guards this.
- A press on a touch screen does not rely on `:active` alone. On a phone,
  Chrome can draw `:active` late for a short tap, or not at all, often
  just after an update or an idle spell. A touch marks the button or tab
  with a `-down` attribute of the extension's own as the finger lands, so a
  light, quick tap is seen pressed. It keeps the mark for at least 90 ms and
  two frames, and drops it on pointercancel, so a touch that turns into a
  scroll lets the key straight back up. The press rules
  read the mark as well as `:active`. A mouse press is left to `:active`.
  While marked, the key is moved by the code one frame at a time, with a
  `--…-press` value from 0 to 1, as `stepFold` moves a part: down, held,
  then the spring, each frame capped at `FOLD_FRAME_MS`. It is never a CSS
  transition: just after an update or a long idle, a phone can take longer
  to draw a frame than the whole press lasts, and a transition on the clock
  is over before it is seen. `KEY_PRESS_MS`, `KEY_SPRING_MS` and their curves
  hold the numbers.
  A key drawn again while pressed, as the panel is just after an update,
  hands the press to the new key at the same spot with the same words.
  The check "a press is drawn on a busy page" guards this, with slow
  frames and a key drawn again as well.

## Notifications

Notifications stay few. Each extension sends one
only where it is needed, and leaves it out where it is not.

- Send a notification when nothing else on screen shows what happened. For
  example, Auto Retry's floating button can turn it on or off with the panel
  closed, so it says whether it is now on or off.
- Send none when the screen already shows the change. A switch in the panel
  or a Save in the settings shows its own new state.
- Warn when something could not be done, saved or remembered. Nothing else on
  screen says so.
- Before adding a notification, check whether the panel, a card or the status
  line already shows the same thing. If it does, leave the notification out.
- Copying and pasting send no notification. The phone or computer shows its
  own. Only a copy that fails warns, since nothing else says so.

## Talking to the owner

Replies to the owner are plain, and never contradict themselves.

- Say what was changed, plainly, in one statement. Do not say something is
  meant to work one way and then change it to work another way in the same
  message.
- If something the owner reports is working as designed, say so and ask
  whether to change it. Do not change it and also defend the old way.
- When a report is about how something looks or behaves, the fix is what the
  owner asked for. Reword a message instead only if the owner agrees.
- After a change, say exactly what is different now, not what it used to be
  meant to do.
- Never state something unchecked as fact. Before saying how another
  product works, such as a provider's website, Fish Audio or Lumiverse,
  check its code or docs. If it cannot be checked, say so plainly. This
  matters most in a reply the owner will send to a user: the owner sends it
  under their own name, so an unchecked claim becomes misinformation from
  them.
- A provider moves its dates, prices and limits. Read its page again right
  before writing one down, in docs, the panel or a reply, and say it the way
  the provider does: "the earliest" is not "on".

## Rules from the owner

- The extensions are about giving people control. Nothing sent to a model is
  hidden: every built-in prompt, check and instruction can be read in the panel
  and changed there, with a way back to the built-in version.

- Auto Retry's settings are a small pop-up over the chat, as the owner wants
  them. Do not move them into the drawer. The way in is the settings button
  in the chat's row of controls (`showChatButton`, the `chat_actions`
  mount), where Auto Refine's button is. Not the row with the text box,
  which is too narrow on a phone. **Auto Retry settings** is in the Extras
  menu only while that button is off or Lumiverse has no place for it, so
  one of the two is always there.

- Never merge, approve or push to a pull request opened by anyone else,
  whether a user or another AI agent, unless the owner says to merge that
  pull request. This holds even when it looks safe. Instead:
  - read every file it changes and check it for security, as for any outside
    code;
  - write the change in this repo yourself if it is worth having;
  - credit the pull request as the changelog rules say;
  - leave closing it, and any reply to it, to the owner unless asked.

- A pull request the owner makes to someone else's project, Lumiverse
  included, is written the way that project's creator writes. Read their
  contribution rules, use their template as it is, and copy the form of their
  own commit subjects, code and comments. The rules in this file about
  comments and wording do not apply there. Leave out "generated with" lines.
- Never reveal anything personal the owner shares: email addresses,
  locations, IP addresses, chat conversations, persona names or character
  names. Not in code, tests, docs, the changelog, commit messages, pull
  requests or replies, and never say that any of these belong to the owner.

- Never mention anyone else's extension, in code, docs or anywhere else,
  unless the owner asks for it, as in the README credits. Never say that
  something was taken from another extension.
- If a page, file or doc cannot be opened or read, stop and ask the owner for
  a PDF or a copy of it. Do not guess what it says.
- Test fixtures use their own made-up characters and their own thinking format.
  Do not copy the owner's character names or thinking format into tests.
- Examples are made up fresh, in prompts, checks, docs, tests, the changelog and
  panel text. When the owner shows a line or an example to explain a problem,
  do not reuse it or a close copy of it. Write a new one that shows the same
  thing.
- Something that is inconsistent and wrong can be fixed without asking first.
- The extensions are made for adults, 18 and older. Lumiverse itself is not
  an adult app: anyone can use it, and it has no adult content of its own.
  Never write that Lumiverse is built for adults.
- The README says this in one short **Made for adults** section near the end,
  above Credits: who the extension is for, that it is not for sexual content
  involving minors, that the owner does not help anyone under 18 with
  anything, and one link to
  the details. Nothing more. The details live in the docs: **About age** in
  Auto Retry's `docs/detection.md`, and **The one thing they do not edit** in
  Auto Refine's `docs/prompt.md`.
- The README never grows with extra detail. Anything beyond a short summary
  goes in the doc it belongs to, with a link from the README.
- The README names no other extension of the owner's, so each one stands on
  its own. The credits the owner asked for stay in **Credits**. Docs, the
  changelog and panel text can still name the others where it helps.
- The README says near the top that the extension is free to install and
  use and never charges anyone, with one link to `docs/costs.md`. The
  first answer under costs in `docs/questions.md` says the same.
- The README's banner is `docs/<name>-banner.png`, with alt text that says
  what the picture shows. When the owner uploads a new one, it replaces the
  old file under the same name, and the alt text is checked against it.
- `docs/safety.md` in Auto Retry is in the owner's own voice: human, honest
  and a little blunt, in short sentences, with contractions. Every other
  writing rule above still applies to it.
- Refusal and false-positive handling stays broad: the owner wants every false
  refusal caught for users. Wording in prompts, comments and docs must never read
  as condoning sexual content involving minors. The README states this plainly.
- The refusal lists the three extensions share also hold the common ways a
  model refuses in Spanish, Portuguese, French, German, Italian, Russian,
  Chinese, Japanese and Korean. They are meta wording a character does not
  say, such as "as an AI" or "this request". A new phrase in any language
  gets a refusal it catches and a story line close to it that it must not.
  The lists are the same in all three, which a test checks by their mark.
