# Buttons it clicks

Lumiverse has no way for an extension to regenerate a reply directly. So a retry presses your own swipe or regenerate button on the screen. Auto Retry has a built-in list that finds these buttons on current versions of Lumiverse. A future update could move or rename them.

Each button setting holds a **selector**. A selector is a short line of text that tells the browser which button on the page to find. You do not need to write one: **Pick it for me** makes it for you. See [Setting a button without writing a selector](#setting-a-button-without-writing-a-selector).

## The buttons

There are three button settings for a reply, in the order a retry uses them:

- **next / swipe** adds a new reroll. A retry tries this first.
- **regenerate** redoes the reply in place. This is the backup.
- **stop** stops a reply that has frozen.

And one for a cut-off reply, shown while **When a reply is cut off** is set to **Continue it**:

- **Continue** finishes a cut-off reply in the same message. See [Continuing a cut-off reply](detection.md#continuing-a-cut-off-reply).

And two for an impersonation, shown while **Check an impersonation too** is on:

- **Impersonate** is pressed to try an impersonation again.
- **input box** is where what you had typed is put back first. See [Impersonations](detection.md#impersonations).

How a retry finds the button:

- Your own selectors are tried first, then the built-in list. So if your own selectors find nothing, for example ones saved in an older version, the built-in list is still tried.
- Each built-in list starts with the hidden mark Lumiverse puts on its own controls: the Regenerate button, the Continue button, the box that holds the swipe arrows, and the Impersonate button. These keep working if a button's label changes wording or language. The next / swipe arrow is the last button in its box. This also works while the arrow shows that a new reroll is ready.
- The input box is found with the same list Auto Refine uses. It starts with Lumiverse's own name for the box, and ends with any text box.
- It presses the button on the newest message.
- A button that is hidden or grayed out is skipped, because pressing it would do nothing and waste a retry.
- If no button is on screen yet, it keeps looking for two and a half seconds. Lumiverse sometimes shows its buttons a moment after a reply ends.
- It never presses a button inside another extension, such as any drawer tab, floating widget or pop-up that another extension added. Another extension can have its own chat with its own **Regenerate** button, and a retry only presses buttons in Lumiverse's own chat.
- **Pick it for me** says so if you hold a button inside another extension, and does not save it.

## Swipe or regenerate

By default, a retry presses the **next / swipe** button on the newest message. This adds a new reroll and keeps the old ones, so if a retry should not have happened, you can swipe back to the reply it replaced. This is **Retry by adding a new reroll**, at the end of "How it retries" in the settings.

Turn it off, and a retry presses **regenerate** instead. This redoes the reply in place. On some versions it also clears the other rerolls on that message, so a reply it replaces is gone. It is a little faster, and the one to use if your version has no swipe button.

- Whichever button the switch prefers, the other is the backup.
- This applies to every reason for a retry, including empty replies and errors.
- If a retry has to use the backup, the log says so.
- If the press works but no reply starts, it presses the other button once before giving up on that try. This happens when a swipe button moves between existing rerolls instead of making a new one.

## Group chats

In a group chat, Lumiverse deletes a reply that failed before any text came. Its **regenerate** then has no reply of that character's to redo, so it writes the next reply as the chat's own character, the one the group chat was started from.

So in a group chat, before a retry presses a button:

1. The part of Auto Retry on your Lumiverse server reads the newest message in the chat, and the character's own name.
2. If the newest message is the failed reply itself, it presses **next / swipe** or **regenerate** as usual.
3. If not, it presses that character's button in Lumiverse's group member bar, the row of characters above the input box. This writes a new reply as that character, as when you press it yourself.

The button is found by the character's own name, so a character with an alternate name is found too. If it cannot read the chat, or two characters in the group have the same name, it presses **regenerate** as usual, and the Log says why. Reading the chat needs the `chat_mutation` permission, and reading the name needs `characters`.

For example, a group chat has Mira, then Tobin. You send a message, Tobin's reply fails with an error before any text, and Lumiverse deletes it. Your message is now the newest one, so Auto Retry presses Tobin's button, and the new reply is Tobin's.

**Retry with a note** works the same way. If the last reply was deleted, it presses that character's button with your note sent along. If that character is muted, it says so and presses nothing.

### A muted character

Lumiverse writes no reply for a muted character when their button is pressed. An @mention can still call on one. When a muted character's reply fails and Lumiverse deletes it, Auto Retry does not press anything, since **regenerate** would write as another character. A warning says so. Unmute the character, or @mention them again.

### Several characters in a row

When you @mention several characters, Lumiverse writes one reply after another. Each one starts as soon as the one before it ends. A retry only works on the newest reply, so a retry that is still waiting when the next character's reply starts is canceled.

- A warning says whose retry was canceled, and whose reply started.
- The reply that failed is still in the chat. Swipe it to try again by hand.
- Auto Refine is told the retry was canceled, so it can refine that reply.

## Setting a button without writing a selector

Each button setting has a **Pick it for me** button next to **Test**.

1. Press **Pick it for me**. The settings panel hides.
2. Press and hold the real button in Lumiverse. The selector is filled in for you.

- Holding a button picks it and does not press it, so picking your stop or regenerate button does not also press it.
- A short press still presses the button as usual. Use this to reach a button that only appears while a reply is running: send a message, then hold the stop button.
- Text selection is turned off while picking, because a long press also starts a selection.
- Press **Cancel**, or Esc on a keyboard, to stop picking.

It builds the selector from parts of the button that stay the same when Lumiverse updates: its hidden label (`aria-label`), its hover text (`title`) and marks that start with `data-`. It never uses class names, because Lumiverse changes them with every release. If the button has nothing it can use, it says so instead of saving something that will break. Holding the button itself, not the icon inside it, usually fixes that.

## Regeneration Feedback

Lumiverse has a **Regeneration Feedback** option. With it on, pressing regenerate opens a box that asks what the next reply should do differently. The reply only starts once a button in the box is pressed.

When a retry opens the box, Auto Retry presses **Skip**, which regenerates with nothing added. The box is hidden while it does this, so you should not see it.

- **A box you opened yourself is not touched.** Auto Retry only acts right after its own press, so your own regenerate still opens the box and waits for you.
- If you tap anything, or press stop, just before it skips, it stops and does not touch the box.
- It works in every language Lumiverse's menus have.
- It only ever presses **Skip**, never **Cancel**, so a draft you typed in the box is never sent.
- If it cannot close the box, it shows it again straight away. The hidden box never blocks your taps.

You do not need to change any setting for this.

## Extra dialog buttons it may press

This only shows while **My dialog's button says something else** is on. It is off by default. Almost nobody needs it.

Turn it on only if the Regeneration Feedback box stays on screen after a retry opens it. That means Auto Retry did not recognize its button. It already knows `Skip`, `Regenerate`, `Confirm`, `Proceed`, `Submit` and `OK`, and Lumiverse's own words for Skip and Regenerate in German, French, Italian, Japanese, Korean and Chinese. If your button says something else, add that word here.

- Type the button's text exactly as shown, one per line. Capitals do not matter. **Expand** opens a bigger editor.

  ```
  Omitir
  Regenerar
  ```

- Your words are tried before the built-in list.
- While the switch is off, the box is not read. Your words are kept, so you can turn it back on later.
- It only presses buttons in a box that opened right after a retry. Adding `Continue` here will not press a Continue button on your toolbar.

## Writing selectors by hand

Most people never need this section. Use **Pick it for me** first.

Each button setting takes CSS selectors, the kind web developers use to find a part of a page (the kind you would pass to `document.querySelector`).

- Separate several with commas. They are tried left to right, and the first that finds a button you can press is used.
- Put the most exact ones first, like a mark Lumiverse puts on the button, such as `[data-composer-action="regen"] button`. Put looser ones last, like ones that use `aria-label` or `title`.
- A comma inside brackets, parentheses or quotes is part of that selector. So `:is(a, b)` and `[aria-label="Next, swipe"]` each count as one.
- Do not use class names. Lumiverse changes them with every release.

If a retry happens (the pop-up shows) but nothing regenerates, fix the selector:

1. Open your browser's developer tools (F12) with an AI message on screen.
2. Right-click the regenerate button and choose **Inspect**.
3. Find a part of it that does not change between updates: a mark that starts with `data-`, an `aria-label` or `title`. Write a selector that matches it.
4. Paste it into the regenerate setting, and press **Test** with an AI message on screen. Save when it says it matches.

"No match" does not always mean the selector is wrong. A button only exists while it is showing. The **stop** button, for example, only appears while a reply is being written, so test it then.

To put the built-in selectors back, open **Reset…** at the bottom of the panel, tick only **Button selectors**, press **Reset ticked**, then **Yes, reset**, then **Save**. No other setting changes. See [Resetting](settings.md#resetting).

---

[Back to the README](../README.md)
