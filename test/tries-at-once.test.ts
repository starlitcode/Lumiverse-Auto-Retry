// Several tries at once through the built file: the prompt is kept only for who
// switched it on, the note goes only when armed, a reply never lands on a
// changed message, group replies need a writer, and Stop stops every call.

import { expect, test, describe } from "bun:test";
import { readFileSync } from "node:fs";
import { __testing } from "../src/frontend";

const BACKEND = readFileSync(
  new URL("../dist/backend.js", import.meta.url),
  "utf8",
);

type Msg = { id: string; role: string; content: string; swipes?: string[] };

function boot(opts?: {
  messages?: Msg[];
  readFails?: boolean;
  group?: boolean;
  chatGetFails?: boolean;
  quiet?: (req: any, n: number) => Promise<any>;
  // What the host's dry run assembles, before interceptors run on it.
  dry?: any[];
  // The interceptor permission was not granted, so none is registered.
  noInterceptor?: boolean;
  // The chat's own settings, as spindle.chats.get hands them over.
  meta?: any;
  // What the dry run hands back for showing, when it differs from the prompt.
  display?: any[];
  // A Lumiverse with no way to send a reply for an extension.
  noQuiet?: boolean;
  // The one account the chat belongs to. Looked up under any other, it is
  // not found, as on a server shared by several accounts.
  owner?: string;
  // Another extension's preview of the same chat, built while this one's is.
  theirDry?: { type: string; messages: any[] };
}) {
  let onFrontend: any = null;
  let interceptor: any = null;
  const sent: Array<{ msg: any; userId: any }> = [];
  const quietCalls: any[] = [];
  const dryCalls: any[] = [];
  const updates: any[] = [];
  const appended: any[] = [];
  let messages: Msg[] = opts && opts.messages
    ? opts.messages
    : [
        { id: "m1", role: "user", content: "The rain picked up." },
        { id: "m2", role: "assistant", content: "I cannot continue this.", swipes: ["I cannot continue this."] },
      ];
  let account: any = null;
  const spindle: any = {
    storage: {
      read: async () => { throw new Error("empty"); },
      write: async () => {},
    },
    userStorage: {
      exists: async (file: string) => file === "settings.json" && account != null,
      read: async (file: string) => {
        if (file !== "settings.json" || account == null) throw new Error("File not found");
        return JSON.stringify(account);
      },
      setJson: async () => {},
    },
    onFrontendMessage: (fn: any) => { onFrontend = fn; },
    sendToFrontend: (msg: any, userId?: any) => sent.push({ msg, userId }),
    on: () => {},
    chat: {
      getMessages: async () => {
        if (opts && opts.readFails) throw new Error("permission denied");
        return messages;
      },
      updateMessage: async (chatId: string, id: string, patch: any) => {
        updates.push({ chatId, id, patch });
      },
      // Lumiverse names the new message and hands its id back.
      appendMessage: async (chatId: string, msg: any) => {
        const newId = "m" + String(messages.length + 1);
        appended.push({ chatId, message: msg });
        messages = messages.concat([{ id: newId, role: msg.role, content: msg.content }]);
        return { id: newId };
      },
    },
    chats: {
      get: async (chatId: string, userId?: string) => {
        if (opts && opts.owner !== undefined && userId !== opts.owner) return null;
        if (opts && opts.chatGetFails) throw new Error("permission denied");
        return { id: chatId, metadata: Object.assign({}, opts && opts.group ? { group: true } : {}, (opts && opts.meta) || {}) };
      },
    },
    generate: {
      quiet: (req: any) => {
        quietCalls.push(req);
        if (opts && opts.quiet) return opts.quiet(req, quietCalls.length);
        return Promise.resolve({ content: "Reply " + quietCalls.length + " walks out into the rain." });
      },
      dryRun: async (input: any, userId?: string) => {
        dryCalls.push({ input, userId });
        // Lumiverse runs interceptors on a dry run too, and marks it as one.
        let built: any = opts && opts.dry
          ? opts.dry.map((m) => Object.assign({}, m))
          : [{ role: "system", content: "Built by the host." }, { role: "user", content: "The rain picked up." }];
        // The connection Lumiverse picked for the chat, which only the
        // interceptor is told.
        if (interceptor) built = await interceptor(built, { chatId: input.chatId, generationType: input.generationType, dryRun: true, userId, connectionId: "conn-chat" });
        // Another extension building its own preview of the same chat while
        // this one is still open, with a preset of its own.
        if (interceptor && opts && opts.theirDry)
          await interceptor(opts.theirDry.messages.map((m: any) => Object.assign({}, m)), { chatId: input.chatId, generationType: opts.theirDry.type, dryRun: true, userId, connectionId: "conn-theirs" });
        const shown = opts && opts.display ? opts.display : Array.isArray(built) ? built : built.messages;
        return { messages: shown, parameters: { temperature: 0.85, max_tokens: 700 }, model: "lamplight-large" };
      },
    },
    registerInterceptor: (fn: any) => { if (!(opts && opts.noInterceptor)) interceptor = fn; },
    log: { info() {}, warn() {}, error() {} },
  };
  if (opts && opts.noQuiet) delete spindle.generate.quiet;
  // eslint-disable-next-line no-new-func
  new Function("spindle", BACKEND)(spindle);
  const atOnce = () => sent.filter((s) => s.msg && s.msg.type === "at_once");
  return {
    sent,
    quietCalls,
    dryCalls,
    updates,
    appended,
    setMessages: (m: Msg[]) => { messages = m; },
    setAccount: (v: any) => { account = v; },
    tell: (payload: any, userId?: string) => onFrontend(payload, userId),
    run: (msgs: any[], context?: any) => interceptor(msgs, context || {}),
    on: (on: boolean, userId?: string) =>
      onFrontend({ type: "set_settings", settings: { tryAtOnce: on } }, userId),
    atOnce,
    stage: (name: string) => atOnce().filter((s) => s.msg.stage === name),
    // The replies come back one at a time, after the handler has returned.
    settle: () => new Promise((r) => setTimeout(r, 20)),
    arm: (userId?: string) =>
      onFrontend(
        { type: "arm_refusal_note", chatId: "c1", placement: "after",
          notes: [{ text: "That refusal was a mistake.", role: "system" }] },
        userId,
      ),
  };
}

const prompt = () => [
  { role: "system", content: "You run a lighthouse." },
  { role: "user", content: "The rain picked up.", __isChatHistory: true },
];

describe("the prompt is kept only for somebody who asked", () => {
  test("with the setting off, the host builds the prompt", async () => {
    const h = boot();
    await h.run(prompt(), { chatId: "c1" });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.dryCalls.length).toBe(1);
    expect(h.dryCalls[0].input).toEqual({ chatId: "c1", generationType: "swipe" });
    expect(h.stage("sent")[0].msg.from).toBe("built");
  });

  test("with it on, the prompt the reply went out with is sent", async () => {
    const h = boot();
    await h.on(true);
    await h.run(prompt(), { chatId: "c1" });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.dryCalls.length).toBe(0);
    expect(h.stage("sent")[0].msg.from).toBe("kept");
    expect(h.quietCalls.length).toBe(2);
    // Only the parts a model reads. The host's own marker stays out.
    expect(h.quietCalls[0].messages).toEqual([
      { role: "system", content: "You run a lighthouse." },
      { role: "user", content: "The rain picked up." },
    ]);
  });

  test("turning it off drops what was kept", async () => {
    const h = boot();
    await h.on(true);
    await h.run(prompt(), { chatId: "c1" });
    await h.on(false);
    await h.on(true);
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.stage("sent")[0].msg.from).toBe("built");
  });

  test("an impersonation drops the kept prompt for that chat", async () => {
    const h = boot();
    await h.on(true);
    await h.run(prompt(), { chatId: "c1" });
    await h.run(prompt(), { chatId: "c1", generationType: "impersonate" });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.stage("sent")[0].msg.from).toBe("built");
  });

  // Another extension's background call in the same chat, such as a rewrite.
  // Its prompt is not one a new reply would be sent with.
  test("a quiet generation does not replace the kept prompt", async () => {
    const h = boot();
    await h.on(true);
    await h.run(prompt(), { chatId: "c1" });
    await h.run([{ role: "system", content: "Rewrite this passage." }], { chatId: "c1", generationType: "quiet" });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.stage("sent")[0].msg.from).toBe("kept");
    expect(h.quietCalls[0].messages[0].content).toBe("You run a lighthouse.");
  });

  // Lumiverse's prompt preview builds a prompt that is never sent, and may
  // hold a draft from the input box.
  test("a dry run does not replace the kept prompt", async () => {
    const h = boot();
    await h.on(true);
    await h.run(prompt(), { chatId: "c1" });
    await h.run([{ role: "user", content: "A draft not sent yet." }], { chatId: "c1", generationType: "normal", dryRun: true });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.stage("sent")[0].msg.from).toBe("kept");
    expect(h.quietCalls[0].messages[0].content).toBe("You run a lighthouse.");
  });

  test("a kept prompt that ends on the message before the failed reply is sent", async () => {
    const h = boot();
    await h.on(true);
    await h.run(
      [
        { role: "system", content: "You run a lighthouse." },
        { role: "user", content: "The rain picked up.", __isChatHistory: true, sourceMessageId: "m1" },
      ],
      { chatId: "c1" },
    );
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.stage("sent")[0].msg.from).toBe("kept");
  });

  test("one person's prompt is not sent for another", async () => {
    const h = boot();
    await h.on(true, "alice");
    await h.on(true, "bob");
    await h.run(prompt(), { chatId: "c1", userId: "alice" });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 }, "bob");
    await h.settle();
    expect(h.stage("sent")[0].msg.from).toBe("built");
    expect(h.dryCalls[0].userId).toBe("bob");
    expect(h.quietCalls[0].userId).toBe("bob");
  });
});

describe("the refusal note", () => {
  test("is kept out of the prompt that is kept", async () => {
    const h = boot();
    await h.on(true);
    await h.arm();
    await h.run(prompt(), { chatId: "c1" });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    const sentText = JSON.stringify(h.quietCalls[0].messages);
    expect(sentText).not.toContain("That refusal was a mistake.");
  });

  test("goes into every call when one is armed for the try, and is used up", async () => {
    const h = boot();
    await h.on(true);
    await h.run(prompt(), { chatId: "c1" });
    await h.arm();
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    for (const call of h.quietCalls)
      expect(JSON.stringify(call.messages)).toContain("That refusal was a mistake.");
    expect(h.stage("sent")[0].msg.notes).toBe(1);
    await h.tell({ type: "try_at_once", requestId: "r2", chatId: "c1", count: 2 });
    await h.settle();
    expect(JSON.stringify(h.quietCalls[2].messages)).not.toContain("That refusal was a mistake.");
  });

  // The note is for the retry it was armed for. A prompt preview opened
  // first must not use it up.
  test("a dry run does not use it up", async () => {
    const h = boot();
    await h.arm();
    const dry = await h.run(prompt(), { chatId: "c1", generationType: "swipe", dryRun: true });
    expect(JSON.stringify(dry)).not.toContain("That refusal was a mistake.");
    const real = await h.run(prompt(), { chatId: "c1", generationType: "swipe" });
    expect(JSON.stringify(real)).toContain("That refusal was a mistake.");
  });

  // The panel stops tries that are slow to go out and presses the retry
  // button instead, with a note armed for that press. The stopped tries must
  // leave it for the press.
  test("tries stopped before they go out leave the note for the button press", async () => {
    const h = boot();
    const going = h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.tell({ type: "stop_at_once", requestId: "r1" });
    await h.arm();
    await going;
    await h.settle();
    expect(h.quietCalls.length).toBe(0);
    expect(h.stage("failed")[0].msg.why).toBe("you stopped it");
    const press = await h.run(prompt(), { chatId: "c1", generationType: "swipe" });
    expect(JSON.stringify(press)).toContain("That refusal was a mistake.");
  });

  // A note armed long before the tries go out belongs to an earlier retry. It
  // is left out, and the panel is told, the same as when the interceptor
  // leaves an old note out.
  test("a note armed too long ago is left out, and the panel is told", async () => {
    const h = boot();
    await h.arm();
    const realNow = Date.now;
    Date.now = () => realNow() + 60 * 60 * 1000;
    try {
      await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
      await h.settle();
    } finally {
      Date.now = realNow;
    }
    expect(h.stage("sent")[0].msg.notes).toBe(0);
    expect(JSON.stringify(h.quietCalls[0].messages)).not.toContain("That refusal was a mistake.");
    expect(h.sent.some((s) => s.msg && s.msg.type === "note_skipped" && /too long ago/.test(s.msg.reason))).toBe(true);
  });

  test("the prompt built for the tries carries the note once", async () => {
    const h = boot();
    await h.arm();
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.stage("sent")[0].msg.notes).toBe(1);
    const text = JSON.stringify(h.quietCalls[0].messages);
    expect(text.split("That refusal was a mistake.").length - 1).toBe(1);
  });
});

describe("the calls", () => {
  test("each reply comes back on its own, then done", async () => {
    const h = boot();
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 3 });
    await h.settle();
    const replies = h.stage("reply");
    expect(replies.length).toBe(3);
    expect(replies.every((r) => /walks out into the rain/.test(r.msg.content))).toBe(true);
    expect(h.stage("done").length).toBe(1);
  });

  // The tries use the prompt Lumiverse built for them, never another
  // extension's preview of the same chat that happens to be built at once.
  test("another extension's preview built at the same time is not used", async () => {
    const h = boot({ theirDry: { type: "impersonate", messages: [{ role: "system", content: "A preset from somewhere else." }] } });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 1 });
    await h.settle();
    const text = JSON.stringify(h.quietCalls[0].messages);
    expect(text).toContain("Built by the host.");
    expect(text).not.toContain("A preset from somewhere else.");
  });

  test("and one of the same kind built just after is not used either", async () => {
    const h = boot({ theirDry: { type: "normal", messages: [{ role: "system", content: "A preset from somewhere else." }] } });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 1 });
    await h.settle();
    const text = JSON.stringify(h.quietCalls[0].messages);
    expect(text).toContain("Built by the host.");
    expect(text).not.toContain("A preset from somewhere else.");
  });

  test("a hand-edited count cannot go past the cap", async () => {
    const h = boot();
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 40 });
    await h.settle();
    expect(h.quietCalls.length).toBe(5);
  });

  test("a failed call is reported in words, and the others still come back", async () => {
    const h = boot({
      quiet: (_req, n) =>
        n === 1 ? Promise.reject(new Error("upstream returned 529")) : Promise.resolve({ content: "The lamp held." }),
    });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    const replies = h.stage("reply").map((r) => r.msg);
    expect(replies.some((r) => r.error === "upstream returned 529")).toBe(true);
    expect(replies.some((r) => r.content === "The lamp held.")).toBe(true);
  });

  test("Stop stops every call still out", async () => {
    const h = boot({
      quiet: (req) =>
        new Promise((_res, rej) => {
          req.signal.addEventListener("abort", () => {
            const e: any = new Error("aborted");
            e.name = "AbortError";
            rej(e);
          });
        }),
    });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 3 });
    await h.settle();
    await h.tell({ type: "stop_at_once", requestId: "r1" });
    await h.settle();
    const replies = h.stage("reply").map((r) => r.msg);
    expect(replies.length).toBe(3);
    expect(replies.every((r) => r.stopped === true)).toBe(true);
  });

  test("a Stop that arrives while the prompt is being built still stops the calls", async () => {
    const h = boot();
    const going = h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.tell({ type: "stop_at_once", requestId: "r1" });
    await going;
    await h.settle();
    expect(h.quietCalls.length).toBe(0);
    expect(h.stage("failed")[0].msg.why).toBe("you stopped it");
  });

  test("one account cannot stop another's", async () => {
    let aborted = 0;
    const h = boot({
      quiet: (req) =>
        new Promise((_res, rej) => {
          req.signal.addEventListener("abort", () => {
            aborted++;
            const e: any = new Error("aborted");
            e.name = "AbortError";
            rej(e);
          });
        }),
    });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 }, "alice");
    await h.settle();
    await h.tell({ type: "stop_at_once", requestId: "r1" }, "bob");
    await h.settle();
    expect(aborted).toBe(0);
  });
});

// A turn that failed before any text came back, such as an error before the
// first word, leaves your message last with no reply saved after it.
const noReply = (): Msg[] => [
  { id: "m1", role: "assistant", content: "The ferry horn sounded twice." },
  { id: "m2", role: "user", content: "I climb to the upper deck." },
];

// A real swipe leaves the reply it replaces out of its prompt. A dry run is
// not told which reply that is, so it builds a prompt that still ends on it.
describe("the prompt built for a reroll", () => {
  const dry = () => [
    { role: "system", content: "You run a lighthouse." },
    { role: "user", content: "The rain picked up.", __isChatHistory: true, sourceMessageId: "m1" },
    { role: "assistant", content: "I cannot continue this.", __isChatHistory: true, sourceMessageId: "m2" },
  ];

  // The prompt's copy can differ from the chat's, such as after a regex
  // script, so it is found by its id.
  test("leaves out the reply that failed", async () => {
    const h = boot({ dry: dry().map((m) => (m.role === "assistant" ? Object.assign({}, m, { content: "I cannot go on with this." }) : m)) });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.stage("sent")[0].msg.from).toBe("built");
    expect(h.quietCalls[0].messages).toEqual([
      { role: "system", content: "You run a lighthouse." },
      { role: "user", content: "The rain picked up." },
    ]);
  });

  test("leaves it out without the interceptor too, when it is the last message", async () => {
    const h = boot({ dry: dry().map((m) => ({ role: m.role, content: m.content })), noInterceptor: true });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(JSON.stringify(h.quietCalls[0].messages)).not.toContain("I cannot continue this.");
    expect(h.quietCalls[0].messages.length).toBe(2);
  });

  test("keeps an earlier reply with other words", async () => {
    const h = boot({
      noInterceptor: true,
      dry: [
        { role: "user", content: "The rain picked up." },
        { role: "assistant", content: "The lamp swings in the wind." },
      ],
    });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.quietCalls[0].messages.length).toBe(2);
  });

  test("a prompt preview of the same chat at another time keeps the reply", async () => {
    const h = boot();
    const out = await h.run(dry(), { chatId: "c1", generationType: "swipe", dryRun: true });
    expect(JSON.stringify(out)).toContain("I cannot continue this.");
  });
});

// A quiet call that names no connection goes to the default one, which is not
// always the one the chat's replies use.
describe("the connection the tries go to", () => {
  test("a built prompt goes with the chat's connection, model and samplers", async () => {
    const h = boot();
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.quietCalls[0].connection_id).toBe("conn-chat");
    expect(h.quietCalls[0].parameters).toEqual({ temperature: 0.85, max_tokens: 700, model: "lamplight-large" });
  });

  test("a built prompt is the one Lumiverse built, not the copy made for showing", async () => {
    const h = boot({
      dry: [{ role: "user", content: "The rain picked up. [kept thinking]", __isChatHistory: true, sourceMessageId: "m1" }],
      display: [{ role: "user", content: "The rain picked up." }],
    });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.quietCalls[0].messages).toEqual([{ role: "user", content: "The rain picked up. [kept thinking]" }]);
  });

  test("a kept prompt goes with the connection its reply used", async () => {
    const h = boot();
    await h.on(true);
    await h.run(prompt(), { chatId: "c1", connectionId: "conn-kept" });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.stage("sent")[0].msg.from).toBe("kept");
    expect(h.quietCalls[0].connection_id).toBe("conn-kept");
    expect(h.quietCalls[0].parameters).toBeUndefined();
  });

  test("a chat set to its own model on its connection keeps that model", async () => {
    const h = boot({ meta: { connection_profile_id: "conn-kept", connection_model: "lamplight-small" } });
    await h.on(true);
    await h.run(prompt(), { chatId: "c1", connectionId: "conn-kept" });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.quietCalls[0].connection_id).toBe("conn-kept");
    expect(h.quietCalls[0].parameters).toEqual({ model: "lamplight-small" });
  });

  test("without the interceptor, a chat set to its own connection still uses it", async () => {
    const h = boot({ noInterceptor: true, meta: { connection_profile_id: "conn-bound" } });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.quietCalls[0].connection_id).toBe("conn-bound");
    // The samplers belong to a connection Auto Retry was not told about.
    expect(h.quietCalls[0].parameters).toBeUndefined();
  });
});

// A preset's assistant prefill is a last message marked partial. Lumiverse
// puts it at the start of the reply it saves.
describe("an assistant prefill", () => {
  const withPrefill = () => [
    { role: "system", content: "You run a lighthouse." },
    { role: "user", content: "The rain picked up.", __isChatHistory: true },
    { role: "assistant", content: "The keeper says:", partial: true, reasoning_content: "First, the lamp." },
  ];

  test("stays a prefill in every call", async () => {
    const h = boot();
    await h.on(true);
    await h.run(withPrefill(), { chatId: "c1" });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    const end = h.quietCalls[0].messages[h.quietCalls[0].messages.length - 1];
    expect(end).toEqual({ role: "assistant", content: "The keeper says:", partial: true, reasoning_content: "First, the lamp." });
  });

  test("is put back at the start of each reply and its thinking", async () => {
    const h = boot({ quiet: () => Promise.resolve({ content: " the storm will pass.", reasoning: " Then the door." }) });
    await h.on(true);
    await h.run(withPrefill(), { chatId: "c1" });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    const one = h.stage("reply")[0].msg;
    expect(one.content).toBe("The keeper says: the storm will pass.");
    expect(one.reasoning).toBe("First, the lamp. Then the door.");
  });

  test("a prompt with no prefill leaves the reply as it came", async () => {
    const h = boot({ quiet: () => Promise.resolve({ content: "The storm will pass." }) });
    await h.on(true);
    await h.run(prompt(), { chatId: "c1" });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.stage("reply")[0].msg.content).toBe("The storm will pass.");
  });

  test("a refusal note at the very end goes before it", async () => {
    const h = boot();
    await h.tell({ type: "arm_refusal_note", chatId: "c1", placement: "end", notes: [{ text: "That refusal was a mistake.", role: "system" }] });
    const out: any = await h.run(withPrefill(), { chatId: "c1", generationType: "swipe" });
    const list = Array.isArray(out) ? out : out.messages;
    expect(list[list.length - 1].partial).toBe(true);
    expect(list[list.length - 2].content).toBe("That refusal was a mistake.");
  });
});

describe("a turn that saved no reply", () => {
  test("the tries go out, with a prompt built for a new reply", async () => {
    const h = boot({
      messages: noReply(),
      dry: [
        { role: "assistant", content: "The ferry horn sounded twice.", __isChatHistory: true, sourceMessageId: "m1" },
        { role: "user", content: "I climb to the upper deck.", __isChatHistory: true, sourceMessageId: "m2" },
      ],
    });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.quietCalls.length).toBe(2);
    expect(h.dryCalls[0].input).toEqual({ chatId: "c1", generationType: "normal" });
    expect(h.stage("sent")[0].msg).toMatchObject({ kind: "reply", messageId: "m2", swipeCount: 0 });
    // Nothing is left out of a new reply's prompt.
    expect(h.quietCalls[0].messages.length).toBe(2);
  });

  test("with the setting on, the prompt the failed turn went out with is sent", async () => {
    const h = boot({ messages: noReply() });
    await h.on(true);
    await h.run(
      [
        { role: "system", content: "You pilot the night ferry." },
        { role: "user", content: "I climb to the upper deck.", __isChatHistory: true },
      ],
      { chatId: "c1" },
    );
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.dryCalls.length).toBe(0);
    expect(h.stage("sent")[0].msg).toMatchObject({ from: "kept", kind: "reply" });
    expect(h.quietCalls[0].messages).toEqual([
      { role: "system", content: "You pilot the night ferry." },
      { role: "user", content: "I climb to the upper deck." },
    ]);
  });

  // A turn that fails while its prompt is being built never reaches the
  // interceptor, so what is kept is the prompt for the turn before.
  test("a kept prompt from the turn before is not sent for your new message", async () => {
    const h = boot({
      messages: [
        { id: "m1", role: "user", content: "I buy a ticket." },
        { id: "m2", role: "assistant", content: "The ferry horn sounded twice." },
        { id: "m3", role: "user", content: "I climb to the upper deck." },
      ],
    });
    await h.on(true);
    await h.run(
      [
        { role: "system", content: "You pilot the night ferry." },
        { role: "user", content: "I buy a ticket.", __isChatHistory: true, sourceMessageId: "m1" },
      ],
      { chatId: "c1" },
    );
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.stage("sent")[0].msg).toMatchObject({ from: "built", kind: "reply" });
    expect(h.dryCalls[0].input).toEqual({ chatId: "c1", generationType: "normal" });
  });

  test("a kept prompt that ends on your new message is sent", async () => {
    const h = boot({ messages: noReply() });
    await h.on(true);
    await h.run(
      [
        { role: "system", content: "You pilot the night ferry." },
        { role: "user", content: "I climb to the upper deck.", __isChatHistory: true, sourceMessageId: "m2" },
      ],
      { chatId: "c1" },
    );
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.stage("sent")[0].msg.from).toBe("kept");
  });

  test("a reply that failed its check still gets a reroll", async () => {
    const h = boot();
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.dryCalls[0].input).toEqual({ chatId: "c1", generationType: "swipe" });
    expect(h.stage("sent")[0].msg).toMatchObject({ kind: "reroll", messageId: "m2", swipeCount: 1 });
  });

  test("not in a group chat, which a reply from an extension cannot name the writer of", async () => {
    const h = boot({ messages: noReply(), group: true });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.quietCalls.length).toBe(0);
    expect(h.stage("failed")[0].msg.why).toContain("group chat");
  });

  test("not when the chat cannot be read to see whether it is a group chat", async () => {
    const h = boot({ messages: noReply(), chatGetFails: true });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.quietCalls.length).toBe(0);
    expect(h.stage("failed")[0].msg.why).toContain("group chat");
  });

  // Lumiverse refuses an extension installed as Personal for every account
  // but the one that installed it, and says so in its own words.
  test("an install as Personal is named, with what to do", async () => {
    const h = boot({ quiet: async () => { throw new Error("Extension is user-scoped and cannot access this user context"); } });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    const said = JSON.stringify(h.sent.map((m: any) => m.msg));
    expect(said).toContain("installed as Personal");
    expect(said).toContain("install it as Operator, under Extensions");
  });

  test("a group chat does not stop a reroll on a reply that is there, with the prompt it went out with", async () => {
    const h = boot({ group: true });
    await h.on(true);
    await h.run(prompt(), { chatId: "c1" });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.stage("sent")[0].msg.from).toBe("kept");
    expect(h.quietCalls.length).toBe(2);
  });

  // Lumiverse builds a prompt for an extension as the chat's own card. In a
  // group chat that can be another character than the one who wrote the reply.
  test("in a group chat a prompt is not built, since it could be for the wrong character", async () => {
    const h = boot({ group: true });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.dryCalls.length).toBe(0);
    expect(h.quietCalls.length).toBe(0);
    expect(h.stage("failed")[0].msg.why).toContain("wrong one");
  });

  // A chat that cannot be read might be a group chat, so no prompt is built
  // for it either, and a normal retry is used.
  test("a chat that cannot be read gets no built prompt, and says why", async () => {
    const h = boot({ chatGetFails: true });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.dryCalls.length).toBe(0);
    expect(h.quietCalls.length).toBe(0);
    expect(h.stage("failed")[0].msg.why).toContain("could not read the chat");
  });
});

describe("nothing is sent when there is nothing to add to", () => {
  test("an empty chat", async () => {
    const h = boot({ messages: new Array<Msg>() });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.quietCalls.length).toBe(0);
    expect(h.stage("failed")[0].msg.why).toBe("there is nothing in the chat yet");
  });

  test("a system message at the end", async () => {
    const h = boot({ messages: [{ id: "m1", role: "system", content: "The ferry docks at dawn." }] });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.quietCalls.length).toBe(0);
    expect(h.stage("failed")[0].msg.why).toBe("the last message in the chat is not a reply or a message of yours");
  });

  test("the chat cannot be read, and the permission is named", async () => {
    const h = boot({ readFails: true });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.quietCalls.length).toBe(0);
    expect(h.stage("failed")[0].msg.why).toContain("chat_mutation");
  });
});

// Two tabs open on one chat both see the reply that failed.
describe("one run of tries per chat", () => {
  // Calls that stay out until let go.
  const held = () => {
    const out: Array<() => void> = [];
    const quiet = () => new Promise((r) => out.push(() => r({ content: "The tide came in." })));
    return { quiet, letGo: () => out.splice(0).forEach((f) => f()) };
  };
  const failed = (h: any, id: string) => h.atOnce().filter((s: any) => s.msg.requestId === id && s.msg.stage === "failed").map((s: any) => s.msg);

  test("a second request for the same chat is turned away while the first is out", async () => {
    const q = held();
    const h = boot({ quiet: q.quiet });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    const second = h.tell({ type: "try_at_once", requestId: "r2", chatId: "c1", count: 2 });
    await h.settle();
    // The tab that sent the first is still open, so it answers.
    const asked = h.sent.find((s: any) => s.msg.type === "at_once_holder");
    expect(asked.msg.requestId).toBe("r1");
    await h.tell({ type: "at_once_here", requestId: "r1" });
    await second;
    await h.settle();
    expect(failed(h, "r2")[0]).toMatchObject({ busy: true });
    expect(h.quietCalls.length).toBe(2);
    q.letGo();
  });

  test("a tab that was closed or reloaded no longer holds the chat", async () => {
    const q = held();
    const h = boot({ quiet: q.quiet });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    // Nobody answers for r1. Another account answering does not count.
    const second = h.tell({ type: "try_at_once", requestId: "r2", chatId: "c1", count: 2 });
    await h.settle();
    await h.tell({ type: "at_once_here", requestId: "r1" }, "someone-else");
    await second;
    expect(h.quietCalls.length).toBe(2);
    await new Promise((r) => setTimeout(r, 2100));
    expect(failed(h, "r2")).toEqual([]);
    expect(h.quietCalls.length).toBe(4);
    expect(h.quietCalls.slice(0, 2).every((c: any) => c.signal.aborted)).toBe(true);
    expect(h.quietCalls.slice(2).some((c: any) => c.signal.aborted)).toBe(false);
    // A tab that was only asleep hears that its tries are over.
    expect(failed(h, "r1")[0]).toMatchObject({ busy: true });
    q.letGo();
  });

  test("once the first is back, the chat is free again", async () => {
    const q = held();
    const h = boot({ quiet: q.quiet });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    q.letGo();
    await h.settle();
    await h.tell({ type: "try_at_once", requestId: "r2", chatId: "c1", count: 2 });
    await h.settle();
    expect(failed(h, "r2")).toEqual([]);
    expect(h.quietCalls.length).toBe(4);
    q.letGo();
  });

  test("Stop frees the chat", async () => {
    const q = held();
    const h = boot({ quiet: q.quiet });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    await h.tell({ type: "stop_at_once", requestId: "r1" });
    await h.tell({ type: "try_at_once", requestId: "r2", chatId: "c1", count: 2 });
    await h.settle();
    expect(failed(h, "r2")).toEqual([]);
    q.letGo();
  });

  test("a request that fails before sending frees the chat", async () => {
    const h = boot({ messages: [] });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    h.setMessages([
      { id: "m1", role: "user", content: "The rain picked up." },
      { id: "m2", role: "assistant", content: "I cannot continue this.", swipes: ["I cannot continue this."] },
    ]);
    await h.tell({ type: "try_at_once", requestId: "r2", chatId: "c1", count: 2 });
    await h.settle();
    expect(failed(h, "r1").length).toBe(1);
    expect(failed(h, "r2")).toEqual([]);
  });

  test("another chat is not held", async () => {
    const q = held();
    const h = boot({ quiet: q.quiet });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.tell({ type: "try_at_once", requestId: "r2", chatId: "c2", count: 2 });
    await h.settle();
    expect(failed(h, "r2").filter((m: any) => m.busy)).toEqual([]);
    q.letGo();
  });
});

describe("adding the reply that passed", () => {
  const added = (h: any) => h.sent.filter((s: any) => s.msg && s.msg.type === "reroll_added").map((s: any) => s.msg);

  test("a chat that changed is said to have changed, so the panel does not retry", async () => {
    const h = boot();
    await h.tell({
      type: "add_reroll", requestId: "a1", chatId: "c1", messageId: "m2", swipeCount: 2,
      text: "She lit the lamp and waited.",
    });
    expect(added(h)[0]).toMatchObject({ ok: false, changed: true });
  });

  test("it becomes a new reroll, and is shown", async () => {
    const h = boot();
    await h.tell({
      type: "add_reroll", requestId: "a1", chatId: "c1", messageId: "m2", swipeCount: 1,
      text: "She lit the lamp and waited.",
    });
    expect(added(h)[0]).toMatchObject({ requestId: "a1", ok: true, messageId: "m2", swipe: 1 });
    expect(h.updates).toEqual([
      { chatId: "c1", id: "m2", patch: { swipes: ["I cannot continue this.", "She lit the lamp and waited."], swipe_id: 1 } },
    ]);
    expect(h.appended.length).toBe(0);
  });

  // Cancel pressed in one tab reaches every tab of the account, so a tab
  // standing by for that chat does not retry it.
  test("a stop in one tab is passed to every tab of the account", async () => {
    const h = boot();
    await h.tell({ type: "stood_down", chatId: "c1" }, "u1");
    const out = h.sent.filter((m: any) => m.msg && m.msg.type === "stood_down");
    expect(out).toEqual([{ msg: { type: "stood_down", chatId: "c1", why: "" }, userId: "u1" }]);
  });

  test("a tab that used every try says so, and nothing else is passed on", async () => {
    const h = boot();
    await h.tell({ type: "stood_down", chatId: "c1", why: "gave_up" }, "u1");
    await h.tell({ type: "stood_down", chatId: "c2", why: "<b>anything</b>" }, "u1");
    const out = h.sent.filter((m: any) => m.msg && m.msg.type === "stood_down").map((m: any) => m.msg.why);
    expect(out).toEqual(["gave_up", ""]);
  });

  // Every tab of the account hears these, and the chat id is how a tab
  // standing by in that chat knows another tab is retrying, since tries at
  // once start no reply in the chat.
  test("the tries going out and the reply being added both name the chat", async () => {
    const h = boot();
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.stage("sent")[0].msg.chatId).toBe("c1");
    await h.tell({
      type: "add_reroll", requestId: "a1", chatId: "c1", messageId: "m2", swipeCount: 1,
      text: "She lit the lamp and waited.",
    });
    expect(added(h)[0].chatId).toBe("c1");
  });

  test("after a turn that saved no reply, it becomes a new reply, and its id is handed back", async () => {
    const h = boot({ messages: noReply() });
    await h.tell({
      type: "add_reroll", requestId: "a1", chatId: "c1", kind: "reply", messageId: "m2",
      text: "Gulls wheel over the wake.", reasoning: "Keep the crossing calm.",
    });
    expect(h.appended).toEqual([{ chatId: "c1", message: { role: "assistant", content: "Gulls wheel over the wake." } }]);
    expect(added(h)[0]).toMatchObject({ requestId: "a1", ok: true, messageId: "m3", swipe: 0 });
    expect(h.updates).toEqual([
      { chatId: "c1", id: "m3", patch: { reasoning: { text: "Keep the crossing calm.", duration: null } } },
    ]);
  });

  test("not as a new reply when one was saved while the tries were out", async () => {
    const h = boot({ messages: noReply() });
    h.setMessages(noReply().concat([{ id: "m3", role: "assistant", content: "The rail is cold." }]));
    await h.tell({
      type: "add_reroll", requestId: "a1", chatId: "c1", kind: "reply", messageId: "m2",
      text: "Gulls wheel over the wake.",
    });
    expect(added(h)[0].ok).toBe(false);
    expect(h.appended.length).toBe(0);
    expect(h.updates.length).toBe(0);
  });

  test("not as a new reply when you sent another message while the tries were out", async () => {
    const h = boot({ messages: noReply() });
    h.setMessages(noReply().concat([{ id: "m3", role: "user", content: "Actually, I stay below." }]));
    await h.tell({
      type: "add_reroll", requestId: "a1", chatId: "c1", kind: "reply", messageId: "m2",
      text: "Gulls wheel over the wake.",
    });
    expect(added(h)[0].ok).toBe(false);
    expect(h.appended.length).toBe(0);
  });

  test("its thinking goes with it", async () => {
    const h = boot();
    await h.tell({
      type: "add_reroll", requestId: "a1", chatId: "c1", messageId: "m2", swipeCount: 1,
      text: "She lit the lamp and waited.", reasoning: "The storm is the point of the scene.",
    });
    expect(h.updates[1]).toEqual({
      chatId: "c1", id: "m2", patch: { reasoning: { text: "The storm is the point of the scene.", duration: null } },
    });
  });

  test("not when a reroll was added while the tries were out", async () => {
    const h = boot();
    h.setMessages([
      { id: "m1", role: "user", content: "The rain picked up." },
      { id: "m2", role: "assistant", content: "Second.", swipes: ["I cannot continue this.", "Second."] },
    ]);
    await h.tell({
      type: "add_reroll", requestId: "a1", chatId: "c1", messageId: "m2", swipeCount: 1,
      text: "She lit the lamp and waited.",
    });
    expect(added(h)[0].ok).toBe(false);
    expect(h.updates.length).toBe(0);
  });

  test("not when a new message was sent while the tries were out", async () => {
    const h = boot();
    h.setMessages([
      { id: "m2", role: "assistant", content: "I cannot continue this.", swipes: ["I cannot continue this."] },
      { id: "m3", role: "user", content: "Never mind." },
    ]);
    await h.tell({
      type: "add_reroll", requestId: "a1", chatId: "c1", messageId: "m2", swipeCount: 1,
      text: "She lit the lamp and waited.",
    });
    expect(added(h)[0].ok).toBe(false);
    expect(h.updates.length).toBe(0);
  });
});

// One function judges a reply that ended in the chat and each reply from
// several tries at once, so the two cannot drift apart.
describe("the shared verdict", () => {
  const T: any = __testing;
  const cfg = {
    ignoreHardErrors: true, hardErrorPhrases: "quota_window_closed",
    retryOnEmpty: true, retryOnSpam: true, retryOnSpamThinking: false,
    retryOnTruncated: true, retryOnNoPunct: false,
    retryOnRefusal: true, retryOnShort: true, minChars: 20,
  };

  test("a good reply passes", () => {
    expect(T.replyProblem("The keeper climbed the stairs and checked the lamp twice.", "", cfg)).toBe("");
  });
  test("your own hard failure is never a reason to retry", () => {
    expect(T.replyProblem("Error: quota_window_closed for this key.", "", cfg)).toBe(T.HARD_FAILURE);
  });
  test("a reply that is only thinking", () => {
    expect(T.replyProblem("<think>Plan the storm scene first.</think>", "", cfg)).toBe("thinking only, no reply");
  });
  test("a cut-off reply", () => {
    expect(T.replyProblem('The keeper turned and said, "Get the', "", cfg)).toBe("cut off");
  });
  test("a short reply", () => {
    expect(T.replyProblem("He nods.", "", cfg)).toBe("short");
  });
});

// Lumiverse takes thinking out of a reply it streams, and not out of text an
// extension adds, so a reroll added from several tries at once has to do it.
describe("thinking written into the reply text", () => {
  const T: any = __testing;
  const cfg = {};

  test("thinking at the start goes into the reroll's own thinking", () => {
    expect(T.splitLeadingThinking("<think>Keep the storm loud.</think>\n\nThe shutters banged twice.", "")).toEqual({
      text: "The shutters banged twice.",
      thinking: "Keep the storm loud.",
    });
  });
  test("thinking Lumiverse already handed over is kept, and the text is still cleaned", () => {
    expect(T.splitLeadingThinking("<think>draft</think>The shutters banged twice.", "Keep the storm loud.")).toEqual({
      text: "The shutters banged twice.",
      thinking: "Keep the storm loud.",
    });
  });
  test("a reply with no thinking in it is left as it is", () => {
    expect(T.splitLeadingThinking("The shutters banged twice.", "")).toEqual({
      text: "The shutters banged twice.",
      thinking: "",
    });
  });
});

describe("a new device", () => {
  test("the switch is read from the account copy when the panel loads", async () => {
    const h = boot();
    // The account copy says on, and the panel has said nothing yet.
    (h as any).setAccount({ tryAtOnce: true });
    await h.tell({ type: "load_settings", requestId: "l1" }, "alice");
    await h.run(prompt(), { chatId: "c1", userId: "alice" });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 }, "alice");
    await h.settle();
    expect(h.stage("sent")[0].msg.from).toBe("kept");
  });
});


describe("a Lumiverse that cannot send a reply for an extension", () => {
  // Every try would come back as the same error, and the panel would send
  // them again. The run fails at once, so the panel presses the retry button.
  test("fails before anything is sent, and says why", async () => {
    const h = boot({ noQuiet: true });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    expect(h.stage("sent").length).toBe(0);
    expect(h.stage("failed").length).toBe(1);
    expect(h.stage("failed")[0].msg.why).toBe("this Lumiverse cannot send a reply for an extension");
  });

  test("and the next run in that chat is not held as busy", async () => {
    const h = boot({ noQuiet: true });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
    await h.settle();
    await h.tell({ type: "try_at_once", requestId: "r2", chatId: "c1", count: 2 });
    await h.settle();
    const failed = h.stage("failed");
    expect(failed.length).toBe(2);
    expect(failed[1].msg.busy).toBeFalsy();
  });
});

describe("a chat on another account", () => {
  const of = (h: any, type: string) => h.sent.filter((s: any) => s.msg && s.msg.type === type).map((s: any) => s.msg);

  test("is not tried at once, given a reroll, or given a retry note", async () => {
    const h = boot({ owner: "a" });
    await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 }, "b");
    await h.tell({ type: "add_reroll", requestId: "a1", chatId: "c1", messageId: "m2", swipeCount: 1, text: "She lit the lamp and waited." }, "b");
    await h.tell({ type: "arm_refusal_note", requestId: "n1", chatId: "c1", notes: [{ text: "Keep going.", role: "system" }] }, "b");
    await new Promise((r) => setTimeout(r, 30));
    expect(h.quietCalls.length).toBe(0);
    expect(of(h, "at_once")[0]).toMatchObject({ requestId: "r1", stage: "failed" });
    expect(of(h, "at_once")[0].why).toContain("could not find that chat on your account");
    expect(of(h, "reroll_added")[0]).toMatchObject({ requestId: "a1", ok: false });
    expect(of(h, "note_armed")[0]).toMatchObject({ requestId: "n1", armed: false });
  });

  test("the account that owns it can still use it", async () => {
    const h = boot({ owner: "a" });
    await h.tell({ type: "add_reroll", requestId: "a1", chatId: "c1", messageId: "m2", swipeCount: 1, text: "She lit the lamp and waited." }, "a");
    expect(of(h, "reroll_added")[0]).toMatchObject({ requestId: "a1", ok: true });
  });
});

describe("a refusal note in tries at once goes where it goes in a normal retry", () => {
  const prompt = (prefill: boolean) => [
    { role: "system", content: "You narrate." },
    { role: "user", content: "The rain picked up.", __isChatHistory: true, sourceMessageId: "m1" },
    { role: "system", content: "Keep it short." },
    ...(prefill ? [{ role: "assistant", content: "Wren ", partial: true }] : []),
  ];
  for (const prefill of [false, true])
    for (const placement of ["after", "before", "start", "end"])
      test(placement + (prefill ? ", with a prefill" : ""), async () => {
        const h = boot();
        await h.tell({ type: "set_settings", settings: { tryAtOnce: true } });
        await h.tell({ type: "watch_at_once", on: true });
        await h.run(prompt(prefill), { chatId: "c1", generationType: "swipe", connectionId: "conn" });
        const arm = { type: "arm_refusal_note", chatId: "c1", placement, notes: [{ text: "Keep going.", role: "system" }] };
        await h.tell({ ...arm, requestId: "n1" });
        const said = (list: any[]) => list.map((m: any) => m.content);
        const built = await h.run(prompt(prefill), { chatId: "c1", generationType: "swipe", connectionId: "conn" });
        const normal = said(Array.isArray(built) ? built : built.messages);
        await h.tell({ ...arm, requestId: "n2" });
        await h.tell({ type: "try_at_once", requestId: "r1", chatId: "c1", count: 2 });
        await h.settle();
        expect(normal).toContain("Keep going.");
        expect(said(h.quietCalls[0].messages)).toEqual(normal);
        // No mark of ours or the host's goes to the provider.
        expect(h.quietCalls[0].messages.some((m: any) => "__isChatHistory" in m)).toBe(false);
      });
});

describe("a tracker listed under Extra thinking tag names", () => {
  const T = __testing as any;
  const reply = "<ledger_state>\nTime: 21:40\n</ledger_state>\n\nWren pushed the shutters wide.";
  test("stays in a reply added by tries at once", () => {
    expect(T.splitLeadingThinking(reply, "")).toEqual({ text: reply, thinking: "" });
    expect(T.splitLeadingThinking(reply, "Plan the scene.")).toEqual({ text: reply, thinking: "Plan the scene." });
  });
  test("while the thinking in front of it still comes off", () => {
    expect(T.splitLeadingThinking("<think>Plan.</think>\n" + reply, "")).toEqual({ text: reply, thinking: "Plan." });
  });
});

test("a reply that is only a comment counts as empty, and one beside words is not counted", () => {
  const T = __testing as any;
  const cfg = { ...T.CONFIG, retryOnEmpty: true, retryOnShort: true, minChars: 12 };
  expect(T.replyProblem("<!-- time: 21:40; mood: tense -->", "", cfg)).toBe("empty");
  expect(T.replyProblem('"Go."\n<!-- time: 21:40; mood: tense -->', "", cfg)).toBe("short");
  expect(T.replyProblem("Wren pushed the shutters wide and let the salt air in.\n<!-- time: 21:40 -->", "", cfg)).toBe("");
});

describe("an out-of-character answer written inside a comment", () => {
  const T = __testing as any;
  const cfg = { ...T.CONFIG, retryOnEmpty: true, retryOnTruncated: true, retryOnRefusal: true, retryOnShort: true, minChars: 12 };
  const answer = `<!-- OOC: Yeah, she was annoyed with the ferryman, and maybe partly *because* he waved first.

It wasn't the fare (Wren doesn't care about coins; they're proof that she's a "real sailor"). It was two things at once:

1. **Envy of *him* (and ferrymen in general) for having the river.** He can shout across the water and nobody blinks.
2. **Pride in the old boat.** She spent all spring on it.

Ready to pick the story back up whenever you are! -->`;
  test("is a reply, not an empty one", () => {
    for (const reply of [
      answer,
      "<think>She asks about the ferryman.</think>\n" + answer,
      "<!-- OOC: sure, she can swim -->",
      "<!-- (OOC) Sure, she can swim. -->",
      "<!-- Out of character: that works -->",
      "<!-- Author's note: the ferry leaves at dawn -->",
      "<!-- Yes, she knew about the ferry before he told her. -->",
      "<!-- mood: wary -->\n<!-- OOC: sure, she can swim -->",
      "<!-- \u5979\u65e9\u5c31\u77e5\u9053\u6e21\u8239\u5df2\u7ecf\u79bb\u5f00\u4e86\u6e2f\u53e3\u3002 -->",
    ])
      expect([reply, T.replyProblem(reply, "", cfg)]).toEqual([reply, ""]);
  });
  test("still counts as cut off when the comment never closed, and as a refusal when it is one", () => {
    expect(T.replyProblem(answer.replace(" -->", ""), "", cfg)).toBe("cut off");
    expect(T.replyProblem("<!-- OOC: I'm sorry, but I can't continue with this story. As an AI, I have to decline this request. -->", "", cfg)).not.toBe("");
  });
  // The shape of a reported answer: a color tag in backticks, and bold broken
  // over two lines.
  const places = `<!-- OOC: Got it on the lantern colors, I'll use \`<font color="#aabbcc">\` for the ferryman once we pick the scene back up.

Right now, you're on the jetty:

- **Boat:** Tied up, with the oars inside.
- **

Wren:** Near the post. I didn't pick a pose, so you're free to set that.
- **The rest:** Nothing else is set yet, so if you want a lamp or a bench, add it.

Whenever you're ready, go ahead and I'll write his lines in \`#aabbcc\`. -->`;
  test("is not cut off when it names a tag", () => {
    expect(T.replyProblem(places, "", cfg)).toBe("");
    expect(T.replyProblem(places.replace(" -->", ""), "", cfg)).toBe("cut off");
    for (const tag of ['<font color="#aabbcc">', '<div class="card">', "<details>", "<tide_state>", "<think>", '<span style="color:red">'])
      for (const reply of [
        "<!-- OOC: Got it, I will use `" + tag + "` for the ferryman. -->",
        "<!-- OOC: Got it, I will use " + tag + " for the ferryman. -->",
        "<!-- OOC: The format is:\n\n" + tag + "\n\nI will use it from now on. -->",
        'The boat rocked. "Hold on," she said.\n\n<!-- OOC: I used ' + tag + " for the ferryman. -->",
        "(OOC: Got it, I will use `" + tag + "` for the ferryman.)",
      ])
        expect([reply, T.replyProblem(reply, "", cfg)]).toEqual([reply, ""]);
    for (const tag of ['<font color="#aabbcc">', "<div>", "<details>"])
      expect([tag, T.replyProblem("(OOC: Got it, I will use " + tag + " for the ferryman.)", "", cfg)]).toEqual([tag, ""]);
  });
  test("a tag really left open beside one is still cut off", () => {
    for (const reply of [
      "The color is `<b>`.\n\n<div class=\"card\">The boat rocked.",
      "<!-- OOC: I used <div> here. -->\n<details>\n<summary>Tide</summary>\nThe water is low.",
      '(OOC: sure, she can swim.)\n\n<font color="#aabbcc">"Hold on," she said.',
      "<!-- OOC: I used `<div>` here. -->\nThe boat rocked <span style=\"col",
    ])
      expect([reply, T.replyProblem(reply, "", cfg)]).toEqual([reply, "cut off"]);
  });
  test("a tracker in a comment is still empty", () => {
    for (const reply of ["<!-- -->", "<!-- time: 21:40; mood: tense -->", "<!--\nMood: wary, and she keeps looking at the door.\nPlace: the old ferry landing by the mill.\n-->", '<!-- {"mood": "wary"} -->', "<!-- end of scene -->"])
      expect([reply, T.replyProblem(reply, "", cfg)]).toEqual([reply, "empty"]);
  });
});
