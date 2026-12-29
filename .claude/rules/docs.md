---
paths:
  - "docs/**"
  - "README.md"
  - "SECURITY.md"
---

# Docs and the README

## Every page

- Docs are for people who are not programmers. A technical word, such as
  token, selector or proxy, is said in plain words, or explained in a few
  words where it first appears on a page.
- A complex feature is explained plainly, in this order: an **In short** list,
  then the steps in order, then what it sends, then one example with made-up
  names that follows a real case from start to end. Detail, limits and edge
  cases come after. Run every example through the real code before it goes in.
  The panel hint for the feature uses the same plain words.
- When docs are trimmed, a sentence repeated on more than one page is kept in
  one place and linked from the others. Text that answers a real question
  stays, even when it is long.

## Questions people ask

- `docs/questions.md`, **Questions people ask**, holds a short answer to each
  question people ask most, with a link to the detail. It is laid out the same
  in all three: one plain opening line, "Please read this page before you ask
  for help. Each answer is short, and links to the page with the detail." Each
  question is a bold line that ends with a question mark. The answer follows,
  and ends with "See [page](link)." on the same line, or on its own line after
  a list. No other lines point the reader elsewhere. When the owner passes on
  a question from a user, its answer goes there too. So does a question the
  owner asks while working on it. A question about a problem that has been
  fixed comes out with the fix, along with any section that only explains it.
  Before a push to `stable`, read every answer against the code, and fix or
  take out one that no longer matches. A problem with one cause and one fix is
  a question there. A problem with several causes to check in order goes on a
  troubleshooting page, as Auto Retry's `docs/troubleshooting.md` does. The
  README links it near the top and first under **Start here**. The panel's
  **Questions** link opens it, and shows with **Show help** on or off.

## The README

- The README lists the docs in three groups: **Start here**, **Going further**
  and **About it**.
- The README never grows with extra detail. Anything beyond a short summary
  goes in the doc it belongs to, with a link from the README.
- The README names no other extension of the owner's, so each one stands on
  its own. The credits the owner asked for stay in **Credits**. Docs, the
  changelog and panel text can still name the others where it helps.
- The README says near the top that the extension is free to install and use
  and never charges anyone, with one link to `docs/costs.md`. The first answer
  under costs in `docs/questions.md` says the same.
- The README's banner is `docs/<name>-banner.png`, with alt text that says
  what the picture shows. When the owner uploads a new one, it replaces the
  old file under the same name, and the alt text is checked against it.
- The README says who the extension is for in one short **Made for adults**
  section near the end, above Credits: who it is for, that it is not for
  sexual content involving minors, that the owner does not help anyone under
  18 with anything, and one link to the details. Nothing more. The details
  live in the docs: **About age** in Auto Retry's `docs/detection.md`, and
  **The one thing they do not edit** in Auto Refine's `docs/prompt.md`.
- `docs/safety.md` in Auto Retry is in the owner's own voice: human, honest
  and a little blunt, in short sentences, with contractions. Every other
  writing rule still applies to it.
