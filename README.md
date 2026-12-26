<p align="center">
  <img src="docs/retry-banner.png" width="100%" alt="Auto Retry: in an arcade at night, a woman in a purple cap and jacket cheers with one fist raised and her other hand on a joystick. Above the game's glowing retry arrow, a gray chat bubble breaks apart into a new white one.">
</p>

# Auto Retry

A Lumiverse extension. It re-runs an AI reply when it fails, comes back empty, stalls partway, or refuses by mistake. It finishes a reply that gets cut off mid-sentence. You do not have to watch for it and press regenerate yourself.

**Have a question?** Read [Questions people ask](docs/questions.md) first. Most questions are answered there.

**It is free.** Installing and using it costs nothing, and it never charges you. A retry asks your own model for a new reply, which your provider bills as usual. A free model, online or on your own computer, costs nothing. See [What costs money](docs/costs.md).

## What it does

It watches each reply and tries again when:

- the provider sends back an error (by default it skips errors that come back the same every time, like a wrong API key)
- the reply comes back empty, including one that "thinks" but never writes anything
- the reply is one character over and over, like `!!!!!!!!` (see [One character over and over](docs/detection.md#one-character-over-and-over))
- the reply turns into a jumble of words from several languages run together, words with no spaces, or broken characters (see [Garbled replies](docs/detection.md#garbled-replies))
- the reply has the prompt's own format in it, such as `[/INST]` (see [Leaked prompt format](docs/detection.md#leaked-prompt-format))
- the reply gets stuck repeating itself, or runs on with no punctuation, such as a long list of terms (see [Stuck repeating or rambling](docs/detection.md#stuck-repeating-or-rambling))
- the reply is cut off mid-sentence (see [Cut-off detection](docs/detection.md#cut-off-detection))
- the reply is an accidental out-of-character refusal, or the model stops the scene partway
  (see [Accidental-refusal detection](docs/detection.md#accidental-refusal-detection))
- a reply never starts, or stops partway and nothing more comes for a while
- (optional, off by default) the reply is very short
- (optional, off by default) the reply comes in, word by word, faster than a speed you set, which can mean the provider swapped in a different model (see [A reply that came in too fast](docs/detection.md#a-reply-that-came-in-too-fast))
- (optional, off by default) the thinking breaks in one of those ways, even when the reply after it looks fine (see [The thinking](docs/detection.md#the-thinking))
- (optional, off by default) the model leaves the scene to offer real-world support
  (see [Stopping to offer support](docs/detection.md#stopping-to-offer-support), and [Safety](docs/safety.md) before switching it on)

Also:

- Each retry waits a little longer than the one before, and longer again when the server says it is busy.
- All the reasons share one retry limit, so no reply is retried more than you allow, and it can never loop forever.
- (optional, off by default) From the second try, it can ask for several replies at the same time and keep the first good one. See [Several tries at once](docs/tries-at-once.md).
- A cut-off reply is finished with Lumiverse's own **Continue** by default, not written again. **When a reply is cut off** changes this. See [Continuing a cut-off reply](docs/detection.md#continuing-a-cut-off-reply).
- An impersonation you start with **Impersonate** is tried again when it errors, is refused, comes back blank, is broken or is clearly cut off. What you had typed is put back first. See [Impersonations](docs/detection.md#impersonations).

## Install

Auto Retry needs the `staging` version of Lumiverse. Lumiverse comes in two versions: `staging` gets fixes and new features first, and `main` gets them later. I build and test Auto Retry on `staging`. You can still use it on `main`, at your own risk: expect some parts not to work and some settings to be missing. I cannot help with a problem that comes from something `main` does not have yet.

1. In Lumiverse, open **Extensions**.
2. Install from this address:

   ```
   https://github.com/starlitcode/Lumiverse-Auto-Retry
   ```

3. To see its settings, tap the Auto Retry button in the chat's row of controls, among Lumiverse's own buttons such as Regenerate. If you turned that button off, open **Extras** by the chat box and choose **Auto Retry settings**.

It works with no setup. Everything else is optional.

## You are in control

- **Stop**, or **Cancel** on the retry pop-up, stops it right away. Any waiting retry is dropped, the count resets, and a stopped reply cannot start again by itself.
- Auto Retry draws the **Cancel** button on the pop-up itself, so it works even when Lumiverse's buttons do not.
- **Retry with a note** retries the newest reply once with a note you type, sent with the role and in the place you pick. It is in the settings and the floating button's menu, and in the **Extras** menu if you turn that on. See [Retrying with a note by hand](docs/detection.md#retrying-with-a-note-by-hand).
- To switch it off for one chat, or everywhere, see [Turning it off](docs/settings.md#turning-it-off-in-one-chat).

## Documentation

**Start here**

- [Questions people ask](docs/questions.md): short answers to the questions people ask most. Read this before asking for help
- [All settings](docs/settings.md): every option with its default, the settings panel, and turning it off
- [When it retries](docs/detection.md): every check that starts a retry, such as errors, blank replies, cut-off replies, repeats and refusals
- [The on-screen panel](docs/settings.md#the-on-screen-panel): the log, the prompt viewer and the stats
- [What costs money](docs/costs.md): what is free, what asks for a new reply, and how to spend less

**Going further**

- [Several tries at once](docs/tries-at-once.md): asking for several replies at the same time, and what it costs
- [Buttons it clicks](docs/buttons.md): what to do when a retry cannot find the regenerate button, and the Regeneration Feedback box
- [Import and export](docs/import-export.md): moving your setup between devices
- [Reporting a bug](docs/troubleshooting.md): the debug report, and fixes for common problems

**About it**

- [Safety](docs/safety.md): who this is for, the one setting that asks before it turns on, and what can go wrong when you retry many times
- [Privacy](docs/privacy.md): what the extension can and cannot reach, what it keeps, and how to check any of it
- [Security policy](SECURITY.md): how to report a security problem
- [Changelog](CHANGELOG.md): what changed in every version

## How it works

- Lumiverse tells it when a reply starts and ends. When a reply goes wrong, it presses your swipe or regenerate button to try again.
- Pressing that button is the only part that depends on how the page is laid out. If a Lumiverse update moves the buttons, [Buttons it clicks](docs/buttons.md) shows how to tell it where the new ones are.
- A small part of it runs on your Lumiverse server, not in your browser. It keeps your settings with your account, and holds the retry note for the one reply it is meant for.
- With **Several tries at once** on, that part also asks Lumiverse to send the prompt to your model several times. It adds the reply that passes as a new reroll, or as a new reply when the failed turn saved none.
- It does not connect to anything on the internet by itself. [Privacy](docs/privacy.md) covers the six permissions it asks for and what still works without each one.
- The files Lumiverse loads are `dist/frontend.js` and `dist/backend.js`. They are plain JavaScript, written out in full, so anyone can read them. [Privacy](docs/privacy.md#checking-any-of-this-yourself) goes through the rest of the repo file by file.

## Help and feedback

Questions, bug reports and ideas are welcome in my [Auto Retry post](https://discord.com/channels/1484149939167821915/1514031700185714688) on the Lumiverse Discord server, or as a [GitHub issue](https://github.com/starlitcode/Lumiverse-Auto-Retry/issues). [Contributing](CONTRIBUTING.md) says what to put in a bug report.

## Made for adults

Auto Retry is for adults, 18 and older. It is not for sexual content involving minors, and I do not support anyone using it for that. I do not help anyone who tells me they are under 18 with anything. [About age](docs/detection.md#about-age) says exactly how the extension handles it.

## Credits

- **starlitcode**: built and maintains the extension
- **[Claude](https://claude.ai)** (Anthropic): wrote the code, directed and tested by starlitcode
- **[Hikarushmz](https://github.com/Hikarushmz/fetch-retry)**: their SillyTavern fetch-retry gave me the idea. Auto Retry is written from scratch and shares no code with it
- **[Mousepad](https://github.com/AMousePad)**: their Lumiverse update guard showed how to tell people on Lumiverse's main version how to switch to staging, in one window that several extensions share. The staging notice here is written from scratch and shares no code with it
- Everyone who has reported a bug or suggested something that turned into a fix

Licensed under the GNU General Public License v3.0. See [LICENSE](LICENSE).
