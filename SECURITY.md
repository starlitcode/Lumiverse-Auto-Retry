# Security policy

How to report a security problem in Auto Retry. For what the extension touches and keeps, read [Privacy](docs/privacy.md) instead.

## Where to send it

**Something sensitive, or anything you can see being abused: open a [security advisory](https://github.com/starlitcode/Lumiverse-Auto-Retry/security/advisories/new), or message me on Discord.** I am `.moonsight.` in the Lumiverse server. Either way, wait for my reply before posting it anywhere public.

**Anything else: [open an issue](https://github.com/starlitcode/Lumiverse-Auto-Retry/issues).** Ordinary bugs, odd behavior, and anything you are happy to have read by everyone belong there.

**A permission being used for more than [Privacy](docs/privacy.md) says: an advisory or Discord.** That page states what each permission is for and what the extension does not do with it. If you find it doing something that page does not describe, that is a security report, not a bug report, whether or not it looks harmful.

Not sure which? Use an advisory. If it turns out to be nothing sensitive, you can open an issue afterward and nothing is lost. If you open an issue first and it was sensitive, deleting it does not undo anything: GitHub has already emailed it to everyone watching the repo, and search engines may have it.

## What to include

- What you saw, and what you expected instead.
- The steps that produce it, or the reply or setting that triggers it.
- Your Lumiverse build, your browser, and the Auto Retry version. The first line of **Debug info**, in the settings, gives the version.
- Whatever **Debug info** gives you. Tick the parts to include, press **Build preview**, and read it before you send it. Leave out anything you would rather not share.

## What not to do

- **Do not post a working exploit in public** before I have replied.
- **Do not include your API keys, passwords or session tokens.** I never need them, and nothing in a real report requires one.
- **Do not paste chat text you would not want read.** A debug report can carry short fragments of a reply, and the Copy button on the panel's Prompt tab copies most of a chat. Delete those parts before you send it.
- **Do not test against other people.** Anything you report should be something you reproduced in your own Lumiverse.

## What to expect

I will read it and reply with whether I think it is a real problem and what I intend to do.

I maintain this alone in my spare time, so I cannot promise a fix by any particular date. If it is real, the fix goes out in a new version and the changelog says what it was.

Only the latest version is supported. I do not release fixes for older versions, so updating is how you get one.

---

[Back to the README](README.md)
