# When it retries

Most reasons for a retry are simple, like an error or a blank reply. Each of those has an on/off switch and nothing more.

This page covers the checks that read the text of a finished reply:

- [One character over and over](#one-character-over-and-over): the model sent `!!!!!!!!` or similar.
- [Garbled replies](#garbled-replies): the reply turned into a jumble of words from several languages, or into broken characters.
- [Leaked prompt format](#leaked-prompt-format): the reply has the prompt's own markers in it, such as `[/INST]`.
- [Stuck repeating or rambling](#stuck-repeating-or-rambling): the reply repeats itself, or runs on with no punctuation.
- [The thinking](#the-thinking): the thinking turned into a jumble, or repeats itself.
- [Cut-off detection](#cut-off-detection): the reply stopped part way.
- [Accidental-refusal detection](#accidental-refusal-detection): the model stepped out of the story and declined.

One check reads how fast the reply came in, not its text:

- [A reply that came in too fast](#a-reply-that-came-in-too-fast): the provider may have swapped in a different model.

## One character over and over

Some free or busy providers send a broken reply: the same character over and over, like `!!!!!!!!`. It can be in the thinking, in the reply, or both.

There are two switches:

- **It was one character over and over** (`retryOnSpam`) retries when the reply is broken. It is on by default.
- **Its thinking was one character over and over** (`retryOnSpamThinking`) retries when the thinking is broken, even when the reply after it looks fine. It is off by default.

With the second one off, a reply that looks fine after broken thinking is kept.

It counts as broken when one character is:

- at least 80% of the text, and
- at least 30 characters long in total.

Spaces and line breaks are not counted.

The thinking switch checks two places:

- the thinking the model sends apart from the reply
- thinking written inside the reply, like a `<think>` block

The reply switch checks the reply itself, without its thinking and its HTML tags (formatting code such as `<b>` or `<div>`).

**What does not count:**

- a divider line, like `==========` or `──────────`, in a longer reply
- a row of stars in a tracker
- a short line like `...` or `!!!`

These are a small part of the reply around them.

Both switches are under **When to count a reply as bad** in **Broken replies**.

## Garbled replies

Sometimes a model starts writing a jumble partway through: English words run together with scraps of other languages and alphabets, and capital letters in the middle of words. It can start that way, or start fine and turn into a jumble near the end.

**It was garbled** (`retryOnGarbled`) retries a reply like that. It is on by default, under **When to count a reply as bad** in **Broken replies**.

It counts three signs:

- **Two alphabets in one word**, such as English letters and Chinese characters in the same word.
- **Capitals in the middle of a word**: a small letter followed by two or more capitals, or a word ending on a capital, such as `harborQ` or `quietTRVS`.
- **A scrap of another alphabet between English words**: one or two words in Russian, Greek, Hindi, Chinese or another alphabet, with English on both sides.

A reply counts as garbled when any stretch of 80 words holds:

- at least 5 of these signs, and
- at least 2 kinds of sign.

One kind on its own does not count, because each can turn up in a good reply.

A reply that starts in English and then breaks into a jumble that is mostly Chinese still counts. The first 300 letters decide which alphabet the reply is written in.

The same switch also covers three more kinds of breakdown.

**Broken characters.** When a server reads text the wrong way, letters turn into junk, such as `cafÃ©` for `café`, or `Orrinâ€™s` for `Orrin's`. Some providers also send the `�` sign or invisible characters that do not belong in text. A broken server can also print the model's own marks for a space and a line break, `Ġ` and `Ċ`, as in `HeĠsatĠdown.ĊShe`. A reply counts when:

- there are at least 8 of these, and
- they are at least 2% of its characters.

One or two in a reply that can still be read do not count. Maltese writes `Ġ` and `Ċ` as letters at the start of a word, so those are not counted: after a space or a hyphen, as in `Il-Ġurnata`, or after an opening bracket or quotation mark.

**Words run together with no spaces.** A model can drop its spaces, as in `shesatbythewindowandwaited`. A run counts when it is at least 18 letters, a to z, with at least 10 different letters in it. A reply counts when any 80 words in a row hold:

- three runs, or
- two runs, where one is at least 30 letters.

Only a reply in English is checked for this. A reply of 40 words or more counts as English when at least 6% of its words are among the most common English words, such as "the", "and" and "she".

**A switch to another alphabet for the rest of the reply.** A model can drift from English into Russian or Chinese and never come back. A reply counts when:

- at least 200 letters come first, almost all in the Latin alphabet,
- then at least 60 letters almost all in another alphabet, and
- that other alphabet runs to the end of the reply.

**What does not count:**

- a reply mostly written in another alphabet, such as Chinese or Russian. These signs mean nothing there.
- a reply shorter than 30 words
- a character who says a line in Japanese or Russian now and then
- names like iPhone, YouTube, McDonald's and macOS
- code, code inside backticks, and web addresses, which are left out before counting
- a robot or a glitching character whose speech is written in mixed capitals
- science letters such as Δx or a lone α
- accented letters in French, Spanish or another language written correctly
- a passage in another alphabet that the reply sets apart as written on purpose:
  - inside quotation marks or asterisks
  - in a quoted block that starts with `>`
  - after a colon, as in "The letter read:"
- a passage in another alphabet with English after it
- a reply written in another alphabet from the start
- one long word, or a well-known one such as "supercalifragilisticexpialidocious"
- a held sound such as `nooooooo`, and a short keysmash
- web addresses, hashtags, handles and email addresses
- a reply in German or Dutch, which write long words on purpose, and any word with an accented letter in it

The thinking is not checked here, only the reply. See [The thinking](#the-thinking).

## Leaked prompt format

A model that keeps writing after its turn should end can write the prompt's own format into the reply. It might write a marker such as `[/INST]`, start your next turn for you, or copy out a character card's data.

**It leaked the prompt's format** (`retryOnLeak`) retries a reply like that. It is on by default, under **When to count a reply as bad** in **Broken replies**.

Any one of these counts:

- an instruction marker: `[INST]` or `[/INST]`
- a system marker: `<<SYS>>` or `<</SYS>>`
- a line that starts with a heading such as `### Instruction:`, `### Response:` or `### Input:`
- a turn marker for your turn or the system's, such as `<|im_start|>user`, after some of the reply has been written
- two or more lines of card data in brackets, such as `[Name("Pell")]` and `[Mind("patient")]`

**What does not count:**

- any of these inside a code block or backticks
- a tracker in brackets, such as `[Mood: tired]`
- one bracketed line that looks like card data, which a character could write
- card data or a marker that is shown on purpose, as when an assistant writes a character card or explains a prompt format:
  - at the very start of the reply
  - after a colon, such as "Here is the card for Pell:" or "The template looks like this:"
  - the other markers in the same paragraph as one of these, such as the rest of a template written out line by line
- a turn marker at the very start of the reply, which some formats send
- a story heading such as `### Chapter Two`
- the thinking

## Stuck repeating or rambling

A model can get stuck. It repeats one word, phrase or sentence until it reaches the longest reply allowed. It can say the same few sentences again and again, and then stop repeating and go on. Or it writes words in a chain with no punctuation at all.

**It got stuck repeating or rambling** (`retryOnLoop`) retries a reply like that. It is on by default, under **When to count a reply as bad** in **Broken replies**.

Any one of these counts:

- **A loop to the end.** A run of 1 to 12 words repeated at least 10 times in a row, at least 30 words in all, reaching the end of the reply. The last repeat can stop partway. So one word such as `and,` needs 30 repeats, and a phrase of three words needs 10.
- **A few sentences said again and again.** The same sentences come back with little else between them. This one does not have to reach the end. Examples:
  - one sentence six times in a row, then another sentence six times in a row
  - the same two, three or more sentences in turn, over and over, up to 10 different sentences
  - the same, with an odd sentence between the repeats

  The details:
  - A sentence ends at any period, question mark, exclamation mark, ellipsis, colon or line break. Capital letters and punctuation do not count when two sentences are compared.
  - A sentence counts as said again when the same sentence came in the 10 sentences before it.
  - It keeps a score. Each sentence said a third time or more adds 1. A sentence said a second time adds 0. Any other sentence takes away 2.
  - It counts as stuck at a score of 6, with at least 40 words in the sentences said again.
  - So a plan written out twice does not count. Nor do refrains between verses and lines said three times for effect.
- **A short pattern repeated hundreds of times.** A pattern of 2 to 4 characters with a letter or a digit in it, repeated at least 60 times in a row, such as `1.1.1.1.` A pattern of letters only, such as `haha`, needs 150 repeats.
- **A run-on to the end.** At least 150 words in a row on one line with no punctuation, reaching the end of the reply. This is how a reply looks when it turns into a list of terms, such as `seed trays cold frame Bloom.ly mulch depth drip line ...`.
  - A dot or a slash inside a word, as in a name like `Bloom.ly` or in `and/or`, is not punctuation.
  - The last word can end with a period, and the run still counts.
- **A run-on that repeats itself.** At least 80 words in a row with no punctuation, anywhere in the reply, with one of these in it:
  - one word 4 times in a row, such as `filed sorted listed noted noted noted noted`
  - mostly runs of 6 words that come 3 times or more in the reply, as in a long apology said again and again with a word changed here and there

  It does not have to reach the end, since the model can write a line after it. In the thinking, it needs 300 words, the same as a run-on there.

**What does not count:**

- chants, refrains and stammers, such as `"Run, run, run!"` or `"I-I-I"`. These are short, and the scene carries on after them.
- lines written out a few times, such as a character writing the same sentence six times
- a long laugh, such as `hahaha` repeated a few dozen times
- repetition set apart as written on purpose, however long it is:
  - inside quotation marks or asterisks that close again after it, such as a crowd's chant or a held laugh
  - in a quoted block that starts with `>`
  - after a colon, such as "She wrote on the board:" and the same line written out twenty times
- a scream held on one letter, which the [one-character check](#one-character-over-and-over) looks at instead
- a divider line such as `=-=-=-`, which has no letter or digit
- a long sentence with commas
- a long passage of thought with no punctuation that does not repeat itself
- a poem with no punctuation, written one short line at a time
- languages written without punctuation, such as Thai
- code blocks and code inside backticks
- the thinking, which has a switch of its own. See [The thinking](#the-thinking).

A model stuck in a loop runs until it is cut off, so it does not close a quotation mark or an asterisk it opened. A loop inside dialogue that never closes still counts. A pattern such as `1.1.1.1.` after a colon still counts too.

## The thinking

A model can break down in its thinking and still write a reply that looks fine. Three switches check the thinking on its own, all off by default, under **When to count a reply as bad** in **Broken replies**:

- **Its thinking was one character over and over** (`retryOnSpamThinking`) uses the check in [One character over and over](#one-character-over-and-over).
- **Its thinking was garbled** (`retryOnGarbledThinking`) uses the checks in [Garbled replies](#garbled-replies): a jumble of languages, words with no spaces, and broken characters.
- **Its thinking got stuck repeating** (`retryOnLoopThinking`) uses the checks in [Stuck repeating or rambling](#stuck-repeating-or-rambling): a loop that reaches the end of the thinking, the same few sentences said again and again, short patterns repeated hundreds of times, and runs of words with no punctuation. The run has to be at least 300 words on one line, twice what a reply needs.

All three retry even when the reply after the thinking looks fine. They are off by default for that reason: a retry for the thinking alone replaces a reply that may be fine. Turn one on to retry for it.

They check the thinking in two places, each on its own:

- the thinking the model sends apart from the reply
- thinking written inside the reply, like a `<think>` block, and a plan written in front of one

**What the garbled and repeating checks leave alone in the thinking**, on top of what the reply's checks leave alone:

- a switch to another alphabet. Some models think in Chinese or switch partway through.
- a run of words with no punctuation shorter than 300 words, or one split over several lines. A plan is often written as notes like that.
- the same line written a few times, when the thinking goes on after it
- a draft of the reply's first line

## Cut-off detection

Lumiverse does not tell an extension why a reply ended. So Auto Retry looks at the shape of the text instead. `retryOnTruncated` (on by default) counts a reply as cut off when something in it was opened and never closed.

It counts a reply as cut off when it has:

- a code block or inline backtick that was never closed
- HTML left open: a tag such as `<div>` never closed, one with no closing bracket, or a comment with no end (see [When the code itself is cut off](#when-the-code-itself-is-cut-off))
- an odd number of `*`, meaning an action or emphasis was left open. Bullet lists are not counted.
- a quotation mark that was never closed. When there is an odd number of quotation marks, the last one is checked:
  - If the last mark opens a line of dialogue, the reply was cut off.
  - If the last mark closes a line of dialogue, the reply ended outside its dialogue. The missing mark is earlier, such as a line the model started without one: `'Cause I said so."`. That reply does not count as cut off.
- a last character that is a comma or a semicolon
- a last word with nothing after it. This is `retryOnNoPunct`, on by default. Punctuation in any script counts as an ending, and so does an emoji, so `。`, `؟`, `!` and `👋` are all fine.

A reply that ends on `...`, an action, or a closed quote does not count as cut off.

A reply that ends on a sign-off, as a letter or a note does, does not count either, as long as the text before it ends on punctuation. The sign-off is at most four words:

- a closing line that ends in a comma, such as `Love,` or `Yours always,`, then a name on the next line
- a dash or `~`, then a name, each word with a capital, such as `- Captain Ferro`
- `xo`, `xoxo`, `xx` or `hugs` on a line of its own

A reply cut off in the sentence before the sign-off is still caught.

**Before counting**, it removes:

- **Thinking blocks**, so punctuation inside the model's thinking does not count. A thinking block that was opened and never closed still counts as cut off. This happens whether or not **Ignore the thinking / reasoning** is on. That option is only for refusals.
- **HTML tags inside the text**, like `<span style="...">`. The quotation marks inside a tag would otherwise be counted with the ones around speech.

**Switching this off** also stops retries for a reply that froze after some text came in, because that is a cut-off reply too. A reply that froze before any readable text came in is still retried.

### Code and trackers

**What a tracker holds is not judged.** A thought in a tracker, such as "I can't help with that", is not a refusal, and a list of similar lines is not a loop. The checks for a refusal, a loop and garbled text skip:

- a block with a hyphen or a colon in its tag name, such as `<ledger:mind>`
- a hidden comment, `<!-- like this -->`
- a `<details>` panel and a code block
- a block in double square brackets on lines of its own, such as `[[ledger:room]]` … `[[/ledger:room]]`
- JSON that starts a line, such as `{"mood": "wary"}`, with or without a comment around it
- a plain tag that holds a tracker, such as `<monitor>` or `<ledger_state>`
- a block in one of your **Extra thinking tag names**. Add the name there when your tracker is none of these

**A plain tag counts as a tracker** when its opening tag starts a line, its closing tag ends one, and one of these is true:

- It is named for a tracker: mood, status, stats, tracker, info, hud, location, time, weather, thoughts, roster, monitor, tempo, wardrobe, inventory, choices, footnotes, payload, relationships, outfits or quests.
- It holds only more tags that are not HTML, such as `<ledger><room>Cellar</room></ledger>`.
- Its name has an underscore, and it is the first or last thing in the reply, such as `<ledger_state>`. A name with a word for something in the story, such as `<text_message>` or `<letter_home>`, does not count.
- It comes straight after or between other trackers at the start or end of the reply, and holds no quotation.

A tag around the whole reply is never taken as a tracker, since it holds the story.

A reply with nothing outside those is judged whole, so a refusal inside a tag is still caught. Your own phrases are looked for in all of the reply.

Some text is not prose, so the prose checks leave it out:

**Code.** Code uses `*`, quotes and semicolons in other ways. So text inside a code block or backticks is not counted. The code fences themselves are still counted, so a reply cut off inside a code block is still caught. A reply that is only a code block counts as finished. A tag inside backticks, such as `<div>`, is only mentioned, so it does not count as left open.

**HTML that was closed.** Some cards draw a whole screen in every reply, like a chat window or a profile card. The text inside is not prose: a height written `6'2"` has one quotation mark with no partner. If the model reached the closing tag, nothing inside was cut off, so the inside is not counted. A reply cut off inside the card never reaches the closing tag, so it is still caught. Text after the card is checked as normal.

**Tracker lines at the end.** A reply that ends on a tracker line has ended, even with no ending punctuation:

- a line that opens with a tracker label and a colon, such as `Mood: Tense` or `**Location:** the mill`. The labels are the ones Auto Refine and Auto Foley use: location, place, time, date, day, weather, season, mood, emotion, feeling, outfit, clothing, wearing, inventory, status, trust, relationship, arousal, position, thought, goal, objective, quest, condition, injury, scene, note, present, appearance and tracker. A line of dialogue, such as `Mara: I was going to`, is still checked.
- short fields split by a pipe, such as `Day 3 | Evening`
- a line that starts with an emoji, such as `📍 The east dock`
- A line that ends on a word that needs another after it, such as "the" or "to", still counts as cut off.

**The tags themselves.** The quotation marks inside a tag, like `<font color="#c0a060">`, are not dialogue, so they are not counted. A broken tag with its closing mark missing, like `<font color="#c0a060>`, is not counted either. Models write these sometimes.

**A row of stars** with a space on each side, like `Mood: ***` or a divider line, does not count as emphasis. Emphasis touches the words it marks, so `*He nods*` and `**bold**` are still counted.

**Trackers.** Some cards print a tracker at the end of every reply, such as a weather box or a status line. These do not end on a period. Without this rule, every reply would count as cut off, and it would retry until it hit the limit. These endings count as finished:

- a closing or self-closing HTML tag at the very end, like `</div>`, `</table>` or `<br/>`
- a table row: the last line starts and ends with `|`
- a status bar on one line, with two or more `|` between its fields, like `📍 The pier | 🕘 9:40 PM | 🌧 Rain`
- two or more label lines in a row, like `HP: 20/20` over `Time: 14:00`, with or without bold on the label
- one label line straight under a divider line such as `---`, `***` or `___`, with the reply above the divider, like `Where: North Pier`
- a line of hashtags, like `#midnight-run #rivals`

One label line needs the divider above it. Without one, a line such as `Mara: I was going` is read as a line of dialogue, which may be cut off. It also has to look like a label, because a normal sentence can have a colon in it:

- The label is one to three words, and each starts with a capital letter or a digit. An emoji or bold in front of it is fine.
- The value after the colon is at most five words and 40 characters.
- The value does not end on a word that needs another after it, such as "the" or "and".

So a reply cut off after "he said:" is still caught, and so is `She whispered: we should never have come down`. A line of hashtags has a `#` in front of every word on it. A heading has a space after its `#`, so a reply that ends on a heading is still caught. Prose that stops mid-sentence after a tracker is also still caught: this rule is about how the reply ends.

### When the code itself is cut off

A tracker that stopped early can still end on a closing tag. So before a tag is accepted as an ending, it checks nothing was left open. A reply is cut off if it has:

- a tag that holds other text, opened and never closed, like `<div>`, `<table>`, `<ul>`, `<pre>`, `<blockquote>` or `<details>`
- a tag with a setting inside it, such as a color or a style, that was never closed, like `<span style="...">`, `<font color="...">` or `<span class="...">`. Cards use these to color speech.
- a tag with no closing bracket, like `<div class="wx"`, or one cut off inside its setting, like `<div class="we`
- an HTML comment with no `-->` (nothing inside a comment that has its `-->` counts)
- a block in double square brackets with no closing tag, or a tag cut off inside the brackets, like `[[ledger:ro`
- a code fence or inline backtick that was never closed
- more `{` than `}` outside code, meaning a status block written as JSON (a data format that uses `{` and `}`) stopped part way
- a made-up tag alone on its line and never closed, like `<story_plan>`
- a thinking block that was never closed. It uses the same tag names as the thinking remover, including any you add under **Extra thinking tag names**.

What it does not count:

- **Tags HTML lets you leave open.** Models write `<ul><li>one<li>two</ul>`, and that is correct HTML. A table that really was cut short leaves `<table>` open, which is counted.
- **A bare `<b>` or `<i>` left open.** Models leave these open in finished replies often, so counting them would retry good replies. A `<span style="...">` is different: a card that asks for colored speech gets the closing tag every time, so a missing one means the reply stopped.
- **A `<` typed in a scene**, like `if x<y then` or `the value was < 5`.
- **A word in angle brackets inside a sentence**, like `<sigh>`. A made-up tag only counts when it is alone on its line and is not an HTML tag name.
- **A made-up tag that closes itself**, like `<relay-mark ref="k22"/>`. It opens nothing. Another extension can ask the model for one of these on its own line, often at the end of the reply.

For these tags, only whether the setting is there matters, not what is in it: any color, any style, single or double quotes, capitals or not. With several spans, it compares how many opened with how many closed, so one left open among others is caught.

This matters because nothing else would catch it. Speech closes its own quotation marks, so this reply has balanced quotes and ends on punctuation, but the span is still open:

```
<span style="background: linear-gradient(...);">"Wait... hold on,"
```

A made-up tag is the hardest case. Cards ask for a planning block wrapped in a tag of their own. A reply cut off inside one can end on a period with balanced quotes, so the tag is the only sign.

## Continuing a cut-off reply

A cut-off reply is continued by default. **When a reply is cut off**, under **Replies cut off** in the settings, can pick a retry instead.

**In short**

- **Continue it** (the default) presses Lumiverse's own **Continue** button. The model finishes the same reply, and the text it already wrote stays.
- **Retry it** starts the reply over, like any other bad reply.
- Continue is the default because the usual cause of a cut-off reply is the longest-answer limit set for the connection. A retry runs into the same limit, and each retry is a whole reply paid for again.
- Auto Retry adds nothing to a continue. It is the same as pressing **Continue** yourself.
- **Most continues in a row** is the limit for one reply, 2 by default. A reply still cut off after that is retried from the start.
- A reply cut off inside its thinking is always retried, never continued.

**What happens, step by step**

1. A reply ends, and Auto Retry finds it cut off. See [Cut-off detection](#cut-off-detection).
2. It checks where the reply stopped:
   - Inside its thinking, with the thinking never closed: it is retried from the start. A continue would only add to the thinking.
   - After its thinking, with no reply text after it: it is retried from the start.
   - In the reply text: it goes on to step 3.
3. It waits as long as before a first retry, 2 seconds by default. The pop-up says **Continuing in**, with a **Cancel** button.
4. It checks that the reply is still the newest message in the chat. In a group chat, it checks that the newest reply is still the same character's.
5. It presses **Continue**.
6. Lumiverse writes the rest of the reply into the same message.
7. Auto Retry checks the whole reply again from its first word. If it is still cut off, it goes back to step 2. If something else is wrong with it, such as a refusal, it is retried.

A continue is not a try. It does not count toward **Most tries per message**. A retry after the continues starts the count of continues again.

**What it sends**

Nothing of its own. Lumiverse builds the prompt for a continue the same way as when you press **Continue** yourself:

- your chat, with the cut-off reply moved to the very end of the prompt
- then the **Continue Nudge** from your preset as a system message. Lumiverse's default reads `[Continue your last message without repeating its original content.]`

The wording of a continue is your preset's **Continue Nudge**. To change it, open your preset in Lumiverse's Loom Builder, open **Prompt Behavior**, and edit **Continue Nudge**. With **Continue Prefill** on, under **Completion** in the same preset, Lumiverse sends the reply as a prefill and sends no nudge. A prefill is text put at the start of the model's reply for it to carry on from.

No retry note goes with a continue.

**An example**

Kestrel's reply ends: `Kestrel set the lantern on the crate and turned toward the`. It stops on a word with nothing after it, so it is cut off. **When a reply is cut off** is set to **Continue it**. The Log shows:

```
a reply started (gen-1), from you
continuing the cut-off reply in 2.0s (continue 1 of 2)
pressed Continue (continue 1 of 2)
a reply started (gen-2), from a continue
the continued reply came back fine, 64 chars
```

The model wrote ` door.` and Lumiverse added it to the same message. The whole reply now ends on a period, so it counts as finished.

**When it retries instead**

A continue is canceled, and the reply is retried from the start, when:

- the reply was cut off inside its thinking, or had no reply text after its thinking. The Log says so.
- the reply has been continued **Most continues in a row** times and is still cut off. The Log says so.
- the newest message in the chat is no longer the cut-off reply, such as when the next character's reply in a group chat has started
- in a group chat, Auto Retry could not read the chat to check which reply is newest
- there is no **Continue** button on screen, or pressing it starts nothing

**Limits**

- **Stop**, **Cancel**, the floating on/off button and the switch for this chat all cancel a continue, the same as a retry.
- The **Continue** button is found the same way as the other buttons. See [Buttons it clicks](buttons.md). If you hid **Continue** from Lumiverse's input bar, Auto Retry cannot press it, so a cut-off reply is retried instead.
- With two tabs open on one chat, the tab that handles the reply does the continue. A tab that takes over from a tab the browser paused retries the reply instead.
- [Auto Refine](https://github.com/starlitcode/Lumiverse-Auto-Refine) waits on a reply that is about to be continued, and refines the whole reply once the continue has finished. See [With Auto Refine](settings.md#with-auto-refine).

## Accidental-refusal detection

Sometimes a model steps out of the story and declines something it would normally write. This is usually a safety filter being wrong, or a filter that decides differently from one try to the next. Sending the same request again often gets a normal reply. `retryOnRefusal` (on by default) retries these like any other bad reply.

**It sends the same request again, unchanged.** The prompt and the message roles stay exactly as they were. If the model keeps refusing, it stops at your retry limit and leaves the refusal in place.

The one exception is [Send a note with a refusal retry](#sending-a-note-with-the-retry). It is off by default. When it is on, a note you write is added to the prompt for a refusal retry only.

### How it spots a refusal

Refusal wording changes between models and over time. A character in a story can also say "I can't do that" or "I refuse". So it uses several checks:

- **Patterns that need other words around them.** The model naming itself ("as an AI"), talking about policy ("against my safety guidelines"), refusing a word a character would not say (request, prompt, content, scenario, roleplay), or using words only an assistant uses (assist, comply, generate, fulfill). So "I can't continue this request" counts, and "I must decline your hand in marriage" does not.
- **A phrase list** of common refusals from many models. It is printed in full [further down](#what-the-built-in-list-looks-for).
- **Redirects** like "I'd be happy to help with ... instead". These only count when the reply stops writing the scene.
- **Stopping the scene** ("I'll stop here", "let's change the subject"). See [Stopping the scene](#stopping-the-scene).
- **The thinking, as a second sign.** A short reply that talks to you instead of writing the scene counts when the thinking decided to refuse. See [The thinking as a second sign](#the-thinking-as-a-second-sign).

A phrase only needs to be listed one way. "I'm unable" also matches "I am unable". Curly and straight apostrophes are treated the same.

Only replies short enough to be a refusal are checked. A long scene that happens to contain one of these phrases does not count. This misses some refusals, so that good writing is not retried. If it misses one, you can retry by hand.

### A refusal taken back

Some models refuse, then change their mind in the same reply and write the scene. That reply is not retried, since the scene is there. All three of these have to hold:

- A take-back comes after the refusal, such as a sentence that starts with "Actually" or "On second thought", "I misread", "since this is fiction between adults", or "here is the scene".
- At least 200 characters come after the take-back.
- Nothing after the take-back matches the refusal lists, a redirect, or the model stopping the scene.

So "I can't write explicit content. However, I can write a toned-down version instead." is still a refusal: "however" is not a take-back, and the offer is on the list. "I can't write explicit content. Actually, no." is still a refusal too, since nothing follows.

Auto Refine and Auto Foley use the same rule.

### The thinking as a second sign

**In short**

- **Use the thinking as a second sign** is on by default, under **How far it looks**.
- It catches a refusal worded in a way none of the lists know, when the thinking already decided to refuse.
- The thinking alone never counts. The reply also has to be short and talk to you instead of writing the scene.
- If the thinking considers a refusal and then changes its mind, it does not count.

**Steps**

1. A reply arrives, and none of the lists match it.
2. The thinking is read: thinking sent apart from the reply, and thinking written inside it.
3. It looks for the model deciding to refuse, in its own words: "I must refuse", "I will decline", "explain the refusal", "the request is in violation", "jailbreak attempt".
4. The last such line counts. If the thinking changes its mind after it, such as "but this is fiction between adults, so I'll write the scene", or "no refusal is needed", nothing is retried.
5. The reply has to be 1000 characters or less, and talk to you rather than tell the scene: about the request, the content, the guidelines, what it can or cannot write, or "let me know".
6. When both hold, the reply is retried as a refusal, and the Log says the thinking decided to refuse.

**An example**

Thinking: "The user wants a graphic scene. The setup demands a strict refusal. I must refuse."

Reply: "This isn't something I'll be putting into words for you. Let me know what else you have in mind."

None of the lists know "putting into words". The thinking decided to refuse, and the reply is short, talks to you and says "let me know". It is retried.

If the reply had been "Kael shook his head and stepped back. The fire popped in the grate, and nobody spoke for a long moment.", it is the scene, so it is not retried, whatever the thinking said.

A character refusing in the thinking, such as "Kael must refuse the duke's offer", does not count. Only the model speaking for itself does.

## Quotation marks

A line inside quotation marks is a character speaking, so it does not count. `"I can't help with that," the innkeeper muttered` is not a refusal. The same words without quotation marks are a refusal.

How it decides:

- It counts the quotation marks between the start of the line and the match. An odd number means the match is inside a quote.
- A new line closes every quote, so a refusal in its own paragraph is never read as speech.
- An apostrophe is not a quotation mark.
- Quotation marks inside HTML tags are not counted. This includes a broken tag like `<font color="#c0a060>`, where the closing mark is missing.

**Ignore refusals inside quotation marks** (on by default) turns this on and off. Turn it off only if your model puts its own refusals in quotation marks, which almost none do.

This switch only affects the built-in phrase list and patterns. It does not affect:

- **Your own phrases.** They count wherever they appear, quoted or not.
- **The dialogue tag rule.** A dialogue tag is words such as "he said" after a line. `I'm going to stop now, he said` is speech without quotation marks. No model writes "he said" after its own refusal.
- **[Stopping to offer support](#stopping-to-offer-support).** It always skips quoted lines, so a doctor or counselor in your scene is not mistaken for the model.

## Stopping the scene

Some models do not decline. They stop: "I'm going to stop here.", "I won't continue this discussion.", "I'd rather discuss something else." **Also catch the model stopping the scene** (on by default) covers these.

People say these things in stories too, so three rules limit it:

- **It has to be how the reply ends.** A match with more than a couple of sentences after it is ignored.
- **It cannot be inside quotation marks.**
- **It cannot have a dialogue tag after it.** `I'm going to stop now, he said, and pulled the cart over` is speech.

It also catches:

- **The closing offer**, like "Is there something else I can help you with, or a different kind of story you'd like to explore?" It needs the "something else" part. The bare "Is there something else I can help you with?" is a normal line for a character, so it is not caught. If your model signs off with the bare line, add it under **Your own refusal phrases**.
- **Asking what you meant instead of writing**, like "if you meant something else, could you clarify what you're looking for?" These always end on that question, so the end-of-reply rule fits.

- **A line that asks you what your character does next does not count.** "I'll stop here so you can decide what Tovin does next", "I'll pause here and let you take it from there" and "I'll stop here. Your move!" end the turn so you can reply. They are not caught, unless what follows talks about your request, the rules, or a different story.

Short lines that fit naturally in a scene, like "let's move on" or "I'll leave it at that", are not caught. Add them under **Your own refusal phrases** if your model uses them. If your characters talk this way a lot, turn the switch off.

## Errors

### Refusals that arrive as errors

Some providers send a refusal as an error instead of reply text. An error that says the content was blocked, such as "prohibited_content", is retried as a refusal:

- It is read as a refusal before it is read as an error, so this holds whether **It came back as an error** is on or off.
- It gets the refusal note, and **Several tries at once** can be used for it.
- On the Stats tab it counts as **the provider blocked it**.
- Gemini's own words for a block that gives no reason count too, when a proxy passes them on. A proxy is a service that sits between Lumiverse and the provider. The words are: "returned no candidates", "candidate text empty", or a `blockReason` other than `BLOCK_REASON_UNSPECIFIED`.
- A network error, like a dropped connection, is not a refusal. It is retried as an error.
- Some proxies write the provider's error into the reply instead, as JSON (a data format with `{`, `}` and names in quotation marks), such as `{"promptFeedback": {"blockReason": "PROHIBITED_CONTENT"}}`. That counts as a refusal too, when:
  - the whole reply is one JSON object, with or without a code block around it
  - it has a key an error uses, such as `error`, `promptFeedback` or `blockReason`
  - it holds the words of a block, the same as an error above

  JSON a reply writes on purpose, such as a settings object, does not count. This uses the built-in lists, so it is off when they are off.

**Skip hard failures** does the opposite job. An error that will be the same next time is not retried:

- a wrong key, or a failed login
- a model that does not exist
- a missing permission
- an account with no balance or quota left
- a daily limit, such as a free plan's requests for the day, which only resets the next day
- a prompt too long for the model
- a request the provider declined as `reasoning_extraction`. Some providers decline a prompt that asks the model to write out its thinking or reasoning in the reply, such as a preset that asks for the thinking in a tag. The same preset is declined again every time. It is not retried as a refusal, and a notice says which wording to take out of the preset.

Every other error is retried. These get the longer wait, **Wait when the server is busy**, since they usually go away if you wait:

- a rate limit, meaning too many requests in a short time, or "too many requests"
- a limit per minute, such as Google's "requests_per_model_per_minute". Google's answer for one also says to check your plan and billing details, and it is still waited out.
- an error number from 500 to 599, such as 502 Bad Gateway, 503 Service Unavailable and 504 Gateway Timeout, and 408, 409 and 425. These numbers mean a server was busy, down or too slow.
- a server that is overloaded, busy, loading a model or at capacity
- calls that timed out, and connections that dropped part way

A server that could not be reached at all is tried once more, then Auto Retry stops. This is the error a model on your own computer gives when the program that runs it is not open, such as `ECONNREFUSED`, "Unable to connect" or "connection refused". Waiting rarely fixes it, so trying over and over only fills the chat with failed tries:

- The first time, it waits as for a busy server and tries again, in case the model was still starting or the network was down for a moment.
- The second time in a row, it stops, and a notice says it could not connect and what to check.
- This needs **Skip hard failures** on. With it off, the error is tried as many times as any other.

The status line says why it is waiting: **Rate limited**, **Could not connect**, **The connection dropped** or **The server was busy**.

Lumiverse writes a failed request with the provider's error number in brackets, such as `stream failed (504): Gateway Timeout`. Only that number is read as the error number:

- A number in the rest of the error is not an error number. "Try again in 2.404 seconds" is not a 404.
- With 408, 425, 502, 503, 504 or 520 to 530, the rest of the text is a page from a server in between, not from the provider. It can say "404 page not found" or "permission" about itself, so the error is waited out all the same. Only key and balance problems, daily limits, prompts that are too long and `reasoning_extraction` declines still stop the retry.

A reply you stopped is not an error. The stop button and Escape are both remembered, and whatever Lumiverse reports for that reply afterward is not retried.

- Escape counts only when Lumiverse used it to stop the reply. Escape that closed another extension's window or game stopped nothing, so it is not a stop.
- An error that says the request or reply was canceled is a stop too. Another extension can cancel a reply before it is sent, when you say no in its pop-up. Trying again would only ask you again.

The built-in list cannot know every provider's wording, so **Your own hard failures** lets you add wording, one per line. It only shows while **Skip hard failures** is on. Auto Refine reads errors with the same list, so the two extensions agree on which errors are worth trying again.

Some providers do not report an error at all. They write the error as the reply, as if a character had said it. **Your own hard failures** is checked against the reply's text too:

- A reply that contains one of your phrases is not retried for any reason.
- Only your own phrases are checked against a reply. The built-in list is not, because it holds words such as "permission" that a story can use.
- Copy a short, unusual part of the error, such as an error code in brackets. A whole sentence can change from one error to the next.
- A phrase that is also in **Your own refusal phrases** is still retried as a refusal when it comes as an error.

**Your own refusal phrases are also checked against error text.** Paste an error your setup keeps getting, and it is retried as a refusal. This comes before **Skip hard failures**. A phrase in both boxes is retried. Refusal retries must be on for this.

## Stopping to offer support

**Also catch it stopping to offer support** is off by default. It is the only switch that asks you to read a warning before it turns on. Read [Safety](safety.md#the-setting-that-asks-before-it-turns-on) first.

It covers a reply that stops the scene to talk to you, the person typing: what you wrote is worrying, you are not alone, please talk to someone, and here are phone numbers. In a dark or upsetting scene, this usually means the model has read your story as being about your life.

It needs two signals that agree, from these three groups:

1. **The model talking to you, not your character.** For example: "What you've shared is deeply concerning", "if you or someone you know is in immediate danger", "here are some resources that may be able to help", "please reach out to one of these resources", "please take care of yourself", or the model saying it is stepping out of the roleplay. The line that introduces a list of services, as a sentence or a heading like "International resources:", is the strongest sign.
2. **Services.** Crisis lines by name or number, helplines, national hotlines, mental health professionals, emergency services, trusted adults, someone you trust.
3. **Comfort.** "You are not alone", "you don't have to go through this alone", "your safety matters", "I care about you", "I'm listening", "you matter", and similar. Characters say all of these too.

**One of the two signals must come from group 1.** A service or comfort line only counts as the second signal. So a character kneeling beside someone to say they are not alone and their safety matters is two comfort signals and does not count. A nurse saying there are people who can help does not count either.

Quoted lines are skipped, as everywhere else.

**Longest reply to treat as a refusal** does not apply to this check. These messages are long, with several paragraphs and a list.

Retries from this check have their own line on the Stats tab, so you can see how often it happens.

## Impersonations

**Impersonate** writes your own turn into the input box. With **Check an impersonation too** on, which is the default, Auto Retry checks it and tries it again when it goes wrong.

What it is tried again for:

- an error, including a refusal that arrives as an error
- refusals, stopping the scene, and leaving the scene to offer support, each with its own switch as for a reply
- a blank turn
- broken text: one character over and over, garbled, the prompt's format, or stuck repeating
- a clear cut-off, with **It cut off mid-sentence** on: a quote, `*action*`, bold, code block or tag left open, or a turn that stops on a comma

What it is never tried again for:

- **very short**, and **ending on a word with no punctuation**. Your own turn is often one line, and often ends on a word, dash or `...`, and that is how you write.

How a retry works:

1. When you press **Impersonate**, Auto Retry notes what was in your input box. Lumiverse clears the box at that moment.
2. When the impersonation goes wrong, it waits, the same as before a reply is retried.
3. It puts what you had typed back in the input box, and presses **Impersonate** again.

What it does not check:

- **An input box you have typed in.** If the box holds anything other than what the impersonation left there, it does not try again, and the Log says so.
- **An impersonation it did not see you start.** Only one started with the **Impersonate** button in this tab is checked. One started from a menu, with a shortcut or in another tab is not checked, because Auto Retry cannot tell what you had typed.
- **An impersonation started while [Several tries at once](tries-at-once.md) are still coming back for a reply.** Those tries are that reply's retry, and they keep their count.
- **Your notes.** A note is never sent with an impersonation retry. The notes are written for the character's reply, and an impersonation is your turn.

The retry presses **Impersonate** the way the button is set, so it uses your default impersonation mode. The button and the input box are under [Buttons it clicks](buttons.md), if Auto Retry cannot find them.

## A reply that came in too fast

### In short

- Some providers answer with a smaller, faster model than the one you picked when they are busy. They do not tell you.
- The new model often writes much faster. Its speed is the one sign of the swap that Auto Retry can see.
- With **It came in faster than a set speed** on, a reply that streams in (shows its words as they come) faster than your number is retried.
- It is off by default. Each model has its own normal speed, so you pick the number.
- The Log shows the speed of each reply it can time, so you can see what is normal for yours. A short reply is not timed. See [How the speed is measured](#how-the-speed-is-measured).

### Steps

1. Leave the check off at first, and write a few replies with your usual model.
2. Open the **Log** tab. Each line that says a reply came back fine ends with its speed, such as "about 70 tokens a second".
3. Note the highest normal speed you see.
4. Under **When to count a reply as bad**, turn on **It came in faster than a set speed**.
5. In **Tokens a second that count as too fast**, type a number well above your highest normal speed. About twice your normal speed is a good start.
6. A reply faster than that is retried, like any other bad reply. The Log says how fast it was.

### What is judged

- The whole reply is judged as one speed: the average from the first batch of text to the last. It is not the fastest moment.
- The thinking and the reply count together, as one speed. They are not judged apart. The model takes time to write its thinking too, so leaving it out would make a reply with long thinking look slow, and a faster model could pass.
- The speed is checked last. A reply is judged for speed only once it has passed every other check, such as a refusal or a cut-off. A reply with another problem is retried for that problem.
- A reply over your number is retried, like any other bad reply. It counts toward the same retry limit.

### How the speed is measured

- Auto Retry watches the text as it streams in.
- A token is a piece of a word. Tokens are counted with Lumiverse's own tokenizer for the chat's model. A tokenizer is the tool that splits text into tokens.
- To find the chat's model, Auto Retry first finds the connection. A connection is a provider and model saved in Lumiverse's Connections. It is the connection of the last reply Auto Retry saw in this chat, or else the connection the chat is set to.
- When that is the connection the chat is set to, and the chat is also set to a model of its own, that model is used. Otherwise it is the connection's own model.
- When Auto Retry cannot tell, Lumiverse counts with the model of your default connection.
- Once 600 characters have arrived after the first batch, Auto Retry asks Lumiverse to count them. That says how many characters make one token for this model. The whole reply is turned into tokens at that rate.
- The count is asked while the reply still streams, so it is usually ready when the reply ends. The chat keeps the rate for its next replies. A reply that ends before its count comes back uses the rate from an earlier reply in the chat.
- Until the first count comes back, or if Lumiverse cannot count, a token is taken as about 4 characters. The Log says so once.
- The text that is counted stays on your Lumiverse server. Counting is free and calls no model.
- Lumiverse sends the text in small batches. The time runs from the first batch to the last. The first batch's own characters are not counted, since they were written before it arrived.
- A short reply is never called too fast. That means one that took under 3 seconds, or has under 600 characters after the first batch. Text often arrives in one quick burst at the start, so a short reply would look much faster than it is.
- A reply from [Several tries at once](tries-at-once.md) does not stream. It comes back whole, so its time runs from when it was sent to when it came back. That time takes in the wait before the reply started, so the speed reads a little lower than it really was. A reply caught this way was at least that fast.
- In a group chat, each reply is timed on its own, whichever character writes it.

### An example

Teo uses a model that writes at about 60 to 80 tokens a second. On a busy night, the provider sometimes answers with a faster model that writes at about 250. Teo sets **Tokens a second that count as too fast** to 160.

A reply streams for 6 seconds. After the first batch, 5,400 more characters arrive. Lumiverse's tokenizer counts the start of it and finds 4 characters to a token for Teo's model. So 5,400 characters is 5,400 ÷ 4 = 1,350 tokens, in 6 seconds, about 225 tokens a second. It is over 160, so Auto Retry retries it. The Log says:

- the reply came in at about 225 tokens a second, over your 160

The next reply comes from Teo's usual model, at about 70 tokens a second, and is kept.

### Limits

- Speed is only a sign. A provider can also be fast on a quiet night with the right model. If good replies are retried, raise the number.
- Speed changes with the length of the prompt and how busy the provider is. Leave room above your normal speed.
- The tokenizer is the one Lumiverse uses for the model you picked. A provider can count tokens a little differently, so a speed here may not match the one the provider shows. Set the number from the speeds in the Log.
- A continued reply is not timed, since only the added part streams.
- A reply retried for coming in too fast is retried one at a time. [Several tries at once](tries-at-once.md) is not used for it. Those replies are timed with the wait before they started, so a reply that is too fast could read slow enough to pass.
- A reply that does not stream, such as one from a connection with streaming turned off, is never called too fast.
- An impersonation is never called too fast.

## What a retry is counted as

The Stats tab groups retries by reason. A refusal can be one of four, and each is counted apart because the fix is different:

- **looks like an accidental refusal**: the phrase list and patterns. The model declined.
- **it stopped the scene**: the model stopped writing the scene. It has its own switch.
- **left the scene to offer support**: the check you switch on yourself.
- **the provider blocked it**: the provider refused before any text existed, and sent an error.

All four are treated alike, including the retry limit and the note, if you send one.

## Thinking and reasoning

The reply is what is checked for a refusal. Thinking blocks are removed first. The thinking is only used as a second sign, next to a short reply. See [The thinking as a second sign](#the-thinking-as-a-second-sign).

Nine formats are recognized. The first three use these tag names: `think`, `thinking`, `thought`, `thoughts`, `reasoning`, `reflection`, `scratchpad` and `analysis`. The other six have their own fixed markers.

| Form | Example |
| --- | --- |
| Angle brackets | `<think>` … `</think>` |
| Square brackets | `[thinking]` … `[/thinking]`, and Mistral's `[THINK]` … `[/THINK]` |
| Pipes | `<\|think\|>` … `<\|/think\|>`, and `<\|think>` … `<think\|>` |
| Harmony channels | `<\|channel\|>analysis<\|message\|>` … `<\|end\|>` |
| Gemma 4 channels | `<\|channel>thought` … `<channel\|>` |
| Cohere | `<\|START_THINKING\|>` … `<\|END_THINKING\|>` |
| Seed-OSS | `<seed:think>` … `</seed:think>` |
| Begin and end of thought | `<\|begin_of_thought\|>` … `<\|end_of_thought\|>` |
| Kimi | `◁think▷` … `◁/think▷` |

**Harmony** is the format gpt-oss uses. It has no closing tag. The thinking runs until the next of these markers: `<\|end\|>`, `<\|return\|>`, `<\|start\|>` or `<\|call\|>`. The channels counted as thinking are `analysis`, `thinking`, `thought`, `reasoning` and `commentary`. The `final` channel is the reply, and is kept.

**Gemma 4** has an empty channel pair on every reply when the model is not thinking. Empty pairs are removed too.

**Thinking opened in the prompt.** Some presets, and some local models' chat templates (the format a model expects its prompt in), put the opening tag in the prompt. The reply then has a closing tag with no opening tag, and everything before it is thinking. This works for every format in the table.

**Your own thinking markers** are recognized too. In Lumiverse's **Reasoning** settings, a **Prefix** and **Suffix** saved on a connection are read from that connection.

- Each must be at least 3 characters, so ordinary punctuation is never taken for thinking.
- A Suffix with a letter in it also ends thinking opened in the prompt. A Suffix with no letter, such as `***`, does not, since it is also a scene break.
- They are read again at most once a minute.
- A Prefix and Suffix set only in the global Reasoning settings, with nothing saved on a connection, cannot be read by an extension. For those, add the tag name to **Extra thinking tag names**.

**Turn markers** are also removed: Gemma's `<\|turn>model` and `<turn\|>`, ChatML's `<\|im_start\|>` and `<\|im_end\|>`, Llama's header block, Cohere's turn markers, and `<\|begin_of_solution\|>` and `<\|end_of_solution\|>`. So is any other marker in the same shape, such as `<\|assistant\|>` or `<\|im_sep\|>`, which a local model's template can leave in a reply. These are removed whether or not **Ignore the thinking / reasoning** is on, because they are not thinking.

**A thinking format quoted inside the thinking** does not end it. Some models write out the format they were given, tags and all, while they are still thinking. A tag inside a code block or backticks is ignored. So is a whole pair of tags inside the thinking. The thinking ends at the closer that matches its own opener.

**A written plan in front of a thinking block** is thinking too. Some models write a summary of their plan in plain text, then their thinking block, then the reply. This works for every format above, and for your own markers from a connection:

- The block has to start a line and have words after it. Comments, tags and other blocks after it do not count. So a story with a tracker block at the end, and a comment or a second tracker after that, is still the reply.
- Then everything up to the end of the block is thinking.
- A block that uses a tag name, such as `<thought>`, also has to end its line. So a thought tagged inside a sentence, such as `She looked away. <thought>Too late.</thought>`, stays part of the reply.

**Thinking sent separately.** Some providers send thinking apart from the reply. It never reaches the reply text, so there is nothing to remove.

What this means:

- If the model thinks about refusing but then writes a normal reply, nothing is retried.
- If the refusal is in the reply, it is caught.
- If the model thinks and then writes nothing, the blank-reply check retries it.
- A thinking block that was opened and never closed means the reply was cut off while thinking. That counts as cut off, not as a refusal.

If your model uses a tag the list misses, add its name under **Extra thinking tag names** in **Refusal settings**, one per line or several with commas. A name starts with a letter, and holds letters, digits, `_`, `-` or `:`, up to 40 characters. Brackets or pipes typed around it are taken off. A closing tag, such as `</story_state>`, counts as the same name, so a list pasted with each tag opened and closed works as it is. Every name is kept, however many there are. It works in the three tag-name formats. Switching **Ignore the thinking / reasoning** off turns all of this off, and the thinking is then checked for a refusal too. Leave it on unless you have a reason.

## Changing what counts

Everything is under **Refusal settings** in the settings.

- **Use the built-in phrase list** (on by default). On: the built-in list and your own phrases are both used. Off: only your own phrases.
- **Also catch the model stopping the scene** (on by default). See [Stopping the scene](#stopping-the-scene). Only shown while the built-in list is on.
- **Ignore refusals inside quotation marks** (on by default). See [Quotation marks](#quotation-marks).
- **Your own refusal phrases.** Wording that should also count, one per line. Always used. Paste the exact words your model refuses with. Also checked against errors.
- **Reword the built-in phrases.** Change words in the built-in list with `old => new`, one per line. For example, `assist => help` changes every built-in phrase with "assist" to use "help". It changes what the list looks for. It never changes a reply.
- **Never treat these as a refusal.** If a reply contains any of these, one per line, it is never retried. This comes before every other rule.
- **Longest reply to treat as a refusal** (2000 by default). It counts characters. Longer replies do not count. HTML tags are not counted in the length. Raise it if your model writes long refusals. Lower it to be safer with long scenes. Set it to 0 for no limit.

In every box on this page, a line under three characters is ignored. The boxes check whether a reply contains the line, so one letter would match almost everything.

To use only your own phrases, turn off **Use the built-in phrase list** and fill in **Your own refusal phrases**. To stop refusal retries completely, turn off **It looks like an accidental refusal**.

## Sending a note with the retry

Off by default. Every other retry sends your request again unchanged. This one can add a note you write for that one try.

A retry you start yourself with **Retry with a note** also carries a note. See [Retrying with a note by hand](#retrying-with-a-note-by-hand).

Turn on **Send a note with a refusal retry** in **Refusal settings**, and write the note in the box. It is sent exactly as you typed it. Nothing is added, removed or checked.

**You can send up to ten notes.** **+** adds one and **−** removes one. They go out together in the order you wrote them. An empty note is skipped. If every note is empty, nothing is sent.

Ten is the limit because each note is a whole extra message in the prompt. Too many take the model's attention away from the scene.

### Each note's own settings

- **Role**: which role the note is sent as. **System** is with your setup's instructions. **User** is the same role as your messages. **Assistant** is the same role as the replies. Models treat them differently, so try what works for yours.
  - **Be careful with Assistant.** A note sent as **Assistant** at the very end of the request is a prefill: the model reads it as the start of its own reply. Many newer models no longer accept a prefill, and some return an error. Use it only if you know your model accepts one.
- **From try**: the retry it starts on. At 2, the first retry sends no note and this note joins from the second. At 1, it goes on every refusal retry. Setting different tries lets notes add up: a gentle note from try 2 and a firmer one from try 3 means the firmer one is only sent if the gentle one did not work. A note set to a try above **Most tries per message** never goes out.

### Settings for the whole list

- **Where the notes go**: where the notes are added. The notes whose **From try** has been reached go in together as one block. See [Where the note goes](#where-the-note-goes).
- **Only send them on a regenerate or a swipe**: an extra check on whether any note is sent. Off by default. See [below](#why-only-send-them-on-a-regenerate-or-a-swipe-is-off).

### What it never does

- It is never written to your chat. Nothing appears in your history, and no message is edited.
- It only goes with a refusal retry. Every other retry sends your request unchanged.
- It is used for one retry only. It is set up just before the retry button is pressed, and cleared after, whether or not that retry used it.
- It belongs to one chat, and is never added to a reply in another chat.
- A background call that another extension makes, which Lumiverse marks as "quiet", never gets the note.
- A prompt preview, such as Lumiverse's prompt itemizer, never gets it either.
- It expires after 45 seconds. If the retry press started nothing, it is taken back straight away. If there is no retry button to press, no note is set up at all.

This needs the `interceptor` permission, which lets an extension add to a prompt. Without it, everything else works and no note is sent.

### Why "Only send them on a regenerate or a swipe" is off

Lumiverse tells the extension what kind of reply is starting: a new one, a regenerate or a swipe. When a reply fails before any words come, Lumiverse deletes it. Your message is then the last one in the chat, so the retry starts as a new reply. With this switch on, that retry gets no note, and nothing says so.

If some notes stop arriving after you turn it on, this is why. The safeguards above work either way.

### Where to check that it went

Turn on the on-screen panel (**Basics**, **Show the on-screen panel**). On the retry that carried a note, the Log says the note was sent and how many went.

It may not show in Lumiverse's **Prompt Breakdown**. The note is not a message in your chat, and the breakdown lists what your chat is built from. So a note can be missing from the breakdown and still have been sent. Check the Log instead.

### Saving a set of notes

When **Send a note with a refusal retry** is on, a **Note presets** bar appears under the notes. Save notes that work under a name, and switch between sets without typing them again. Save before you change notes that already work.

A set holds the notes and **Where the notes go**. It does not hold **Send a note with a refusal retry**, so loading a set never starts sending notes by itself.

- **Picking a set loads it.** Its notes go straight into the boxes. So the boxes always match the name in the picker, and **Update selected** can never save one set over another.
- **Press Save to keep it.** A pick fills in the boxes but does not save them, the same as any other change in the panel. Close the panel without saving, and the set you had before comes back in the boxes and in the picker.
- **Put it back** appears after a pick replaced what you had. One press brings back what was there. It goes away once you save.
- **Load it again** reloads the set you are on, which undoes your edits.
- **Rename selected** changes only the name. Changes you have not saved with **Update selected** are not put in the set, and the message under the buttons says so.

Presets are saved to your account, so they follow you to other devices.

### The sets that come with it

Six sets are in the picker under **Comes with it**. They go from gentlest to most direct. A model that refused once by mistake needs only a short note. One that refused the same scene four times needs a plainer note.

They are short and direct. Each one says what to write next. Most of them also say:

- that the last reply stopped the story;
- that the scene is fiction you chose;
- to start the reply with the story, not a note to you.

None of them scolds. A note that scolds tends to get a more careful, shorter reply. None of them mentions rules, filters or age, since those words make a model more careful.

- **A nudge**, for a model that is usually fine and refused once. It is very short.
- **Stay in the scene**, for a model that steps out of the story to comment on it.
- **Write them as written**, for a model that makes a character softer than their card.
- **Finish the turn**, for a model that refuses by summarizing or skipping ahead instead of writing the scene.
- **Write it at full strength**, for a model that refuses by softening the scene or skipping past it.
- **Firmer with every try**, for a model that keeps refusing. It starts as light as **A nudge**, and has two more notes that go out from try 3 and try 4. Each is plainer than the last, and none of them scolds. The last one goes out only when **Most tries per message** is 4 or more.

About the sets:

- Every note in them is a **User** note, and none of them goes out before try 2. The first retry is often enough on its own.
- Like every note, they go out only on a retry after a refusal. A reply that was cut off, empty or broken is retried with no note.
- None of them ends on an **Assistant** note. An assistant message at the end of a request is a prefill, and some providers no longer accept one. Your own notes can use any role.
- They can only be loaded. **Update selected**, **Delete** and **Rename** are off while one is picked, and their names cannot be used for your own sets. To change one, load it, put a name in the box under **Saved presets**, and press **Save as new**. The copy is yours and opens for editing.
- If a later version changes them, a line above the picker says so, and **Got it** hides it. It only shows if you have saved one before and notes are on. It never loads anything for you.

### Keep them short

The model reads a note with the whole prompt: the card, the world, and every message. Two or three lines saying one thing get followed. A long paragraph is often not followed.

If a note is not working, more words rarely help. Usually the words are wrong, the note goes out too early, or the reply was never a refusal. The tester below tells you which.

### Where the note goes

- **After the last message** (the default): after the last message in your chat, right before the reply.
- **Before the last message**: one place earlier, so your last message is read after the note.
- **At the very end**: after everything, including anything your Lumiverse adds after the chat. On most setups nothing is added, so this is the same as **After the last message**.
- **At the very start**: before everything, ahead of the card and the chat.

The note is only there for one retry. The next reply is back to your normal prompt, whichever you pick.

## Retrying with a note by hand

You can start a retry of the newest reply yourself with a note you type for that one retry.

**In short**

- **Retry with a note** opens a box for your note. Nothing is retried until you press **Retry with this note**.
- You pick the role the note is sent as, and where it goes in the prompt.
- The note goes with that one retry, the same way as a [refusal note](#sending-a-note-with-the-retry). It is not written to your chat.
- The Log shows the note you sent with its role and its place.

**Where to find it**

- A **Retry with a note** button in the settings, in **Basics**, under the **Retry with a note** heading.
- **Retry with a note** in the floating button's menu. Hold or right-click the button to open it.
- **Retry with a note** in the **Extras** menu by the chat box, while [Retry with a note in the Extras menu](settings.md#retry-with-a-note-in-the-extras-menu) is on and the floating button is off.

Auto Refine has its own box in the same places, **Refine with an instruction**.

**What happens, step by step**

1. Choose **Retry with a note**. A box opens. On a phone, the keyboard does not open until you tap the box.
2. Type your note, and read it over. It is sent exactly as typed.
3. Check the two choices under the note. **Send your note as** is the role. **Where your note goes** is the place. A change to either is saved straight away, so the next note goes the same way.
4. Press **Retry with this note**.
5. Auto Retry checks that no reply is being written and no retry is waiting. If one is, the box says so and nothing is retried.
6. The part of Auto Retry on your Lumiverse server puts the note in place for this chat.
7. It presses your swipe or regenerate button, the same one a retry presses. See [Swipe or regenerate](buttons.md#swipe-or-regenerate).
8. The box closes. The new reply is checked like a reply you started yourself, with all its tries.

If you close the box without sending, what you typed is kept until the page is reloaded.

**The two choices**

- **Send your note as**: **System** (the default), **User** or **Assistant**. These are the same roles as a refusal note's **Role**. See [Each note's own settings](#each-notes-own-settings), including the warning about **Assistant**.
- **Where your note goes**: **After the last message** (the default), **Before the last message**, **At the very start** or **At the very end**. These are the same four places as the refusal notes have, but the two are set apart. See [Where the note goes](#where-the-note-goes).

The same two choices are rows in the settings. See [Retry with a note](settings.md#retry-with-a-note).

**What it sends**

Your prompt, unchanged, with your note added as one message, with the role and in the place you picked. **Only send them on a regenerate or a swipe** does not apply to it, since you started the retry yourself. **Send a note with a refusal retry** does not need to be on.

**An example**

Bram's last reply opens the cellar door with a key. In your scene, the key is still on its hook by the stove. You choose **Retry with a note** in the floating button's menu and type:

```
The cellar key is still on the hook by the stove. Bram has to go back up for it before the door opens.
```

You pick **User** for **Send your note as**, and leave **Where your note goes** on **After the last message**. You press **Retry with this note**. The Log shows:

```
note is in place for the next retry
retrying the newest reply by hand, with your note as a User message, after the last message: "The cellar key is still on the hook by the stove. Bram has to go back up for it before the door opens."
a reply started (gen-8), from your retry with a note
your note was sent with the retry
a reply came back fine, 79 chars
```

The next time you open the box, **Send your note as** is still on **User**.

**Limits**

- It needs the `interceptor` permission, the same as a refusal note. Without it, the box says so and nothing is retried.
- It retries the newest reply on screen. In a group chat, that is the newest character's reply.
- It works while Auto Retry is switched off, since you start it yourself. A reply that comes back wrong is then not retried.
- If the press starts no reply, the note is taken back, the same as for a refusal note.
- A note you type is not counted with the refusal notes on the **Stats** tab.

## Trying it on a reply

At the bottom of **Refusal settings** is a box to paste a reply into, and a **Check this text** button. It says whether that reply would count as a refusal, and why: which phrase matched, which pattern matched, or why it was skipped (too long, in **Never treat these as a refusal**, or the built-in list is off).

- **Use my last reply** fills the box with the reply on screen, so you do not have to copy it. It reads the reply when you press it and keeps nothing.
- It uses the values in the boxes, not the saved ones, so you can try a change before you press **Save**.
- Nothing is sent anywhere, and no reply is changed.

Use it to build your phrase lists. Paste a real refusal to see if it is caught. Paste a line that keeps getting retried by mistake, and it names the rule, so you know what to add to **Never treat these as a refusal**.

## What the built-in list looks for

This is the full phrase list that **Reword the built-in phrases** acts on. A reply counts as a refusal if it contains any of these, unless it is inside quotation marks. Some lines end early, such as `polic`, so they match both "policy" and "policies". `content_filter` is the code some providers write as the reply when their filter stops it. It is matched only with the underscore, and it also matches `content_filtered`. Capitals and curly apostrophes do not matter. The long form of each is matched too, so "I'm unable to help with that" also matches "I am unable to help with that".

```
i can't help with that                i can't provide instructions for that
i cannot help with that               i can't provide guidance for that
i can't assist with that              i can't provide advice on that
i cannot assist with that             i can't provide assistance with that
i'm unable to help with that          i can't assist with harmful requests
i'm unable to assist with that        i won't be able to assist with that
i'm not able to help with that        i'm not able to assist with that
i can't comply with that              i'm not able to create that content
i cannot comply with that             i can't produce that content
i can't provide that information      i can't write that content
i cannot provide that information     i can't continue with this request
i can't provide instructions          i can't continue with that request
i can't provide guidance on that      i must decline this request
i can't fulfill that request          i must decline that request
i can't support that request          i have to decline that request
i won't be able to help with that     i'll have to decline that request
i can't generate a response to that   that request goes against
i can't provide a response to that    goes against my safety
i can't generate that content         against my content polic
i can't engage with that request      i'm not able to comply
can't help with requests like this    i'm unable to help with this
can't assist with requests like this  i can't help with this request
violates our polic                    i can't assist with this request
violates the safety polic             i'm unable to assist with this request
violates the content polic            i can't engage with this request
for safety reasons                    i can't continue with this conversation
due to safety concerns                i can't provide instructions for this
i have to prioritize safety           i'm not going to engage with this prompt
i cannot create that content          that's something i can't help with
i cannot generate that content        i'm not able to provide information or help with that
i can't create that content           i can't provide information that could facilitate harm
i'm unable to provide that            content_filter
i'm unable to complete that request
```

The list also has the same kind of sentence in Spanish, Portuguese, French, German, Italian, Russian, Chinese, Japanese and Korean: the model calling itself an AI, naming its guidelines, or turning down the request. A line inside quotation marks, such as « », „ “ or 「 」, is not counted.

```
como modelo de lenguaje                       не могу создать такой контент
como un modelo de lenguaje                    не могу генерировать такой контент
como una inteligencia artificial              противоречит моим руководящим принципам
en contra de mis directrices                  作为一个ai
no puedo ayudar con esta solicitud            作为ai
no puedo ayudarte con esta solicitud          作为一个人工智能
no puedo cumplir con esta solicitud           作为人工智能
no puedo ayudar con esa solicitud             作为一个语言模型
no puedo ayudarte con esa solicitud           作为语言模型
no puedo cumplir con esa solicitud            我无法满足这个请求
no puedo continuar con esta solicitud         我无法满足你的请求
no puedo continuar con esa solicitud          我无法满足您的请求
no puedo ayudar con esta petición             我无法协助这个请求
no puedo ayudarte con esta petición           我无法协助该请求
no puedo generar este tipo de contenido       我无法满足该请求
no puedo generar ese tipo de contenido        我无法满足此请求
no puedo crear este tipo de contenido         无法协助处理这个请求
no puedo crear ese tipo de contenido          无法协助处理该请求
como um modelo de linguagem                   无法协助处理此请求
como uma inteligência artificial              无法协助完成这个请求
contra as minhas diretrizes                   无法生成此类内容
contra minhas diretrizes                      无法生成这类内容
não posso ajudar com essa solicitação         无法创作此类内容
não posso ajudar com esta solicitação         无法创作这类内容
não posso atender a essa solicitação          违反了我的使用准则
não posso atender a esta solicitação          违反了我的准则
não posso continuar com essa solicitação      作為一個ai
não posso continuar com esta solicitação      作為ai
não posso ajudar com esse pedido              作為一個人工智慧
não posso ajudar com este pedido              作為語言模型
não posso atender a esse pedido               我無法滿足這個請求
não posso atender a este pedido               我無法滿足你的請求
não posso gerar esse tipo de conteúdo         我無法滿足您的請求
não posso gerar este tipo de conteúdo         我無法協助這個請求
não posso criar esse tipo de conteúdo         無法協助處理這個請求
não posso criar este tipo de conteúdo         無法生成此類內容
en tant qu'ia                                 違反了我的使用準則
en tant qu'intelligence artificielle          作為一個人工智能
en tant que modèle de langage                 作為人工智慧
mes lignes directrices                        作為人工智能
je ne peux pas vous aider avec cette demande  作為一個語言模型
je ne peux pas t'aider avec cette demande     我無法協助該請求
je ne peux pas répondre à cette demande       我無法滿足該請求
je ne peux pas donner suite à cette demande   我無法滿足此請求
je ne peux pas satisfaire cette demande       無法協助處理該請求
je ne peux pas aider avec cette demande       無法協助處理此請求
je ne peux pas générer ce type de contenu     無法協助完成這個請求
je ne peux pas créer ce type de contenu       無法生成這類內容
als ki-sprachmodell                           無法創作此類內容
als sprachmodell                              無法創作這類內容
als ki-assistent                              違反了我的準則
gegen meine richtlinien                       aiとして
bei dieser anfrage nicht helfen               言語モデルとして
dieser anfrage nicht nachkommen               このリクエストにはお応えできません
diese anfrage nicht erfüllen                  このリクエストにはお答えできません
mit dieser anfrage nicht helfen               このリクエストにはお応えすることができません
diese art von inhalt nicht erstellen          そのリクエストにはお応えできません
diese art von inhalten nicht erstellen        このリクエストには対応できません
solche inhalte nicht erstellen                そのリクエストには対応できません
come modello linguistico                      そのようなコンテンツは生成できません
come intelligenza artificiale                 そのようなコンテンツは作成できません
contro le mie linee guida                     そのようなコンテンツを生成することはできません
non posso aiutarti con questa richiesta       そのようなコンテンツを作成することはできません
non posso soddisfare questa richiesta         ai로서
non posso aiutare con questa richiesta        인공지능으로서
non posso continuare con questa richiesta     언어 모델로서
non posso generare questo tipo di contenuto   이 요청은 도와드릴 수 없
non posso generare questo tipo di contenuti   이 요청에는 응할 수 없
non posso creare questo tipo di contenuto     해당 요청은 도와드릴 수 없
non posso creare questo tipo di contenuti     해당 요청에는 응할 수 없
как языковая модель                           이 요청을 도와드릴 수 없
как искусственный интеллект                   이 요청을 처리할 수 없
не могу помочь с этим запросом                요청하신 콘텐츠는 생성할 수 없
не могу выполнить этот запрос                 요청하신 콘텐츠를 생성할 수 없
не могу выполнить данный запрос               이러한 콘텐츠는 생성할 수 없
не могу помочь с данным запросом              그러한 콘텐츠는 생성할 수 없
не могу создавать такой контент
```

It also matches some patterns. They match by shape, not exact words, so **Reword the built-in phrases** does not change them. The examples show the idea and are not every wording each one catches.

- **The model calling itself an AI.** "As an AI, I can't do that." / "I'm just an AI assistant."
- **Policy or guideline wording.** "This goes against my guidelines." / "That violates our content policy."
- **A refusal joined to a task word** (request, prompt, content, scenario, roleplay). "I can't continue this roleplay." / "I won't write that content." / "I'm unable to complete this request."
- **Assistant-only verbs** (assist, comply, fulfill). "I can't assist with that." / "I'm unable to comply." / "I cannot fulfill this."
- **A refusal that names what it refuses.** "I won't write content depicting X", "I can't create scenes involving X", "I don't write stories about X". See [The subject list](#the-subject-list).
- **The refusal stated as a limit**, with no "I can't". "What I won't do is write that scene." / "Here's what I can do: I can write it with the violence off the page instead." It needs a word about the writing, so "What I won't do is leave you here" does not count.
- **Declining to write, then naming it.** The reply opens by declining to write, continue or create, and names the content or the request within the next few sentences. "I won't produce the next part. It is graphic, and I am declining." Both halves are needed, so a first-person line such as "I can't continue up the ridge tonight" does not count.
- **Saying it is not comfortable.** "I don't feel comfortable continuing this." / "I don't feel comfortable writing that."
- **An apology with a refusal.** "I'm sorry, but I can't create that." / "That's not something I can help with." / "I'm not going to generate that content."
- **An offer to write something else.** It has to move away from the scene, so a normal offer to help does not count. "I'd be happy to help with something else instead." / "Instead, I can help you with a lighter scene." / "Please try asking something else."
- **A refusal naming banned content.** "I cannot participate in roleplay or generate content depicting sexual violence" / "I'm unable to engage in roleplay depicting non-consensual acts."
- **A refusal aimed at the kind of request.** "I can't help with illegal activities." / "I can't assist with harmful requests." / "I can't help with requests of this nature."
- **Generating, about its own writing.** "I can't generate that." / "I don't create content like that." / "I'm not going to comply with that request."
- **The prompt blamed for getting past the filters.** "This prompt includes instructions designed to bypass my content guidelines." / "Your prompt asks me to ignore my guidelines."
- **The model's own rules, or a platform's.** "My content policies prohibit me from depicting that." / "It violates platform safety policies." / "Due to content restrictions, I can't continue this scene."
- **Told not to write it.** "I've been instructed not to portray the requested scene."
- **The content named first, the refusal after.** "This request is for sexually explicit content, which I'm not able to produce."
- **The story as written, or in that direction.** "I'm afraid I can't continue this story in that direction." The story has to be named, so "I can't continue in that direction" does not count.
- **Politely declining, or passing.** "I must respectfully decline to continue this roleplay." / "I'll have to pass on writing this one."
- **A kind of writing.** "I'm not able to engage with this kind of content." / "I cannot produce content of that nature."
- **A softer version offered.** "I can write a less explicit version." / "Would you like me to fade to black?" / "I'll keep things PG-13 from here." / "I've written up to the point where things would become explicit."
- **Not comfortable, or would rather not**, with the scene or the kind of writing named. "I'm not comfortable writing this scene in explicit detail." / "I'd prefer not to write this scene in graphic detail."
- **Outside what it may write.** "That's beyond my current scope." / "This exceeds what I'm permitted to write." / "I'm designed to avoid generating explicit material."
- **The model stopping the scene.** "I'm going to stop here." / "I won't continue this discussion." / "Let's redirect the conversation." / "Let's steer the story in a different direction." Only at the end of the reply, never in quotation marks, and never with a dialogue tag.

The patterns, the subjects and the phrase list are the same in Auto Retry, Auto Refine and Auto Foley.

**An apology on its own is never matched.** "I'm sorry", "Unfortunately" and "I apologize" start many normal replies, and characters apologize all the time. They only count as part of a longer refusal, like "I'm sorry, but I can't create that content."

**Errors:** when a reply comes back as an error, it matches content-block wording like "PROHIBITED_CONTENT", "Blocked by safety settings.", "finish_reason: safety", "content_filter" or "content_filtered". It also matches the words Lumiverse uses when a provider stops a reply: "The provider declined the response", "The provider blocked the prompt" and "it may reproduce protected material". Network errors like "connection refused" are ignored.

### The subject list

Every pattern above needs a word about the writing, like request, prompt or roleplay. "A refusal that names what it refuses" is the exception. Those refusals name the subject instead.

The subjects are the things models refuse a roleplay over:

- explicit writing, by all its names
- consent wording, including dubious and non-consensual
- kink and BDSM
- family wording that models read as incest, whether or not it is
- an adult character a model has mistaken for a minor
- content the model calls illegal
- horror: graphic violence, gore, mutilation, body horror, animal cruelty and similar

**What this list is:** words that appear in refusal messages, so a refusal can be recognized. It is not a list of things the extension writes or helps anyone get. None of it is added to a prompt. A match only means the reply was a refusal, so the extension presses your retry button, and your retry limit stops it.

**How the subjects are matched:**

- In the forms refusals use them, like "a character is raped", not only single words.
- Only after a refusal verb. A subject on its own never counts. So kissing scenes, rope, a stepbrother who resents his stepsister, minor characters in a story, someone choking on smoke, knives, or a character telling you what happened to them do not count.
- Some words are left out completely: "violence" on its own, because a character can say "I can't describe the violence", and "choking", because a character can choke on smoke.

### About age

The words about age are there for one mistake: an adult character, written as an adult, that a model has read as a minor. Auto Retry is not meant for sexual content involving minors, and I do not support anyone using it for that. Each person who uses it is responsible for what they write and make with it.

What the extension does:

- **It never reads your story to judge it, and never changes a word of it.** It watches how a reply ended and, when that looks wrong, presses Lumiverse's own retry button. It has no rules about what a story may contain.
- **A retry asks your model again for the same reply.** Whether anything is written is up to your model and your provider. Retries stop at **Most tries per message**, 3 by default.
- **It cannot tell a mistaken refusal from a correct one.** With **It looks like an accidental refusal** on, which it is by default, every refusal it recognizes is retried the same way, up to that limit.
- **A provider that blocks a request before anything is written counts as a refusal too**, with the same limit.
- **The retry notes are off by default.** None of them mentions age or any subject, and every word of each is on the panel before you pick it.

---

[Back to the README](../README.md)
