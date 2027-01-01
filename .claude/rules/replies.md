---
paths:
  - "src/**"
  - "test/**"
---

# Reading a reply: thinking, trackers and refusals

## Thinking formats

- All three extensions recognize the same thinking formats. A new one goes
  into all three, with a test for it closed and a test for it opened with no
  closer, and a row in the docs tables of Auto Retry (`docs/detection.md`) and
  Auto Refine (`docs/prompt.md`). Auto Foley takes thinking out of a message
  before it is read, with the same formats.
- A Prefix and Suffix saved on a connection in Lumiverse's Reasoning settings
  are read with `spindle.connections.list`, from
  `reasoning_bindings.settings`. The global Reasoning settings cannot be read
  by an extension.

## Trackers and tags

- Trackers with no dash or colon in the tag name are found by the code between
  the marks `tracker blocks` and `end of tracker blocks`: tags in double square
  brackets (`bracketTags`), JSON with no tag around it (`jsonSpans`) and a
  preset's own plain tags (`dataBlocks`). It is the same text in all three
  extensions, and a test checks it by its mark, so a change goes into all
  three with the new mark in each test. It never takes the whole reply, and a
  quotation in a tag is story.
  `storyOf`, `noTrackers` and `looksTruncated` use it.
- A block in one of the reader's **Extra thinking tag names** can be a tracker
  a preset writes at the end of the reply. A block counts as thinking in front
  of the reply only when words follow it (`wordsIn`). Comments, tags, blocks
  with a hyphen or a colon and blocks in these names are not words. Auto
  Refine uses the same rule. A quotation in a tag with a colon in its name,
  `<copper:low>"..."</copper:low>`, is words: the tag sets its color and tone.
  A closer in one of these names with no opener and no words after it, at the
  end of the reply, is a tracker whose opener the model left out: only the
  closer goes, and the story stays. A thinking closer with words after it
  still ends the thinking.
- A closer counts only for its own block. `thinkOpenedNeverClosed` takes the
  finished blocks out before it looks for one left open, since thinking that
  closed would otherwise hide a tracker the reply stopped inside.
- A tag on its own line with no closing tag counts as cut off, even one that
  only holds settings, such as `<relay-mark ref="k22">`. This is on purpose:
  the extension that asked for it may not read it without its closer. A reply
  that stopped inside a tag counts as cut off too (`markupLeftOpen`).
- A tag that is only mentioned is not left open: one in backticks or a code
  block, in a finished comment, or between two words of a labeled note
  (`withoutNamedTags`). Out-of-character answers name tags often. These only
  ever clear a cut-off, and never add one.
- A block a closed tag wraps is left out of the cut-off counts, such as quote
  marks and asterisks, whether its tag is HTML or one somebody invented
  (`withoutClosedContainers`).
- What a tracker holds is notes, never judged as story. `storyOf` takes
  finished trackers, comments, `<details>` panels and code blocks out before
  the refusal, loop and garbled checks. A thought in a tracker can read as a
  refusal, and like lines as a loop. A reply with nothing outside them is
  judged whole. A new check on the reply's text goes through `storyOf` too.
- A reply that is only a comment is empty when the comment holds a tracker, and
  a reply when it holds a note to the reader (`commentNote`): a label such as
  `OOC:`, or a whole sentence. Models answer out-of-character questions that
  way, so a check on "nothing shows" reads the comment first.
- A blank Braille character, U+2800, between words is a space: some presets
  have the model write one for every space. German and Czech close a quotation
  with the mark that opens one in English, and `evenMarks` turns such a pair
  into the English one, in place, before quote marks are counted.

## Refusals

- The refusal lists the three extensions share also hold the common ways a
  model refuses in Spanish, Portuguese, French, German, Italian, Russian,
  Chinese, Japanese and Korean. They are meta wording a character does not
  say, such as "as an AI" or "this request". A new phrase in any language gets
  a refusal it catches and a story line close to it that it must not. The
  lists are the same in all three, which a test checks by their mark.
