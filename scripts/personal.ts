// Finds personal details before they reach a public page.
//
// This repository is public, and GitHub keeps every old version of a file, so
// a detail that was pushed once cannot be taken back. The hooks in .githooks
// run this before each commit, and test/personal.test.ts runs it on every file.
//
//   bun scripts/personal.ts --all             every file in the repository
//   bun scripts/personal.ts --staged          what is about to be committed
//   bun scripts/personal.ts --message <file>  a commit message
//
// It knows the shapes below and nothing else. It cannot know that a name in a
// test is somebody's own character, so reading the change stays part of the job.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

export interface Found {
  line: number;
  what: string;
}

// Addresses that belong to nobody: GitHub's private ones, the ones tools sign
// with, and the names set aside for examples.
const OPEN_EMAIL = /@(?:users\.noreply\.github\.com|example\.(?:com|org|net)|[\w.-]+\.example)$|^(?:noreply|no-reply)@(?:anthropic|github)\.com$|^git@github\.com$/i;
const EMAIL = /[A-Za-z0-9][A-Za-z0-9._%+-]*@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

// The folder names a cloud session or a guide uses, and no person's.
const HOME = /(?:\/home\/|\/Users\/|C:\\+Users\\+)(?!user\b|you\b|name\b|me\b|runner\b|<)[A-Za-z][\w.-]*/;

const KEYS: Array<[RegExp, string]> = [
  [/\bsk-(?:ant-|or-|proj-)?[A-Za-z0-9_-]{24,}/, "what looks like an API key"],
  [/\bAIza[0-9A-Za-z_-]{30,}/, "what looks like a Google key"],
  [/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/, "what looks like a GitHub token"],
  [/\bgen-lang-client-\d{6,}/, "a Google Cloud project"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "a private key"],
];

const PHONE = /(?<![\w.-])(?:\+?1[ .-]?)?\(?[2-9]\d{2}\)?[ .-][2-9]\d{2}[ .-]\d{4}(?![\w.-])/;

// What a rule has no reason to say about a person. A rule says what to do:
// "Dates use US Eastern time", never where somebody lives.
const TRAIT =
  "disab\\w*|dyslexi\\w*|autis\\w*|adhd|neurodiver\\w*|epilep\\w*|seizures?|migraines?|headaches?|anxiety|depress\\w*|bipolar|" +
  "diagnos\\w*|disorders?|illness\\w*|sick|medications?|therap(?:y|ist)|pregnan\\w*|pronouns?|religio\\w*|ethnicity|sexuality|" +
  "years old|birthday|lives? (?:in|near)|living in|(?:is|are|was) (?:in|from) (?:the )?(?:US|U\\.S\\.|UK|[A-Z][a-z]+)|" +
  "home ?town|home address|street address|zip code|school|college|employer|salary|phone number|real name|last name|family|boyfriend|girlfriend|husband|wife";
const WHO = "(?:the|this|our|my) (?:owner|maintainer|repo owner|project owner)(?:'s|\u2019s)?";
const ABOUT_OWNER = new RegExp("\\b" + WHO + "\\b(?:(?!\\b(?:never|does not|asks?|asked|says?|said)\\b)[^.!?\\n]){0,60}?\\b(?:" + TRAIT + ")\\b", "i");
const ABOUT_ME = new RegExp("\\bI(?: am|'m|\u2019m| have|'ve|\u2019ve| live| was)\\b[^.!?\\n]{0,30}?\\b(?:disab\\w*|dyslexi\\w*|autis\\w*|adhd|epilep\\w*|diagnosed|bipolar|years old|live in|living in)\\b", "i");
const PROSE = /\.md$|(?:^|\/)COMMIT_EDITMSG$|^commit message$|\.sh$|\.ya?ml$/;

export function findPersonal(text: string, file: string): Found[] {
  const out: Found[] = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const add = (what: string) => out.push({ line: i + 1, what });
    for (const e of l.match(EMAIL) || []) if (!OPEN_EMAIL.test(e)) add("an email address");
    if (HOME.test(l)) add("the name of a home folder");
    for (const [re, what] of KEYS) if (re.test(l)) add(what);
    if (!PROSE.test(file)) continue;
    if (PHONE.test(l)) add("what looks like a phone number");
    // A sentence can run on to the next line.
    const two = l + " " + (lines[i + 1] || "").trim();
    const here = (re: RegExp) => {
      const m = re.exec(two);
      // A rule that says never to share such a thing is what this is for.
      return !!m && m.index < l.length && !/\bnever\b/i.test(two.slice(0, m.index));
    };
    if (here(ABOUT_OWNER) || here(ABOUT_ME)) add("a detail about a person, where a rule should say what to do");
  }
  return out;
}

// The address a commit would carry for good.
export function openAuthor(email: string): boolean {
  return OPEN_EMAIL.test(email.trim());
}

// These two hold the shapes themselves.
export const SKIP = ["scripts/personal.ts", "test/personal.test.ts"];
const BINARY = /\.(?:png|jpe?g|webp|gif|ico|woff2?|ttf|otf|mp3|wav|ogg|mp4|pdf|zip)$/i;

const git = (...a: string[]) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 1 << 28 });
export const tracked = () => git("ls-files", "-z").split("\0").filter((f) => f && !BINARY.test(f) && SKIP.indexOf(f) < 0);

if (import.meta.main) {
  const [mode, arg] = process.argv.slice(2);
  const bad: string[] = [];
  const read = (file: string, text: string) => {
    // The detail itself is not printed, since a log can be public too.
    for (const f of findPersonal(text, file)) bad.push(`${file}:${f.line}  ${f.what}`);
  };
  if (mode === "--message") {
    read("commit message", readFileSync(arg, "utf8").replace(/^#.*$/gm, ""));
  } else if (mode === "--staged") {
    const files = git("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z").split("\0").filter((f) => f && !BINARY.test(f) && SKIP.indexOf(f) < 0);
    for (const f of files) read(f, git("show", ":" + f));
    for (const who of ["GIT_AUTHOR_IDENT", "GIT_COMMITTER_IDENT"]) {
      const email = (/<([^>]*)>/.exec(git("var", who)) || ["", ""])[1];
      if (!openAuthor(email)) bad.push("the commit's author  an email address everyone could read. Use GitHub's private one, from Settings, Emails.");
    }
  } else {
    for (const f of tracked()) read(f, readFileSync(f, "utf8"));
  }
  if (bad.length) {
    console.error("Stopped: this repository is public, and this looks personal.\n\n  " + [...new Set(bad)].join("\n  ") + "\n\nTake it out, or write it as a rule with no person in it.");
    process.exit(1);
  }
  console.log("Nothing personal found.");
}
