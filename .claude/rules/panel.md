---
paths:
  - "src/frontend.ts"
  - "test/ui.mjs"
---

# The panel

## Phones and laptops

Every change to the panel or the page has to work on a phone and on a laptop.

- Check it at a phone width (about 360 to 420 pixels, touch) and at a laptop
  width (about 1280 pixels, mouse). A browser check or a screenshot at each
  counts. Say which was done.
- Nothing may run off the side, overlap, or need sideways scrolling.
- Tap targets on a phone are at least 32 pixels high.
- Words that do not fit their line wrap to a second line, on a phone and on a
  laptop. Nothing is cut off with "…" (`text-overflow: ellipsis`) or hidden
  past the edge. A dropdown, which cannot wrap, and a tab's name, which
  `fitTabs` makes room for, are the only exceptions. The browser checks look
  for words cut off with dots.
- Use hover where hover helps on a laptop, such as a highlight or a title on a
  button. Hover is only ever an extra. Phones have no hover, so everything a
  hover shows or does must also work with a click or a tap.
- Use a click or a tap for anything that does something or opens something.
- No text box, text area or number box is focused by the code on a touch
  screen. Focus opens the phone's keyboard. With a mouse, focus can go where
  it helps.
- Each part of the panel has one scroll area at most. A box whose content fits
  never scrolls. Where scrolling is needed, the bar is thin and takes no
  space.

## Rows and controls

- A number is typed in a box, held to its range when the box is left, the same
  in all three extensions. A slider is only for a value set by eye or by ear:
  the hue, saturation and lightness of a color, a picture's zoom, and a
  volume, such as Auto Foley's Mixer and floating player.
- Every dropdown filled from the reader's things is organized under headings.
  Connections go under their provider, as **Which connection** does. A list of
  presets puts the built-in ones under **Comes with it** and the reader's own
  under **Yours**. Things the reader keeps in folders or groups, such as saved
  audio or the cast, go under those. Check every new dropdown for this before
  it is called done.
- Every dropdown has the drawn arrow: a small rotated square with two borders,
  in the theme's muted text color, on a box around the dropdown. Folds and
  section headings use the triangles ▶ and ▼. The browser's own dropdown arrow
  and the smaller ▸ and ▾ are not used.
- A setting that only matters while one switch is on sits straight under that
  switch, and shows only while it is on. It is not a card of its own.
- Text that only explains a part is help, and **Show help** hides it. It goes
  through `helpNote` in Auto Refine, `sectionDesc` or a field's hint in Auto
  Retry, and `hint` in Auto Foley. A status line or an empty list is not help:
  it uses `note` in Auto Refine or `plainNote` in Auto Foley, which always
  show.
- Every "?" description opens next to its own row. A row is never built inside
  another row's element. If it is, the "?" finds the outer row, and the
  description opens above the whole block, far from the button.
- A row of tabs never cuts a name short. When the names do not fit on one
  line, as on a phone that draws text wider or in a narrow drawer, `fitTabs`
  puts the tabs in two rows of equal columns, or more. Each name is measured
  from its text, so a tab the row stretched does not count as needing room.
  The row is fitted again when it comes back into the page, since Lumiverse
  takes the drawer tab out while its Settings, where UI Scale is changed, is
  open.
- Settings, prompts and presets move between devices and people only through
  **Export to file** and **Import from file**. No part of the panel has a
  share or add-from-file button of its own.
- Auto Retry's settings are a small pop-up over the chat, as the owner wants
  them. Do not move them into the drawer. The way in is the settings button in
  the chat's row of controls (`showChatButton`, the `chat_actions` mount),
  where Auto Refine's button is. Not the row with the text box, which is too
  narrow on a phone. **Auto Retry settings** is in the Extras menu only while
  that button is off or Lumiverse has no place for it, so one of the two is
  always there.

## Warnings and answers

- A warning or an error is always in a colored box with a "!" in front: orange
  for something to know, red for something that did not work. It is never
  plain gray words. This covers the line that answers a press, such as a name
  left empty. Use `data-ar-warned` for a warning on the panel, and `sayWrong`
  for the answer to a press. Good news and a count stay plain. The check
  "problems are said in a colored box" guards this.
- A line that says how a press went, such as "Nothing changed.", goes at the
  next press in its area once that press is over, after its click. A press
  that says the same words again leaves the line where it is, and new words
  take its place without the rows under it jumping. Taken away as the finger
  landed, the line closed and opened again at every tap.

## Log, Debug info and big editors

- **Debug info** is laid out the same in all three. A control for each part,
  whose name says everything in that part: a switch in Auto Refine and Auto
  Foley, as on the rest of their panels, and a tick box in Auto Retry. Each
  keeps its own look on purpose. Then **Build preview**, **Expand** and
  **Copy** in one row, with Copy as the main button. Then the report in a box
  of 8 lines that can be edited, kept when the panel is drawn again. Then a
  line that says how a press went, including a copy that failed. Only Build
  preview builds the report: Expand opens the box as it is, even empty, and
  Copy on an empty box says to build first.
- The Log has its Copy and clear buttons at its top. **Show in the Log** is a
  fold in Auto Refine and Auto Foley, and settings in Auto Retry.
- A big editor, opened with Expand, keeps what was typed when it is closed by
  a tap outside the box or by Escape, as Done does. Only Cancel throws the
  text away, so a stray tap never loses an edit. The check "the full-size
  editor keeps what was typed unless Cancel is pressed" guards this.

## Menus Lumiverse draws

- Each entry an extension adds to a menu Lumiverse draws, such as the Extras
  menu, has a mark of its own. All three extensions put entries in the same
  menu, so two entries with one mark are hard to tell apart. Only the entry
  that is the extension itself, such as Auto Retry settings, Auto Refine's
  Refine the latest reply or Auto Foley's tab, carries the extension's own
  mark. An on/off entry shows the power sign, with a line through it while
  off. A floating button keeps the extension's mark, with a line through it
  while off, since it has no label to say so. The switch for the chat on
  screen is a speech bubble with the power sign in it, with a line through it
  while that chat is off: square in Auto Retry, round in Auto Refine, and with
  sound waves beside it in Auto Foley. It is in the Extras menu on the same
  terms as the extension's other entries there, and in the floating button's
  menu.

## Notifications

Notifications stay few. Each extension sends one only where it is needed, and
leaves it out where it is not.

- Send a notification when nothing else on screen shows what happened. For
  example, Auto Retry's floating button can turn it on or off with the panel
  closed, so it says whether it is now on or off.
- Send none when the screen already shows the change. A switch in the panel or
  a Save in the settings shows its own new state.
- Warn when something could not be done, saved or remembered. Nothing else on
  screen says so.
- Before adding a notification, check whether the panel, a card or the status
  line already shows the same thing. If it does, leave the notification out.
- Words that leave by themselves stay long enough to read. Use `timeToRead`:
  2 seconds and 70 ms for each character, and never under the least for that
  kind. `toastMs` does the same in the backend.
- Every question goes through `askBox` (`askFirst` calls it), never Lumiverse's
  `showConfirm`. The yes is on the right. One that deletes or costs something
  starts with the focus on the no. Escape and a tap outside are a no, no key
  reaches what is behind it, and a yes in the first 300 ms is the end of a
  double tap. `test/questions.test.ts` holds it.
- Deleting everything asks twice: a plain question that lists what goes, then a
  second one that may hold a joke. Its buttons stay plain, **Keep my stuff** and
  **Delete everything**, and a fast double tap never answers it. The safe one is
  on the right and has the focus, the other way around from every other
  question. Deleting one thing, or resetting some parts, asks once. The joke never hides what is lost,
  and each extension has its own.
- In that second question the extension itself is speaking, so "I" is the
  extension. In the docs and the README, "I" is the owner.
- Copying and pasting send no notification. The phone or computer shows its
  own. Only a copy that fails warns, since nothing else says so.

## UI Scale

- Lumiverse's **UI Scale** zooms the whole page. A size read with
  `getBoundingClientRect` is converted with `cssHeight` before it is written
  to a style, or a row opens to the wrong height and jumps at the end. Browser
  checks for size and motion run at zoom 1, 1.25 and 0.85.
- The scale itself is in `--lumiverse-ui-scale` on `<html>`, and `uiScale`
  reads it. The zoom is on the body, so the zoom of `<html>` always reads as
  1. A floating widget is placed and sized in CSS pixels: the screen is
  `window.innerWidth` divided by `uiScale()`, and a place read off the screen
  is divided by it before it is kept. Lumiverse draws a widget at least 12
  pixels from every edge.
- A box fitted to a measured height leaves one pixel spare, or it can scroll
  by a fraction of a pixel and show a second scroll bar. A check for this sets
  `scrollTop` very high and reads it back as 0, at every UI Scale step from
  50% to 150%. It never compares `scrollHeight` with `clientHeight`.

## Glass

- Lumiverse's **Glass effects** puts `data-glass` on `<html>`, and **Liquid
  glass** adds `data-liquid-glass`. The panel follows Lumiverse:
  - A pop-up follows Lumiverse's own. Under Glass effects it stays solid with
    the larger shadow, and the dim shade behind it is blurred. Under Liquid
    glass it takes the liquid tint, a blur of at least 10 pixels and the light
    edge. A pop-up is not sticky, so its blur is safe.
  - The settings window is Lumiverse's own frame around the panel. It is
    marked so it turns to glass with Liquid glass, as Lumiverse's pop-ups do.

## The switch to staging window

- On a server that runs `main`, `stagingNotice` shows a window once with the
  steps to switch to `staging`. The skill's `lumiverse-versions.md` says how
  such a window is built and drawn. What is fixed here:
  - The code is the same in all three extensions: a change goes into all of
    them.
  - It warns and never stops the extension. Lumiverse Desktop and the Android
    app with its own server are not told, since they cannot switch.
  - The branch comes from the backend (`lumiverse_branch`,
    `spindle.version.getBranch`). Its read mark, `stagingSeen`, follows the
    account.
  - The window is shared with other extensions through the
    `data-lv-staging-guide` marker and the `.others` line in its open shadow
    root, so keep both.
  - What a step points at, such as the sparkle tab, the gear and Switch to
    staging, is drawn with detail. The rest stays plain boxes. The sparkle tab
    hangs off the drawer, so it stays in sight once the drawer is open.
  - The pointer is aimed by measuring its target, dips as it presses, and what
    it presses goes down with it. On a step that only reads, it presses
    nothing.
  - The mark between **On a phone** and **On a computer** flows. Colors come
    from the theme, and words take the page's own font and Lumiverse's font
    size setting.
  - It fades in and out with `easeModal`, one frame at a time, as every pop-up
    in Lumiverse's own window does. Escape closes it too, and the key stops
    there, since Lumiverse leaves Escape to the extension.
  - The idea and the shared window are from Mousepad's Lumiverse update guard,
    credited in the README.
