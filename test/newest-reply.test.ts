// The backend tells the newest message's role and character, used for group
// retries from the member bar. Only the newest is asked for, and an unreadable
// chat is unknown.

import { expect, test, describe } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const BACKEND = readFileSync(join(import.meta.dir, "..", "dist", "backend.js"), "utf8");

function boot(getMessages: (chatId: string, options?: any) => Promise<any[]>, characters?: Record<string, any>) {
  let frontendHandler: any = null;
  const sent: any[] = [];
  const spindle = {
    storage: { read: async () => { throw new Error("empty"); }, write: async () => {} },
    onFrontendMessage: (fn: any) => { frontendHandler = fn; },
    sendToFrontend: (msg: any) => sent.push(msg),
    on: () => {},
    chat: { getMessages, updateMessage: async () => {} },
    characters: { get: async (id: string) => { if (!characters || !characters[id]) throw new Error("not found"); return characters[id]; } },
    registerInterceptor: () => {},
    log: { info() {}, warn() {}, error() {} },
  };
  new Function("spindle", BACKEND)(spindle);
  return async (chatId: string, characterId?: string) => {
    await frontendHandler({ type: "newest_reply", requestId: "n1", chatId, characterId }, "u1");
    return sent.filter((m) => m && m.type === "newest_is" && m.requestId === "n1").pop();
  };
}

describe("whose message is newest", () => {
  test("a reply's role and character are told, and only the newest message is asked for", async () => {
    let asked: any = null;
    const ask = boot(async (_chat, options) => {
      asked = options;
      return [{ id: "m9", role: "assistant", content: "The kettle clicked off.", extra: { character_id: "char-wren" } }];
    });
    const got = await ask("c1");
    expect(got).toMatchObject({ ok: true, role: "assistant", characterId: "char-wren", messageId: "m9" });
    expect(asked).toEqual({ tail: 1 });
    expect(JSON.stringify(got)).not.toContain("kettle");
  });

  test("the character's own name is told, for a reply that starts with an alternate name", async () => {
    const ask = boot(async () => [{ id: "m3", role: "user", content: "y", extra: {} }], { "char-wren": { id: "char-wren", name: "Wren Halloway", alternate_character_name: "The Lamplighter" } });
    expect(await ask("c1", "char-wren")).toMatchObject({ ok: true, name: "Wren Halloway" });
    expect(await ask("c1", "char-gone")).toMatchObject({ ok: true, name: "" });
  });

  test("your message is told as yours, with no character", async () => {
    const ask = boot(async () => [
      { id: "m1", role: "assistant", content: "x", extra: { character_id: "char-wren" } },
      { id: "m2", role: "user", content: "y", extra: {} },
    ]);
    expect(await ask("c1")).toMatchObject({ ok: true, role: "user", characterId: "" });
  });

  test("a chat that cannot be read is said to be unknown, with the reason", async () => {
    const ask = boot(async () => { throw new Error("PERMISSION_DENIED: chat_mutation"); });
    const got = await ask("c1");
    expect(got.ok).toBe(false);
    expect(got.why).toContain("chat_mutation");
  });
});
