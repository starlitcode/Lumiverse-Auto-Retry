---
paths:
  - "src/**"
  - "test/**"
  - "docs/**"
  - "README.md"
  - "SECURITY.md"
  - "CHANGELOG.md"
  - "spindle.json"
  - "package.json"
---

# Writing

This covers code comments, docs, the changelog, the README, and every word
shown in Lumiverse.

## Words

- American spelling everywhere: color, gray, behavior, recognize, judgment,
  canceled, labeled, center. Never British spelling, in code, comments, tests,
  docs, the changelog, commit messages or panel text. Two exceptions, each
  with a comment saying why: a pattern that has to match what a model writes
  takes both spellings, such as `fulfill?`, and the old name of a saved
  setting is read once to move it to its new name.
- No em dashes, and no en dash used as one.
- No comma before a short tail that reads the same without it: "under 18 with
  anything", "the Mixer on the Stage tab". Keep the comma where the tail
  belongs to the whole clause, or where it would read wrong without it.
- No list where every item starts with "a" or "an", such as "a person, a mood,
  a sound". Write "a person, mood or sound", or reword. A quoted phrase and a
  list of literal clichés stay as written.
- No clichés, no metaphors, no grand phrasing.
- Never the word "ship", in any form.
- Units are whole words in labels, hints, messages, the Log and Debug info:
  milliseconds, seconds, minutes, pixels, decibels. A label puts the unit in
  brackets, such as "Volume (decibels)". The percent sign stays, as in "(%)".
  A counter that ticks while something waits may use the short form, as
  "Retrying in 1m 30s" and "Writing, 4 s" do.
- No contractions in docs, the changelog, the README or text shown in the
  panel. The one exception is `docs/safety.md` in Auto Retry, which uses them.
- Write plainly and literally, for readers with a learning disability,
  dyslexia or autism: short sentences, one idea each, steps and bullets over
  long paragraphs. No figurative words such as "quietly", "hammers" or
  "breathes". This covers words borrowed from other crafts, such as "beats"
  for the events in a scene. Say "events" or "what happens".
- No clichés such as "deliberate", and no grand, old-fashioned or showy words.
- No dry, generic AI phrasing and no filler. Say the fact and stop.
- No opinions, moral or otherwise, in code, comments or docs. State what the
  code does. Advice that helps a user is fine.

## Comments and hints

- Most code needs no comment. Write one only for what the code cannot show: why
  a number or an order is what it is, a browser or Lumiverse quirk, a trap in a
  pattern, or what saved data from an older version needs.
- One sentence, two at most. A header or a data format gets six lines at most.
- Never the story behind it: what changed, what it did before, who reported it.
  Git and the changelog hold that. `test/comments.test.ts` checks this and
  that no file holds an em dash.
- A hint under a field is one line, two at most. Detail goes in `docs/`.
- Keep the panel and GitHub pages organized: short sections with headings, and
  detail in `docs/` rather than in the README.

## Examples

- Examples are made up fresh, in prompts, checks, docs, tests, the changelog
  and panel text. When the owner shows a line or an example to explain a
  problem, do not reuse it or a close copy of it. Write a new one that shows
  the same thing.
