---
paths:
  - "src/**"
  - "test/**"
---

# Lumiverse, the account and other extensions

## Other extensions on the page

- Nothing reads, writes or presses inside another extension's part of the
  page. `OTHER_UI` holds the marks Lumiverse puts on such parts, and
  `isOwnPart` reads `data-spindle-ext-id` to tell our own drawer, widget and
  pop-ups apart. The marks themselves hold a code for the install, not a name,
  and the test pages mark parts the same way. Another extension can draw its
  own chat, with its own input box and its own Regenerate button.
  - A tap on another extension's part of the page goes through, even when it
    also closes something of ours, such as a description.
  - Escape stops a reply only when Lumiverse used it. The key is read once
    every handler has had it (`defaultPrevented`), since another extension can
    take Escape for itself, such as a reader or a game closing.
  - A button inside a `<dialog>` that is not Lumiverse's own is never pressed.
    A window that holds nothing to answer is never hidden.
  - Another extension can hold a reply in a pop-up before it is sent. A reply
    waiting on one is not stuck, and an error that says the request was
    canceled is a stop.
  - Another extension can take its own block out of a reply after it is
    written. A write reads the message again first, and a hidden part that is
    gone is left out of the new text too.

## Languages

- The panel, the docs and the built-in prompts are in English. Lumiverse does
  not translate extensions, and most readers here use English. Do not translate
  the panel unless the owner asks.
- Reading replies matters most in the languages Lumiverse's own menus have:
  English, Simplified and Traditional Chinese, Japanese, Korean, French, German
  and Italian. Spanish, Portuguese and Russian are kept too. Do not add more
  unless the owner asks.
- Where a check can only read English, that is fine. The questions page says so.
- Lumiverse translates its buttons. Find one by a mark that stays the same, such
  as `data-component` or an icon's class, and keep the English label after it.
  Where only the label tells buttons apart, use Lumiverse's own words in all
  eight, from `frontend/src/i18n/locales` in its source.

## What follows the account

- Anything a person sets, picks to switch off, or has already answered follows
  the account, written with `spindle.userStorage` under their user id:
  settings, presets, prompts, the chats switched off, and the marks for
  notices already read. Only what belongs to one screen stays in the browser,
  such as where the panel sits. The browser's copy is used until the account
  answers, then the account's copy replaces it, and nothing is written to the
  account before that answer.
- A failed read of the account is not the same as nothing saved. A read that
  fails never leads to a write. A list or setting counts as read only after a
  read that worked. The panel warns once and tries the read again.
- A failed read or save of the account passes on what Lumiverse said, and the
  Log and the warning add it: "Lumiverse said: the disk is full."
- Lumiverse can drop a message from the panel to the backend with no error:
  while the backend restarts for an update, while the page has no connection,
  and in a tab that is not the active one. So:
  - a save or a removal carries an id, and the backend answers once it is
    kept;
  - until then the panel keeps it in the browser and sends it again;
  - at the next load, a change that never reached the account is sent up,
    unless another device saved since;
  - a request the panel waits on has a time limit, and says when it gives up.

## No limits on what a person makes

- Nothing a person writes has a character limit: notes, phrases and patterns
  are kept and sent whole.
- A list a person fills, such as tag names, words, swaps or saved prompts, is
  never cut off at a count. A cap drops entries with no warning.
  `test/no-caps.test.ts` fails on a list that stops at a fixed count. The
  panel and the server each clean a list, so a cap is taken out of both. A cap
  found anywhere else is reported to the owner, not left in place. The one
  exception is the retry notes, which stop at 10 (`MAX_NOTES`). The panel and
  the docs say so, and the owner is fine with it.

## Defaults that change

- Any other default that changes after it was released goes in
  `MOVED_DEFAULTS`. A user still on the old one is then told, and can take the
  new one. A setting added in the version being written has no old value, so
  it is not listed.

## Host calls and files

- `test/host-calls.test.ts` needs a `try {` within 60 lines above every
  `spindle.x.y(` call. Keep comments above the `try`, not between it and the
  call.
- Every host call and every outside call handles failure and says what went
  wrong in words a user understands.
- A file for the reader to save uses the page's own download, with a type that
  matches its name, as Lumiverse saves its own exports. `ctx.files.download`
  is not used: a Lumiverse Android app from before December 13, 2026 saves
  those files as their id with `.bin`.
