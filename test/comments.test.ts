import { describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter((f) => f && !/\.(png|jpe?g|webp|gif|ico|woff2?|ttf|mp3|wav|ogg|mp4)$/i.test(f));
const code = files.filter((f) => /^(src|test|scripts)\/.*\.(ts|mjs)$/.test(f));
const MAX = 6;

// Each run of comment lines, with the line it starts on.
export function runs(text: string): Array<{ at: number; lines: string[] }> {
  const out: Array<{ at: number; lines: string[] }> = [];
  let last = -2;
  text.split("\n").forEach((l, i) => {
    const m = /^\s*(?:\/\/|\/\*+|\*(?=\s|\/|$)) ?(.*)$/.exec(l);
    if (!m) return;
    if (last === i - 1) out[out.length - 1].lines.push(m[1]);
    else out.push({ at: i + 1, lines: [m[1]] });
    last = i;
  });
  return out;
}

const STORY = /\b(used to (be|have|do|say|show|take|go|stop|come|sit|get|run|read)|previously|formerly|an? (earlier|old) (draft|version|build) of this|as of version|(?:new|added|fixed) in v?\d|reported by|a user (said|reported)|before (this|the) fix)\b/i;

describe("comments", () => {
  test("a comment is a few lines at most", () => {
    const hits: string[] = [];
    for (const f of code) for (const r of runs(readFileSync(f, "utf8"))) if (r.lines.length > MAX) hits.push(`${f}:${r.at} has ${r.lines.length} lines`);
    expect(hits).toEqual([]);
  });

  test("a comment says what the code does, not what changed", () => {
    const hits: string[] = [];
    for (const f of code) for (const r of runs(readFileSync(f, "utf8"))) { const m = STORY.exec(r.lines.join(" ")); if (m) hits.push(`${f}:${r.at} "${m[0]}"`); }
    expect(hits).toEqual([]);
  });

  test("no em dash or en dash in any file", () => {
    expect(files.filter((f) => /[\u2013\u2014\u2015]/.test(readFileSync(f, "utf8")))).toEqual([]);
  });
});
