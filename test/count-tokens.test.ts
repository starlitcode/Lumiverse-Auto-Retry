// How many tokens a piece of a reply is, as the backend tells the panel,
// driven through the file Lumiverse loads. The panel uses it to turn the
// characters it timed into tokens for the speed check.
//
// Run with: bun test

import { expect, test, describe } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const BACKEND = readFileSync(join(import.meta.dir, "..", "dist", "backend.js"), "utf8");

// host: more of the stand-in Lumiverse, such as its chats and connections.
function boot(tokens: any, host: any = {}) {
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
  Object.assign(spindle, host);
  new Function("spindle", BACKEND)(spindle);
  return async (text: string, chatId?: string) => {
    await frontendHandler({ type: "count_tokens", requestId: "t1", text, chatId }, "u1");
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

// Lumiverse counts with the default connection's model when none is named.
// The chat's own model is named instead, found the way tries at once find it.
describe("the model a piece of a reply is counted with", () => {
  const counter = () => {
    const asked: any[] = [];
    return { asked, tokens: { countText: async (_t: string, options: any) => { asked.push(options); return { total_tokens: 90 }; } } };
  };
  const chats = (metadata: any) => ({ get: async (id: string) => (id === "chat-9" ? { id, metadata } : null) });
  const connections = { list: async () => [{ id: "conn-a", model: "orrin-large", is_default: true }, { id: "conn-b", model: "kest-2" }] };

  test("the model the chat is set to on its own connection", async () => {
    const c = counter();
    await boot(c.tokens, { chats: chats({ connection_profile_id: "conn-b", connection_model: "kest-2-mini" }), connections })("some text", "chat-9");
    expect(c.asked[0].model).toBe("kest-2-mini");
  });
  test("or else the model of the connection the chat is set to", async () => {
    const c = counter();
    await boot(c.tokens, { chats: chats({ connection_profile_id: "conn-b" }), connections })("some text", "chat-9");
    expect(c.asked[0].model).toBe("kest-2");
  });
  test("a chat with no connection of its own names no model, so Lumiverse uses the default", async () => {
    const c = counter();
    await boot(c.tokens, { chats: chats({}), connections })("some text", "chat-9");
    expect("model" in c.asked[0]).toBe(false);
  });
  test("a chat that cannot be read names no model, and the count still comes back", async () => {
    const c = counter();
    const got = await boot(c.tokens, { chats: { get: async () => { throw new Error("no such chat"); } }, connections })("some text", "chat-9");
    expect("model" in c.asked[0]).toBe(false);
    expect(got).toMatchObject({ ok: true, tokens: 90 });
  });
});
