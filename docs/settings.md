# All settings

This page covers how the settings panel works, the on-screen panel, and every option with its default. For short answers, see [Questions people ask](questions.md).

## Finding a setting

There are about fifty options. The quickest way to reach one is the **Search settings** box at the top of the panel:

- Type part of a name or a description. Only the rows that match are shown, and any closed section they are in opens.
- Clear the box to put the panel back as it was.

The panel has seven sections. Each one opens and closes with its heading: press **▼** to close one and **▶** to open it. Three are open when the panel opens:

- **Basics**: the main switch, the settings button in the chat's row of controls, the floating button, the Extras entry, the retry pop-up, Retry with a note, the on-screen panel, and the switch for the chat you are in.
- **How it retries**: how many tries, whether to send several at once, how long it waits between them, when it pauses itself, and whether a retry adds a new reroll or redoes the reply.
- **When to count a reply as bad**: which kinds of bad reply start a retry, the two waits for a reply that freezes or never arrives, and the switch that fits those waits to the model.

Four start closed. Nothing in them is needed to use the extension. A section you open or close stays that way until the page is reloaded.

- **Refusal settings**
- **Buttons it clicks**
- **Debug info**
- **Import / export**

The longer sections have headings inside them, each with a line saying what its rows are for:

- **Basics**: **Retry with a note**, then **The on-screen panel**, then **Show in the Log**.
- **How it retries**: **When it gives up**, then **How long it waits between tries**.
- **When to count a reply as bad**: **Errors**, then **Broken replies**, then **Replies cut off**, then the other checks, then **Replies that freeze**.
- **Refusal settings**: **What counts as one**, **Wording you supply**, **How far it looks**, then the note rows.

Every section header is a button, so a closed section also opens with Enter or Space on a keyboard.

Switching Auto Retry off does not change anything in the panel. Every setting stays editable, so you can set it up while it is off. A line at the top says it is off and that your settings are saved.

## The **?** on each option

Press **?** to read what an option does. The description opens in a small box just above the option, over the panel, so nothing moves.

- If the option is near the top of the screen and the description does not fit above it, it opens just below the option instead.
- A long description scrolls inside its box.
- Only one shows at a time.
- To close it, tap it, tap the **?** again, tap somewhere else, scroll the panel, or press Esc.

## Show help

**Show help** is in Basics under **Reduce motion**. It is on by default. Turn it off once you know what each setting does.

Off, it hides:

- the **?** beside each setting, and its description;
- the line under each section's heading that says what the section is for;
- the lines that explain a part, such as **Try it on a reply**, and the same lines in the box for a note and the reset picker.

It keeps:

- warnings, such as a missing permission or a switch a setting needs;
- status lines, such as what a test found or how many settings a reset would change;
- the names of the buttons, read out by a screen reader.

The lines close smoothly and the settings below move up with them. Each **?** fades out and keeps its place, so no row moves. With **Reduce motion** on, all of it changes at once. The help goes as soon as you turn the switch off. It is kept when you press **Save**, and closing without saving brings the help back.

## Rows that come and go

A setting that does nothing until another one is switched on stays hidden until then.

- Turning off **It looks like an accidental refusal** hides the whole **Refusal settings** section, because nothing in it does anything while that is off.
- Turning on **Send a note with a refusal retry** shows the note rows.
- Picking **Continue it** for **When a reply is cut off** shows the rows for a continue. A row can wait on a choice in a list as well as on a switch.
- The switch that hides the rows never moves itself.

The search box still finds a hidden setting by name. A row found that way says which switch, or which choice, it is waiting on.

**Extra thinking tag names** is the one to know about. It hides with the rest of **Refusal settings**, but the blank-reply and short-reply checks still read it to find where the reply starts. Type its name in the search box to reach it while the section is hidden.

## Saving

Only **Save** keeps your changes. Closing with the X, or tapping outside the panel, does not keep them, so you can try things freely.

If nothing has changed since you last saved, **Save** says the settings are already saved and does not save them again. A setting changed and then changed back counts as nothing changed.

- Saved settings follow your Lumiverse account to other browsers and devices.
- A tab left open loads your newest settings. Opening the settings, or coming back to the tab after more than 30 seconds, loads your settings and presets from your account first. So a tab left open on your phone does not save older settings over newer ones.
- Saves reach your account in the order you make them, so an older save never ends up as the stored copy.
- Part of Auto Retry runs on your Lumiverse server. If the settings open before that part has started, they ask your account again once it is ready.
- Your account answers each save. Lumiverse can lose a save and say nothing, such as while your phone has lost its connection or during an update. A save with no answer is sent again. After a minute, a warning says it is saved in this browser only.
- When your account answers that it could not keep a save, the save is not sent again. A warning says so once, and the save is kept in this browser.
- A change that never arrived is sent again at the next load. If no other device has saved since, the change made here is sent to your account. If one has, the account's copy is used.
- Settings and presets saved on one device show up on the others at once, in every tab that is awake. Edits you have not saved yet stay.
- They apply from the next reply.
- Long text boxes, like your own refusal phrases and each retry note, have an **Expand** button that opens a bigger editor. **Done**, Escape or a tap outside it keeps what you typed. Only **Cancel** throws it away. A built-in note opens to read only.

## Turning it off everywhere

**Basics** has two ways to switch Auto Retry on and off without opening the settings. You can use either or both.

### Floating on/off button

A small button over the chat. One tap switches Auto Retry on or off.

- Drag it anywhere. It moves to the nearest edge and stays where you leave it.
- You can set its size. The button changes size as you type, so you can see it before you save. A button against an edge moves inward if it needs to, to fit.
- Hold it, or right-click on a computer, to open its menu. A ring fills around the button while you hold. Let go early and nothing opens.
- A tap makes the button dip a little, so you can see the tap worked.
- If your device is set to reduce motion, no ring is drawn. Holding still opens the menu.

Its menu has, in order: **Auto Retry settings**, **Open the Auto Retry panel** (only when the panel is in the sidebar), **Retry with a note**, **Turn off in this chat** (or **Turn on in this chat** in a chat you switched off, shown while a chat is open), and **Hide this button**. Lumiverse draws the menu, so it uses your theme.

Auto Refine's floating button works the same way.

### Settings button in the chat's row of controls

On by default. An Auto Retry button in the chat's row of controls, in the place Lumiverse leaves for extensions. On Lumiverse's own layout that is the row of small buttons above the text box, with Regenerate in it. Auto Refine's button goes in the same place.

- Tap it to open the settings.
- It is the size of the buttons beside it and looks like them, and it uses your theme's colors the same way.
- While Auto Retry is off, its mark has a line through it.
- Turn it off, and **Auto Retry settings** is in the chat input's **Extras** menu instead.
- On a Lumiverse that leaves no place for it, **Auto Retry settings** is in the **Extras** menu too.

### On/off button in the Extras menu

A button in the chat input's Extras menu. It takes up no room on screen.

- Its label says whether Auto Retry is on or off.
- Its mark is a power sign, with a line through it while Auto Retry is off.
- In a chat you switched off, the label says so.
- Tapping it always switches Auto Retry on or off everywhere.
- It is hidden while the floating button is on, because the two do the same job. Turn the floating button off and this one comes back.

## Retry with a note

**Retry with a note** retries the newest reply once with a note you type. How it works is in [Retrying with a note by hand](detection.md#retrying-with-a-note-by-hand).

Its rows are in **Basics**, under the **Retry with a note** heading:

- **Send your note as**: **System** (the default), **User** or **Assistant**.
- **Where your note goes**: **After the last message** (the default), **Before the last message**, **At the very start** or **At the very end**. It is set apart from where the refusal notes go.
- **Retry with a note in the Extras menu**: a switch, off by default. See below.
- A **Retry with a note** button, which opens the box from the settings. The settings stay open behind it.

The box has the same two choices. A choice changed in the box is saved straight away, and the rows here show it. Other changes in the settings that you have not saved are not saved with it.

### Retry with a note in the Extras menu

Off by default. On, it adds these entries to the chat input's Extras menu:

- **Retry with a note**, which opens the box for your note. Its mark is a turning arrow round two lines of writing, so it is not mistaken for Auto Refine's entries. See [Retrying with a note by hand](detection.md#retrying-with-a-note-by-hand).
- **Turn Auto Retry off in this chat**, while a chat is open. Its mark is a square speech bubble with the power sign in it. In a chat you switched off it says **Turn Auto Retry on in this chat**, with a line through the mark. See [Turning it off in one chat](#turning-it-off-in-one-chat).
- **Open the Auto Retry panel**, while the panel is set to go in the sidebar.

All of them are hidden while the floating button is on, because its menu holds them. With this switch off, Auto Retry adds nothing to the Extras menu, unless the [settings button in the chat's row of controls](#settings-button-in-the-chats-row-of-controls) is off.

## Reduce motion

**Reduce motion** is in Basics. It is off by default.

- On, nothing in Auto Retry moves or fades. The pop-up, the panel, the floating button and the tick boxes all change at once.
- With it off, the floating panel, the boxes that open over the settings and a setting's description fade in and slide a little, and fade out when they close. Nothing grows.
- With it off, rows and sections that show under a switch, sections opened by their heading, notices that come and go, and lines in the Log open and close smoothly. The settings below move with them. Pressing again while one moves sends it back the other way.
- With it off, a refusal note added with the **+** button opens the same way, and a note removed closes the same way. The notes already there stay still.
- A device set to reduce motion gets the same, with the switch off.
- With the switch off, the floating button shrinks a little when pressed, and the mark in a tick box springs in. With it on, the button keeps its size and the mark appears at once.
- Buttons and the open tab in the Log have a raised edge along the bottom, like a key. With the switch off, a pressed button or tab goes down 2 pixels and comes back up when let go. With it on, the edge stays and a pressed button does not move.

## Turning it off in one chat

Use this for a scene where the model is meant to refuse, or a chat you are using to test something.

1. Open the settings.
2. Under **Basics**, find the **This chat** row.
3. Press **Turn off here**.

Auto Retry does nothing in that chat. Every other chat still gets retries. The button changes to **Turn on here**.

While at least one chat is switched off, a line under the button counts them, with **Turn them all back on**. It opens and closes smoothly.

The same switch is in the floating button's menu, and in the Extras menu while [Retry with a note in the Extras menu](#retry-with-a-note-in-the-extras-menu) is on. A notification says what changed.

Everything that shows whether Auto Retry is running follows the chat you are in: this button, the line under the on-screen panel's tabs, the floating button, and the Extras entry. None of them says "on" in a chat you switched off.

While you are in a chat you switched off, a line at the top of the settings says so. This is there because a chat switched off weeks ago looks the same as the extension not working.

**Outside a chat**, on the home screen or the character browser, the button is grayed out and the row says **No chat is open**.

How it knows which chat you are in:

- It checks the address in your browser. While you are in a chat, the address contains the chat's id.
- Lumiverse can also be asked, but it answers with your most recent chat. On the home screen, that is the chat you just left. So the address is used first.
- If your Lumiverse's addresses do not contain the chat id, it uses the last chat Lumiverse told it about. See ["No chat is open"](troubleshooting.md#no-chat-is-open).

**If the button is grayed out inside a chat**, it has not been told which chat this is yet. With the `chats` permission it asks and this clears by itself. Without it, sending a message, getting a reply, or switching chats and back will fix it. You will usually only see this right after updating the extension without leaving the chat.

**Where it is kept:** the list of chats you switched off is saved to your account, so every browser and device you use has the same chats switched off. It is only a list of chat ids. Exports leave it out.

**Temporary chats** can be switched off the same way, but it is not saved, because a temporary chat is gone when you leave it. The row says so, and the switch lasts as long as the chat.

## Resetting

**Reset…** at the bottom of the panel opens a list. Nothing is reset until you choose.

1. Tick the parts you want back at their defaults. Anything unticked is not touched. The parts have the same names as in import and export.
2. Each line says how many of its settings you have changed. A part with nothing changed cannot be ticked. **Tick every setting** ticks every part that has something to reset.
3. Press **Reset ticked**. It shows what you picked and how many settings are in each part.
4. Press **Yes, reset** to go ahead, or **Go back** to change your ticks. Esc or a click outside closes it with nothing changed.

A reset fills in the defaults but does not save them, the same as an import. Press **Save** to keep them, or close the panel to undo the reset.

**Delete saved presets** sits apart from the rest, and it is the one thing closing the panel does not undo. Presets are stored separately from settings, so they are deleted straight away. **Tick every setting** never ticks it.

With **Delete saved presets** and every other box ticked, **Yes, reset and delete** asks a second time, and only **Delete everything** goes ahead. **Keep my stuff** closes the list with nothing changed.

A reset never touches your chats, your replies or your characters.

## The on-screen panel

Turn on **Show the on-screen panel** under **Basics**. **Where that panel goes** picks where it appears. It is the same panel either way.

- **Floating over the chat**: a small box. Drag the header to move it, and drag the bottom-right corner to resize it. This works with a mouse or a finger. Its place, size and open tab are remembered in this browser, so an update does not move it. If it was placed on a bigger screen, it is moved back onto the screen it opens on.
- **In the sidebar drawer**: a tab in Lumiverse's own drawer. It cannot cover the reply you are reading. While a retry is running, the tab shows a dot. If your Lumiverse has no drawer for extensions, you get the floating box, and the Log says why.

Changing this moves the panel straight away. Closing the settings without saving puts it back.

**To open the panel from the sidebar:** hold the floating button and choose **Open the Auto Retry panel**. With the floating button off, the same button is in the **Extras** menu while [Retry with a note in the Extras menu](#retry-with-a-note-in-the-extras-menu) is on. On a computer, **Ctrl+K** then typing `Auto Retry` also works. The floating panel does not need opening, because it is already on screen.

The panel has four tabs. Switch tabs by tapping, or with the left and right arrow keys. **Copy** and **Clear** act on the tab you are on.

### The line under the tabs

This line says what is happening right now, with a dot beside it. It is the same on every tab.

The dot:

- **dim**: Auto Retry is off or paused
- **lit and still**: on, with nothing to do
- **pulsing**: something is happening. If your device is set to reduce motion, it glows without pulsing.

The line reports:

- a retry that is waiting, with a countdown (`47s`, `5m 03s`, `1h 05m 03s`)
- what that retry is for, and which try it is
- a reply arriving, and roughly how much has come in
- the model thinking
- that it has paused itself after repeated failures

A retry in a chat you have since left is still shown, marked as being in another chat. The line and the retry pop-up read from the same place, so they always agree.

When its wait ends and you are in another chat, the retry presses nothing. Lumiverse's buttons act on the chat on screen, so a press would retry the wrong chat. A warning says so, and the Log says which retry was canceled. A reply in a chat you left is also not stopped as stuck, since this tab no longer sees its words.

### Log

What the extension is doing as it happens: replies starting, retries and why, replies that came back fine, and notes being sent. It keeps the last forty lines.

**Show in the Log**, under **Show the on-screen panel**, has a switch for each kind of line. All are on by default. Turn one off to hide that kind:

- **How each reply ended**: a reply starting and ending, and whether it passed the checks.
- **Retries**: each retry, the button it pressed, and when it gave up or paused.
- **Tries sent at once**: the tries sent by Several tries at once, each reply that came back, and the one added.
- **Refusal notes**: which notes went with a retry, and why a note did not. A note you sent with **Retry with a note** is shown here too.
- **Settings and presets**: settings and presets loaded, saved, or moved to and from your account.
- **Problems and warnings**: something that could not be done, such as a window that would not open.

**All** turns every one on, and **None** turns every one off. The line beside them says how many are on, such as **5 of 6 chosen**. While you search the settings, All and None are hidden. Press **Save** to keep the change, the same as for one switch.

A hidden line is still kept. The top of the Log says how many are hidden, and **Debug info** still includes them.

### Stats

What it has done since the page loaded:

- replies that came back fine
- retries
- messages it gave up on
- what it retried for, with a bar for each reason

**Watching for** shows how long it has been counting. It also shows how often a reply needed a retry, and says when it has paused itself after repeated failures. **Clear** starts the counting again.

### Prompt

The whole prompt that went to the model, after your settings, world info, persona and every extension have added to it. This is different from Lumiverse's **Prompt Breakdown**, which shows what your chat is built from.

- Every message is listed in order, with its role, its size, and whether it came from your chat or was added around it. Tap one to read it. Nothing is cut: every message and every character is there.
- **Your refusal notes are marked** in your accent color and opened for you. A line at the top says how many went and where they were added.
- The button under the message count switches between **Readable** and **Raw**. Readable is a list that is easy to read. Raw is the prompt exactly as the model received it, with each message's role and text. **Copy** copies whichever you are looking at. Your choice is remembered.

**When it captures:** nothing is captured until you open this tab. After that it shows each new prompt while the panel is open, even on another tab. Close the panel and it stops. There is no separate switch for this.

**Permission:** reading the prompt needs the `interceptor` permission, which lets an extension read and add to a prompt. On a shared server, an admin must approve it. Without it the tab stays empty and says so after your next reply. If you opened the tab partway through a reply, it asks you to send another, because that prompt was built before the tab was open.

**Two tabs open:** if you have two chats open in two browser tabs, both receive every prompt. The tab only shows the prompt for the chat you are in, and says so when one belongs to another chat.

**Background requests and previews are not shown.** A request that Lumiverse marks as "quiet", such as a rewrite by another extension, does not replace the prompt on this tab. A prompt preview, such as Lumiverse's prompt itemizer, does not replace it either.

The prompt stays on your device. It is not sent anywhere or written to disk, and it goes when you close the tab.

### Replaced

The reply the last retry in this chat replaced, with the reason and how long ago. Use it when a retry was a mistake: read the old reply, or press **Copy** to take it.

A retry that adds a reroll already leaves the old reply to swipe back to. But rerolls can be deleted by you or by another extension. This tab keeps its own copy.

- It keeps one reply per chat for the last eight chats.
- A reload keeps it. Your Lumiverse server holds a copy in memory for your account.
- An update or a restart of Lumiverse clears it, unless **Keep it through an update** is on under **How it retries**.
- **Clear** removes the one you are looking at.
- Turn it off with **Keep the reply a retry replaced** under **How it retries**.

## Notifications while you are away

Lumiverse takes a notification down after a few seconds, whether or not you saw it.

- A notification that comes while Lumiverse is in the background, while your phone screen is off, or while another window has the focus, waits.
- It shows when you come back to the page.
- Coming back counts when the page shows again, when its window gets the focus, or at your first tap or key on the page. Some apps that show Lumiverse inside them never say that the page went away.
- At most five wait, since Lumiverse shows no more than five in ten seconds from one extension. The oldest go first.

## With Auto Refine

Auto Retry waits a few seconds before a retry. It tells [Auto Refine](https://github.com/starlitcode/Lumiverse-Auto-Refine) in the page when it sets a retry, and when it cancels one.

- Auto Refine does not refine a reply that Auto Retry is going to retry, so it does not pay for a rewrite of a reply that is about to be replaced.
- If the retry is canceled, such as when you press **Cancel**, Auto Refine refines the reply after all.
- This needs Auto Refine 1.46.0 or later.
- A continue of a cut-off reply is told to Auto Refine the same way as a retry. Auto Refine waits, and refines the whole reply once the continue has finished it. See [Continuing a cut-off reply](detection.md#continuing-a-cut-off-reply).
- Auto Retry also tells Auto Refine when a reply starts, and once it has checked how that reply ended. Auto Refine waits for that, up to 3 seconds, before it starts on a reply. So it never starts on a reply that is about to be retried. This needs Auto Refine 1.54.1 or later.

## Every option and its default

These are the defaults for a new install.

- The first column is the name the code uses for each setting. The panel shows a plain name instead.
- Times ending in `Ms` are in milliseconds. 1000 milliseconds is one second, so 2000 is two seconds.
- The same defaults are in the `CONFIG` block at the top of `src/frontend.ts` and `dist/frontend.js`. `dist/frontend.js` is the file Lumiverse loads.

| Option | Default | Meaning |
| --- | --- | --- |
| enabled | true | Turns Auto Retry on or off everywhere. |
| showChatButton | true | Put an Auto Retry button in the chat's row of controls. It opens the settings. Off, Auto Retry settings is in the chat input's Extras menu. |
| showFloatingToggle | false | Put a small draggable on/off button over the chat. |
| floatingToggleSize | 44 | How wide that floating button is, in pixels (28-96). The button on the chat resizes as you type, so the size can be seen before it is saved, and closing the settings without saving puts it back. Shown only while `showFloatingToggle` is on. |
| showExtrasToggle | false | Add an on/off button to the chat input's Extras menu. Its label says whether Auto Retry is on or off. Hidden while the floating button is on. |
| showExtrasActions | false | Add Retry with a note, and Open the Auto Retry panel while the panel is in the sidebar, to the chat input's Extras menu. Hidden while the floating button is on. |
| maxRetries | 3 | The most tries for one message. Nothing retries past this. The lowest is 1. To stop it retrying, switch it off instead. |
| tryAtOnce | false | From the second try, send the same prompt several times at once and add the first reply that passes as a new reroll. Each one costs a whole reply. Needs the `chat_mutation` permission. See [Several tries at once](tries-at-once.md). |
| tryAtOnceMax | 3 | The most replies sent at once (2-5). The second try sends 2, the third 3, and so on up to this. Shown only while `tryAtOnce` is on. |
| pauseWhenFailing | true | Pause Auto Retry after several messages in a row use up all their tries. The next reply that comes back fine ends the pause. |
| breakerRuns | 3 | How many messages in a row have to use up all their tries before it pauses. Shown only while `pauseWhenFailing` is on. |
| breakerPauseMins | 5 | How long the pause lasts, in minutes. A reply that comes back fine ends it early. Shown only while `pauseWhenFailing` is on. |
| retryDelayMs | 2000 | Wait before the first retry, in milliseconds. |
| backoffFactor | 2 | Each wait is this many times longer than the last. |
| maxDelayMs | 60000 | The longest wait between tries. A wait the provider asks for, such as for a rate limit, can be longer, up to an hour. See `rateLimitDelayMs`. |
| jitter | true | Changes each wait by a small random amount, so retries do not all reach the server at the same moment. |
| rateLimitDelayMs | 15000 | The shortest wait when the server says it is busy. A shorter wait often hits the same limit again. When the server says how long to wait, that time is used instead, even if it is longer than `maxDelayMs`, up to an hour. |
| retryByNewReroll | true | On: a retry clicks the next / swipe button, adding a new reroll and keeping the existing ones, so a reply it was wrong to retry can be swiped back to. Off: a retry redoes the reply in place with the regenerate button, which on some setups clears the other rerolls. Applies to every retry reason. If the chosen button cannot be used, the other one is pressed. |
| keepReplaced | true | Keep the last reply a retry replaced in this chat, to read or copy on the Replaced tab of the on-screen panel. It is kept in this tab and in your server's memory, so a reload keeps it. An update or a restart clears it. |
| keepReplacedSaved | false | Keep it through an update. Also saves the replaced replies on your server, for your account, so an update or a restart does not clear them. Turning it off empties the saved copy. |
| stuckTimeoutMs | 240000 | A reply started, but no text came within this time. It is retried. 0 turns this off. With streaming off, this wait is not used once a reply has come back whole. A reply is then stopped only after an hour. See [The two waits for a frozen reply](#the-two-waits-for-a-frozen-reply). |
| idleTimeoutMs | 90000 | Text was coming in, then stopped for this long. It is retried. While the model is still thinking and no reply text has come yet, it waits as long as `stuckTimeoutMs` instead. 0 turns this off. |
| waitFit | true | Fit the wait to the model. Both waits above are made longer for a model on your own computer or network, and for high thinking, up to an hour. Off: they are used as they are. See [How long it waits](#how-long-it-waits). |
| retryOnError | true | Retry provider errors. |
| ignoreHardErrors | true | Skip permanent failures like missing models or invalid API keys. |
| hardErrorPhrases | (blank) | Your own wording for an error that comes back the same every time, one per line, counted alongside the built-in list. Shown only while `ignoreHardErrors` is on. |
| retryOnEmpty | true | Retry empty replies, and replies cut off while the model is still thinking. A reply that holds only a tracker in a hidden comment, such as `<!-- mood: wary -->`, is empty too, since nothing in it shows. A comment with a note to you in it is a reply: one that starts with a label such as `OOC:`, or that has a whole sentence. |
| retryOnSpam | true | Retry when the reply is one character over and over, such as `!!!!!!!!`. |
| retryOnSpamThinking | false | Retry when the thinking is one character over and over, even when the reply after it looks fine. |
| retryOnGarbled | true | Retry a reply that turned into a jumble: words from several languages and alphabets run together, words with no spaces between them, broken characters, or a switch to another alphabet for the rest of the reply. See [Garbled replies](detection.md#garbled-replies). |
| retryOnGarbledThinking | false | Retry when the thinking turns into a jumble, words with no spaces, or broken characters, even when the reply after it looks fine. A switch to another alphabet does not count in the thinking. See [The thinking](detection.md#the-thinking). |
| retryOnLeak | true | Retry a reply that has the prompt's own markers in it, such as `[/INST]`, or a character card's data. See [Leaked prompt format](detection.md#leaked-prompt-format). |
| retryOnLoop | true | Retry a reply that repeats a word or phrase over and over to the end, says a few sentences again and again, or runs on for hundreds of words with no punctuation. See [Stuck repeating or rambling](detection.md#stuck-repeating-or-rambling). |
| retryOnLoopThinking | false | Retry when the thinking repeats a word or phrase over and over to its end, says a few sentences again and again, or runs on for 300 words with no punctuation, even when the reply after it looks fine. See [The thinking](detection.md#the-thinking). |
| retryOnTruncated | true | Retry a reply that ends mid-sentence. |
| cutOffAction | continue | What a cut-off reply gets. `continue` (the default) presses Lumiverse's own **Continue**, so the model finishes the same reply. `retry` starts it over, like any other bad reply. Before 5.31.0 the default was `retry`. A reply cut off in its thinking is always retried. Shown only while `retryOnTruncated` is on. See [Continuing a cut-off reply](detection.md#continuing-a-cut-off-reply). |
| continueMax | 2 | The most continues in a row for one reply (1-5). A reply still cut off after this many is retried from the start. A continue does not count as a try. Shown only while `cutOffAction` is `continue`. |
| retryOnNoPunct | true | Retry a reply that stops on a word with nothing after it. Punctuation in any script counts as an ending, and so does an emoji. |
| retryOnShort | false | Retry short replies. Off by default, because short replies are often fine. |
| minChars | 24 | Replies with fewer characters than this count as short. Only the text you read is counted. Thinking, HTML tags (formatting code such as `<b>`) and hidden comments are left out. Shown only while `retryOnShort` is on. |
| retryOnFast | false | Retry a reply that streamed in faster than `fastTokensPerSec`. For a provider that sometimes swaps in a faster, weaker model. See [A reply that came in too fast](detection.md#a-reply-that-came-in-too-fast). |
| fastTokensPerSec | 200 | How many tokens a second count as too fast (1-100000). Tokens are counted with Lumiverse's tokenizer for the chat's model, thinking included. A reply that took under 3 seconds, or has under 600 characters, is never called too fast. Shown only while `retryOnFast` is on. |
| retryOnRefusal | true | Retry an accidental out-of-character refusal. |
| retryImpersonations | true | Check an impersonation too. An impersonation you start is tried again when it errors, is refused, comes back blank, is broken or is clearly cut off, such as a quote left open. It is never retried just for being short or for ending without punctuation. See [Impersonations](detection.md#impersonations). |
| refusalUseBuiltins | true | Use the built-in refusal lists. Off: only your own phrases are used. |
| refusalCatchDisengage | true | Also catch the model stopping the scene ("I'll stop here", "I won't continue this conversation"). Only counted when it is how the reply ends, never inside quotation marks, and never when words such as "he said" come after it. Shown only while `refusalUseBuiltins` is on. |
| refusalCatchCrisis | false | Also catch the model leaving the scene to offer real-world support and crisis resources. Two separate parts of the reply have to point that way before it counts, one of them the model addressing you rather than your character, and a line inside quotation marks never counts. The only check `refusalMaxChars` does not apply to. Ticking it opens a warning that has to be answered before it goes on. Shown only while `refusalUseBuiltins` is on, and read [Safety](safety.md) first. |
| refusalIgnoreQuoted | true | A built-in match inside quotation marks is a character speaking, so it is not counted. Your own phrases are counted either way. |
| refusalExtraPhrases | (blank) | Phrases that also count as a refusal, one per line. |
| refusalPhraseSubs | (blank) | Reword the built-in phrases with "old => new" rules, one per line. Shown only while `refusalUseBuiltins` is on. |
| refusalIgnorePhrases | (blank) | Phrases that are never a refusal, one per line. A reply with any of them is never counted as a refusal. |
| refusalMaxChars | 2000 | Longest reply still treated as a possible refusal. 0 = no limit. |
| refusalReadThinking | true | A short reply that talks to you instead of writing the scene counts as a refusal when the thinking decided to refuse. See [The thinking as a second sign](detection.md#the-thinking-as-a-second-sign). |
| refusalStripThinking | true | Only check the reply for a refusal, not the thinking. Off: the thinking is checked too. |
| refusalThinkTags | (blank) | Extra thinking tag names, one per line or several with commas, for a model that uses an unusual tag. See [Thinking and reasoning](detection.md#thinking-and-reasoning). |
| refusalNote | false | Send a note with a refusal retry, and only a refusal retry. Needs the `interceptor` permission. |
| refusalNotes | one empty note | The notes themselves. Each carries its own role (system, user or assistant) and its own first try, so later notes can be firmer. Up to ten. The notes whose first try has been reached are sent together in order. Empty ones are skipped, and nothing is sent while they all are. Shown only while `refusalNote` is on. |
| refusalNotePlacement | after | For the whole list, not one note. Where the notes whose first try has been reached go: after the last message, before it, at the very end (after anything Lumiverse adds after the chat), or at the very start. Shown only while `refusalNote` is on. |
| refusalNoteStrictType | false | For the whole list, not one note: it decides whether any of them are sent at all. Only attach them when Lumiverse reports the generation as a regenerate or a swipe. Lumiverse reports most replies as "normal", even a regenerate, so this can stop notes going out at all. That is why it is off. Shown only while `refusalNote` is on. |
| handNoteRole | system | The role of a note typed with **Retry with a note**: `system`, `user` or `assistant`. |
| handNotePlacement | `after` | Where a note typed with **Retry with a note** goes: `after`, `before`, `start` or `end`, the same places as `refusalNotePlacement`. A saved blank, from before 5.30.2, takes the value of `refusalNotePlacement`. |
| regenerateSelector | (see file) | Where the regenerate button is. See [Buttons it clicks](buttons.md). |
| swipeNextSelector | (see file) | Where the next-swipe arrow is, which a retry presses first while `retryByNewReroll` is on. |
| continueSelector | (see file) | Your Continue button, pressed to continue a cut-off reply. Shown only while `cutOffAction` is `continue`. |
| confirmButtonsCustom | false | Lets you add your own dialog button words. Off: only the built-in list is used, and the box is hidden. |
| confirmButtonLabels | (blank) | Extra dialog button labels it may press when a dialog appears after a retry, one per line. Tried before the built-in list, which is used as well. Shown and read only while `confirmButtonsCustom` is on. |
| stopSelector | (see file) | Where the stop button is, used to stop a reply that has frozen. |
| impersonateSelector | (see file) | Where the Impersonate button is, pressed to try an impersonation again. Shown only while `retryImpersonations` is on. |
| inputSelector | (see file) | Where the input box is. What you had typed is put back here before an impersonation is tried again. Shown only while `retryImpersonations` is on. |
| reduceMotion | false | Turn off every animation in Auto Retry: nothing moves or fades. A device set to reduce motion gets the same without this. |
| showHelp | true | Show the **?** beside each setting and the lines that say what a part is for. Off hides them. Warnings and status lines still show. |
| toast | true | Show the retry pop-up with its Cancel button. It counts down the wait and says what the retry is for and which try it is. It sits just above Lumiverse's input box, so it never covers where you type. With it off, most other notifications are left out too. Notifications about something you did, and a pause after repeated failures, always show. |
| liveLog | false | Show the on-screen panel. It has four tabs: Log (what it is doing), Prompt (what went to the model), Stats (what it retried for) and Replaced (the last reply a retry replaced). |
| panelHome | float | Where that panel goes. `float` is a small box over the chat you can move and resize, and where you leave it is remembered. `drawer` puts it in Lumiverse's own side panel, which never covers the reply you are reading. A Lumiverse with no side panel for extensions gets the box, and the Log says so. Shown only while `liveLog` is on. |
| logReplies | true | Show the lines about how each reply started and ended, and whether it passed the checks, in the Log tab. Shown only while `liveLog` is on. |
| logRetries | true | Show the lines about each retry, the button it pressed, and when it gave up or paused. Shown only while `liveLog` is on. |
| logAtOnce | true | Show the lines about Several tries at once: the tries sent, each reply that came back, and the one added. Shown only while `liveLog` is on. |
| logNotes | true | Show the lines about refusal notes: which went with a retry, and why a note did not. A note sent with **Retry with a note** is shown here too. Shown only while `liveLog` is on. |
| logSetup | true | Show the lines about settings and presets loaded, saved, or moved to and from your account. Shown only while `liveLog` is on. |
| logProblems | true | Show the lines about something that could not be done, such as a window that would not open. Shown only while `liveLog` is on. |
| panelPattern | (none) | A faint pattern behind these settings and the on-screen panel: Diamonds, Stripes, Dots, Hearts or Stars. Each section of the settings, the log and the line under the tabs sit on a box over it. |
| boxSolid | 60 | How solid those boxes are over a pattern, from 0 to 100. Lower lets more of the pattern show through. 100 is solid. Shown only while a pattern is picked. |

### The two waits for a frozen reply

`stuckTimeoutMs` and `idleTimeoutMs` are long on purpose, so a slow model has time to answer.

- A wait that runs out too early stops a reply that was still coming. The retry then goes to the same slow model, so it runs out again.
- If your provider is fast and you want quicker retries, lower them.

`idleTimeoutMs` needs streaming on. Streaming is the Lumiverse setting that shows a reply word by word as it is written. This wait watches for text that stopped arriving, and with streaming off no text arrives until the end. Every other check reads the finished reply, so it works with streaming on or off.

With streaming off, `stuckTimeoutMs` would stop a slow reply that is still being written, because no text comes until the reply is done. So:

- Auto Retry learns that streaming is off from a reply that comes back whole, with no text before it.
- It only learns this from a reply it watched from the start, in the chat the tab is showing. Lumiverse sends the text of a reply only to the tab showing its chat, and tells every tab when it ends. So replies in another chat, replies whose chat you left before their first words, and impersonations are not counted.
- After that, `stuckTimeoutMs` is not used for a reply that has not started. The Log says so once for each reply.
- It still asks its part on the server how the reply ended each time the wait runs out, so a reply that ended without the tab getting the message is still found.
- A reply that has not come back an hour after it started is stopped and retried as stuck. An hour is the longest any wait can be fitted to (see [How long it waits](#how-long-it-waits)).
- The first text that arrives as it is written means streaming is on again, and `stuckTimeoutMs` works as before.

While a pop-up is open, `stuckTimeoutMs` waits. Another extension can hold a reply before it is sent, with a pop-up that asks you something, and no text comes until you answer. Once the pop-up is closed, the wait runs again. The Log says so once for each reply.
- This is learned again in each browser tab. The first reply in a tab, before any reply has come back whole, can still be retried as stuck.

A tab can miss Lumiverse's message that a reply ended, most often on a phone or in a tab left in the background. So when either wait runs out, Auto Retry first asks its own part on your Lumiverse server how the reply ended. This takes up to a second and a half:

- It ended with an error: it is retried as an error, or not at all when the error comes back the same every time.
- It was stopped, or it finished: it is not retried.
- The server part did not get the message that it ended either, or did not answer: the reply is stopped and retried as stuck or stalled.

#### When Lumiverse stops a reply itself

Lumiverse stops a reply on its own when no text or thinking has come for ten minutes. It reports that as a stop, the same as when you press Stop.

- A stop that comes after nine and a half minutes or more with nothing new, when you did not press Stop in this tab, is read as Lumiverse giving up.
- It is retried as stuck, or as stalled when some text had come. A stalled reply is only retried while **It cut off mid-sentence** is on.
- With the wait for that case switched off, `stuckTimeoutMs` or `idleTimeoutMs` at 0, it is not retried.
- A stop you press in this tab, with the Stop button or with Escape, is never retried.
- Lumiverse sends the text of a reply only to a tab that shows its chat. A stop that carries more text than this tab saw is read as yours, since the reply was still being written.
- While Lumiverse's council feature waits for you to choose after one of its tools failed, a stop is read as yours.
- A stop from another device after ten minutes with no text at all looks the same as Lumiverse's, so it is retried too.

This matters when the waits above are longer than ten minutes, such as with streaming off, or with a wait fitted to a model on your own computer.

With the council on, the council works before the reply's first words. Each step it reports starts the `stuckTimeoutMs` wait again. When a council tool fails, Lumiverse asks you whether to retry it, and that wait is not counted.

### How long it waits

**Give up waiting for it to start** (`stuckTimeoutMs`) is 4 minutes by default. **Give up on a reply that froze** (`idleTimeoutMs`) is 90 seconds by default.

**Fit the wait to the model**, under them, is on by default. It stretches both waits for a slow model:

| What | How much longer |
| --- | --- |
| A model on your own computer or network | 5 times |
| Thinking set to medium | 1.5 times |
| Thinking set to high | 2 times |
| Thinking set to extra high or max | 3 times |

- A model counts as on your own computer or network when its connection's address is `localhost`, a private address such as `192.168.1.40` or `10.0.0.7`, an address a VPN such as Tailscale gives out (`100.64` to `100.127`), a name with no dot, or a name ending in `.local`, `.lan`, `.home`, `.internal` or `.home.arpa`.
- The thinking level is the connection's **Reasoning Effort** in Lumiverse's Reasoning settings. It counts only while **API Reasoning** is on for that connection.
- Both can apply. A local model with high thinking gets 2 × 5 = 10 times as long: 40 minutes to start, and 15 minutes when words stop coming. The wait is never more than an hour.
- The Log says when a reply is given longer, and why.
- 0 stays off. With the switch off, the waits are used as they are.

**Which connection.** The connection is the one Lumiverse writes the reply with:

1. When a reply starts, Auto Retry uses the connection it last saw in this chat, then the chat's own connection, then your default connection.
2. Once Lumiverse has built the prompt, Auto Retry is told the connection Lumiverse picked. The wait is fitted again to that one, and still counts from the start of the reply.

Reading the connections needs the `generation` permission. Step 2 needs the `interceptor` permission. Without it, step 1 is all that is used.

The same rules are used in Auto Refine and Auto Foley.

### After an update

Settings already saved to your account keep their values.

- When a default changes and you are still on the old value, the settings show a line that says so. **Take it** uses the new value. **Keep mine** keeps yours.
- A value you set yourself is never changed.
- To get every default back for one part, open **Reset…** and tick that part.

---

[Back to the README](../README.md)
