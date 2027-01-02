"use strict";
// Auto Retry backend: keeps each account's settings, adds the refusal note
// through the interceptor, sends several tries at once, and records how each
// reply ended for a tab that missed it.
// The backend build. An update restarts the backend but not open tabs, so a
// debug report prints both versions.
const VERSION = '5.46.0';
const SETTINGS_FILE = 'settings.json';
// Presets, in account storage beside the settings; the browser copy is only a
// cache.
const PRESETS_FILE = 'presets.json';
// ---- per-user storage ----
// One backend can serve every account, where spindle.storage is one shared
// directory that would pool accounts' data. userStorage always resolves per
// user.
function hasUserStorage() {
    try {
        return !!(spindle.userStorage && typeof spindle.userStorage.read === 'function');
    }
    catch (_) {
        return false;
    }
}
// getJson answers its fallback for any failed read, so check the file exists
// and then read, letting a failed read throw.
async function readAccountJson(file, userId) {
    let raw = null;
    try {
        const canLook = typeof spindle.userStorage.exists === 'function';
        if (canLook && !(await spindle.userStorage.exists(file, userId)))
            return null;
        try {
            raw = await spindle.userStorage.read(file, userId);
        }
        catch (e) {
            // A store with no exists() says a missing file this way.
            if (!canLook && /not found|no such|enoent/i.test(String((e && e.message) || e)))
                return null;
            throw e;
        }
    }
    catch (e) {
        throw new Error((e && e.message) || 'no reason given');
    }
    if (raw == null || raw === '')
        return null;
    try {
        return JSON.parse(raw);
    }
    catch (_) {
        throw new Error(file + ' on the account is not valid JSON');
    }
}
// Only 'main' or 'staging' is returned; a failed or slow lookup gives null and
// no notice.
async function lumiverseBranch() {
    let timer = null;
    try {
        const got = await Promise.race([
            spindle.version.getBranch(),
            new Promise((done) => {
                timer = globalThis.setTimeout(() => done(null), 3000);
            }),
        ]);
        return got === 'main' || got === 'staging' ? got : null;
    }
    catch (_) {
        return null;
    }
    finally {
        globalThis.clearTimeout(timer);
    }
}
// The first read after upgrading copies the old shared-store copy to the user's
// own.
async function readUserJson(file, userId) {
    if (hasUserStorage()) {
        // A failed read throws, so nothing is written over an account copy that was
        // never read.
        let failed = null;
        try {
            const v = await readAccountJson(file, userId);
            if (v != null)
                return v;
        }
        catch (e) {
            failed = e;
        }
        if (failed)
            throw new Error('the account copy of ' + file + ' could not be read: ' + ((failed && failed.message) || 'no reason given'));
        let legacy = null;
        try {
            legacy = JSON.parse(await spindle.storage.read(file));
        }
        catch (_) {
            legacy = null;
        }
        if (legacy != null) {
            // Delete the shared copy only once it is in this account, so a failed
            // move is retried and no other account reads it.
            let moved = false;
            try {
                await spindle.userStorage.setJson(file, legacy, { userId: userId });
                moved = true;
            }
            catch (e) {
                try {
                    spindle.log.warn('auto-retry: could not move ' + file + ' to the account, so it is read from the old store for now: ' + ((e && e.message) || String(e)));
                }
                catch (__) { }
            }
            if (moved) {
                try {
                    await spindle.storage.delete(file);
                }
                catch (e) {
                    try {
                        spindle.log.warn('auto-retry: moved ' + file + ' to the account, but the old shared copy could not be deleted, so delete it from the extension\'s storage folder: ' + ((e && e.message) || String(e)));
                    }
                    catch (__) { }
                }
            }
        }
        return legacy;
    }
    try {
        return JSON.parse(await spindle.storage.read(file));
    }
    catch (_) {
        return null;
    }
}
// When account storage exists, a failed write throws and is never sent to the
// shared store, which other accounts can read.
async function writeUserJson(file, value, userId) {
    if (hasUserStorage()) {
        await spindle.userStorage.setJson(file, value, { userId: userId });
        return;
    }
    await spindle.storage.write(file, JSON.stringify(value));
}
// Writes for one account run in order, so an older save cannot finish last and
// win. Settings and presets each have their own queue.
const settingsWrites = new Map();
const presetWrites = new Map();
const stateWrites = new Map();
// The chats switched off, and the notices the reader has already read.
const STATE_FILE = 'state.json';
function inTurn(queue, userId, job) {
    const k = String(userId == null ? '' : userId);
    const before = queue.get(k) || Promise.resolve();
    const next = before.then(job, job);
    const held = next.catch(() => { });
    queue.set(k, held);
    held.then(() => {
        if (queue.get(k) === held)
            queue.delete(k);
    });
    return next;
}
// ---- the replies a retry replaced ----
// The last reply a retry replaced in each chat, per account. In memory only,
// unless Keep it through an update writes it to storage.
const REPLACED_FILE = 'replaced.json';
const REPLACED_PER_USER = 8;
const REPLACED_TEXT_MAX = 200000;
const replacedKept = new Map();
const replacedRead = new Set();
// Accounts already warned that the saved copy could not be read, so an outage
// gives one notification.
const replacedReadSaid = new Set();
const replacedSavedWas = new Map();
const replacedWrites = new Map();
const userKey = (userId) => String(userId == null ? '' : userId);
// A hash of the account id, so the panel can tell accounts sharing a browser
// apart without storing the id there. Empty with no account.
function whoMark(userId) {
    const k = userKey(userId);
    if (!k)
        return '';
    let h = 0x811c9dc5;
    for (let i = 0; i < k.length; i++) {
        h ^= k.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(36);
}
function replacedFor(userId) {
    const k = userKey(userId);
    let list = replacedKept.get(k);
    if (!list) {
        list = [];
        replacedKept.set(k, list);
    }
    return list;
}
function cleanReplaced(r) {
    if (!r || typeof r !== 'object')
        return null;
    const text = String(r.text == null ? '' : r.text).slice(-REPLACED_TEXT_MAX);
    if (!text.trim())
        return null;
    const at = Number(r.at);
    return {
        chatId: String(r.chatId == null ? '' : r.chatId),
        text: text,
        reason: String(r.reason == null ? '' : r.reason),
        at: isFinite(at) && at > 0 ? at : Date.now(),
    };
}
// Writes this account's list, or an empty one when saving is off. The saved
// copy is read first so it is not overwritten; with saving off it is emptied
// only when the switch was just turned off (changed), since a browser with an
// older copy may still hold it off. True once what is held is where it belongs.
// saveId is returned with a failure so the panel stops resending.
async function saveReplaced(userId, on, changed = false, saveId) {
    if (!on && !changed)
        return true;
    const k = userKey(userId);
    const was = replacedSavedWas.get(k);
    replacedSavedWas.set(k, on);
    if (!on && was === false)
        return true;
    // Never write over a saved copy that could not be read.
    if (on && !(await readReplaced(userId)))
        return false;
    if (!on)
        replacedRead.add(k);
    const value = on ? replacedFor(userId).slice() : [];
    let kept = false;
    await inTurn(replacedWrites, userId, async () => {
        try {
            await writeUserJson(REPLACED_FILE, value, userId);
            kept = true;
        }
        catch (e) {
            try {
                spindle.log.warn('auto-retry: could not save the replaced replies to the account');
            }
            catch (__) { }
            replyTo(userId, { type: 'account_save_failed', what: 'replaced', saveId: typeof saveId === 'string' ? saveId : undefined, why: failWhy(e) });
        }
    });
    return kept;
}
// The saved copy is read once per account after a start, and memory is newer
// and wins. A failed read is retried, returning false until one works.
// replacedGone holds the chats cleared, and when all were cleared, so a later
// read does not bring them back.
const replacedGone = new Map();
function goneOf(userId) {
    const k = userKey(userId);
    let g = replacedGone.get(k);
    if (!g) {
        g = { chats: new Set(), allAt: 0 };
        replacedGone.set(k, g);
    }
    return g;
}
async function readReplaced(userId) {
    const k = userKey(userId);
    if (replacedRead.has(k))
        return true;
    let got = null;
    try {
        got = await readUserJson(REPLACED_FILE, userId);
    }
    catch (e) {
        const why = 'the replies a retry replaced could not be read from your account, so nothing was saved over them. They are read again next time: ' + ((e && e.message) || 'no reason given');
        try {
            spindle.log.warn('auto-retry: ' + why);
        }
        catch (__) { }
        if (!replacedReadSaid.has(k)) {
            replacedReadSaid.add(k);
            notify('warning', why.charAt(0).toUpperCase() + why.slice(1) + '.', userId);
        }
        return false;
    }
    replacedReadSaid.delete(k);
    if (replacedRead.has(k))
        return true;
    replacedRead.add(k);
    if (!Array.isArray(got))
        return true;
    // Replies in the file mean the account keeps them, so one dropped here comes
    // out of the file too.
    if (got.length && !replacedSavedWas.has(k))
        replacedSavedWas.set(k, true);
    const list = replacedFor(userId);
    const gone = goneOf(userId);
    let skipped = false;
    for (const raw of got.slice(0, REPLACED_PER_USER)) {
        const r = cleanReplaced(raw);
        if (!r)
            continue;
        if (gone.chats.has(r.chatId) || r.at <= gone.allAt) {
            skipped = true;
            continue;
        }
        if (!list.some((x) => x.chatId === r.chatId))
            list.push(r);
    }
    list.sort((a, b) => a.at - b.at);
    while (list.length > REPLACED_PER_USER)
        list.shift();
    // Removes replies cleared before this read from the saved copy too.
    if (skipped && replacedSavedWas.get(k) === true)
        saveReplaced(userId, true);
    return true;
}
// Drops a deleted chat's replaced reply. The saved copy is read first so a
// restart cannot bring it back, and rewritten only if the account keeps one.
async function forgetChat(chatId, userId) {
    if (!(await readReplaced(userId)))
        return;
    const list = replacedFor(userId);
    const left = list.filter((x) => x.chatId !== chatId);
    if (left.length === list.length)
        return;
    replacedKept.set(userKey(userId), left);
    if (replacedSavedWas.get(userKey(userId)) === true)
        await saveReplaced(userId, true);
}
// ---- thinking markers saved on a connection ----
// Thinking start and end saved on a connection's Reasoning settings, sent to
// the panel to strip. Read at most once a minute per account. Extensions cannot
// read the global Reasoning settings.
const MARKS_FRESH_MS = 60000;
const marksBy = new Map();
function marksFrom(list) {
    const out = [];
    if (!Array.isArray(list))
        return out;
    for (const c of list) {
        const set = c && c.reasoning_bindings && c.reasoning_bindings.settings;
        if (!set)
            continue;
        // Lumiverse trims line breaks off each marker. One under 3 characters could
        // be ordinary punctuation, so it is skipped.
        const open = String(set.prefix == null ? '' : set.prefix).replace(/^\n+|\n+$/g, '');
        const close = String(set.suffix == null ? '' : set.suffix).replace(/^\n+|\n+$/g, '');
        if (open.trim().length < 3 || close.trim().length < 3 || open.length > 80 || close.length > 80)
            continue;
        if (out.some((p) => p.open === open && p.close === close))
            continue;
        out.push({ open: open, close: close });
    }
    return out;
}
// ---- Fit the wait to the model ----
// The panel needs the reply's connection address and thinking level (see
// fitWait). The interceptor names it; without that, it is the one last named in
// this chat, then the chat's own, then the default. The list is read at most
// once a minute per account and shared with the thinking markers.
const connsBy = new Map();
async function connectionList(userId) {
    const k = userKey(userId);
    const had = connsBy.get(k);
    if (had && Date.now() - had.at < MARKS_FRESH_MS)
        return had.list;
    let list = had ? had.list : [];
    try {
        if (spindle.connections && typeof spindle.connections.list === 'function') {
            const got = await spindle.connections.list(userId);
            if (Array.isArray(got))
                list = got;
        }
    }
    catch (_) { /* no generation permission: the waits are used as they are */ }
    connsBy.set(k, { at: Date.now(), list: list });
    return list;
}
// The connection last named for each chat, by account. Bounded, oldest first.
const connByChat = new Map();
const CONN_BY_CHAT_MAX = 50;
const chatConnKey = (userId, chatId) => userKey(userId) + '\n' + chatId;
// The thinking level is the connection's only when it sends a reasoning setting
// (apiReasoning), else none.
function fitInfo(c) {
    const r = c && c.reasoning_bindings && c.reasoning_bindings.settings;
    return {
        url: String(c.api_url == null ? '' : c.api_url),
        effort: r && r.apiReasoning ? String(r.reasoningEffort || '') : '',
    };
}
async function waitFitFor(userId, chatId, connectionId) {
    const list = await connectionList(userId);
    const byId = (id) => (id ? list.find((c) => c && String(c.id) === id) : undefined);
    let c = byId(connectionId);
    if (!c && chatId)
        c = byId(connByChat.get(chatConnKey(userId, chatId)) || '');
    if (!c && chatId) {
        const read = await chatMeta(chatId, userId);
        const pinned = read.meta && typeof read.meta.connection_profile_id === 'string' ? read.meta.connection_profile_id.trim() : '';
        c = byId(pinned);
    }
    if (!c)
        c = list.find((x) => x && x.is_default);
    return c ? fitInfo(c) : null;
}
// The chat's model for counting tokens, since Lumiverse counts with the default
// connection's when none is named. Empty when unknown.
async function chatModel(userId, chatId) {
    if (!chatId)
        return '';
    const read = await chatMeta(chatId, userId);
    const meta = read.meta || {};
    const bound = typeof meta.connection_profile_id === 'string' ? meta.connection_profile_id.trim() : '';
    const connectionId = connByChat.get(chatConnKey(userId, chatId)) || bound;
    if (!connectionId)
        return '';
    if (connectionId === bound && typeof meta.connection_model === 'string' && meta.connection_model.trim())
        return meta.connection_model.trim();
    const c = (await connectionList(userId)).find((x) => x && String(x.id) === connectionId);
    return c && typeof c.model === 'string' ? c.model.trim() : '';
}
// Called from the interceptor, so it must not hold the reply up. Sent only to a
// named account.
function nameConnection(userId, chatId, connectionId) {
    if (!userId || !chatId || !connectionId)
        return;
    const k = chatConnKey(userId, chatId);
    connByChat.delete(k);
    connByChat.set(k, connectionId);
    while (connByChat.size > CONN_BY_CHAT_MAX)
        connByChat.delete(connByChat.keys().next().value);
    waitFitFor(userId, chatId, connectionId)
        .then((fit) => {
        if (fit)
            replyTo(userId, { type: 'wait_fit', chatId: chatId, from: 'interceptor', fit: fit });
    })
        .catch(() => { });
}
// The panel resends a change until this arrives: Lumiverse silently drops
// messages while the backend restarts or the page is disconnected.
function savedTo(userId, what, saveId) {
    if (typeof saveId !== 'string' || !saveId)
        return;
    replyTo(userId, { type: 'account_saved', what: what, saveId: saveId });
}
// Replying without a userId broadcasts to every user on an operator install, so
// replies carry the sender's id. A tab id limits it to that tab where Lumiverse
// knows the argument.
function failWhy(e) {
    return String((e && e.message) || e || '');
}
function replyTo(userId, msg, tab) {
    try {
        if (tab)
            spindle.sendToFrontend(msg, userId, { frontendSessionId: tab });
        else
            spindle.sendToFrontend(msg, userId);
    }
    catch (_) { }
}
// One per chat, so one account's note cannot replace another's.
const refusalNotes = new Map();
// Milliseconds: covers slow prompt assembly, while a note whose click died
// still expires.
const NOTE_MAX_AGE_MS = 45000;
const NOTE_ROLES = ['system', 'user', 'assistant'];
// Generation types a retry may produce, used only by the strict check; names
// vary between builds.
const RETRY_TYPES = ['regenerate', 'regeneration', 'swipe', 'reroll', 'retry'];
// Matches the panel's cap, against a hand-edited payload.
const MAX_NOTES = 10;
// ---- the prompt viewer ----
// Only the interceptor sees the whole prompt as sent. It is captured only while
// an account has the Prompt view open, since it is large and private chat text;
// a live request, not a saved setting. A set, so one account watching does not
// capture another's.
const promptWatchers = new Set();
// A snapshot's time is its id for matching the token count, so it is kept
// strictly rising.
let lastSnapshotAt = 0;
const watcherKey = (userId) => String(userId == null ? '' : userId);
// Which watcher a snapshot belongs to, or null. Not every build gives the
// interceptor a userId; with an unnamed user and one watcher it is theirs, with
// two or more it is dropped so no prompt reaches the wrong account.
function promptWatcherFor(userId) {
    const k = watcherKey(userId);
    if (promptWatchers.has(k))
        return k;
    if (promptWatchers.size !== 1)
        return null;
    const only = promptWatchers.values().next().value;
    return k === '' || only === '' ? only : null;
}
// The whole prompt is sent, since truncating would misstate message lengths.
// Sent only while the Prompt tab is open.
// The host's tokenizer, with no permission needed. Null where it does not
// resolve, and the panel shows an estimate.
async function countTokens(text, context, userId) {
    try {
        if (!text || !spindle.tokens || typeof spindle.tokens.countText !== 'function')
            return null;
        const model = context && (context.model || context.modelId);
        const res = await spindle.tokens.countText(text, { model: model, userId: userId });
        // approximate means Lumiverse fell back to characters over four, which is
        // the panel's own guess, so give no count.
        if (res && res.approximate)
            return null;
        const n = res && Number(res.total_tokens);
        return Number.isFinite(n) && n > 0 ? n : null;
    }
    catch (_) {
        return null;
    }
}
function snapshotPrompt(messages, context, userId, noteAt) {
    const watcher = promptWatcherFor(userId);
    if (watcher == null) {
        // A prompt could not be matched to a watcher, so every panel is told. Only
        // counts, never names, and not when the prompt names an account with no
        // watcher of its own.
        if (promptWatchers.size && watcherKey(userId) === '') {
            try {
                replyTo(undefined, {
                    type: 'prompt_unclaimed',
                    watchers: promptWatchers.size,
                    named: watcherKey(userId) !== '',
                });
            }
            catch (_) { }
            try {
                spindle.log.warn('auto-retry: read a prompt and could not match it to the tab waiting for one. ' +
                    'Watching: ' + promptWatchers.size + '. The generation ' +
                    (watcherKey(userId) !== '' ? 'named an account' : 'named no account') + '.');
            }
            catch (_) { }
        }
        return;
    }
    if (!Array.isArray(messages))
        return;
    // An empty key is a host that names no users, where broadcasting reaches the
    // one person.
    const to = watcher === '' ? undefined : watcher;
    try {
        const out = [];
        for (let i = 0; i < messages.length; i++) {
            const m = messages[i];
            if (!m)
                continue;
            // Marks the extension's own notes so the panel can show where they
            // landed.
            const isNote = !!noteAt && i >= noteAt.from && i < noteAt.from + noteAt.count;
            out.push({
                role: String(m.role == null ? '' : m.role),
                content: String(m.content == null ? '' : m.content),
                // __isChatHistory marks messages from stored chat turns.
                history: !!m.__isChatHistory,
                note: isNote,
                noteIndex: isNote ? i - noteAt.from + 1 : 0,
            });
        }
        const at = Math.max(Date.now(), lastSnapshotAt + 1);
        lastSnapshotAt = at;
        // Includes the chat id, since every tab of an account receives every
        // prompt.
        replyTo(to, {
            type: 'prompt_snapshot',
            at: at,
            chatId: context && context.chatId ? String(context.chatId) : '',
            messages: out,
            total: messages.length,
            notes: noteAt ? noteAt.count : 0,
        });
        // A second message, so a slow tokenizer never delays the view.
        countTokens(messages.map((m) => String((m && m.content) || '')).join('\n'), context, to)
            .then((tokens) => {
            if (tokens == null)
                return;
            replyTo(to, { type: 'prompt_tokens', at: at, tokens: tokens });
        })
            .catch(() => { });
    }
    catch (_) { /* a viewer must never cost anyone their generation */ }
}
const endings = new Map();
const ENDINGS_MAX = 60;
function noteEnding(p, userId, how) {
    try {
        const id = p && p.generationId != null ? String(p.generationId) : '';
        if (!id)
            return;
        wordsDone(id);
        endings.delete(id);
        endings.set(id, {
            who: watcherKey(userId),
            how: how,
            error: how === 'ended' && p.error ? sayError(p.error) : '',
            hasText: typeof p.content === 'string' && p.content.trim().length > 0,
            at: Date.now(),
        });
        while (endings.size > ENDINGS_MAX)
            endings.delete(endings.keys().next().value);
    }
    catch (_) { /* a note of an ending must never cost anyone their reply */ }
}
// ---- is a reply still being written ----
// Lumiverse sends a reply's words only to a page in front, so a page that was
// not asks here before it calls the reply stuck. Listened to only while asked
// about, since a reply sends up to 25 of these a second.
const wordWatch = new Map();
const WORD_WATCH_MAX = 20;
let wordsOff = null;
function quietFor(generationId) {
    if (!generationId)
        return undefined;
    const now = Date.now();
    if (!wordsOff)
        try {
            wordsOff = spindle.on('STREAM_TOKEN_RECEIVED', (p) => {
                const w = p && p.generationId != null ? wordWatch.get(String(p.generationId)) : undefined;
                if (w)
                    w.last = Date.now();
            });
            if (typeof wordsOff !== 'function')
                wordsOff = () => { };
        }
        catch (_) {
            return undefined;
        }
    const w = wordWatch.get(generationId) || { last: now };
    wordWatch.set(generationId, w);
    while (wordWatch.size > WORD_WATCH_MAX)
        wordWatch.delete(wordWatch.keys().next().value);
    return now - w.last;
}
function wordsDone(generationId) {
    if (!wordWatch.delete(generationId) || wordWatch.size || !wordsOff)
        return;
    try {
        wordsOff();
    }
    catch (_) { }
    wordsOff = null;
}
// Another account's ending is not handed over. Where either side names no
// account, the reply id is enough.
function endingFor(generationId, userId) {
    const e = endings.get(generationId);
    const who = watcherKey(userId);
    if (!e || (e.who !== who && e.who !== '' && who !== ''))
        return { known: false, how: '', error: '', hasText: false };
    return { known: true, how: e.how, error: e.error, hasText: e.hasText };
}
try {
    spindle.on('GENERATION_ENDED', (p, userId) => noteEnding(p, userId, 'ended'));
    spindle.on('GENERATION_STOPPED', (p, userId) => noteEnding(p, userId, 'stopped'));
    spindle.on('CHAT_DELETED', (p, userId) => {
        try {
            const chatId = p && (p.id != null ? String(p.id) : p.chatId != null ? String(p.chatId) : '');
            if (chatId)
                forgetChat(chatId, userId).catch(() => { });
        }
        catch (_) { }
    });
}
catch (_) {
}
// ---- several tries at once ----
// Lumiverse runs one reply per chat at a time, so the tries go through
// generate.quiet with the prompt the interceptor saw, or one from
// generate.dryRun. A kept prompt is used only for the message it answers, since
// a turn that fails while the prompt is built never reaches the interceptor.
const atOnceUsers = new Set();
const keptPrompts = new Map();
// The oldest goes first.
const KEPT_MAX = 12;
// Older than this and the chat may have moved on, so the prompt is rebuilt.
const KEPT_MAX_AGE_MS = 30 * 60 * 1000;
// Matches the panel's maximum, against a hand-edited request.
const MAX_AT_ONCE = 5;
// Calls in flight by request, with who started each, so one account cannot stop
// another's.
const atOnceRuns = new Map();
// Requests stopped while the prompt was still being built, so their calls never
// go out.
const stoppedEarly = new Map();
const STOPPED_EARLY_MAX = 50;
// One run per chat at a time, by account and chat, so two tabs do not both pay
// for tries. An old hold gives way.
const atOnceHolds = new Map();
const AT_ONCE_HOLD_MS = 10 * 60 * 1000;
// Asks the panels whether the tab that sent these tries is still open.
const HOLDER_ANSWER_MS = 2000;
const holderAsks = new Map();
function holderAnswers(requestId, userId) {
    return new Promise((resolve) => {
        const key = keptKey(watcherKey(userId), requestId);
        const done = (here) => {
            clearTimeout(timer);
            const left = (holderAsks.get(key) || []).filter((x) => x !== done);
            if (left.length)
                holderAsks.set(key, left);
            else
                holderAsks.delete(key);
            resolve(here);
        };
        const timer = setTimeout(() => done(false), HOLDER_ANSWER_MS);
        holderAsks.set(key, (holderAsks.get(key) || []).concat([done]));
        replyTo(userId, { type: 'at_once_holder', requestId: requestId });
    });
}
const keptKey = (who, chatId) => who + '\n' + chatId;
const ownDry = new Map();
// Matched like the prompt viewer, since not every build gives the interceptor a
// userId.
function atOnceUserFor(userId) {
    const k = watcherKey(userId);
    if (atOnceUsers.has(k))
        return k;
    if (atOnceUsers.size !== 1)
        return null;
    const only = atOnceUsers.values().next().value;
    return k === '' || only === '' ? only : null;
}
function setAtOnce(userId, on) {
    const k = watcherKey(userId);
    if (on) {
        atOnceUsers.add(k);
        return;
    }
    atOnceUsers.delete(k);
    for (const key of Array.from(keptPrompts.keys()))
        if (key.indexOf(k + '\n') === 0)
            keptPrompts.delete(key);
}
// Only what a model reads, and the mark placeNotes looks for, which comes off
// before sending. An assistant prefill keeps its
// partial mark and thinking prefill, so the provider treats it as the start of
// the reply.
function plainMessages(messages) {
    const out = [];
    for (const m of messages) {
        if (!m)
            continue;
        const one = { role: String(m.role == null ? 'user' : m.role), content: m.content == null ? '' : m.content };
        if (m.__isChatHistory)
            one.__isChatHistory = true;
        if (typeof m.name === 'string' && m.name)
            one.name = m.name;
        if (m.partial === true)
            one.partial = true;
        if (typeof m.reasoning_content === 'string' && m.reasoning_content)
            one.reasoning_content = m.reasoning_content;
        out.push(one);
    }
    return out;
}
// Lumiverse saves a prefill at the start of the reply, so a quiet call's reply
// gets it put back.
function prefillOf(messages) {
    const end = messages.length ? messages[messages.length - 1] : null;
    if (!end || end.role !== 'assistant' || end.partial !== true)
        return { text: '', thinking: '' };
    return {
        text: typeof end.content === 'string' ? end.content : '',
        thinking: typeof end.reasoning_content === 'string' ? end.reasoning_content : '',
    };
}
function keepPrompt(messages, context, userId) {
    try {
        if (!atOnceUsers.size || !Array.isArray(messages))
            return;
        const who = atOnceUserFor(userId);
        const chatId = context && context.chatId ? String(context.chatId) : '';
        if (who == null || !chatId)
            return;
        const type = String((context && context.generationType) || '').toLowerCase();
        // An impersonate or continue prompt is not a new reply's, so the kept one
        // is dropped.
        if (type === 'impersonate' || type === 'continue') {
            keptPrompts.delete(keptKey(who, chatId));
            return;
        }
        let answers = '';
        for (const m of messages)
            if (m && m.__isChatHistory && m.sourceMessageId != null)
                answers = String(m.sourceMessageId);
        const key = keptKey(who, chatId);
        keptPrompts.delete(key);
        const connectionId = context && context.connectionId ? String(context.connectionId) : '';
        keptPrompts.set(key, { messages: plainMessages(messages), at: Date.now(), answers: answers, connectionId: connectionId });
        while (keptPrompts.size > KEPT_MAX)
            keptPrompts.delete(keptPrompts.keys().next().value);
    }
    catch (_) { /* keeping a copy must never cost anyone their generation */ }
}
// A Personal install refuses every other account with one of these messages.
// Auto Refine and Auto Foley match the same.
const PERSONAL_INSTALL = /user-scoped|cannot access this user context|Extension owner is not set/i;
const PERSONAL_WORDS = 'Auto Retry is installed as Personal, so Lumiverse lets only the account that installed it use it. Ask whoever runs Lumiverse to install it as Operator, under Extensions, so every account can use it';
// A host error can be a string, an Error, or an object with the message deeper
// in.
function sayError(e) {
    if (!e)
        return 'no reason was given';
    const m = typeof e === 'string' ? e : e.message || (e.error && (e.error.message || e.error)) || '';
    if (m && PERSONAL_INSTALL.test(String(m)))
        return PERSONAL_WORDS;
    return m ? String(m) : 'no reason was given';
}
async function whereToAdd(chatId) {
    if (!spindle.chat || typeof spindle.chat.getMessages !== 'function')
        return { why: 'this version of Lumiverse does not let an extension add to a chat' };
    let list;
    try {
        list = await spindle.chat.getMessages(chatId);
    }
    catch (e) {
        return { why: 'Auto Retry could not read the chat. Check that the chat_mutation permission is granted (' + sayError(e) + ')' };
    }
    const last = Array.isArray(list) && list.length ? list[list.length - 1] : null;
    const role = last && last.id ? String(last.role || '') : '';
    if (!role)
        return { why: 'there is nothing in the chat yet' };
    if (role === 'user')
        return { kind: 'reply', id: String(last.id), answers: String(last.id) };
    if (role !== 'assistant')
        return { why: 'the last message in the chat is not a reply or a message of yours' };
    const swipes = Array.isArray(last.swipes) && last.swipes.length
        ? last.swipes.map((x) => String(x == null ? '' : x))
        : [String(last.content == null ? '' : last.content)];
    const before = list.length > 1 ? list[list.length - 2] : null;
    const answers = before && before.id ? String(before.id) : '';
    const text = String(last.content == null ? '' : last.content);
    return { kind: 'reroll', id: String(last.id), swipes, answers, text };
}
// Needs the chats permission. why says why the settings could not be read.
async function chatMeta(chatId, userId) {
    if (!spindle.chats || typeof spindle.chats.get !== 'function')
        return { meta: null, why: 'this Lumiverse cannot say whether this is a group chat' };
    try {
        const chat = await spindle.chats.get(chatId, userId);
        return { meta: chat && chat.metadata && typeof chat.metadata === 'object' ? chat.metadata : {}, why: '' };
    }
    catch (e) {
        return { meta: null, why: 'Auto Retry could not read the chat to see whether it is a group chat (' + sayError(e) + ')' };
    }
}
// An added reply carries no character, so it cannot be used in a group chat
// (metadata.group). An unreadable chat is treated as one.
function groupChatWhy(read) {
    if (read.why)
        return read.why;
    if (read.meta && read.meta.group === true)
        return 'this is a group chat, and a reply added by an extension cannot say which character wrote it';
    return '';
}
async function tryAtOnce(payload, userId) {
    const requestId = String(payload.requestId || '');
    const chatId = payload.chatId ? String(payload.chatId) : '';
    const count = Math.max(1, Math.min(MAX_AT_ONCE, Math.round(Number(payload.count)) || 1));
    const say = (m) => replyTo(userId, Object.assign({ type: 'at_once', requestId: requestId }, m));
    if (!requestId)
        return;
    if (!chatId)
        return say({ stage: 'failed', why: 'Lumiverse did not say which chat this is' });
    const who = watcherKey(userId);
    const holdKey = keptKey(who, chatId);
    const held = atOnceHolds.get(holdKey);
    if (held && held.requestId !== requestId && Date.now() - held.at < AT_ONCE_HOLD_MS) {
        const busy = { stage: 'failed', busy: true, why: 'another tab has already sent tries at once for this chat' };
        if (await holderAnswers(held.requestId, userId))
            return say(busy);
        // Its tab was closed or reloaded, so its tries stop and these go out.
        const now = atOnceHolds.get(holdKey);
        if (now && now.requestId !== held.requestId)
            return say(busy);
        if (now) {
            stopAtOnce(held.requestId, userId);
            replyTo(userId, Object.assign({ type: 'at_once', requestId: held.requestId }, busy));
        }
    }
    atOnceHolds.set(holdKey, { requestId: requestId, at: Date.now() });
    const release = () => {
        const now = atOnceHolds.get(holdKey);
        if (now && now.requestId === requestId)
            atOnceHolds.delete(holdKey);
    };
    const fail = (why) => {
        release();
        return say({ stage: 'failed', why: why });
    };
    // Fail now, so the panel presses the retry button instead of resending.
    if (!spindle.generate || typeof spindle.generate.quiet !== 'function')
        return fail('this Lumiverse cannot send a reply for an extension');
    const target = await whereToAdd(chatId);
    if ('why' in target)
        return fail(target.why);
    const read = await chatMeta(chatId, userId);
    if (target.kind === 'reply') {
        const why = groupChatWhy(read);
        if (why)
            return fail(why);
    }
    // A quiet call naming no connection uses the default, so name the one
    // Lumiverse picked for the prompt or the chat's own.
    const meta = read.meta || {};
    const bound = typeof meta.connection_profile_id === 'string' ? meta.connection_profile_id.trim() : '';
    let connectionId = '';
    let parameters = null;
    const kept = keptPrompts.get(keptKey(atOnceUserFor(userId) || who, chatId));
    const keptFits = !!kept && Date.now() - kept.at < KEPT_MAX_AGE_MS && (!kept.answers || kept.answers === target.answers);
    let messages = kept && keptFits ? kept.messages : null;
    let from = 'kept';
    if (messages && kept)
        connectionId = kept.connectionId;
    if (!messages) {
        from = 'built';
        if (!spindle.generate || typeof spindle.generate.dryRun !== 'function')
            return fail('this Lumiverse cannot build a prompt for an extension');
        // Lumiverse builds an extension's prompt as the chat's own card, wrong for
        // group chats; a kept prompt is the reply's own. An unreadable chat is
        // treated as a group chat.
        if (read.why)
            return fail(read.why);
        if (read.meta && read.meta.group === true)
            return fail('this is a group chat, and Lumiverse builds a prompt for an extension as the chat\'s first character, so the tries could be written as the wrong one');
        try {
            const generationType = target.kind === 'reroll' ? 'swipe' : 'normal';
            const own = { leave: target.kind === 'reroll' ? target.id : '', messages: null, connectionId: '', type: generationType };
            ownDry.set(chatId, own);
            let dry;
            try {
                dry = await spindle.generate.dryRun({ chatId: chatId, generationType: generationType }, userId);
            }
            finally {
                if (ownDry.get(chatId) === own)
                    ownDry.delete(chatId);
            }
            if (own.messages)
                messages = plainMessages(own.messages);
            else {
                // Without the interceptor permission the replaced reply was not
                // removed, so it comes off the end here.
                messages = dry && Array.isArray(dry.messages) ? plainMessages(dry.messages) : null;
                if (target.kind === 'reroll' && messages && messages.length) {
                    const end = messages[messages.length - 1];
                    if (end.role === 'assistant' && String(end.content).trim() === target.text.trim())
                        messages = messages.slice(0, -1);
                }
            }
            connectionId = own.connectionId;
            // The model and samplers only go with the connection they belong to.
            if (connectionId && dry && dry.parameters && typeof dry.parameters === 'object') {
                parameters = Object.assign({}, dry.parameters);
                if (typeof dry.model === 'string' && dry.model)
                    parameters.model = dry.model;
            }
        }
        catch (e) {
            return fail('Lumiverse could not build the prompt (' + sayError(e) + ')');
        }
    }
    if (!messages || !messages.length)
        return fail('there was no prompt to send');
    if (!connectionId)
        connectionId = bound;
    // A chat can set its own model on its connection.
    if (!parameters && connectionId && connectionId === bound && typeof meta.connection_model === 'string' && meta.connection_model.trim())
        parameters = { model: meta.connection_model.trim() };
    // Checked before the note is taken: the panel stops slow tries and arms the
    // note again for a button retry.
    if (stoppedEarly.get(requestId) === who) {
        stoppedEarly.delete(requestId);
        return fail('you stopped it');
    }
    // The note is placed and used up as the interceptor does it.
    let notes = 0;
    const armed = refusalNotes.get(chatId);
    if (armed) {
        refusalNotes.delete(chatId);
        if (Date.now() - armed.at <= NOTE_MAX_AGE_MS) {
            const built = armed.notes.map((n) => ({ role: n.role, content: n.text }));
            messages = placeNotes(messages, built, armed.placement).list;
            notes = built.length;
        }
        else {
            replyTo(userId, { type: 'note_skipped', reason: 'it was set up too long ago, so it was not sent with this retry' });
        }
    }
    messages = messages.map((m) => {
        const one = Object.assign({}, m);
        delete one.__isChatHistory;
        return one;
    });
    const Ctl = globalThis.AbortController;
    const controller = typeof Ctl === 'function' ? new Ctl() : null;
    atOnceRuns.set(requestId, { controller: controller, who: who, release: release });
    const prefill = prefillOf(messages);
    const swipeCount = target.kind === 'reroll' ? target.swipes.length : 0;
    const said = !connectionId
        ? 'your default one, since Auto Retry could not tell which one the chat uses'
        : connectionId === bound
            ? "the one the chat is set to"
            : 'the one the chat\'s replies use';
    const connection = said + (parameters && Object.keys(parameters).some((k) => k !== 'model') ? ', with its samplers' : '');
    // Every tab hears this; the chat id lets another tab in that chat see the
    // retry.
    say({ stage: 'sent', chatId: chatId, count: count, from: from, notes: notes, kind: target.kind, messageId: target.id, swipeCount: swipeCount, connection: connection });
    let left = count;
    for (let i = 0; i < count; i++) {
        const req = { messages: messages };
        if (connectionId)
            req.connection_id = connectionId;
        if (parameters)
            req.parameters = parameters;
        if (userId)
            req.userId = userId;
        if (controller)
            req.signal = controller.signal;
        let call;
        // For the panel to tell how fast the reply came.
        const sentAt = Date.now();
        try {
            call = Promise.resolve(spindle.generate.quiet(req));
        }
        catch (e) {
            call = Promise.reject(e);
        }
        call
            .then((res) => {
            const thought = res && typeof res.reasoning === 'string' ? res.reasoning : '';
            say({
                stage: 'reply',
                index: i,
                content: prefill.text + String((res && res.content) || ''),
                reasoning: prefill.thinking + thought,
                ms: Date.now() - sentAt,
            });
        })
            .catch((e) => {
            const stopped = !!(e && e.name === 'AbortError');
            say({ stage: 'reply', index: i, stopped: stopped, error: stopped ? 'stopped' : sayError(e) });
        })
            .then(() => {
            left -= 1;
            if (left > 0)
                return;
            atOnceRuns.delete(requestId);
            release();
            say({ stage: 'done' });
        });
    }
}
function stopAtOnce(requestId, userId) {
    const run = atOnceRuns.get(requestId);
    if (!run) {
        if (!requestId)
            return;
        stoppedEarly.set(requestId, watcherKey(userId));
        while (stoppedEarly.size > STOPPED_EARLY_MAX)
            stoppedEarly.delete(stoppedEarly.keys().next().value);
        return;
    }
    if (run.who !== watcherKey(userId))
        return;
    atOnceRuns.delete(requestId);
    run.release();
    try {
        if (run.controller)
            run.controller.abort();
    }
    catch (_) { }
}
// Adds the passing reply as a new reroll, or after your message as a new reply.
// The chat is read again first, so it cannot land on the wrong message.
// messageId is returned so Auto Refine and Auto Foley can be told.
async function addReroll(payload) {
    const chatId = payload.chatId ? String(payload.chatId) : '';
    const text = String(payload.text == null ? '' : payload.text);
    if (!chatId || !text.trim())
        return { ok: false, why: 'there was nothing to add' };
    const target = await whereToAdd(chatId);
    if ('why' in target)
        return { ok: false, why: target.why };
    const asked = payload.kind === 'reply' ? 'reply' : 'reroll';
    if (target.kind !== asked || target.id !== String(payload.messageId || ''))
        return { ok: false, changed: true, why: 'the chat changed before the tries came back' };
    let messageId = target.id;
    let swipe = 0;
    if (target.kind === 'reroll') {
        if (target.swipes.length !== Number(payload.swipeCount))
            return { ok: false, changed: true, why: 'the reply changed before the tries came back' };
        try {
            await spindle.chat.updateMessage(chatId, target.id, {
                swipes: target.swipes.concat([text]),
                swipe_id: target.swipes.length,
            });
        }
        catch (e) {
            return { ok: false, why: 'Lumiverse would not add the reroll (' + sayError(e) + ')' };
        }
        swipe = target.swipes.length;
    }
    else {
        if (typeof spindle.chat.appendMessage !== 'function')
            return { ok: false, why: 'this version of Lumiverse does not let an extension add to a chat' };
        try {
            const made = await spindle.chat.appendMessage(chatId, { role: 'assistant', content: text });
            messageId = made && made.id ? String(made.id) : '';
        }
        catch (e) {
            return { ok: false, why: 'Lumiverse refused to add the new reply (' + sayError(e) + ')' };
        }
    }
    const reasoning = String(payload.reasoning == null ? '' : payload.reasoning);
    // The reply is in, so a failure here is only reported: its thinking is
    // missing.
    let thinkingLost = '';
    if (reasoning.trim() && messageId) {
        try {
            await spindle.chat.updateMessage(chatId, messageId, { reasoning: { text: reasoning, duration: null } });
        }
        catch (e) {
            thinkingLost = sayError(e);
            try {
                spindle.log.warn('auto-retry: added the reply that passed, but Lumiverse would not save its thinking');
            }
            catch (__) { }
        }
    }
    return { ok: true, messageId: messageId, swipe: swipe, thinkingLost: thinkingLost };
}
// __isChatHistory marks stored chat turns, so "after the last message" means
// the last real one; with none marked, the array ends are used.
function placeNotes(messages, notes, placement) {
    const list = messages.slice();
    if (placement === 'start') {
        list.unshift.apply(list, notes);
        return { list: list, from: 0 };
    }
    // 'end' goes after the host's trailing messages too, so a note can answer
    // one, but before an assistant prefill.
    if (placement === 'end') {
        const tail = list.length ? list[list.length - 1] : null;
        const from = tail && tail.role === 'assistant' && tail.partial === true ? list.length - 1 : list.length;
        list.splice.apply(list, [from, 0].concat(notes));
        return { list: list, from: from };
    }
    let last = -1;
    for (let i = 0; i < list.length; i++)
        if (list[i] && list[i].__isChatHistory)
            last = i;
    if (last < 0)
        last = list.length - 1;
    const at = placement === 'before' ? Math.max(0, last) : last + 1;
    // Inserted together to keep their order.
    list.splice.apply(list, [at, 0].concat(notes));
    return { list: list, from: at };
}
// Reading once at startup moves settings kept in the old place. Nothing is
// applied here, since a shared server has no one account to read for.
(async () => {
    try {
        await readUserJson(SETTINGS_FILE);
    }
    catch (_) { /* no account settings yet */ }
})();
// Lumiverse accepts notifications only from the backend. Name the account, or a
// shared server notifies everyone. Lumiverse adds the extension's name as the
// title and drops all past five in ten seconds.
const NOTIFY_KINDS = ['success', 'info', 'warning', 'error'];
// Lumiverse cuts a notification past 500 characters and allows at most 30
// seconds on screen.
const TOAST_MAX = 500;
const TOAST_IN_LOG = ' The Log has the whole message.';
const TOAST_MS = { success: 4000, info: 5000, warning: 6000, error: 8000 };
function fitToast(words, inLog) {
    if (words.length <= TOAST_MAX)
        return words;
    const tail = inLog ? TOAST_IN_LOG : '';
    const head = words.slice(0, TOAST_MAX - tail.length - 1);
    const end = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '));
    const cut = end > head.length / 2 ? head.slice(0, end + 1) : head.replace(/\s+\S*$/, '') + '\u2026';
    return cut + tail;
}
function toastMs(kind, words) {
    return Math.min(30000, Math.max(TOAST_MS[kind] || 5000, 2000 + words.length * 70));
}
function notify(kind, text, userId, inLog = false) {
    const k = NOTIFY_KINDS.indexOf(String(kind)) >= 0 ? String(kind) : 'info';
    const words = fitToast(String(text == null ? '' : text).trim(), inLog);
    if (!words)
        return;
    try {
        if (!spindle.toast || typeof spindle.toast[k] !== 'function')
            return;
        spindle.toast[k](words, userId ? { userId: userId, duration: toastMs(k, words) } : { duration: toastMs(k, words) });
    }
    catch (e) {
        try {
            spindle.log.warn('auto-retry: could not show a notification: ' + sayError(e));
        }
        catch (__) { }
    }
}
// Settings bridge with the panel. tab is the sending browser tab, where
// Lumiverse passes one. On a shared server Lumiverse reads and writes any chat
// by id, so a chat the panel names is first checked against the sender's
// account (as Auto Refine does) and cached; if the lookup cannot be made at
// all, it is trusted, since retrying works without that permission.
const OWN_CHAT_MS = 5 * 60 * 1000;
const ownChats = new Map();
// '' when the chat is the sender's or cannot be checked, else why it is not
// used.
async function chatIsTheirs(chatId, userId) {
    if (!userId || !spindle.chats || typeof spindle.chats.get !== 'function')
        return '';
    const k = userKey(userId) + '\u0000' + chatId;
    const seen = ownChats.get(k);
    if (seen && Date.now() - seen < OWN_CHAT_MS)
        return '';
    try {
        const chat = await spindle.chats.get(chatId, userId);
        if (!chat)
            return 'Auto Retry could not find that chat on your account';
        ownChats.set(k, Date.now());
        if (ownChats.size > 500)
            ownChats.delete(ownChats.keys().next().value);
        return '';
    }
    catch (e) {
        if (/PERMISSION_DENIED/.test(sayError(e)))
            return '';
        try {
            spindle.log.warn('auto-retry: could not check which account a chat belongs to, so it was not used: ' + sayError(e));
        }
        catch (__) { }
        return 'Auto Retry could not check which account that chat belongs to, so it was not used. Lumiverse said: ' + sayError(e);
    }
}
// The panel messages that name a chat to read, write or add a note to.
const NAMES_A_CHAT = ['arm_refusal_note', 'try_at_once', 'add_reroll', 'newest_reply'];
spindle.onFrontendMessage(async (payload, userId, tab) => {
    try {
        if (!payload)
            return;
        const notTheirs = NAMES_A_CHAT.indexOf(String(payload.type)) >= 0 && payload.chatId ? await chatIsTheirs(String(payload.chatId), userId) : '';
        if (notTheirs) {
            const why = notTheirs;
            try {
                spindle.log.warn('auto-retry: a ' + payload.type + ' was not used: ' + why);
            }
            catch (__) { }
            if (payload.type === 'arm_refusal_note')
                replyTo(userId, { type: 'note_armed', requestId: payload.requestId, armed: false, why: why });
            else if (payload.type === 'try_at_once')
                replyTo(userId, { type: 'at_once', requestId: String(payload.requestId || ''), stage: 'failed', why: why });
            else if (payload.type === 'newest_reply')
                replyTo(userId, { type: 'newest_is', requestId: payload.requestId, ok: false, why: why });
            else
                replyTo(userId, { type: 'reroll_added', requestId: payload.requestId, chatId: String(payload.chatId), ok: false, why: why, changed: false, messageId: '', swipe: 0 });
            return;
        }
        if (payload.type === 'notify') {
            notify(payload.kind, payload.text, userId, true);
            return;
        }
        if (payload.type === 'save_settings' && payload.settings && typeof payload.settings === 'object') {
            setAtOnce(userId, payload.settings.tryAtOnce === true);
            // Caught here so the user is told; the catch at the bottom only logs on
            // the server.
            await inTurn(settingsWrites, userId, async () => {
                try {
                    await writeUserJson(SETTINGS_FILE, payload.settings, userId);
                    savedTo(userId, 'settings', payload.saveId);
                }
                catch (e) {
                    try {
                        spindle.log.warn('auto-retry: could not save settings to the account');
                    }
                    catch (__) { }
                    // The id lets the panel stop resending this save.
                    replyTo(userId, { type: 'account_save_failed', what: 'settings', saveId: payload.saveId, why: failWhy(e) });
                }
            });
            return;
        }
        if (payload.type === 'load_settings') {
            let settings = null;
            // failed: the read failed, which is not the same as nothing saved. The
            // panel then writes nothing.
            let failed = false;
            let why = '';
            try {
                settings = await readUserJson(SETTINGS_FILE, userId);
            }
            catch (e) {
                settings = null;
                failed = true;
                why = failWhy(e);
                try {
                    spindle.log.warn('auto-retry: ' + ((e && e.message) || 'the account could not be read'));
                }
                catch (__) { }
            }
            // A new device has no settings yet, so the switch is read from the
            // account copy.
            if (settings && typeof settings === 'object')
                setAtOnce(userId, settings.tryAtOnce === true);
            // The only load path with a userId, so the one that can read per-user
            // storage.
            replyTo(userId, { type: 'loaded_settings', requestId: payload.requestId, settings: settings, failed: failed, why: why, who: whoMark(userId) });
            return;
        }
        // The frontend cannot ask which chat is open (chats is a backend
        // permission). Answers null without the permission.
        if (payload.type === 'get_active_chat') {
            let chatId = payload.chatId ? String(payload.chatId) : null;
            let character = null;
            // Tells "no chat is open" apart from "could not look" when chatId is
            // null.
            let resolved = false;
            let hasCharacter = false;
            try {
                let chat = null;
                if (chatId && spindle.chats && typeof spindle.chats.get === 'function') {
                    chat = await spindle.chats.get(chatId, userId);
                    // The frontend caches "no name" off this flag, so a lookup that threw
                    // must not set it.
                    resolved = true;
                }
                else if (spindle.chats && typeof spindle.chats.getActive === 'function') {
                    chat = await spindle.chats.getActive(userId);
                    chatId = (chat && chat.id) || null;
                    resolved = true;
                }
                // The primary card of a chat that may hold several.
                const cardId = chat && chat.character_id;
                // Whether the chat has a card, which a missing name cannot tell: naming
                // needs the characters permission.
                const cards = chat && chat.metadata && chat.metadata.character_ids;
                hasCharacter = !!cardId || (Array.isArray(cards) && cards.length > 0);
                if (cardId && spindle.characters && typeof spindle.characters.get === 'function') {
                    const card = await spindle.characters.get(cardId, userId);
                    const name = card && card.name;
                    character = name ? String(name) : null;
                }
            }
            catch (_) { /* no chats or characters permission: answer with what we have */ }
            replyTo(userId, {
                type: 'active_chat',
                requestId: payload.requestId,
                chatId: chatId,
                character: character,
                resolved: resolved,
                hasCharacter: hasCharacter,
            });
            return;
        }
        if (payload.type === 'set_settings' && payload.settings && typeof payload.settings === 'object') {
            setAtOnce(userId, payload.settings.tryAtOnce === true);
            return;
        }
        if (payload.type === 'count_tokens') {
            const say = (m) => replyTo(userId, { type: 'tokens_counted', requestId: payload.requestId, ...m });
            if (!spindle.tokens || typeof spindle.tokens.countText !== 'function')
                return say({ ok: false, why: 'this version of Lumiverse does not let an extension count tokens' });
            try {
                const model = await chatModel(userId, payload.chatId ? String(payload.chatId) : '');
                const options = { userId: userId };
                if (model)
                    options.model = model;
                const got = await spindle.tokens.countText(String(payload.text || ''), options);
                const tokens = Number(got && got.total_tokens);
                if (!(tokens > 0))
                    return say({ ok: false, why: 'Lumiverse counted no tokens' });
                return say({ ok: true, tokens: tokens, approximate: !!(got && got.approximate), tokenizer: String((got && got.tokenizer_name) || '') });
            }
            catch (e) {
                return say({ ok: false, why: 'Lumiverse could not count the tokens: ' + sayError(e) });
            }
        }
        if (payload.type === 'newest_reply') {
            const say = (m) => replyTo(userId, Object.assign({ type: 'newest_is', requestId: payload.requestId }, m));
            if (!spindle.chat || typeof spindle.chat.getMessages !== 'function')
                return say({ ok: false, why: 'this version of Lumiverse does not let an extension read a chat' });
            try {
                // Only the newest message is wanted; a Lumiverse without tail sends
                // all, newest last.
                const list = await spindle.chat.getMessages(String(payload.chatId || ''), { tail: 1 });
                const last = Array.isArray(list) && list.length ? list[list.length - 1] : null;
                const extra = last && last.extra && typeof last.extra === 'object' ? last.extra : {};
                // The character's own name, not the alternate name a reply may start
                // with.
                let name = '';
                const wanted = String(payload.characterId || '');
                if (wanted && spindle.characters && typeof spindle.characters.get === 'function') {
                    try {
                        const card = await spindle.characters.get(wanted, userId);
                        name = card && typeof card.name === 'string' ? card.name.trim() : '';
                    }
                    catch (_) { }
                }
                return say({
                    ok: true,
                    role: last ? String(last.role || '') : '',
                    messageId: last && last.id != null ? String(last.id) : '',
                    characterId: typeof extra.character_id === 'string' ? extra.character_id : '',
                    name: name,
                });
            }
            catch (e) {
                return say({ ok: false, why: 'Auto Retry could not read the chat. Check that the chat_mutation permission is granted (' + sayError(e) + ')' });
            }
        }
        if (payload.type === 'how_ended') {
            const found = endingFor(String(payload.generationId || ''), userId);
            replyTo(userId, { type: 'ended_how', requestId: payload.requestId, known: found.known, how: found.how, error: found.error, hasText: found.hasText, quietFor: !found.known && payload.listen === true ? quietFor(String(payload.generationId || '')) : undefined });
            return;
        }
        // Asked on every panel load, since a panel opened later misses the startup
        // announcement.
        if (payload.type === 'get_backend_version') {
            replyTo(userId, { type: 'backend_version', requestId: payload.requestId, version: VERSION });
            return;
        }
        if (payload.type === 'get_permissions') {
            // getGranted asks the host, where has() reads a cache; worth it here
            // since the answer is acted on. Falls back to the cache.
            let granted = null;
            try {
                const perms = spindle.permissions;
                if (perms && typeof perms.getGranted === 'function') {
                    const live = await perms.getGranted();
                    if (Array.isArray(live) && live.every((x) => typeof x === 'string'))
                        granted = grantedMap({ allGranted: live });
                }
            }
            catch (_) { }
            replyTo(userId, {
                type: 'permissions',
                requestId: payload.requestId,
                list: PERMISSIONS,
                granted: granted || grantedMap(),
            });
            return;
        }
        if (payload.type === 'set_prompt_capture') {
            const k = watcherKey(userId);
            if (payload.on)
                promptWatchers.add(k);
            else
                promptWatchers.delete(k);
            return;
        }
        if (payload.type === 'arm_refusal_note') {
            const raw = Array.isArray(payload.notes) ? payload.notes : [];
            const notes = [];
            for (const n of raw.slice(0, MAX_NOTES)) {
                // Trimmed only to test for empty; the prompt gets the text as typed.
                const text = String(n && n.text != null ? n.text : '');
                if (!text.trim())
                    continue;
                notes.push({ text: text, role: NOTE_ROLES.indexOf(String(n && n.role)) >= 0 ? String(n.role) : 'system' });
            }
            // An empty arm clears that chat's note only.
            const forChat = payload.chatId ? String(payload.chatId) : '';
            if (forChat && notes.length)
                refusalNotes.set(forChat, {
                    chatId: forChat,
                    notes: notes,
                    placement: String(payload.placement || 'after'),
                    at: Date.now(),
                    strictType: !!payload.strictType,
                    tab: typeof tab === 'string' ? tab : '',
                });
            else if (forChat)
                refusalNotes.delete(forChat);
            // Acknowledged so the frontend holds the retry click until the note is in
            // place; the click could otherwise reach prompt assembly first.
            replyTo(userId, { type: 'note_armed', requestId: payload.requestId, armed: !!forChat && refusalNotes.has(forChat) });
            return;
        }
        if (payload.type === 'try_at_once') {
            // Not awaited, so the handler does not hold the bridge for a whole reply.
            tryAtOnce(payload, userId).catch((e) => {
                replyTo(userId, { type: 'at_once', requestId: String(payload.requestId || ''), stage: 'failed', why: sayError(e) });
            });
            return;
        }
        // Every tab of the account is told, so one standing by for that chat does
        // not retry it.
        if (payload.type === 'stood_down') {
            const forChat = payload.chatId ? String(payload.chatId) : '';
            // "gave_up" when that tab used every try, empty when you stopped it.
            const why = payload.why === 'gave_up' ? 'gave_up' : '';
            if (forChat)
                replyTo(userId, { type: 'stood_down', chatId: forChat, why: why });
            return;
        }
        if (payload.type === 'at_once_here') {
            for (const done of (holderAsks.get(keptKey(watcherKey(userId), String(payload.requestId || ''))) || []).slice())
                done(true);
            return;
        }
        if (payload.type === 'stop_at_once') {
            stopAtOnce(String(payload.requestId || ''), userId);
            return;
        }
        if (payload.type === 'add_reroll') {
            let done;
            try {
                done = await addReroll(payload);
            }
            catch (e) {
                done = { ok: false, why: sayError(e) };
            }
            replyTo(userId, {
                type: 'reroll_added',
                requestId: payload.requestId,
                chatId: payload.chatId ? String(payload.chatId) : '',
                ok: done.ok,
                why: done.why || '',
                changed: !!done.changed,
                messageId: done.messageId || '',
                swipe: Number(done.swipe) || 0,
                thinkingLost: done.thinkingLost || '',
            });
            return;
        }
        if (payload.type === 'save_presets' && payload.presets && typeof payload.presets === 'object') {
            await inTurn(presetWrites, userId, async () => {
                try {
                    await writeUserJson(PRESETS_FILE, payload.presets, userId);
                    savedTo(userId, 'presets', payload.saveId);
                }
                catch (e) {
                    try {
                        spindle.log.warn('auto-retry: could not save presets to the account');
                    }
                    catch (__) { }
                    replyTo(userId, { type: 'account_save_failed', what: 'presets', saveId: payload.saveId, why: failWhy(e) });
                }
            });
            return;
        }
        if (payload.type === 'get_think_marks') {
            const k = userKey(userId);
            const had = marksBy.get(k);
            let pairs = had ? had.pairs : [];
            if (!had || Date.now() - had.at >= MARKS_FRESH_MS) {
                // Without the generation permission the list is empty and the built-in
                // formats still apply.
                pairs = marksFrom(await connectionList(userId));
                marksBy.set(k, { at: Date.now(), pairs: pairs });
            }
            replyTo(userId, { type: 'think_marks', pairs: pairs });
            return;
        }
        // The reply's connection as far as it is known before the interceptor names
        // it (see waitFitFor).
        if (payload.type === 'get_wait_fit') {
            const chatId = payload.chatId ? String(payload.chatId) : '';
            const fit = await waitFitFor(userId, chatId, '');
            replyTo(userId, { type: 'wait_fit', chatId: chatId, from: 'ask', fit: fit });
            return;
        }
        if (payload.type === 'keep_replaced') {
            const r = cleanReplaced(payload.item);
            if (!r)
                return;
            const list = replacedFor(userId).filter((x) => x.chatId !== r.chatId);
            list.push(r);
            while (list.length > REPLACED_PER_USER)
                list.shift();
            replacedKept.set(userKey(userId), list);
            const kept = await saveReplaced(userId, payload.save === true, false, payload.saveId);
            // Acknowledged once kept, so the panel stops sending it.
            if (kept && typeof payload.saveId === 'string' && payload.saveId)
                replyTo(userId, { type: 'keep_done', saveId: payload.saveId });
            return;
        }
        if (payload.type === 'forget_replaced') {
            const chats = Array.isArray(payload.chats)
                ? payload.chats.slice(0, 200).map(String)
                : payload.chatId != null ? [String(payload.chatId)] : [];
            const all = payload.all === true || !chats.length;
            // Marked first, so a later read of the saved copy does not restore
            // cleared replies.
            const gone = goneOf(userId);
            if (all)
                gone.allAt = Date.now();
            else {
                for (const c of chats)
                    gone.chats.add(c);
                while (gone.chats.size > 400)
                    gone.chats.delete(gone.chats.values().next().value);
            }
            replacedKept.set(userKey(userId), all ? [] : replacedFor(userId).filter((x) => chats.indexOf(x.chatId) < 0));
            // all with saving off means the switch was turned off, so the saved copy
            // is emptied too.
            const kept = await saveReplaced(userId, payload.save === true, payload.all === true, payload.saveId);
            // Acknowledged once kept, so the panel stops sending it.
            if (kept && typeof payload.saveId === 'string' && payload.saveId)
                replyTo(userId, { type: 'forget_done', saveId: payload.saveId });
            return;
        }
        if (payload.type === 'save_replaced') {
            await saveReplaced(userId, payload.save === true, true);
            return;
        }
        if (payload.type === 'list_replaced') {
            if (payload.save === true)
                await readReplaced(userId);
            replyTo(userId, { type: 'replaced_list', requestId: payload.requestId, items: replacedFor(userId).slice() });
            return;
        }
        // Chats switched off and notices read, synced apart from settings, one
        // write at a time.
        if (payload.type === 'save_state' && payload.state && typeof payload.state === 'object') {
            await inTurn(stateWrites, userId, async () => {
                try {
                    await writeUserJson(STATE_FILE, payload.state, userId);
                    savedTo(userId, 'state', payload.saveId);
                }
                catch (e) {
                    try {
                        spindle.log.warn('could not save the chats switched off to the account: ' + ((e && e.message) || String(e)));
                    }
                    catch (_) { }
                    replyTo(userId, { type: 'account_save_failed', what: 'state', saveId: payload.saveId, why: failWhy(e) });
                }
            });
            return;
        }
        if (payload.type === 'lumiverse_branch') {
            replyTo(userId, { type: 'lumiverse_branch', requestId: payload.requestId, branch: await lumiverseBranch() });
            return;
        }
        if (payload.type === 'load_state') {
            let state = null;
            let failed = false;
            let why = '';
            try {
                state = await readUserJson(STATE_FILE, userId);
            }
            catch (e) {
                state = null;
                failed = true;
                why = failWhy(e);
            }
            replyTo(userId, { type: 'loaded_state', requestId: payload.requestId, state: state, failed: failed, why: why, who: whoMark(userId) });
            return;
        }
        if (payload.type === 'load_presets') {
            let presets = null;
            let failed = false;
            let why = '';
            try {
                presets = await readUserJson(PRESETS_FILE, userId);
            }
            catch (e) {
                presets = null;
                failed = true;
                why = failWhy(e);
            }
            replyTo(userId, { type: 'loaded_presets', requestId: payload.requestId, presets: presets, failed: failed, why: why, who: whoMark(userId) });
            return;
        }
    }
    catch (_) {
        try {
            spindle.log.warn('auto-retry: could not handle a settings message');
        }
        catch (__) { }
    }
});
// Priority 200 rather than the default 100, so the note lands after other
// extensions' additions, closest to the model.
const promptInterceptor = async (messages, context) => {
    try {
        // Quiet calls and dry runs are not chat replies, so they leave the note,
        // kept prompt and Prompt tab alone. The one change to a dry run removes the
        // reply a reroll replaces (see ownDry).
        if (String((context && context.generationType) || '').toLowerCase() === 'quiet')
            return messages;
        if (context && context.dryRun === true) {
            const own = context.chatId ? ownDry.get(String(context.chatId)) : undefined;
            if (!own || !Array.isArray(messages))
                return messages;
            // Another extension may build a prompt for the chat at the same time;
            // only the first of the kind asked for is taken.
            if (own.messages || String(context.generationType || '').toLowerCase() !== own.type)
                return messages;
            const kept = own.leave
                ? messages.filter((m) => !(m && m.__isChatHistory && String(m.sourceMessageId) === own.leave))
                : messages;
            own.messages = kept;
            own.connectionId = context.connectionId ? String(context.connectionId) : '';
            return kept;
        }
        const who = context && context.userId;
        const chatId = context && context.chatId ? String(context.chatId) : '';
        if (context && context.connectionId)
            nameConnection(who, chatId, String(context.connectionId));
        // Kept before the note goes in, so a later try carries a note only when
        // armed.
        keepPrompt(messages, context, who);
        // A note stays armed for its own chat. A generation naming no chat takes
        // the only note there is, and none when there are several.
        const refusalNote = chatId
            ? refusalNotes.get(chatId) || null
            : refusalNotes.size === 1
                ? refusalNotes.values().next().value || null
                : null;
        if (!refusalNote) {
            snapshotPrompt(messages, context, who);
            return messages;
        }
        const type = String((context && context.generationType) || '');
        if (refusalNote.strictType && type && RETRY_TYPES.indexOf(type.toLowerCase()) < 0) {
            snapshotPrompt(messages, context, who);
            // Said, so the user can tell why the note is missing. It stays armed for
            // a generation the host calls a retry.
            try {
                replyTo(who, { type: 'note_skipped', reason: 'Only send them on a regenerate or a swipe is on, and Lumiverse called this reply "' + type + '"' }, refusalNote.tab);
            }
            catch (__) { }
            return messages;
        }
        const armed = refusalNote;
        refusalNotes.delete(armed.chatId); // one generation, collected or not
        if (Date.now() - armed.at > NOTE_MAX_AGE_MS) {
            try {
                replyTo(who, { type: 'note_skipped', reason: 'it was set up too long ago, so it was not sent with this retry' }, armed.tab);
            }
            catch (__) { }
            snapshotPrompt(messages, context, who);
            return messages;
        }
        if (!Array.isArray(messages))
            return messages;
        const built = armed.notes.map((n) => ({ role: n.role, content: n.text }));
        const placed = placeNotes(messages, built, armed.placement);
        // Names each note in the Prompt Breakdown.
        const breakdown = built.map((_, i) => ({
            messageIndex: placed.from + i,
            name: built.length > 1 ? 'Auto Retry refusal note ' + (i + 1) : 'Auto Retry refusal note',
        }));
        // Sent only to the tab that armed the note.
        try {
            replyTo(who, { type: 'note_sent', count: built.length, generationType: type }, armed.tab);
        }
        catch (__) { }
        // After the note is in, so the panel shows what was sent.
        snapshotPrompt(placed.list, context, who, { from: placed.from, count: built.length });
        return { messages: placed.list, breakdown: breakdown };
    }
    catch (_) {
        return messages; // a fault here must never cost the user their generation
    }
};
// Registering an interceptor without the permission is a silent no-op, and
// grants can change while running, so register at startup and again on the
// grant, once.
// PERMISSIONS: a missing permission raises nothing, so the panel asks for this
// list and says which are missing. onlyFor names the one setting that uses it.
const PERMISSIONS = [
    { name: 'generation', costs: 'Everything. Retries run off the generation events, and without this none of them arrive, so nothing is ever retried.' },
    { name: 'interceptor', costs: 'The refusal note, and the Prompt tab. With Several tries at once on, the tries go to your default connection unless the chat is set to its own, and a reply that failed is found in a prompt Lumiverse builds by its words only.' },
    { name: 'chats', costs: 'The chat name in the log, and knowing which chat you are in without a reply first. With Several tries at once on, a try after an error that came before any text presses the retry button instead, and a chat set to its own connection may send its tries to your default one.' },
    { name: 'characters', costs: 'The character name in the log.' },
    { name: 'ui_panels', costs: 'The floating button. The on-screen panel falls back to its own window.' },
    { name: 'chat_mutation', costs: 'Several tries at once, which adds the reply that passes as a new reroll or a new reply. Everything else works without it.', onlyFor: 'tryAtOnce' },
];
// null where the host cannot say, which is not denied. The onChanged event is
// believed over has(), whose cache can still be stale inside that callback.
function grantedMap(e) {
    const all = e && e.allGranted;
    // allGranted lists every granted name after the change; anything else falls
    // back to the cache. An empty list means nothing is granted.
    const usable = Array.isArray(all) && all.every((x) => typeof x === 'string');
    const fromAll = (name) => usable ? all.indexOf(name) >= 0 : null;
    const out = {};
    for (const p of PERMISSIONS) {
        let v = fromAll(p.name);
        if (v === null) {
            try {
                const perms = spindle.permissions;
                if (perms && typeof perms.has === 'function')
                    v = !!perms.has(p.name);
            }
            catch (_) { }
        }
        if (e && e.permission === p.name && typeof e.granted === 'boolean')
            v = e.granted;
        out[p.name] = v;
    }
    return out;
}
let interceptorOn = false;
function tryRegisterInterceptor() {
    if (interceptorOn)
        return;
    try {
        const perms = spindle.permissions;
        // Without permissions.has, register and let the host decide.
        if (perms && typeof perms.has === 'function' && !perms.has('interceptor'))
            return;
    }
    catch (_) { }
    try {
        spindle.registerInterceptor(promptInterceptor, 200);
        interceptorOn = true;
    }
    catch (_) {
        try {
            spindle.log.warn('auto-retry: could not register the interceptor; the refusal note will not be sent');
        }
        catch (__) { }
    }
}
tryRegisterInterceptor();
try {
    spindle.permissions.onChanged((e) => {
        if (e && e.permission === 'interceptor' && e.granted)
            tryRegisterInterceptor();
        // Grants change without a restart, so an open panel is told.
        try {
            replyTo(undefined, { type: 'permissions', list: PERMISSIONS, granted: grantedMap(e) });
        }
        catch (__) { }
    });
}
catch (_) { }
// The only way to learn a fire-and-forget registration was refused.
try {
    spindle.permissions.onDenied((e) => {
        if (e && e.permission === 'interceptor')
            try {
                spindle.log.warn('auto-retry: the interceptor permission is not granted, so the refusal note and the Prompt tab will not work');
            }
            catch (__) { }
    });
}
catch (_) { }
// A panel's request for prompts is lost if the backend was not up or has
// restarted, so this makes it ask again.
try {
    replyTo(undefined, { type: 'backend_ready' });
}
catch (_) { }
try {
    replyTo(undefined, { type: 'backend_version', version: VERSION });
}
catch (_) { }
try {
    spindle.log.info('Auto Retry ' + VERSION + ' backend loaded.');
}
catch (_) { }
