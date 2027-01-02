# Questions people ask

Please read this page before you ask for help. Each answer is short, and links to the page with the detail.

## Getting started

**Which version of Lumiverse do I need?**

The `staging` version. Lumiverse comes in two versions: `staging` gets fixes and new features first, and `main` gets them later. Auto Retry is built and tested on `staging`. You can still use it on `main`, at your own risk. Some parts may not work and some settings may be missing there, and I cannot help with a problem that comes from something `main` does not have yet. On `main`, a window shows once with the steps to switch, for a phone or a computer. See [Install](../README.md#install).

**Where are the settings?**

Tap the Auto Retry button in the chat's row of controls, next to Lumiverse's own buttons such as Regenerate. If that button is off, open **Extras** by the chat box and choose **Auto Retry settings**. See [Install](../README.md#install).

**Do I have to set anything up?**

No. It works as soon as it is installed. Every setting is optional. See [All settings](settings.md).

**Does it work with my model or provider?**

Yes. It reads each reply as Lumiverse shows it, so it does not depend on one model or provider. It checks every reply the same way. See [When it retries](detection.md).

**Why does it do nothing after I installed it?**

Open the settings and look at the top. Lumiverse may not have given it a permission it needs, and that causes no error. The panel says which permission is missing and what it stops. See [If it seems to do nothing](troubleshooting.md#if-it-seems-to-do-nothing).

**How do I turn it off for one chat?**

Open the settings. Under **Basics**, find the **This chat** row and press **Turn off here**. Every other chat keeps working. The floating button's menu has the same switch, as **Turn off in this chat**. See [Turning it off in one chat](settings.md#turning-it-off-in-one-chat).

**Why is Turn off here grayed out?**

Either no chat is open, or Lumiverse has not said which chat this is yet. Sending a message, or leaving the chat and coming back, usually fixes it. See ["No chat is open"](troubleshooting.md#no-chat-is-open) and [When Lumiverse does not say which chat you are in](troubleshooting.md#when-lumiverse-does-not-say-which-chat-you-are-in).

**How do I turn it on and off quickly, without opening the settings?**

Turn on the **Floating on/off button** or the **On/off button in the Extras menu** under **Basics**. One tap switches Auto Retry on or off everywhere. See [Turning it off everywhere](settings.md#turning-it-off-everywhere).

**Does it work with replies in other languages?**

Yes. A reply cut off in the middle of a sentence is caught in any language, including Chinese and Japanese. Thai and Lao are written with no mark at the end of a sentence, so there a cut is only caught when it leaves a quotation or a tag open. A refusal is caught in English, Spanish, Portuguese, French, German, Italian, Russian, Chinese, Japanese and Korean. For another language, add the words your model uses under **Your own refusal phrases**. The check for a reply that falls apart into a jumble reads English only. See [What the built-in list looks for](detection.md#what-the-built-in-list-looks-for).

**Is the panel in other languages?**

No. The panel and these pages are in English, and Lumiverse does not translate extensions. The extension works with replies in other languages, but you may need a translator to read its settings.

## Retries

**It retried a reply I wanted to keep. Can I get it back?**

Yes. By default a retry adds a new reroll, so you can swipe back to the old reply. The old reply is also on the **Replaced** tab of the on-screen panel, where **Copy** copies it. See [It retried a reply you wanted to keep](troubleshooting.md#it-retried-a-reply-you-wanted-to-keep).

**How do I stop it retrying for one reason?**

Look at the reason it gave in the Log or on the **Replaced** tab. Each reason has its own switch under **When to count a reply as bad**. Turn that switch off. See [It retried a reply you wanted to keep](troubleshooting.md#it-retried-a-reply-you-wanted-to-keep).

**Can it retry forever?**

No. **Most tries per message** is the limit for one message, 3 by default. **Pause when everything is failing** (on by default) pauses Auto Retry for 5 minutes after 3 messages in a row use up all their tries. See [Every option and its default](settings.md#every-option-and-its-default).

**Why does it wait before it retries?**

The first retry waits 2 seconds. Each wait after that is about twice as long, up to 60 seconds. When the server says it is busy, it waits at least 15 seconds, or as long as the server asks, up to an hour. A retry sent too soon often fails the same way. See [Every option and its default](settings.md#every-option-and-its-default).

**Why did it retry a slow reply that was still coming?**

It waits 4 minutes for a reply to start, and 90 seconds when text stops coming in. **Fit the wait to the model** makes both waits longer for a model on your own computer or network, and for a model set to think more. If your model is slower still, raise the two waits. See [How long it waits](settings.md#how-long-it-waits) and [The two waits for a frozen reply](settings.md#the-two-waits-for-a-frozen-reply).

**Why did it say no words came in time, after I came back to the tab?**

A tab in the background can miss what Lumiverse sends it. Auto Retry checks the page and asks your server before it acts, and time while the browser paused the tab does not count. See [It said no words came in time after you came back to the tab](troubleshooting.md#it-said-no-words-came-in-time-after-you-came-back-to-the-tab).

**What happens with the same chat open in two tabs, or on my phone and my computer?**

Only one tab retries each reply. It is the tab opened or reloaded last. The other tab waits, and takes over if no retry starts. See [The same chat open in two tabs](troubleshooting.md#the-same-chat-open-in-two-tabs).

**Why did it press Continue instead of retrying a cut-off reply?**

That is the default. A continue writes only the rest of the reply. A retry writes the whole reply again and usually runs into the same length limit. **When a reply is cut off** changes this. See [Continuing a cut-off reply](detection.md#continuing-a-cut-off-reply).

**Why does it not retry some errors, such as a wrong API key?**

An error like that comes back the same every time, so a retry would only waste time. **Skip hard failures** (on by default) skips them. See [Errors](detection.md#errors).

**Why did it stop after one try when it could not connect to my model?**

A model on your own computer gives "could not connect" or `ECONNREFUSED` when the program that runs it is not open, or the address is wrong. Waiting rarely fixes that. Auto Retry tries once more, in case the model was still starting, then stops and says what to check. See [Errors](detection.md#errors).

**Can it catch a provider that swaps my model for a weaker one?**

Sometimes. A swapped-in model often writes much faster. Turn on **It came in faster than a set speed**, and set a speed well above your model's normal one. The Log shows each reply's speed, so you can see what is normal. See [A reply that came in too fast](detection.md#a-reply-that-came-in-too-fast).

**Does the speed check judge the whole reply, thinking included?**

Yes. The thinking and the reply count together as one speed, the average from the first text that arrives to the last. A reply is judged for speed only after it passes every other check. Short replies, continued replies and impersonations are never judged. See [A reply that came in too fast](detection.md#a-reply-that-came-in-too-fast).

**Why is the speed in the Log not the same as my provider's?**

Auto Retry counts tokens with Lumiverse's tokenizer for the model you picked. Your provider can count them a little differently, and it times the reply on its own side. Set the speed from the numbers in the Log, not the provider's. See [How the speed is measured](detection.md#how-the-speed-is-measured).

**Does it retry Impersonate?**

Yes, when you start it with the **Impersonate** button and **Check an impersonation too** is on. What you had typed is put back first. See [Impersonations](detection.md#impersonations).

**In a group chat, why did the retry come from a different character than the one whose reply failed?**

When a reply fails before any words come, Lumiverse deletes it. Its **regenerate** then writes as the character the group chat was started from, not the one whose reply failed. To get the right character, Auto Retry presses that character's button in the row of characters above the input box. It can do this only with the `chat_mutation` and `characters` permissions on. If one of them is off, the retry can come from the wrong character. See [Group chats](buttons.md#group-chats).

**Can I retry a reply myself, with a note for that one try?**

Yes. Choose **Retry with a note**, type your note, and press **Retry with this note**. The note goes with that one retry and is not written to your chat. It is in the settings under **Basics**, in the floating button's menu, and in the **Extras** menu while its switch is on. See [Retrying with a note by hand](detection.md#retrying-with-a-note-by-hand).

**Is there a limit on how long a note can be?**

No. A note has no character limit, and it is sent exactly as typed. One retry can carry up to 10 notes. A long note costs more on that retry, since a model charges for each word it is sent. See [Sending a note with the retry](detection.md#sending-a-note-with-the-retry).

**Does it work with a preset that writes a tracker or buttons into every reply?**

Yes. A reply that ends on a tracker, a box drawn with HTML or a row of buttons is not taken as cut off, so it is not retried for that. A reply cut off in the middle of a tracker is still retried. So is one that ends on a tag with no closing tag, such as `<beacon kind="low">` on its own line, since it looks the same as a reply that stopped there. See [Code and trackers](detection.md#code-and-trackers).

**Do I need to type the brackets or the closing tag under Extra thinking tag names?**

No, but they do no harm. `<story_state>`, `</story_state>` and `story_state` all count as one name. So a list pasted from a preset, with each tag opened and closed, works as it is. Every name is kept, however many there are. See [Thinking and reasoning](detection.md#thinking-and-reasoning).

## Refusals

**Does Auto Retry censor or block anything I write about?**

No. It has no rules about what a story may contain, and it never changes a word of it. It looks for replies that went wrong, such as a refusal from your model, and asks again. See [About age](detection.md#about-age).

**Why did it miss a refusal?**

Copy the words the model refused with into **Your own refusal phrases** under **Refusal settings**. Then paste the refusal into the box at the bottom of **Refusal settings** and press **Check this text** to see if it is caught. See [Changing what counts](detection.md#changing-what-counts) and [Trying it on a reply](detection.md#trying-it-on-a-reply).

**Why did it treat a line from my story as a refusal?**

Paste the line into the box at the bottom of **Refusal settings** and press **Check this text**. It names the rule that matched. Add the line, or a short part of it, to **Never treat these as a refusal**. See [Trying it on a reply](detection.md#trying-it-on-a-reply).

**Where are the Refusal settings?**

They are hidden while **It looks like an accidental refusal** is off. Turn that switch on under **When to count a reply as bad**. See [Rows that come and go](settings.md#rows-that-come-and-go).

**Does a refusal retry change my prompt?**

No. It sends the same request again. The only exception is **Send a note with a refusal retry**, which is off by default. See [Accidental-refusal detection](detection.md#accidental-refusal-detection).

**Why does my retry note not show in Prompt Breakdown?**

That is normal. The note is not a message in your chat, so Prompt Breakdown may not list it. The Log on the on-screen panel says when a note was sent. See [Where to check that it went](detection.md#where-to-check-that-it-went).

**Why are my notes never sent?**

Notes need the `interceptor` permission. Also check that **Only send them on a regenerate or a swipe** is off. After a reply that failed before any words came, Lumiverse starts the retry as a new reply, and that switch holds the note back. See [Why "Only send them on a regenerate or a swipe" is off](detection.md#why-only-send-them-on-a-regenerate-or-a-swipe-is-off).

## Buttons

**Why does the retry pop-up show while nothing regenerates?**

Auto Retry cannot find your regenerate or swipe button. Open **Buttons it clicks** in the settings, press **Pick it for me** next to that button, then press and hold the real button in Lumiverse. See [Setting a button without writing a selector](buttons.md#setting-a-button-without-writing-a-selector).

**Why did a box asking for guidance open when it retried?**

That is Lumiverse's **Regeneration Feedback** box. Auto Retry presses **Skip** on it by itself. If the box stays open, your button may say a different word. See [Regeneration Feedback](buttons.md#regeneration-feedback).

## Money

**Does Auto Retry cost money to install or use?**

No. Auto Retry is free to install and use, and it never charges you. Checking a reply is free too, because no model is asked. A retry or a continue asks your model for a new reply, and your provider bills you for that reply as usual. With a free model, online or on your own computer, a retry costs nothing. See [What costs money](costs.md).

**What is the most one message can cost?**

With the settings it starts with, up to 4 replies: the first one and 3 tries. A reply that is cut off every time can cost up to 12, since each of the 4 can be continued twice. See [The most one message can cost](costs.md#the-most-one-message-can-cost).

**How do I spend less?**

Lower **Most tries per message**, and keep **Several tries at once** off. See [Spending less](costs.md#spending-less).

**What is Several tries at once, and does it cost more?**

From the second try, it asks for several replies at the same time and keeps the first good one. Yes, it costs more: each reply sent is a whole reply. It is off by default. See [Several tries at once](tries-at-once.md) and [What it costs](tries-at-once.md#what-it-costs).

## Settings and your data

**Why did a setting I changed go back?**

Only **Save** keeps a change. Closing the settings with the X, or tapping outside them, does not keep the change. See [Saving](settings.md#saving).

**Do my settings follow me to my phone?**

Yes. Saved settings and presets are kept with your Lumiverse account. See [Saving](settings.md#saving).

**I updated. Why did my settings not get the new defaults?**

Settings you already saved keep their values. When a default changes and you are still on the old value, the settings show a line that says so, with **Take it** and **Keep mine**. A value you set yourself is never changed. To get every default back for one part, open **Reset…**, tick that part, then press **Save**. See [After an update](settings.md#after-an-update) and [Resetting](settings.md#resetting).

**How do I back up my settings or share them?**

Open **Import / export** in the settings and press **Export to file**. See [Import and export](import-export.md).

**Does it send my chats anywhere?**

No. Auto Retry does not connect to anything on the internet by itself. With **Several tries at once** on, it asks Lumiverse to send your prompt to your own model connection, the same one your replies use. See [Privacy](privacy.md#it-works-inside-your-own-lumiverse).

**I deleted everything by accident. Can you get it back?**

No. Your data is kept by the Lumiverse you use, and none of it reaches me, so I have no copy to send you. If you exported a file before, import it. See [Import and export](import-export.md). Exporting one now and then is the only backup this extension makes. That is why deleting everything asks twice. See [Resetting](settings.md#resetting).

**Something is missing and I did not delete it.** That is a bug, so please tell me. Say what is gone, what you pressed last and which version you have. See [Help and feedback](../README.md#help-and-feedback).

**Can it see my API keys?**

No. Lumiverse does not give API keys to extensions. See [What it cannot reach](privacy.md#what-it-cannot-reach).

**Does it work with Auto Refine?**

Yes. Auto Refine waits while Auto Retry is about to retry or continue a reply, so you do not pay to refine a reply that is about to be replaced. See [With Auto Refine](settings.md#with-auto-refine).

## More help

**How do I report a bug?**

1. Open **Debug info** in the settings.
2. Tick the parts you want, then press **Build preview**.
3. Take out anything private, then copy it.
4. Paste it in your report with what you expected and what happened.

See [Debug info](troubleshooting.md#debug-info) and [Help and feedback](../README.md#help-and-feedback).

**What if my question is not here?**

Read the troubleshooting page for more problems and fixes. Then ask in one of the places the README lists. See [Reporting a bug](troubleshooting.md) and [Help and feedback](../README.md#help-and-feedback).

---

[Back to the README](../README.md)
