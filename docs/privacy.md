# Privacy

This page explains what Auto Retry can reach, what it keeps, and what it cannot get at. To report a security problem, see [SECURITY.md](../SECURITY.md).

## It works inside your own Lumiverse

- **It has no networking.** It never opens a connection, never contacts a server of mine or anyone else's, and has no analytics. Everything happens inside your copy of Lumiverse.
- **One setting asks Lumiverse to send a prompt.** With **Several tries at once** on, Auto Retry asks Lumiverse to send your chat's prompt to your own model connection, the same one your replies use. Lumiverse sends it, as it does when you press retry. It is off by default. See [Several tries at once](#several-tries-at-once) below.
- **You can check this.** Search the two source files for `fetch(`, `XMLHttpRequest`, `WebSocket`, `sendBeacon` or `EventSource`. None of them appear, and those are the usual ways code in a page sends data out.
- **It never runs text as code.** There is no `eval` and no `new Function`, so nothing in replies, character cards or your settings can run.
- **There is one link**, in the warning before the crisis-support setting. It points at the safety page in this repository. Showing it fetches nothing. Tapping it opens GitHub in your browser.

## What it can reach, and why

It asks Lumiverse for six permissions. On a server shared by several accounts, each one does nothing until an admin approves it. None is needed for the extension to start.

| Permission | What it is for | Without it |
| --- | --- | --- |
| `generation` | Seeing replies start, come in and end, in your browser and on the server. Reading your list of connections: the thinking markers saved on one, and, for **Fit the wait to the model**, its address and thinking level. | It cannot see replies at all. This is the one it needs. |
| `ui_panels` | The floating on/off button, and the on-screen panel when it floats over the chat. It gives screen space, not access to your data. | Everything works with no floating button. A panel in the sidebar drawer needs no permission. |
| `chats` | Asking which chat you are looking at. On a server shared by several accounts, checking that a chat the panel names is on your account before it is read, written or given a retry note. Reading which connection a chat is set to, for **Fit the wait to the model**. With **Several tries at once** on, also reading whether a chat is a group chat, and which connection and model it is set to. | Everything works. **Turn off here** waits to be told which chat you are in. With **Several tries at once** on, a try after an error that came before any text presses the retry button instead. A chat the panel names cannot be checked to be yours. |
| `characters` | Turning a chat's card id into a name, so the panel can say who a chat is with. It reads one card, for the chat you are in. In a group chat, reading the name of the character a failed reply was for, to find their button in the member bar. | Everything works. The panel says "This chat" instead of a name. In a group chat, a character with an alternate name gets regenerate pressed instead. |
| `interceptor` | Adding the retry note to a prompt, and showing the whole prompt on the panel's **Prompt** tab. With Several tries at once on, it also finds the failed reply in a prompt Lumiverse builds, so it can be left out, and learns which connection the chat's replies use. Learning which connection each reply is written by, for **Fit the wait to the model**. | Everything works. No retry note is sent, and the Prompt tab stays empty and says so. Several tries at once finds the failed reply by its words only, and uses your default connection unless the chat is set to its own. The waits are fitted to the chat's own connection, or your default one. |
| `chat_mutation` | In a group chat, reading the newest message before a retry, so the retry is written by the same character. **Several tries at once**: reading the messages in the chat to find the failed reply, and adding the reply that passed to it as a new reroll. When the failed turn saved no reply, the reply that passed is added after your message as a new reply. | Everything works. In a group chat, a retry after a reply Lumiverse deleted presses regenerate, which writes as the chat's own character, the one the group chat was started from. With **Several tries at once** on, each try presses the retry button instead. |

**About `chats`:** Lumiverse puts reading, creating and deleting chats into one permission, with no narrower one to ask for. Auto Retry only uses two calls from it: which chat is open, and reading one chat. It reads a chat to check it is on your account, to read the connection the chat is set to (`connection_profile_id`) for **Fit the wait to the model**, and, with **Several tries at once** on, to see whether it is a group chat. It never creates, deletes or changes a chat.

**About `characters`:** it never creates, edits or deletes a card.

**About `chat_mutation`:** Lumiverse puts reading, adding, changing and deleting messages into one permission. Auto Retry reads the messages in a chat, to see whose message is newest in a group chat and to find the failed reply, and adds a reroll to the last reply. When a turn saved no reply, it adds the reply that passed after your message instead. It never deletes a message, never changes the text of a reroll that is already there, and never sends a message as you.

### The Lumiverse features it uses

Behind those permissions it uses these Lumiverse features and nothing else:

- seeing replies start, come in and end
- asking which chat is open
- reading the name on one character card
- counting how long a prompt, or the start of a reply, is, in tokens (the small pieces of text a model reads)
- reading your list of connections
- reading its own settings
- saving its own settings
- adding the retry note to a prompt
- showing one of Lumiverse's own notifications, to your account only
- asking which branch your Lumiverse runs, main or staging, and whether it is Lumiverse Desktop, for the notice shown on main

With **Several tries at once** on, it also uses these:

- building the prompt for a new reroll, or for a new reply
- reading whether a chat is a group chat
- sending a prompt to your model connection
- reading the messages in a chat
- adding a reroll to a reply, or adding a new reply

### The notes sent with a retry

A note is the only thing in the extension that changes what the model is asked. There are two kinds:

- **The note sent with a refusal retry.** It is off by default.
- **A note you type with Retry with a note.** It is sent only when you press **Retry with this note**. See [Retrying with a note by hand](detection.md#retrying-with-a-note-by-hand).

For both:

- It carries only the text you typed. Your prompt is not read, copied or stored, and nothing is written to your chat.
- Because it is not a message in your chat, it may not appear in Lumiverse's Prompt Breakdown. The on-screen panel writes a line naming the note on the retry that carried it.

Each goes with one retry only, in one chat, and it expires after 45 seconds. Background calls from other extensions and prompt previews never take it. The full list is in [What it never does](detection.md#what-it-never-does).

### Several tries at once

Off by default. With it on:

- **It keeps the last prompt in each chat**, so a try can send the same prompt again. The copy is in memory on the server, for up to 12 chats, for 30 minutes. It is not written to disk. Turning the setting off drops every copy.
- **The prompt goes to your own model connection**, the same one your replies use, several times at once. Lumiverse sends it. Auto Retry does not open a connection of its own.
- **The replies come back to Auto Retry in your browser**, so they can be checked. The one that passes is added to your chat as a new reroll, or as a new reply when the failed turn saved none. The others are not kept.

[Several tries at once](tries-at-once.md) explains the rest, including the cost.

## This page can change

A new feature can need a new permission. If that happens, this page says so before the version that needs it is released. `spindle.json` lists the permissions, and the changelog says when one is added and why.

A new permission is a real cost, because every user has to approve it again, so it is only asked for when a feature truly needs it.

Two things will never change: the extension will not connect to anything on the internet by itself, and it will not send anything anywhere except to the model connection you set up in Lumiverse, and only with **Several tries at once** on.

## What it cannot reach

**Your API keys, passwords and account details.** Lumiverse does not give these to extensions, and nothing in Auto Retry looks for them. Search the source for `apikey`, `secret` or `credential` to check.

What it reads, and for how long:

- **Each reply**, to run its checks. It does not keep a copy.
- **The text of a reply while it comes in**, because some versions of Lumiverse do not include the finished reply when it ends. This copy is dropped when the reply ends or is stopped.
- **The reply on screen when a reply starts.** It keeps only a length and a number worked out from the characters. That is enough to tell if it changed, and useless for anything else. It is dropped when the reply ends.
- **The address in your browser**, to check one thing: does it still contain the id of the chat you are in. The answer is yes or no. The address is never sent anywhere. The browser keeps only where a chat id sits in the address: its place, and the part of the address just before it. It keeps no chat id and no whole address.

## What it keeps

**In your browser and your account:** these follow your account between devices and browsers.

- your settings and saved presets
- the chats you switched Auto Retry off in, as chat ids only: no titles and no text
- which built-in note sets and which changed defaults you have already been told about, as two short marks

**In this browser only:**

- where you left the on-screen panel and the floating button, their size, and which tab was open. A phone and a computer need different places.
- which preset each preset bar was last on
- a mark that the one-time switch to swiping has happened
- where a chat id sits in the address, as above
- the chats whose replaced reply you cleared, until Auto Retry's server side answers. They are chat ids only, and each is gone once the clear is answered.
- a mark of whose copy this browser holds. It is a short code worked out from your account, not your account id. When two accounts use one browser, it keeps one account's settings, presets and chats switched off from being used for the other.
- a mark of the copy last seen on your account, and of a change that has not reached it yet. These are short codes worked out from your settings, not the settings. They let a change that never arrived be sent up at the next load.

The chat ids, the marks and what is kept in this browser only are not in an export. A chat id means nothing on another account, and a screen position means nothing on another device.

**In memory only, gone when you close the tab:**

- the last forty lines of what it did
- counters for the session: good replies, retries, their reasons, retries per chat, and notes sent and skipped. Per-chat counts use the chat id, never anything a reply said.
- **the last prompt**, only while you have the panel's **Prompt** tab open. It is the text of your chat, so it is only kept after you open that tab. One prompt at a time. Close the panel and nothing is kept.

None of these is written to disk, copied to your account, or sent anywhere.

**Replies a retry replaced**, if **Keep the reply a retry replaced** is on:

- You can read them back on the **Replaced** tab. At most eight chats' worth is kept, newest first.
- They are held in this tab and in your server's memory for your account only. A reload keeps them. An update or a restart of Lumiverse clears them.
- With **Keep it through an update** on, they are also saved on your server, in Lumiverse's storage for your account. It is off by default. Turning it off empties the saved copy.
- Deleting a chat removes its reply from your server's memory and from the saved copy.
- Turn off **Keep the reply a retry replaced** under **How it retries**, and nothing is kept.

**In memory on the server:** how each of the last 60 replies ended, so a tab that missed the ending can ask. For each one it holds the reply's id, your account, whether it ended or was stopped, the words of an error, and whether it had text. It holds no reply text. A restart clears it, and it is not written to disk.

**In memory on the server, for Fit the wait to the model:** the id of the connection each chat's last reply was written by, for up to 50 chats, and your list of connections, kept for a minute before it is read again. Each connection in the list is as Lumiverse gives it to extensions, with no API key. A restart clears both, and neither is written to disk.

**In memory on the server, only with Several tries at once on:** the last prompt in each chat, for up to 12 chats and 30 minutes each. Turning the setting off drops every copy, and so does a restart. It is not written to disk. See [Several tries at once](#several-tries-at-once).

## One thing to be careful with

Nothing here leaves your device by itself. The risk is only in what you copy and where you paste it.

- **Debug info** gathers your settings, button selectors, your browser's name and version, whether the page is secure, session counters and recent activity. Text you wrote, such as your phrases and notes, shows only as its length, and no chat id is in it. The activity log can contain short pieces of a reply. Read what you copied before pasting it in public, and untick any section you would rather keep private.
- **Copy**, on the on-screen panel, copies everything the tab shows. On **Replaced**, that is a whole reply. On **Log**, the whole activity log. On **Prompt**, the whole prompt, which is most of your chat. **Stats** is the safe one: only counters and reasons.
- **The refusal tester**, in the settings, only reads the text in its box. **Use my last reply** fills the box with the reply on the page. The check runs on your device, and nothing is sent or stored.

## Checking any of this yourself

Lumiverse loads two files, named in `spindle.json`: `dist/frontend.js` and `dist/backend.js`. They are readable code, written out in full, not shortened or packed together. What you read is what runs. If you are checking this extension, or pointing a scanner at it, those two files are all of it.

The rest of the repo is for working on the extension and never reaches your browser:

- `src/` is the TypeScript the two files are built from. A scanner that only reads JavaScript cannot read it. The `dist/` files are plain JavaScript.
- `test/` only runs when a developer runs `bun run check`.
- `setup.sh` prepares a developer's machine. Nothing runs it when you install.
- `docs/` is these pages.
- `.github/workflows/` runs the checks on pull requests. Its actions are pinned to exact versions. Bun is the latest release. It keeps no credentials in the build.

The checks rebuild `dist/` from `src/` on every push to `testing` or `stable`, and on every pull request, and fail if it differs, so the files you read always match the source.

---

[Back to the README](../README.md)
