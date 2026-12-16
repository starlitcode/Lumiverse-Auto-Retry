// How many tokens a piece of a reply is, as the backend tells the panel,
// driven through the file Lumiverse loads. The panel uses it to turn the
// characters it timed into tokens for the speed check.
//
// Run with: bun test

import { expect, test, describe } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const BACKEND = readFileSync(join(import.meta.dir, "..", "dist", "backend.js"), "utf8");

function boot(tokens: any) {
  let frontendHandler: any = null;
  const sent: any[] = [];
  const spindle: any = {
    storage: { read: async () => { throw new Error("empty"); }, write: async () => {} },
    onFrontendMessage: (fn: any) => { frontendHandler = fn; },
    sendToFrontend: (msg: any) => sent.push(msg),
    on: () => {},
    registerInterceptor: () => {},
    log: { info() {}, warn() {}, error() {} },
  };
  if (tokens) spindle.tokens = tokens;
  new Function("spindle", BACKEND)(spindle);
  return async (text: string) => {
    await frontendHandler({ type: "count_tokens", requestId: "t1", text }, "u1");
    return sent.filter((m) => m && m.type === "tokens_counted" && m.requestId === "t1").pop();
  };
}

describe("counting a piece of a reply", () => {
  test("the count comes from Lumiverse's tokenizer, for the account that asked", async () => {
    let asked: any = null;
    const count = boot({ countText: async (text: string, options: any) => { asked = { text, options }; return { total_tokens: 212, approximate: false, tokenizer_name: "Test" }; } });
    const got = await count("Wren tied the skiff to the post and climbed the ladder.");
    expect(got).toMatchObject({ ok: true, tokens: 212, approximate: false });
    expect(asked.text).toBe("Wren tied the skiff to the post and climbed the ladder.");
    expect(asked.options.userId).toBe("u1");
  });
  test("a Lumiverse that cannot count tokens says so", async () => {
    const got = await boot(null)("some text");
    expect(got.ok).toBe(false);
    expect(got.why).toMatch(/does not let an extension count tokens/);
  });
  test("a count that fails says what Lumiverse said", async () => {
    const got = await boot({ countText: async () => { throw new Error("no tokenizer for that model"); } })("some text");
    expect(got.ok).toBe(false);
    expect(got.why).toMatch(/no tokenizer for that model/);
  });
  test("a count of nothing is not used", async () => {
    const got = await boot({ countText: async () => ({ total_tokens: 0 }) })("some text");
    expect(got.ok).toBe(false);
  });
});
