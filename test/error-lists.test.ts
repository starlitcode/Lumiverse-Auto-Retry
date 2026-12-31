// Which provider errors are retried, which are not, and what reads as a
// refusal. This file is the same in Auto Retry and Auto Refine; change the
// lists, samples and mark in both.
//
// Run with: bun test

import { expect, test, describe } from "bun:test";
import { readFileSync } from "node:fs";

const SRC = readFileSync(new URL("../src/frontend.ts", import.meta.url), "utf8");

// A list as it is written in the source, read back as a pattern.
function read(name: string): RegExp {
  const m = new RegExp("const " + name + " =\\s*\\/([\\s\\S]*?)\\/(i?);").exec(SRC);
  if (!m) throw new Error(name + " was not found");
  return new RegExp(m[1], m[2]);
}
const STATED_STATUS = read("STATED_STATUS");
const GATEWAY_STATUS = read("GATEWAY_STATUS");
const WAIT_STATUS = read("WAIT_STATUS");
const HARD_STATUS = read("HARD_STATUS");
const HARD_SURE = read("HARD_SURE");
const HARD_LOOSE = read("HARD_LOOSE");
const WAIT_ERROR = read("WAIT_ERROR");
const PER_MINUTE = read("PER_MINUTE");
const PER_DAY = read("PER_DAY");

// The function as it is written in the source, run on the lists above.
const errorKind: (text: string) => string = (() => {
  const at = SRC.indexOf("\nfunction errorKind(text: string): string {");
  if (at < 0) throw new Error("errorKind was not found");
  const end = SRC.indexOf("\n}\n", at);
  const body = SRC.slice(SRC.indexOf("{", at) + 1, end);
  // eslint-disable-next-line no-new-func
  return new Function(
    "STATED_STATUS", "GATEWAY_STATUS", "WAIT_STATUS", "HARD_STATUS", "HARD_SURE", "HARD_LOOSE", "WAIT_ERROR", "PER_MINUTE", "PER_DAY",
    "return function (text) {" + body + "\n}",
  )(STATED_STATUS, GATEWAY_STATUS, WAIT_STATUS, HARD_STATUS, HARD_SURE, HARD_LOOSE, WAIT_ERROR, PER_MINUTE, PER_DAY);
})();

// The whole block, from its heading to the end of errorKind, with the two
// kinds of quotation mark read as one. The mark is the same in both
// extensions, so a list changed in one and not the other changes it.
describe("the error lists are the same as in the other extension", () => {
  test("their mark matches", () => {
    const at = SRC.indexOf("// ---- which errors are worth trying again ----");
    const end = SRC.indexOf("\n}\n", SRC.indexOf("\nfunction errorKind(", at));
    expect(at).toBeGreaterThan(0);
    const all = SRC.slice(at, end).split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//")).join("\n").replace(/'/g, '"');
    let h = 2166136261;
    for (let i = 0; i < all.length; i++) {
      h ^= all.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    expect(h.toString(16)).toBe("7121ee0c");
  });
});

// Made-up errors in the shapes providers send.
const WONT_FIX = [
  "401 Unauthorized",
  "Invalid API key provided",
  "invalid_api_key",
  "403 Forbidden: permission denied for this model",
  "404 model not found",
  "The model `lantern-9` does not exist",
  "402 Payment Required",
  "429 You exceeded your current quota: insufficient_quota",
  "insufficient credits on this account",
  "This model's maximum context length is 8192 tokens",
  "context_length_exceeded",
  "prompt is too long: 210000 tokens",
  "billing hard limit reached",
  // A daily limit: waiting minutes does not bring it back, only the next day.
  "429 You have reached your daily request limit",
  "Today’s quota is used up, come back tomorrow",
  "Quota exceeded for metric: GenerateRequestsPerDay",
  "429: limit reached, it resets at midnight UTC",
  // Google's daily limit, which names the metric.
  "Lantern stream failed (429): You exceeded your current quota, please check your plan and billing details. * Quota exceeded for metric: generativelanguage.googleapis.com/generate_requests_per_model_per_day, limit: 100, model: lantern-9. Please retry in 41.5s.",
  "Quota exceeded for metric: GenerateRequestsPerDayPerProjectPerModel",
  // As Lumiverse writes a failed call, with the status in parentheses.
  "Lantern stream failed (401): Unauthorized",
  "Lantern stream failed (404): The model `lantern-9` does not exist",
  "Lantern request failed (400): Bad Request",
  "Lantern stream failed (429): You exceeded your current quota, please check your plan and billing details",
  "Lantern stream failed (500): upstream said the model was not found",
  // The account is the problem, whatever the gateway's status.
  "Lantern stream failed (502): insufficient balance on the upstream account",
  "Lantern stream failed (503): Invalid API key",
  // A prompt that asks the model to write out its thinking is declined the
  // same way every time.
  "Lantern generation failed: The provider declined the response (reasoning_extraction).",
  "stop_reason refusal, category reasoning-extraction",
];
const WAIT_IT_OUT = [
  "429 Too Many Requests",
  "Rate limit reached for requests",
  "503 Service Unavailable: the model is loading",
  "502 Bad Gateway",
  "The server is overloaded, try again later",
  "Request timed out",
  "ETIMEDOUT",
  "socket hang up",
  "ECONNRESET",
  "fetch failed",
  "524 A timeout occurred",
  "Model is at capacity",
  "529 overloaded",
  "Bad Gateway",
  "Service Unavailable",
  "Internal Server Error",
  "Provider returned error",
  "terminated",
  "Unable to connect. Is the computer able to access the url?",
  "The socket connection was closed unexpectedly",
  "The provider connection closed before the full response arrived. The network dropped the stream.",
  // As Lumiverse writes a failed call.
  "Lantern (OpenAI-compatible) stream failed (504): Gateway Timeout",
  "Lantern (OpenAI-compatible) stream failed (502): Bad Gateway",
  "Lantern request failed (500): Internal Server Error",
  "Lantern stream failed (503): no healthy upstream",
  "upstream connect error or disconnect before headers",
  "no healthy upstream",
  "Lantern stream failed (520): Web server is returning an unknown error",
  "Lantern stream failed (529): Overloaded",
  "Lantern stream failed (530): Origin DNS error",
  "Lantern stream failed (507): Insufficient Storage",
  "Lantern stream failed (409): Conflict",
  "Lantern stream failed (425): Too Early",
  "Lantern request failed: The socket connection was closed unexpectedly",
  // A gateway's own page, which says "not found" or "permission" about itself.
  "Lantern stream failed (502): 404 page not found",
  "Lantern stream failed (504): the upstream host was not found",
  "Lantern stream failed (503): this gateway does not have permission to reach the origin",
  // A number in the detail is not a status.
  "Lantern stream failed (429): Rate limit reached. Please try again in 2.404 seconds",
  "Lantern stream failed (429): Limit 400, Used 400, Requested 1",
  // Google's limit per minute. Its message also points to billing.
  "Lantern stream failed (429): You exceeded your current quota, please check your plan and billing details. * Quota exceeded for metric: generativelanguage.googleapis.com/generate_requests_per_model_per_minute, limit: 10, model: lantern-9. Please retry in 12.2s.",
  "Quota exceeded for metric: GenerateRequestsPerMinutePerProjectPerModel. Check billing.",
];
// Neither: nothing in these says the call can or cannot work next time.
const NOT_KNOWN = ["Lantern generation failed: the answer could not be read", "Something went wrong", "the upstream sent back a malformed answer"];
// Not hard: a timeout is not a context error.
const NOT_HARD = [
  "The request took too long to respond",
  "Request timed out",
  "429 rate limit: 20 requests per minute",
  // A decline for another reason is a refusal, and is asked again.
  "Lantern generation failed: The provider declined the response (violence).",
];

describe("each error is read the same way in both extensions", () => {
  for (const e of WONT_FIX) test("will not fix itself: " + e, () => expect(errorKind(e)).toBe("hard"));
  for (const e of WAIT_IT_OUT) test("worth waiting out: " + e, () => expect(errorKind(e)).toBe("wait"));
  for (const e of NOT_KNOWN) test("neither: " + e, () => expect(errorKind(e)).toBe(""));
  for (const e of NOT_HARD) test("not a hard failure: " + e, () => expect(errorKind(e)).not.toBe("hard"));
});

// The mark is computed from the refusal lists' text, ignoring comments,
// indentation and quote style, and must match in Auto Retry, Auto Refine and
// Auto Foley.
describe("the refusal lists are the same in all three extensions", () => {
  const strip = (t: string) => t.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//")).join("\n");
  const listText = (name: string) => {
    const m = new RegExp("\\nconst " + name + "[ :=]").exec(SRC);
    if (!m) throw new Error(name + " was not found");
    const rest = strip(SRC.slice(m.index, SRC.indexOf("\n\n", m.index)));
    return rest.slice(0, (rest + "\n").indexOf(";\n"));
  };
  const fnText = (name: string) => {
    const at = SRC.indexOf("\nfunction " + name + "(");
    if (at < 0) throw new Error(name + " was not found");
    return strip(SRC.slice(at, SRC.indexOf("\n}\n", at)));
  };
  test("their mark matches", () => {
    const all = ["REFUSAL_STRONG", "REFUSED_SUBJECT", "REFUSAL_SUBJECT", "REFUSAL_PHRASES", "REFUSAL_ERROR", "TAKE_BACK", "TAKE_BACK_MIN"]
      .map(listText)
      .concat(fnText("tookItBack"))
      .join("\n")
      .replace(/'/g, '"');
    let h = 2166136261;
    for (let i = 0; i < all.length; i++) {
      h ^= all.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    expect(h.toString(16)).toBe("12200853");
  });
});

// The tracker label words, the same in Auto Retry, Auto Refine and Auto
// Foley, so a line one of them reads as a tracker is one all three do.
describe("the tracker labels are the same in all three extensions", () => {
  test("their list matches", () => {
    const m = /\nconst TRACKER_LABELS =\s*["']([^"']+)["'];/.exec(SRC);
    expect(m && m[1]).toBe("location|place|time|date|day|weather|season|mood|emotions?|feelings?|outfit|clothing|wearing|inventory|status|trust|relationship|arousal|position|thoughts?|goals?|objective|quest|condition|injur(?:y|ies)|scene|notes?|present|appearance|tracker");
  });
});

// The code that finds trackers with no dash or colon in the tag name, the same
// in all three. A change to it goes into Auto Retry, Auto Refine and Auto
// Foley, with the new mark.
describe("the tracker code is the same in all three extensions", () => {
  test("its text matches", () => {
    const src = readFileSync(new URL("../src/frontend.ts", import.meta.url), "utf8");
    const end = "// ---- end of tracker blocks ----";
    const from = src.indexOf("// ---- tracker blocks ----");
    expect(from).toBeGreaterThan(0);
    const all = src.slice(from, src.indexOf(end) + end.length);
    let h = 2166136261;
    for (let i = 0; i < all.length; i++) h = Math.imul(h ^ all.charCodeAt(i), 16777619) >>> 0;
    expect(h.toString(16)).toBe("52e8b57d");
  });
});
