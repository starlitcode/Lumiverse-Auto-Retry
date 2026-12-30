// The reply a retry replaced, kept by the backend so a reload can ask for it
// back. Driven through the file Lumiverse loads.
//
// Run with: bun test

import { expect, test, describe } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const BACKEND = readFileSync(join(root, "dist", "backend.js"), "utf8");

// A fresh backend over a store that can be handed to the next one, as after an
// update or a restart.
// failReads makes the account read of a file fail that many times, the way
// storage that is busy or offline does.
function boot(stored: Record<string, any> = {}, connections: any[] = [], failReads: Record<string, number> = {}) {
  let frontendHandler: any = null;
  const events: Record<string, any[]> = {};
  const sent: Array<{ msg: any; userId: any }> = [];
  const toasts: string[] = [];
  const toast = (t: string) => { toasts.push(t); };
  const spindle = {
    toast: { success: toast, info: toast, warning: toast, error: toast },
    storage: {
      read: async () => {
        throw new Error("empty");
      },
      write: async () => {},
    },
    userStorage: {
      // As in Lumiverse: with a fallback, any failed read answers the
      // fallback, so a busy disk looks like nothing saved.
      getJson: async (file: string, o: any) => {
        if (failReads[file] > 0) {
          failReads[file]--;
          if (o && "fallback" in o) return o.fallback;
          throw new Error("storage is busy");
        }
        const k = String((o && o.userId) || "") + ":" + file;
        return k in stored ? stored[k] : null;
      },
      // Storage that is down fails a look as much as a read.
      exists: async (file: string, userId?: string) => {
        if (failReads[file] > 0) {
          failReads[file]--;
          throw new Error("storage is busy");
        }
        return (String(userId || "") + ":" + file) in stored;
      },
      read: async (file: string, userId?: string) => {
        if (failReads[file] > 0) {
          failReads[file]--;
          throw new Error("storage is busy");
        }
        const k = String(userId || "") + ":" + file;
        if (!(k in stored)) throw new Error("File not found");
        return JSON.stringify(stored[k]);
      },
      setJson: async (file: string, value: any, o: any) => {
        stored[String((o && o.userId) || "") + ":" + file] = value;
      },
    },
    onFrontendMessage: (fn: any) => {
      frontendHandler = fn;
    },
    sendToFrontend: (msg: any, userId: any) => {
      sent.push({ msg, userId });
    },
    on: (name: string, fn: any) => {
      (events[name] = events[name] || []).push(fn);
    },
    chat: { getMessages: async () => [], updateMessage: async () => {} },
    registerInterceptor: () => {},
    connections: { list: async () => connections },
    log: { info() {}, warn() {}, error() {} },
  };
  new Function("spindle", BACKEND)(spindle);
  return {
    stored,
    toasts,
    ask: (payload: any, userId = "u1") => frontendHandler(payload, userId),
    fire: async (name: string, p: any, userId = "u1") => {
      for (const fn of events[name] || []) fn(p, userId);
      await new Promise((r) => setTimeout(r, 20));
    },
    sent,
    list: async (userId = "u1", save = false) => {
      await frontendHandler({ type: "list_replaced", requestId: "r", save }, userId);
      const got = sent.filter((s) => s.msg.type === "replaced_list" && s.userId === userId).pop();
      return got ? got.msg.items : null;
    },
  };
}

const item = (chatId: string, text: string, at: number) => ({ chatId, text, reason: "a refusal", at });

describe("the reply a retry replaced", () => {
  test("a reloaded page gets it back", async () => {
    const h = boot();
    await h.ask({ type: "keep_replaced", item: item("c1", "The ferry left without them.", 10), save: false });
    const list = await h.list();
    expect(list.length).toBe(1);
    expect(list[0].text).toBe("The ferry left without them.");
    expect(list[0].reason).toBe("a refusal");
  });

  test("another account gets nothing of it", async () => {
    const h = boot();
    await h.ask({ type: "keep_replaced", item: item("c1", "The ferry left without them.", 10), save: false });
    expect(await h.list("u2")).toEqual([]);
  });

  test("one per chat, for the last eight chats", async () => {
    const h = boot();
    for (let i = 0; i < 10; i++)
      await h.ask({ type: "keep_replaced", item: item("c" + i, "Reply " + i, i + 1), save: false });
    await h.ask({ type: "keep_replaced", item: item("c9", "Newer reply", 20), save: false });
    const list = await h.list();
    expect(list.length).toBe(8);
    expect(list.filter((r: any) => r.chatId === "c9").map((r: any) => r.text)).toEqual(["Newer reply"]);
    expect(list.some((r: any) => r.chatId === "c0" || r.chatId === "c1")).toBe(false);
  });

  test("Clear drops it, and turning it off drops all of them", async () => {
    const h = boot();
    await h.ask({ type: "keep_replaced", item: item("c1", "One", 1), save: false });
    await h.ask({ type: "keep_replaced", item: item("c2", "Two", 2), save: false });
    await h.ask({ type: "forget_replaced", chatId: "c1", save: false });
    expect((await h.list()).map((r: any) => r.chatId)).toEqual(["c2"]);
    await h.ask({ type: "forget_replaced", all: true, save: false });
    expect(await h.list()).toEqual([]);
  });

  // Lumiverse drops a message to the backend while it restarts, so the panel
  // sends a Clear again until it is answered. Not answered while the saved
  // copy cannot be read, since the clear is not kept yet.
  test("a Clear is answered once it is kept, and not before", async () => {
    const h = boot();
    await h.ask({ type: "keep_replaced", item: item("c1", "One", 1), save: true });
    await h.ask({ type: "keep_replaced", item: item("c2", "Two", 2), save: true });
    await h.ask({ type: "keep_replaced", item: item("c3", "Three", 3), save: true });
    const after = boot(h.stored, [], { "replaced.json": 1 });
    await after.ask({ type: "forget_replaced", chats: ["c1", "c2"], save: true, saveId: "s1" });
    expect(after.sent.some((x) => x.msg.type === "forget_done")).toBe(false);
    await after.ask({ type: "forget_replaced", chats: ["c1", "c2"], save: true, saveId: "s2" });
    expect(after.sent.filter((x) => x.msg.type === "forget_done").map((x) => x.msg.saveId)).toEqual(["s2"]);
    expect(after.stored["u1:replaced.json"].map((r: any) => r.chatId)).toEqual(["c3"]);
    // With saving off, it is kept in memory at once.
    const mem = boot();
    await mem.ask({ type: "forget_replaced", chats: ["c1"], save: false, saveId: "s3" });
    expect(mem.sent.filter((x) => x.msg.type === "forget_done").map((x) => x.msg.saveId)).toEqual(["s3"]);
  });

  // A reply sent to be kept is answered the same way, so the panel can stop
  // sending it again.
  test("a reply sent to be kept is answered once it is kept, and not before", async () => {
    const h = boot();
    await h.ask({ type: "keep_replaced", item: item("c1", "One", 1), save: true, saveId: "k0" });
    const after = boot(h.stored, [], { "replaced.json": 1 });
    await after.ask({ type: "keep_replaced", item: item("c2", "Two", 2), save: true, saveId: "k1" });
    expect(after.sent.some((x) => x.msg.type === "keep_done")).toBe(false);
    await after.ask({ type: "keep_replaced", item: item("c2", "Two", 2), save: true, saveId: "k2" });
    expect(after.sent.filter((x) => x.msg.type === "keep_done").map((x) => x.msg.saveId)).toEqual(["k2"]);
    expect(after.stored["u1:replaced.json"].map((r: any) => r.chatId)).toEqual(["c1", "c2"]);
    const mem = boot();
    await mem.ask({ type: "keep_replaced", item: item("c3", "Three", 3), save: false, saveId: "k3" });
    expect(mem.sent.filter((x) => x.msg.type === "keep_done").map((x) => x.msg.saveId)).toEqual(["k3"]);
  });

  // After an update the panel can clear a reply before the backend has read
  // the saved copy back in. The read then brought it back.
  test("a Clear that comes before the saved copy is read stays cleared", async () => {
    const h = boot();
    await h.ask({ type: "keep_replaced", item: item("c1", "One", 1), save: true });
    await h.ask({ type: "keep_replaced", item: item("c2", "Two", 2), save: true });
    const after = boot(h.stored);
    await after.ask({ type: "forget_replaced", chatId: "c1", save: true });
    expect((await after.list("u1", true)).map((r: any) => r.chatId)).toEqual(["c2"]);
    expect(after.stored["u1:replaced.json"].map((r: any) => r.chatId)).toEqual(["c2"]);
    const all = boot(after.stored);
    await all.ask({ type: "forget_replaced", all: true, save: true });
    expect(await all.list("u1", true)).toEqual([]);
    expect(all.stored["u1:replaced.json"]).toEqual([]);
  });

  // Lumiverse drops a message to a backend that is restarting, so the panel
  // keeps a save until this answer comes back.
  test("each save is answered once it is on the account", async () => {
    const h = boot();
    await h.ask({ type: "save_settings", settings: { enabled: true }, saveId: "s1" });
    await h.ask({ type: "save_presets", presets: { notes: [] }, saveId: "s2" });
    await h.ask({ type: "save_state", state: { chatsOff: [] }, saveId: "s3" });
    await h.ask({ type: "save_settings", settings: { enabled: true } });
    const saved = h.sent.filter((s: any) => s.msg.type === "account_saved").map((s: any) => s.msg.what + ":" + s.msg.saveId);
    expect(saved).toEqual(["settings:s1", "presets:s2", "state:s3"]);
  });

  // A deleted chat has nowhere to read the reply, so its text is not kept.
  test("a chat that is deleted takes its reply with it, from memory and the saved copy", async () => {
    const h = boot();
    await h.ask({ type: "keep_replaced", item: item("c1", "One", 1), save: true });
    await h.ask({ type: "keep_replaced", item: item("c2", "Two", 2), save: true });
    await h.fire("CHAT_DELETED", { id: "c1" });
    expect((await h.list("u1", true)).map((r: any) => r.chatId)).toEqual(["c2"]);
    expect(h.stored["u1:replaced.json"].map((r: any) => r.chatId)).toEqual(["c2"]);
    // A fresh backend over the same store does not bring it back.
    const after = boot(h.stored);
    expect((await after.list("u1", true)).map((r: any) => r.chatId)).toEqual(["c2"]);
  });

  test("a chat deleted before any tab opened after a restart leaves the saved copy too", async () => {
    const first = boot();
    await first.ask({ type: "keep_replaced", item: item("c1", "One", 1), save: true });
    await first.ask({ type: "keep_replaced", item: item("c2", "Two", 2), save: true });
    const h = boot(first.stored);
    await h.fire("CHAT_DELETED", { id: "c1" });
    expect(h.stored["u1:replaced.json"].map((r: any) => r.chatId)).toEqual(["c2"]);
  });

  test("a deleted chat of another account leaves this one's alone", async () => {
    const h = boot();
    await h.ask({ type: "keep_replaced", item: item("c1", "One", 1), save: false });
    await h.fire("CHAT_DELETED", { id: "c1" }, "u2");
    expect((await h.list()).map((r: any) => r.chatId)).toEqual(["c1"]);
  });

  test("with Keep it through an update off, nothing is written", async () => {
    const h = boot();
    await h.ask({ type: "keep_replaced", item: item("c1", "The ferry left without them.", 10), save: false });
    const saved = h.stored["u1:replaced.json"];
    expect(saved === undefined || (Array.isArray(saved) && saved.length === 0)).toBe(true);
  });

  test("with it on, it lasts through a restart, for its own account only", async () => {
    const h = boot();
    await h.ask({ type: "keep_replaced", item: item("c1", "The ferry left without them.", 10), save: true });
    expect(h.stored["u1:replaced.json"].length).toBe(1);
    const again = boot(h.stored);
    const list = await again.list("u1", true);
    expect(list.map((r: any) => r.text)).toEqual(["The ferry left without them."]);
    expect(await again.list("u2", true)).toEqual([]);
  });

  test("a retry before the list is asked for keeps what was saved before a restart", async () => {
    const stored: Record<string, any> = { "u1:replaced.json": [item("c7", "The lamp swung twice.", 5)] };
    const h = boot(stored);
    await h.ask({ type: "keep_replaced", item: item("c1", "The ferry left without them.", 10), save: true });
    expect(h.stored["u1:replaced.json"].map((r: any) => r.chatId)).toEqual(["c7", "c1"]);
  });

  test("turning it off empties the saved copy", async () => {
    const h = boot();
    await h.ask({ type: "keep_replaced", item: item("c1", "The ferry left without them.", 10), save: true });
    await h.ask({ type: "save_replaced", save: false });
    expect(h.stored["u1:replaced.json"]).toEqual([]);
    // Still there until the next restart.
    expect((await h.list()).length).toBe(1);
  });

  // A browser that still holds the switch off, from before its account's
  // settings answered, keeps a reply with saving off. The account's own copy
  // may have saving on, so that is no reason to empty the saved replies.
  test("a reply kept with saving off leaves the saved copy alone", async () => {
    const stored: Record<string, any> = { "u1:replaced.json": [item("c7", "The lamp swung twice.", 5)] };
    const h = boot(stored);
    await h.ask({ type: "keep_replaced", item: item("c1", "The ferry left without them.", 10), save: false });
    await h.ask({ type: "forget_replaced", chatId: "c1", save: false });
    expect(h.stored["u1:replaced.json"].map((r: any) => r.chatId)).toEqual(["c7"]);
  });

  test("after a restart, the first message with it off empties a copy left from before", async () => {
    const stored: Record<string, any> = { "u1:replaced.json": [item("c7", "The lamp swung twice.", 5)] };
    const h = boot(stored);
    await h.ask({ type: "save_replaced", save: false });
    expect(h.stored["u1:replaced.json"]).toEqual([]);
  });
});

describe("the thinking markers saved on a connection", () => {
  const bound = (prefix: string, suffix: string) => ({
    id: "c1",
    reasoning_bindings: { settings: { prefix, suffix, autoParse: true } },
  });

  test("are sent to the panel as written, with line breaks trimmed", async () => {
    const h = boot({}, [bound("@@plan@@\n", "\n@@done@@"), { id: "c2", reasoning_bindings: null }]);
    await h.ask({ type: "get_think_marks" });
    const got = h.sent.filter((s) => s.msg.type === "think_marks").pop();
    expect(got.msg.pairs).toEqual([{ open: "@@plan@@", close: "@@done@@" }]);
    expect(got.userId).toBe("u1");
  });

  test("and one too short to be safe is left out", async () => {
    const h = boot({}, [bound("(", ")")]);
    await h.ask({ type: "get_think_marks" });
    expect(h.sent.filter((s) => s.msg.type === "think_marks").pop().msg.pairs).toEqual([]);
  });
});

// A saved copy that could not be read is never written over, so the replies
// in it are not lost. The next save reads it again and keeps both.
describe("a saved copy that could not be read", () => {
  test("is not written over, and is read again next time", async () => {
    const stored: Record<string, any> = { "u1:replaced.json": [item("c1", "The ferry left without them.", 1)] };
    const h = boot(stored, [], { "replaced.json": 1 });
    await h.ask({ type: "keep_replaced", item: item("c2", "The lamp went out.", 2), save: true });
    expect(h.stored["u1:replaced.json"].map((r: any) => r.chatId)).toEqual(["c1"]);
    await h.ask({ type: "keep_replaced", item: item("c3", "Nobody answered the door.", 3), save: true });
    expect(h.stored["u1:replaced.json"].map((r: any) => r.chatId).sort()).toEqual(["c1", "c2", "c3"]);
  });

  // Storage that is down for a while fails every read. One notification says
  // so, and the rest go only to the server log.
  test("says so once, however many reads fail", async () => {
    const h = boot({}, [], { "replaced.json": 3 });
    for (let i = 0; i < 3; i++)
      await h.ask({ type: "keep_replaced", item: item("c" + i, "Reply " + i, i + 1), save: true });
    expect(h.toasts.filter((t) => /could not be read/.test(t)).length).toBe(1);
  });

  // Each answer carries a mark of its account, so a browser two accounts use
  // can tell whose copy it holds. The mark is not the account id.
  test("each account's answers carry a mark of their own", async () => {
    const h = boot();
    for (const t of ["load_settings", "load_presets", "load_state"]) {
      await h.ask({ type: t, requestId: t + "-a" }, "alice");
      await h.ask({ type: t, requestId: t + "-b" }, "bob");
    }
    const marks = (who: string) =>
      h.sent.filter((x) => typeof x.msg.requestId === "string" && x.msg.requestId.endsWith("-" + who)).map((x) => x.msg.who);
    const a = marks("a");
    const b = marks("b");
    expect(a.length).toBe(3);
    expect(new Set(a).size).toBe(1);
    expect(new Set(b).size).toBe(1);
    expect(a[0]).toBeTruthy();
    expect(a[0]).not.toBe(b[0]);
    expect(a[0]).not.toContain("alice");
  });

  test("settings that could not be read are answered as failed, not as nothing saved", async () => {
    // Two: the backend reads the settings once on its own when it starts.
    const h = boot({}, [], { "settings.json": 2 });
    await h.ask({ type: "load_settings", requestId: "s1" });
    const failed = h.sent.filter((x) => x.msg.type === "loaded_settings").pop()!.msg;
    expect(failed.failed).toBe(true);
    expect(failed.settings).toBeNull();
    expect(failed.why).toContain("storage is busy");
    await h.ask({ type: "load_settings", requestId: "s2" });
    const empty = h.sent.filter((x) => x.msg.type === "loaded_settings").pop()!.msg;
    expect(empty.failed).toBe(false);
    expect(empty.settings).toBeNull();
  });
});
