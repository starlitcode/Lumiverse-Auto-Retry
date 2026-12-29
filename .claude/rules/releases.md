---
paths:
  - "CHANGELOG.md"
  - "spindle.json"
  - "package.json"
---

# The changelog and Discord posts

## The changelog

- Only released behavior. A bug that was made and fixed between two releases
  never reached anyone and is not listed.
- Before writing "Fixed" or "Changed", check the thing existed in the last
  announced version. Something added in this version is described as it is
  now, under "Added", never as a fix to something users had before.
- To check, read the code of the last announced version with `git show`, or
  run the check for the bug against that version's `dist`. If the bug is not
  in that version, it is not a fix. The same goes for the Discord post.
- Versions announced at the same time count as one release. A bug made in one
  of them and fixed in a later one of them never reached anyone, so it is not
  a fix. Check against the version announced before them.
- An announced entry keeps what it says. Wording in it that breaks the writing
  rules can be fixed at any time, as long as the facts stay the same. A
  correction of fact goes in the next version.
- An entry names a button, heading or setting as it was called in that
  version, even when the name holds a word the writing rules now ban, such as
  "Ships with it". A later rename goes in the version that made it.
- A fix that an announced version claimed and that did not work is listed
  again in the next version, as "Fixed again", saying which version claimed it
  and what it missed. The Discord post uses "Fixed again" as its lead.
- Credit for a report goes in the changelog, for example "Reported by a
  Discord user". Credit goes only to people the owner names.
- Whenever the owner passes on something from a user, such as a report, a
  request, a suggestion or a question, every changelog entry it leads to ends
  with the credit: "Reported by a Discord user." for a problem, "Suggested by
  a Discord user." for something new, "Asked about by a Discord user." for a
  question. Write it in the same commit as the entry. This covers every entry
  that comes from it:
  - the fix or the feature itself;
  - the same change made in the other extension;
  - a feature added after a user's question, even when the owner asks for it
    in their own words.
- Before a push to `stable`, read the owner's messages since the last release
  for anything that came from a user, and check each entry it led to.
- When a user opens a pull request, from Discord or anywhere else, the credit
  links that pull request instead of naming a Discord user. This gives them
  credit on GitHub. Use "Reported in", "Suggested in" or "Asked about in",
  such as "Reported in [pull request
  #12](https://github.com/starlitcode/Lumiverse-Auto-Retry/pull/12)." Add
  "which also suggested the fix" when it did. This holds whether or not the
  pull request is merged, and for every entry it leads to, in both extensions.

## Discord posts

A code block, in this shape and nothing else:

```
**Auto Retry vX.Y.Z**
- **Added: bold lead.** Plain prose.
- **Fixed: bold lead.** Plain prose.
- **Fixed again: bold lead.** Plain prose.
- **Changed: bold lead.** Plain prose.
```

No credits in the Discord post. They stay in the changelog.

The Discord post never mentions minors, age, or changes to the safety wording
and the **Made for adults** section. Those stay in the docs and the changelog.

Keep the post short, but give each line enough to be understood. Each line
says what changed and what the user will notice, in two plain sentences, three
at most. Leave out background, lists of colors or options, and other detail
the changelog already explains.

Write the Discord post each time a version is pushed to `stable`, and give it
to the owner in the reply. A push that changes nothing users see, such as a
change to CLAUDE.md, has no post.

The Discord post never mentions GitHub unless the owner asks for it. It says
only what users see in Lumiverse. A change that is only in the docs, the
README or anything else on GitHub has no line in the post. It stays in the
changelog.
