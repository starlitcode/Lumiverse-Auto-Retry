# Working on Auto Retry

Auto Retry is a Lumiverse extension built on Spindle. Its sister extensions
are [Auto Refine](https://github.com/starlitcode/Lumiverse-Auto-Refine) and
[Auto Foley](https://github.com/starlitcode/Lumiverse-Auto-Foley), and the
three are kept in step: a fix to something they share, such as how a switch or
a field row behaves, goes into all of them. Auto Refine is the closest twin.
Treat them as twins: the same thing has the same name, the same wording and
the same behavior in both, such as **Extra thinking tag names**, the thinking
formats, the put-back and replaced-reply storage, and the motion of bulk
buttons.

This file holds what every session needs. The rest is in `.claude/rules/`, one
file for each part of the work. Claude Code loads a file there by itself when
it opens something that part covers.

| Read in `.claude/rules/` | Before working on |
| --- | --- |
| `writing.md` | any words: comments, docs, panel text, commit messages |
| `docs.md` | `docs/`, the README or SECURITY.md |
| `releases.md` | the changelog, a version number or a Discord post |
| `panel.md` | anything drawn in the panel, a menu or a pop-up |
| `motion.md` | anything that moves, opens or closes, and a slow panel |
| `host.md` | saving, other extensions on the page, host calls, defaults |
| `checks.md` | tests, a double check, a push to `stable` |
| `replies.md` | thinking, trackers, cut-off replies, refusals |
| `notes.md` | the built-in retry notes |

Two skills hold what is true for any Lumiverse extension, with the reasons.
Load them before starting work.

- `lumiverse-extension-creator`: for anything about the extension itself, such
  as Spindle, the manifest, the panel, the backend, storage and the tests.
- `code-helper`: for any code work, such as fixing bugs, reviews, tests,
  comments and the changelog.

A rule goes in one place: what every session needs goes here, what one part
needs goes in its file in `.claude/rules/`, and what any extension needs goes
in the skill. This file stays under 200 lines.

## Branches and releases

- Work happens on `testing`. `stable` is what users install, and it only moves
  when the owner says to release.
- `testing` is the default branch. Commit straight to it. When the owner says
  to push to `stable`, push to `stable`.
- A change that users would not notice, such as docs, comments, rules, tests or
  `setup.sh`, needs no version and no Discord post. Push it to `testing` and
  `stable` right away without asking. While `testing` holds a version that is
  not on `stable` yet, it waits and goes with that version.
- Do not make any other branch, such as a `claude/...` branch, unless the
  owner asks for one. This holds even when a session names a branch to work
  on.
- After a release, bring `stable` into `testing` with a merge. Never reset or
  force-push either branch unless the owner asks for it. Lumiverse updates an
  installed copy with a fetch and a hard reset, so an install follows a
  replaced history, but forks and open pull requests do not.
- A release is dated the day the owner releases it to the public, which is the
  day the owner says it is announced. It is not dated by the day it goes to
  `stable`. Until the owner says it is announced, its date is the day it went
  to `stable`, and it moves to the announced day once the owner says so. Use
  US Eastern time (America/New_York), not UTC.
- Every date and time uses US Eastern time (America/New_York), not UTC. Make
  every commit with `TZ=America/New_York`, so its time is Eastern.
- Versions follow semver. A patch only fixes things. Adding anything is a
  minor version. Bump `spindle.json`, `package.json` and the `VERSION`
  constants together.
- A version is released once the owner says it is announced, not when it goes
  to `stable`. Until then, new work joins that same version and its changelog
  entry, even if it is already on `stable`. Only start a new version after the
  owner says the last one is announced.
- When the owner says a version is released, that means it is announced. Work
  after that goes into the next version, even on the same day.

## Build and test

- `src/` is the source. `dist/` is committed, readable, and is what Lumiverse
  loads. `bun run build` makes `dist` from `src`, and both go in the same
  commit. Never edit `dist` by hand.
- `setup.sh` gets a cloud session ready: packages, Eastern time, a Lumiverse
  source copy, and checks on the branch and on `dist`. A cloud session with
  only this repo runs it by itself when it starts. A session with more than
  one of the three does not, so run `bash setup.sh` in each repo first. It
  only runs in the cloud, never on your own computer.
- `bun run check` is types and the unit tests. The backend tests run
  `dist/backend.js` in a sandbox, so build before testing.
- `bun run test:ui` drives the built `dist/frontend.js` in headless Chromium.
- `bun run test:ui:only "name"` runs only the browser check sections whose
  title holds that name. The full suite takes several minutes. Run the full
  suite before anything goes to `stable`.
- The extension is built and tested against Lumiverse's `staging` version,
  which gets fixes and features before `main`. `setup.sh` clones `staging` to
  `~/lumiverse-src`, and a check against the host reads that branch. The
  README's Install section and the first answer in `docs/questions.md` say
  that `staging` is needed and that a problem from something `main` lacks is
  not supported.

## Always

- An update never breaks something that worked in the last one. Before a
  change to shared code is committed:
  - Work out who relies on the old behavior, and which switches lead to it.
    Test it with each of those switches on and off, not only as set by
    default.
  - Run the same inputs through the last announced build and the new one.
    Anything that worked in the old one still works in the new one.
  - A problem a user reported gets a test made from its shape, with made-up
    words. That test is never taken out or loosened to let a later change
    through.
- Something that is inconsistent and wrong can be fixed without asking first.
- Every word written here, in code, docs, commits and the panel, is American
  spelling, plain and literal, with no em dashes, clichés or metaphors, and
  never the word "ship". `writing.md` has the full list.

## Rules from the owner

- The extensions are about giving people control. Nothing sent to a model is
  hidden: every built-in prompt, check and instruction can be read in the
  panel and changed there, with a way back to the built-in version.
- Never add a filter, block or limit on what people can write about unless the
  owner asks for it. Say plainly when a change affects what is allowed, in the
  reply and in the docs. Code never does it out of sight.
- Never reveal anything personal the owner shares: health, a disability, age,
  family, email addresses, locations, IP addresses, chat conversations, persona
  names or character names. Not in code, tests, docs, the changelog, commit
  messages, pull requests or replies, and never say that any of these belong to
  the owner.
- This repository is public, this file and `.claude/rules/` included, and GitHub
  keeps every old version. A rule here says what to do, never why a person
  needs it. Private notes go in `CLAUDE.local.md`, which is never committed.
- `scripts/personal.ts` stops a commit that holds something personal. When it
  stops one, take the detail out. Never go around it with `--no-verify`. It
  cannot know a private name when it sees one, so read the whole change too.
- Never mention anyone else's extension, in code, docs or anywhere else,
  unless the owner asks for it, as in the README credits. Never say that
  something was taken from another extension.
- Never merge, approve or push to a pull request opened by anyone else,
  whether a user or another AI agent, unless the owner says to merge that pull
  request. This holds even when it looks safe. Instead:
  - read every file it changes and check it for security, as for any outside
    code;
  - write the change in this repo yourself if it is worth having;
  - credit the pull request as the changelog rules say;
  - leave closing it, and any reply to it, to the owner unless asked.
- A pull request the owner makes to someone else's project, Lumiverse
  included, is written the way that project's creator writes. Read their
  contribution rules, use their template as it is, and copy the form of their
  own commit subjects, code and comments. The writing rules of this repository
  do not apply there. Leave out "generated with" lines.
- If a page, file or doc cannot be opened or read, stop and ask the owner for
  a PDF or a copy of it. Do not guess what it says.
- The extensions are made for adults, 18 and older. Lumiverse itself is not an
  adult app: anyone can use it, and it has no adult content of its own. Never
  write that Lumiverse is built for adults.
- Refusal and false-positive handling stays broad: the owner wants every false
  refusal caught for users. Wording in prompts, comments and docs must never
  read as condoning sexual content involving minors. The README states this
  plainly.

## Talking to the owner

Replies to the owner are plain, and never contradict themselves.

- Say what was changed, plainly, in one statement. Do not say something is
  meant to work one way and then change it to work another way in the same
  message.
- If something the owner reports is working as designed, say so and ask
  whether to change it. Do not change it and also defend the old way.
- When a report is about how something looks or behaves, the fix is what the
  owner asked for. Reword a message instead only if the owner agrees.
- After a change, say exactly what is different now, not what it used to be
  meant to do.
- Never state something unchecked as fact. Before saying how another product
  works, such as a provider's website, Fish Audio or Lumiverse, check its code
  or docs. If it cannot be checked, say so plainly. This matters most in a
  reply the owner will send to a user: the owner sends it under their own
  name, so an unchecked claim becomes misinformation from them.
- A provider moves its dates, prices and limits. Read its page again right
  before writing one down, in docs, the panel or a reply, and say it the way
  the provider does: "the earliest" is not "on".
