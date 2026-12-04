// Panel checks that need a real browser.
//
// The settings panel is the part of this extension most easily broken by a
// well-meaning change: colors come from the user's theme, the list is a scroll
// container, and a hint that expands in the wrong place pushes half the options
// off a phone screen. All three have gone wrong at least once. These drive the
// built dist/frontend.js in headless Chromium against a stub of the host.
//
//   bun run test:ui
//
// Playwright is not a dependency of this project and should not become one: it
// pulls a few hundred megabytes of browsers, and the install path here is
// "Lumiverse clones the repo". If it is not present this skips and exits
// cleanly. To run it:
//
//   bun add -d playwright && bunx playwright install chromium
//
// The pure logic (refusal detection, cut-off detection, contrast math, the
// word-swap engine) is covered by `bun test`, which needs nothing extra.

import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch (_) {
  console.log(
    "playwright is not installed, skipping the browser checks.\n" +
      "  bun add -d playwright && bunx playwright install chromium",
  );
  process.exit(0);
}

const bundle = join(root, "dist", "frontend.js");
if (!existsSync(bundle)) {
  console.error("dist/frontend.js is missing. Run `bun run build` first.");
  process.exit(1);
}
const SOURCE = readFileSync(bundle, "utf8") + "\nwindow.__setup = setup;\nwindow.__moved = __testing.MOVED_DEFAULTS;\n";

// The setting whose description is longest, out of the ones that are on screen
// without turning something on first. Worked out from the schema rather than
// written down, because a name written down here goes stale the moment that
// setting is reworded or moved behind a switch, and it fails as a broken
// popover rather than as a stale test.
function longestHintKey() {
  let best = null;
  let len = -1;
  // Each field is a { ... } run between "key:" markers, so the description and
  // the flags that disqualify it are read out of the same block.
  const blocks = readFileSync(bundle, "utf8").split(/\n\s*\{\s*\n(?=\s*key:)/);
  for (const b of blocks) {
    const k = /^\s*key:\s*"([A-Za-z0-9_]+)"/.exec(b);
    if (!k) continue;
    // Behind a switch, so not on screen by default.
    if (/\n\s*needs:\s*\[/.test(b.split("\n},")[0])) continue;
    const h = /\n\s*hint:\s*"((?:[^"\\]|\\.)*)"/.exec(b.split("\n},")[0]);
    if (!h) continue;
    if (h[1].length > len) {
      len = h[1].length;
      best = k[1];
    }
  }
  if (!best) throw new Error("no hint found in the schema to measure");
  return best;
}

// Lumiverse's stock theme variables. A custom theme overrides these, which is
// exactly why the contrast check below exists.
// Lumiverse's own page-wide rules, from its reset.css and global.css. Every
// part of the extension sits under these in Lumiverse, so every check does
// too. A rule here can outrank one of the extension's: its slider rules beat a
// selector of one class, and phones get a 16px floor on every text box.
const HOST_CSS = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
img,picture,video,canvas,svg{display:block;max-width:100%;-webkit-user-select:none;user-select:none}
input,button,textarea,select{font:inherit;color:inherit}
@media screen and (max-width:600px){input,textarea,select{font-size:max(16px,1em)!important}}
button,a,[role="button"]{-webkit-user-select:none;user-select:none}
button{cursor:pointer;border:none;background:none}
a{color:inherit;text-decoration:none}
ul,ol{list-style:none}
input[type="range"]{-webkit-appearance:none;appearance:none;min-height:44px;background:transparent;cursor:pointer;touch-action:none}
input[type="range"]::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:var(--lumiverse-fill-medium,rgba(0,0,0,.15))}
input[type="range"]::-moz-range-track{height:4px;border-radius:2px;background:var(--lumiverse-fill-medium,rgba(0,0,0,.15));border:none}
input[type="range"]::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;border-radius:50%;background:var(--lumiverse-primary,#8c82ff);border:2px solid var(--lumiverse-bg,#1c1826);box-shadow:0 0 0 1px var(--lumiverse-primary-020,rgba(140,130,255,.2)),0 1px 4px rgba(0,0,0,.3);margin-top:-9px;cursor:pointer}
input[type="range"]::-moz-range-thumb{width:22px;height:22px;border-radius:50%;background:var(--lumiverse-primary,#8c82ff);border:2px solid var(--lumiverse-bg,#1c1826);box-shadow:0 0 0 1px var(--lumiverse-primary-020,rgba(140,130,255,.2)),0 1px 4px rgba(0,0,0,.3);cursor:pointer}
select{background-color:var(--lumiverse-bg-deep,#0a0812);color:var(--lumiverse-text,rgba(255,255,255,.9))}
select option{background-color:var(--lumiverse-bg-deep,#0a0812);color:var(--lumiverse-text,rgba(255,255,255,.9))}
::-webkit-scrollbar{width:6px;height:6px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:var(--lumiverse-primary-020);border-radius:3px}
:focus-visible{outline:1.5px solid var(--lumiverse-primary-050);outline-offset:2px}
input:focus-visible,textarea:focus-visible,select:focus-visible,[contenteditable]:focus-visible{outline:none;border-color:var(--lumiverse-primary-050)}
`;

const THEME = HOST_CSS + `:root{
--lumiverse-primary:rgba(147,112,219,.9);--lumiverse-primary-hover:rgba(167,132,239,.95);
--lumiverse-primary-text:rgba(186,135,255,.95);--lumiverse-primary-020:rgba(147,112,219,.2);
--lumiverse-primary-050:rgba(147,112,219,.5);--lumiverse-secondary:rgba(128,128,128,.15);
--lumiverse-secondary-hover:rgba(128,128,128,.25);--lumiverse-secondary-border:rgba(128,128,128,.25);
--lumiverse-danger:#ef4444;--lumiverse-success:#22c55e;--lumiverse-bg:rgba(28,24,38,.95);
--lumiverse-bg-elevated:rgba(35,30,48,.9);--lumiverse-border:rgba(147,112,219,.12);
--lumiverse-text:rgba(255,255,255,.9);--lumiverse-text-muted:rgba(255,255,255,.65);
--lumiverse-radius-sm:5px;--lumiverse-radius:8px;--lumiverse-radius-md:10px;
--lumiverse-radius-lg:12px;--lumiverse-shadow-sm:0 2px 8px rgba(0,0,0,.2);
--lumiverse-shadow-md:0 8px 24px rgba(0,0,0,.4);--lumiverse-shadow-xl:0 20px 60px rgba(0,0,0,.5);
--lumiverse-modal-backdrop:rgba(0,0,0,.6);--lumiverse-fill-subtle:rgba(0,0,0,.1);
--lumiverse-fill:rgba(0,0,0,.15);--lumiverse-transition:200ms ease;
--lumiverse-transition-fast:150ms ease;--lumiverse-font-family:system-ui,sans-serif;
--lumiverse-font-mono:ui-monospace,monospace;--lumiverse-font-scale:1;--lumiverse-ui-scale:1;}
body{background:rgb(10,8,18);margin:0}#modal{background:rgb(35,30,48);padding:0;width:456px;max-width:100%}`;
// The width above stands in for the modal Lumiverse hands the panel, and the
// cap is what makes a narrow viewport mean anything: pinned at 456px, a check
// that set a 320px phone still measured a 456px panel and the page scrolled
// sideways to hold it. Anything that has to be true on a phone is true at the
// width a phone actually gives.


// Boots the extension in a page with the settings panel open, and hands the
// callback the same helpers every check needs.
async function inPanel(browser, { css = "", viewport, touch = false, scale = 0, settings = null, seed = null, body = "<div id=modal></div>" } = {}, fn) {
  const page = await browser.newPage(
    viewport ? { viewport, hasTouch: touch, isMobile: touch, ...(scale ? { deviceScaleFactor: scale } : {}) } : {},
  );
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console: " + m.text());
  });
  await stage(page, body);
  await page.addStyleTag({ content: THEME + css });
  // Written before the panel comes up, for the things it keeps in this browser
  // rather than in its settings. Reading one of those is the first thing some of
  // them do, so seeding it afterwards would be seeding it too late.
  if (seed)
    await page.evaluate((pairs) => {
      for (const k of Object.keys(pairs)) localStorage.setItem(k, pairs[k]);
    }, seed);
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  await page.evaluate(async (over) => {
    window.__acts = {};
    // Recorded rather than discarded, so a check can drive the lifecycle the
    // host would drive: a generation starting, tokens arriving, one ending.
    window.__handlers = {};
    window.__sent = [];
    window.__backs = [];
    window.__fromBackend = (m) => {
      for (const f of window.__backs.slice()) {
        try {
          f(m);
        } catch (_) {}
      }
    };
    window.__setup(
      {
        events: {
          on: (name, fn) => {
            window.__handlers[name] = fn;
            return () => {
              delete window.__handlers[name];
            };
          },
        },
        // What crosses to the backend, and a way to answer as it would. Every
        // handler is kept rather than only the newest: the panel registers
        // short-lived ones of its own alongside the router, so replacing them
        // would deliver to whichever happened to register last.
        sendToBackend: (m) => window.__sent.push(m),
        onBackendMessage: (fn) => {
          window.__backs.push(fn);
          return () => {
            window.__backs = window.__backs.filter((f) => f !== fn);
          };
        },
        ui: {
          // The close handler is kept, so a check can close the panel the
          // way the host does when somebody taps outside it or presses X.
          showModal: () => ({
            root: document.getElementById("modal"),
            onDismiss: (fn) => {
              window.__dismiss = fn;
            },
            dismiss: () => {},
          }),
          registerInputBarAction: (o) => {
            const a = {
              spec: o,
              onClick: (cb) => {
                a.cb = cb;
                return () => {};
              },
              destroy: () => {},
            };
            window.__acts[o.id] = a;
            return a;
          },
          // Stands in for the host's sidebar. It hands back a root to render
          // into and records the badge, which is all the extension asks of it.
          registerDrawerTab: (o) => {
            const root = document.createElement("div");
            root.id = "drawer-" + o.id;
            document.body.appendChild(root);
            const t = {
              opts: o,
              root,
              badges: [],
              setBadge: (v) => t.badges.push(v),
              activate: () => { t.activated = true; },
              destroy: () => { t.destroyed = true; root.remove(); },
            };
            window.__drawer = t;
            return t;
          },
        },
      },
      over || {},
    );
    window.__acts["auto-retry-settings"].cb();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, settings);
  const out = await fn(page);
  await page.close();
  return { out, errors };
}


// Decodes a PNG far enough to read its pixels. Only used by the clear button
// check, which cannot be done any other way: the browser will not report a
// pseudo-element's own styles back through getComputedStyle.
function decodePixels(buf) {
  const zlib = require("node:zlib");
  let pos = 8, width = 0, height = 0, depth = 0, color = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4);
      depth = data[8]; color = data[9];
    } else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    pos += 12 + len;
  }
  if (depth !== 8 || (color !== 6 && color !== 2)) return null;
  const ch = color === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * ch;
  const out = Buffer.alloc(height * stride);
  const px = [];
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? out[y * stride + i - ch] : 0;
      const b = y > 0 ? out[(y - 1) * stride + i] : 0;
      const c = i >= ch && y > 0 ? out[(y - 1) * stride + i - ch] : 0;
      let v = line[i];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[y * stride + i] = v & 255;
    }
    for (let x = 0; x < width; x++) {
      const o = y * stride + x * ch;
      px.push({ r: out[o], g: out[o + 1], b: out[o + 2] });
    }
  }
  return px;
}

// The field is whatever color covers most of the sample; the cross is whatever
// stands out furthest from it. That works whichever way round the theme is,
// which "the brightest thing there" did not: on a light theme the brightest
// thing in the sample is the field itself.
function crossOnField(buf) {
  const px = decodePixels(buf);
  if (!px || !px.length) return null;
  const counts = new Map();
  for (const p of px) {
    const k = p.r + "," + p.g + "," + p.b;
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  let fieldKey = null, most = -1;
  for (const [k, n] of counts) if (n > most) { most = n; fieldKey = k; }
  const field = fieldKey.split(",").map(Number);
  const lum = (c) => {
    const ch = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  const ratio = (c) => {
    const x = lum(c), y = lum(field);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  let cross = field, best = 1;
  for (const p of px) {
    const r = ratio([p.r, p.g, p.b]);
    if (r > best) { best = r; cross = [p.r, p.g, p.b]; }
  }
  return { field, cross, ratio: best };
}

// page.setContent() leaves the page on about:blank, where localStorage throws a
// SecurityError. Everything that saves a setting or a preset therefore did
// nothing at all under these checks, silently. Serving the same markup from a
// real origin gives the extension working storage, which is what it has in
// Lumiverse.
const ORIGIN = "http://lumiverse.test/";
async function stage(page, body) {
  await page.route("**/*", (route) =>
    route.fulfill({
      contentType: "text/html",
      // The viewport meta is not decoration. Chromium lays a page out at 980px
      // wide when isMobile is set and the page does not ask for the device
      // width, so a check that sets a 360px phone and forgets this measures a
      // desktop layout shrunk to fit and finds nothing a phone would.
      body:
        '<!doctype html><meta charset=utf-8>' +
        '<meta name="viewport" content="width=device-width, initial-scale=1">' +
        body,
    }),
  );
  await page.goto(ORIGIN);
}

// A light theme, built the way Lumiverse's own variables invert: every value
// the stock dark theme sets, given a light counterpart. It holds light surfaces
// to the same standard as dark, which is the standard the extension is used on.
const LIGHT = `:root{
--lumiverse-primary:rgba(124,92,196,.95);--lumiverse-primary-hover:rgba(108,76,180,.95);
--lumiverse-primary-text:rgba(96,64,168,1);--lumiverse-primary-020:rgba(124,92,196,.14);
--lumiverse-primary-050:rgba(124,92,196,.45);--lumiverse-secondary:rgba(0,0,0,.05);
--lumiverse-secondary-hover:rgba(0,0,0,.09);--lumiverse-secondary-border:rgba(0,0,0,.14);
--lumiverse-danger:#dc2626;--lumiverse-success:#16a34a;
--lumiverse-bg:rgba(250,249,253,.95);--lumiverse-bg-elevated:rgba(255,255,255,.9);
--lumiverse-card-bg-solid:rgb(255,255,255);--lumiverse-border:rgba(124,92,196,.18);
--lumiverse-text:rgba(24,22,30,.92);--lumiverse-text-muted:rgba(24,22,30,.6);
--lumiverse-shadow-sm:0 2px 8px rgba(0,0,0,.08);--lumiverse-shadow-md:0 8px 24px rgba(0,0,0,.14);
--lumiverse-shadow-xl:0 20px 60px rgba(0,0,0,.18);--lumiverse-modal-backdrop:rgba(0,0,0,.35);
--lumiverse-fill-subtle:rgba(0,0,0,.035);--lumiverse-fill:rgba(0,0,0,.06);}
body{background:rgb(244,242,249)}#modal{background:rgb(252,251,254)}`;

// A light theme pack that overrides the common variables and not all 92, which
// is what a hand-written theme actually looks like. Every fallback in the
// source is a dark color, so anything reaching for a variable this leaves
// unset is measured against, or painted in, the wrong one.
const PARTIAL_LIGHT = `:root{
--lumiverse-primary:rgba(124,92,196,.95);--lumiverse-primary-hover:rgba(108,76,180,.95);
--lumiverse-secondary:rgba(0,0,0,.05);--lumiverse-secondary-border:rgba(0,0,0,.14);
--lumiverse-bg-elevated:rgba(252,251,254,.94);--lumiverse-border:rgba(124,92,196,.18);
--lumiverse-text:rgba(24,22,30,.92);--lumiverse-text-muted:rgba(24,22,30,.6);
--lumiverse-fill-subtle:rgba(0,0,0,.035);}
body{background:rgb(244,242,249)}#modal{background:rgb(252,251,254)}`;

// A light page with no light theme behind it at all.
const LIGHT_PAGE = "body{background:rgb(244,242,249)}#modal{background:rgb(252,251,254)}";

let failures = 0;
const check = (name, ok, detail) => {
  console.log(`  ${ok ? "ok  " : "FAIL"} ${name}${ok || detail === undefined ? "" : "  -> " + JSON.stringify(detail)}`);
  if (!ok) failures++;
};


// Where Chromium actually is.
//
// Left to itself Playwright looks under its own download directory for a build
// named the way it would have downloaded it, and an image that carries a browser
// under any other name sends it to a path that does not exist. So the
// environment's own copy is looked for first, and CHROMIUM_PATH still wins.
function findChromium() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH;
  if (!root || !existsSync(root)) return undefined;
  const inside = [
    "chrome-linux/chrome",
    "chrome-linux64/chrome",
    "chrome-mac/Chromium.app/Contents/MacOS/Chromium",
    "chrome-win/chrome.exe",
  ];
  try {
    for (const dir of readdirSync(root)) {
      if (!/^chromium(-|$)/.test(dir)) continue;
      for (const rel of inside) {
        const p = join(root, dir, rel);
        if (existsSync(p)) return p;
      }
    }
  } catch (_) {}
  return undefined;
}

const chromePath = findChromium();
let browser;
try {
  browser = await chromium.launch({ executablePath: chromePath });
} catch (e) {
  const why = String((e && e.message) || e).split("\n")[0];
  // A browser that is there and will not start is a failure, not a skip.
  // Exiting 0 on that turns a red run green and nobody finds out.
  if (chromePath) {
    console.error("chromium is at " + chromePath + " and would not start:\n  " + why);
    process.exit(1);
  }
  console.log(
    "no browser to run against, skipping the browser checks.\n" +
      "  bunx playwright install chromium   (or set CHROMIUM_PATH)\n" +
      "  " + why,
  );
  process.exit(0);
}

// ---- every label must be readable on whatever theme is in play ----
// What every label on the panel measures against what is behind it. Used by
// the theme checks below and by the one that swaps the theme underneath a panel
// that is already drawn.
const CONTRAST_PROBE = () => {
  // The channels of a computed color, 0 to 255, then alpha. A color made with
  // color-mix() is reported as color(srgb r g b / a), with each channel from
  // 0 to 1, and read as 0 to 1 it would measure as nearly black.
  const nums = (c) => {
    const n = (String(c).match(/[\d.]+/g) || []).map(Number);
    if (/^\s*color\(\s*srgb/i.test(String(c))) return [n[0] * 255, n[1] * 255, n[2] * 255].concat(n.slice(3));
    return n;
  };
  const lum = (c) => {
    const n = nums(c);
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(n[0]) + 0.7152 * f(n[1]) + 0.0722 * f(n[2]);
  };
  const ratio = (a, b) => {
    const x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  // Composite the layers rather than hunting for an opaque one. Looking for
  // the first background over 90% opaque walked straight past a button
  // whose fill is exactly 90%, and measured its label against the panel
  // behind it instead of against the button. Gradients count too: a tinted
  // surface paints a color its background-color never mentions.
  const solid = (el) => {
    const layers = [];
    let p = el;
    while (p) {
      const cs = getComputedStyle(p);
      const n = nums(cs.backgroundColor);
      let c = n.slice(0, 3);
      let a = n[3] === undefined ? 1 : n[3];
      const stop = (cs.backgroundImage || "").match(/rgba?\([^)]*\)/);
      if (stop) {
        const g = (stop[0].match(/[\d.]+/g) || []).map(Number);
        const ga = g[3] === undefined ? 1 : g[3];
        c = [g[0] * ga + c[0] * (1 - ga), g[1] * ga + c[1] * (1 - ga), g[2] * ga + c[2] * (1 - ga)];
        a = Math.min(1, a + ga * (1 - a));
      }
      if (a > 0) layers.push([c, a]);
      if (a >= 0.999) break;
      p = p.parentElement;
    }
    let base = [0, 0, 0];
    for (let i = layers.length - 1; i >= 0; i--) {
      const [c, a] = layers[i];
      base = [c[0] * a + base[0] * (1 - a), c[1] * a + base[1] * (1 - a), c[2] * a + base[2] * (1 - a)];
    }
    return "rgb(" + base.map((v) => Math.round(v)).join(",") + ")";
  };
  const modal = document.getElementById("modal");
  const paints = [...modal.querySelectorAll("*")].filter((e) => {
    if (/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.tagName)) return true;
    return [...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim());
  });
  const rows = paints.map((e) => ({
    text: (e.textContent || "").trim().slice(0, 30),
    r: Number(ratio(getComputedStyle(e).color, solid(e)).toFixed(2)),
  }));
  const save = [...modal.querySelectorAll("button")].find((b) => b.textContent === "Save");
  return {
    count: rows.length,
    worst: rows.reduce((a, x) => (x.r < a.r ? x : a), rows[0]),
    under3: rows.filter((x) => x.r < 3).map((x) => x.text),
    saveColor: getComputedStyle(save).color,
    labelPx: parseFloat(getComputedStyle(save).fontSize),
  };
};

console.log("\ncontrast");
for (const [label, css] of [
  ["stock theme", ""],
  // An accent close enough to the text color that a filled button would render
  // as a blank rectangle.
  ["light accent", ":root{--lumiverse-primary:#e0c0ff;--lumiverse-primary-hover:#ecd8ff;--lumiverse-text:#e2c8fa}"],
  ["raised text scale", ":root{--lumiverse-font-scale:1.5;--lumiverse-ui-scale:1.5}"],
  // The whole panel on a light theme, held to exactly the same floor as dark.
  ["light theme", LIGHT],
  // A light theme pack that overrides the common variables and not all 92,
  // which is what a hand-written theme actually looks like. Every fallback in
  // the source is a dark color, so anything reaching for a variable this
  // leaves unset is measured against the wrong surface: a hint popover painted
  // near-white over an unset card-bg-solid measures as the dark fallback
  // underneath, and its text would be repainted white to match.
  ["partial light theme", PARTIAL_LIGHT],
  // The harshest one: a light page with every theme variable left at its dark
  // value. Nothing here can be got right by reading a variable, so anything
  // that still reads on this reads anywhere.
  ["dark variables on a light page", LIGHT_PAGE],
  // And a light theme whose accent sits close to its own text color, which is
  // the light-side version of the same problem.
  ["light theme, pale accent", LIGHT + ":root{--lumiverse-primary:rgba(196,180,232,.9);--lumiverse-primary-hover:rgba(206,192,240,.95)}"],
]) {
  const { out, errors } = await inPanel(browser, { css }, (page) =>
    page.evaluate(CONTRAST_PROBE),
  );
  check(`${label}: all ${out.count} labels clear 3.0`, out.under3.length === 0, out.under3);
  check(`${label}: no console errors`, errors.length === 0, errors);
  if (label === "raised text scale") {
    // The panel is interface chrome and must not follow the reader's text-size
    // setting: following it grows the panel until barely one section fits.
    check("raised text scale: panel text does not grow", out.labelPx === 13, out.labelPx);
  }
}

// ---- the theme swapped under a panel that is already open ----
// Every check above opens the panel on a theme and measures it. This opens it on
// one theme and then changes the theme, which is what happens when somebody
// moves their phone from dark to light with the panel up. The repairs the panel
// made are only right for the theme they measured, and nothing rebuilds the
// panel on a theme change, so without a watch they stay: text repainted white to
// survive a dark card, still white once that card is white.

console.log("\na theme's own custom CSS");
// A theme's own custom CSS, written the way Lumiverse themes are written. Its
// class selectors aim at Lumiverse's hashed class names, which carry an
// underscore on each side, and none of them may reach the panel. Its element
// rules reach every box on the page, Lumiverse's and the panel's alike, so a
// box painted light with no text color of its own still has to read.
const THEME_CLASSES =
  '[class*="_card_"],[class*="_btn_"],[class*="_button_"],[class*="_toggle_"],[class*="_switch_"],' +
  '[class*="_container_"],[class*="_label_"],[class*="_row_"],[class*="_header_"],[class*="_input_"],' +
  '[class*="_panel_"],[class*="_modal_"],[class*="_tab_"],[class*="_pill_"],[class*="_list_"]';
const THEME_SHEET =
  THEME_CLASSES + "{display:none!important;background:#ff00ff!important}" +
  "input,textarea,select{background:#fff6e0!important}";
const THEME_PROBE = ([rootSel, classes]) => {
  const root = document.querySelector(rootSel);
  const all = root ? [...root.querySelectorAll("*")] : [];
  const reached = all.filter((e) => e.matches(classes)).map((e) => e.tagName.toLowerCase() + "." + String(e.className)).slice(0, 5);
  const rgba = (c) => {
    const n = (String(c).match(/[\d.]+/g) || []).map(Number);
    return [n[0] || 0, n[1] || 0, n[2] || 0, n.length > 3 ? n[3] : 1];
  };
  const lum = ([r, g, b]) => {
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const fields = all.filter(
    (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) &&
      !/^(checkbox|range|file|radio|hidden)$/.test(e.type) &&
      e.getClientRects().length > 0 && e.getBoundingClientRect().width > 0,
  );
  let worst = 99, where = "";
  for (const f of fields) {
    const cs = getComputedStyle(f);
    const bg = rgba(cs.backgroundColor);
    const t = rgba(cs.color);
    const mix = [0, 1, 2].map((i) => t[i] * t[3] + bg[i] * (1 - t[3]));
    const a = lum(mix), b = lum(bg);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < worst) { worst = ratio; where = f.tagName.toLowerCase() + (f.getAttribute("aria-label") ? " " + f.getAttribute("aria-label") : ""); }
  }
  return { reached, fields: fields.length, worst: Math.round(worst * 100) / 100, where };
};

for (const [label, viewport, touch] of [["phone", { width: 390, height: 844 }, true], ["laptop", { width: 1280, height: 900 }, false]]) {
  const { out, errors } = await inPanel(browser, { css: THEME_SHEET, viewport, touch }, (page) =>
    page.evaluate(THEME_PROBE, ["#modal", THEME_CLASSES]),
  );
  check(`${label}: a theme's class selectors reach nothing in the panel`, out.reached.length === 0, out.reached);
  check(`${label}: there are boxes to measure`, out.fields > 0, out);
  check(`${label}: a box the theme paints light still reads (${out.worst}:1)`, out.worst >= 4.5, out);
  check(`${label}: no console errors`, errors.length === 0, errors);
}
// A theme that changes Lumiverse's input color changes every box here too.
{
  const { out } = await inPanel(browser, { css: ":root{--lumiverse-input-bg:rgb(12,34,56)}" }, (page) =>
    page.evaluate(([rootSel]) => {
    const root = document.querySelector(rootSel);
    const boxes = [...root.querySelectorAll("input,textarea,select")].filter(
      (e) => !/^(checkbox|range|file|radio|hidden)$/.test(e.type) && e.getClientRects().length > 0,
    );
    return { n: boxes.length, other: boxes.map((e) => getComputedStyle(e).backgroundColor).filter((c) => c !== "rgb(12, 34, 56)") };
  }, ["#modal"]),
  );
  check("every box takes Lumiverse's input color", out.n > 0 && out.other.length === 0, out);
}

console.log("\ntheme swapped under an open panel");
for (const [label, before, after] of [
  ["dark to light", "", LIGHT],
  ["light to dark", LIGHT, THEME],
]) {
  const { out, errors } = await inPanel(browser, { css: before }, async (page) => {
    const was = await page.evaluate(CONTRAST_PROBE);
    await page.addStyleTag({ content: after });
    // The watch settles before it re-measures, and the repairs land a frame
    // after that.
    await page.waitForTimeout(500);
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    const now = await page.evaluate(CONTRAST_PROBE);
    return { was: was, now: now };
  });
  check(
    `${label}: readable before the swap`,
    out.was.under3.length === 0,
    out.was.under3,
  );
  check(
    `${label}: all ${out.now.count} labels clear 3.0 after it`,
    out.now.under3.length === 0,
    out.now.worst.text + " at " + out.now.worst.r + "; " + out.now.under3.join(", "),
  );
  check(`${label}: no console errors`, errors.length === 0, errors);
}

// ---- a repair has to land on the frame the reader sees ----
// Anything the panel adds is measured against the page once it is in it. Left to
// the next frame, it is drawn once in the theme's own colors and once in the
// repaired ones, so a row appears and then changes color under the reader.
console.log("\nrepainting on a press");
{
  // A theme that has all but erased its own text, so there is a real repair to
  // watch. Nothing here is wrong with the panel.
  const cruel = ":root{--lumiverse-text-muted:rgba(255,255,255,.1);--lumiverse-text:rgba(255,255,255,.2)}";
  const { out, errors } = await inPanel(browser, { css: cruel }, (page) =>
    page.evaluate(async () => {
      const modal = document.getElementById("modal");
      const read = () => [...modal.querySelectorAll("*")].map((n) => getComputedStyle(n).color);
      const inked = () => modal.querySelectorAll("[data-ar-ink]").length;
      // The + on a rule list, which is the plainest press that puts new rows on
      // the panel rather than changing ones already there.
      const press = [...modal.querySelectorAll("button")].find(
        (b) => b.textContent.trim() === "+",
      );
      const was = modal.querySelectorAll("*").length;
      const inkWas = inked();
      press.click();
      // What the next frame is painted with, read before it gets one.
      const atOnce = read();
      const inkAtOnce = inked();
      await new Promise((r) => setTimeout(r, 400));
      const later = read();
      let moved = 0;
      for (let i = 0; i < Math.min(atOnce.length, later.length); i++)
        if (atOnce[i] !== later[i]) moved++;
      return { moved, was, added: atOnce.length - was, inkWas, inkAtOnce, inkLater: inked() };
    }),
  );
  check("the press puts rows on the panel, or this proves nothing", out.added > 4, out.added);
  check(
    "and this theme leaves them needing a repair, or this proves nothing",
    out.inkLater > out.inkWas,
    out.inkWas + " before, " + out.inkLater + " after",
  );
  check(
    "which they carry on their first frame",
    out.inkAtOnce === out.inkLater,
    out.inkAtOnce + " of " + out.inkLater + " were there in time",
  );
  check(
    "so nothing changes color after the frame it appeared on",
    out.moved === 0,
    out.moved + " changed color after the frame",
  );
  check("no console errors", errors.length === 0, errors);
}

// ---- the prompt the model was handed ----
// The one view that is fed entirely from the backend, and until now the stub
// had no bridge at all, so nothing here was covered.
console.log("\nthe prompt view");
{
  const { out, errors } = await inPanel(browser, { settings: { liveLog: true } }, (page) =>
    page.evaluate(async () => {
      const rows = (chatId) => ({
        type: "prompt_snapshot",
        at: Date.now(),
        chatId,
        messages: [
          { role: "system", content: "a wrapper line", history: false, note: false, noteIndex: 0 },
          { role: "user", content: "the words I typed", history: true, note: false, noteIndex: 0 },
        ],
        total: 2,
        notes: 0,
      });
      const wait = () => new Promise((r) => setTimeout(r, 120));
      const said = () => document.body.innerText;
      const tab = (name) =>
        [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === name);
      const asked = () => window.__sent.filter((m) => m.type === "set_prompt_capture");
      const before = asked().length;
      tab("Prompt").click();
      await wait();
      const armed = asked().slice(before);
      // The chat you are in, as the host would say it.
      if (window.__handlers.CHAT_CHANGED) window.__handlers.CHAT_CHANGED({ chatId: "here-1" });
      await wait();
      window.__fromBackend(rows("here-1"));
      await wait();
      const mine = said();
      // One captured somewhere else is withheld. Which two ids disagreed is in
      // the debug report rather than on the tab, where it would be noise for
      // the ordinary reason for this, which is having changed chats.
      window.__fromBackend(rows("elsewhere-2"));
      await wait();
      const other = said();
      // The report the panel offers for a bug report, built on demand.
      const modal = document.getElementById("modal");
      const build = [...modal.querySelectorAll("button")].find(
        (b) => b.textContent.trim() === "Build preview",
      );
      let report = "";
      if (build) {
        build.click();
        await wait();
        const area = modal.querySelector("[data-ar-debug]");
        report = area ? area.value : "";
      }
      return {
        armed,
        mineHasIt: mine.includes("the words I typed"),
        otherHasIt: other.includes("the words I typed"),
        report,
      };
    }),
  );
  check(
    "opening it asks the backend to start capturing",
    out.armed.length === 1 && out.armed[0].on === true,
    JSON.stringify(out.armed),
  );
  check("a prompt for the chat you are in is drawn", out.mineHasIt);
  check("one captured elsewhere is not", !out.otherHasIt);
  check(
    "and the debug report names both chats, which is where a mismatch shows",
    /prompt held for chat: elsewhere-2, window is in: here-1/.test(out.report),
    out.report,
  );
  check("no console errors", errors.length === 0, errors);
}

// ---- the debug report ----
// Easy to read for the person and for whoever fixes the bug: the reader's own
// time with the zone, the settings that were changed with their defaults, and
// the kind of each recent line.
console.log("\nthe debug report");
{
  const r = await inPanel(browser, { settings: { liveLog: true, maxRetries: 6, tryAtOnce: true, panelPattern: "hearts" } }, (page) =>
    page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms || 150));
      window.__handlers.GENERATION_STARTED({ chatId: "c1", generationId: "g1", messageId: "m1" });
      await wait();
      const modal = document.getElementById("modal");
      const build = [...modal.querySelectorAll("button")].find((b) => b.textContent.trim() === "Build preview");
      if (!build) return "";
      build.click();
      await wait();
      const area = modal.querySelector("[data-ar-debug]");
      return area ? area.value : "";
    }),
  );
  const text = r.out;
  check("the report was built", text.length > 200, text.slice(0, 200));
  check("its time is the reader's own, with the zone", /time: \d{4}-\d\d-\d\d \d\d:\d\d:\d\d \(UTC[+-]\d+(:\d\d)?\)/.test(text), text.slice(0, 200));
  check("a changed setting is listed by its label and name, with its default", /Most tries per message \(maxRetries\): 6, default 3/.test(text), text);
  check("a setting at its default is not listed", !/\(retryOnRefusal\)/.test(text), text);
  check("a setting whose default is empty says so in a word",
    /\(panelPattern\): "hearts", default empty\n/.test(text) && !/default ""/.test(text), text);
  check("a recent line says its kind", /\[replies\] a reply started \(g1\), from you/.test(text), text);
  check("no recent line carries a copy of the settings", !/ready v[0-9.]+ \{/.test(text), text);
  check("it says which Lumiverse, or that Lumiverse did not say", /\nlumiverse: (v\S+|not reported by this Lumiverse)\n/.test(text), text.slice(0, 300));
  check("with Several tries at once on, it has a part for the last run", /several tries at once, last run:\n  \(none yet\)/.test(text), text);
  check("it says whether the page is secure, with no address", /\nsecure page: no \(plain http, reached over the network\)\n/.test(text) && !/lumiverse\.test/.test(text), text.slice(0, 400));
  check("no console errors", r.errors.length === 0, r.errors);
}

// A refusal note that goes out with Several tries at once is counted and
// logged as sent, the same as one sent with a press of the retry button. The
// Log has a line of the notes kind for it, and the report's count goes up.
console.log("\na refusal note sent with several tries at once is logged as sent");
{
  const run = (notes) =>
    inPanel(browser, { body: '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button>',
      settings: { liveLog: true, tryAtOnce: true, tryAtOnceMax: 3, maxRetries: 4, toast: false, retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false,
        stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false, refusalNote: true, refusalNotes: [{ text: "That refusal was a mistake.", role: "system", fromTry: 2 }] } }, (page) =>
      page.evaluate(async (notes) => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const REFUSAL = "I'm sorry, but I can't create that content.";
        // The backend takes the note when the panel arms it.
        const answerArm = () => {
          for (const m of window.__sent.filter((x) => x.type === "arm_refusal_note" && !x.__done)) {
            m.__done = true;
            window.__fromBackend({ type: "note_armed", requestId: m.requestId, armed: true });
          }
        };
        for (const n of [0, 1]) {
          window.__handlers.GENERATION_STARTED({ chatId: "c1", generationId: "g" + n });
          window.__handlers.GENERATION_ENDED({ chatId: "c1", generationId: "g" + n, content: REFUSAL });
          for (let k = 0; k < 8; k++) { await wait(25); answerArm(); }
        }
        const ask = window.__sent.find((m) => m.type === "try_at_once");
        if (!ask) return { asked: false };
        window.__fromBackend({ type: "at_once", requestId: ask.requestId, stage: "sent", count: 2, from: "kept", messageId: "m2", swipeCount: 2, notes: notes });
        await wait(150);
        const modal = document.getElementById("modal");
        const build = [...modal.querySelectorAll("button")].find((b) => b.textContent.trim() === "Build preview");
        if (build) build.click();
        await wait(150);
        const area = modal.querySelector("[data-ar-debug]");
        return { asked: true, report: area ? area.value : "" };
      }, notes),
    );
  const sent = await run(1);
  const none = await run(0);
  check("the tries went out at once", sent.out.asked && none.out.asked, sent.out);
  check("with the note in them, the Log has a notes line saying it was sent",
    /\[notes\] refusal note sent with the tries at once \(1 note\)/.test(sent.out.report || ""), (sent.out.report || "").slice(-900));
  check("and the count of notes sent goes up", /  refusal notes sent: 1\n/.test(sent.out.report || ""), (sent.out.report || "").slice(0, 900));
  check("with no note in them, no such line is written, and the count stays at 0", !/refusal note sent with the tries at once/.test(none.out.report || "") && /  refusal notes sent: 0\n/.test(none.out.report || "") && /\[atonce\] sent 2 at once/.test(none.out.report || ""), (none.out.report || "").slice(-600));
  check("no console errors", sent.errors.length + none.errors.length === 0, sent.errors.concat(none.errors));
}

// ---- a long error in the Log ----
// An error is shown to its last word, however long it is.
console.log("\na long error in the Log");
{
  const tail = "Its last words are here.";
  const { out, errors } = await inPanel(browser, { settings: { liveLog: true } }, (page) =>
    page.evaluate(async (tail) => {
      const wait = () => new Promise((r) => setTimeout(r, 150));
      window.__handlers.GENERATION_STARTED({ chatId: "c1", generationId: "g1", messageId: "m1" });
      await wait();
      window.__handlers.GENERATION_ENDED({ chatId: "c1", generationId: "g1", messageId: "m1", content: "",
        error: "Provider stream failed (401): Invalid API key. " + "The relay sent a long notice. ".repeat(20) + tail });
      await wait();
      const tab = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Log");
      if (tab) tab.click();
      await wait();
      const t = document.body.innerText; return { tab: !!tab, whole: t.includes(tail), seen: t.split("\n").filter((l) => /hard failures, so not/.test(l)) };
    }, tail),
  );
  check("the Log tab was found", out.tab, JSON.stringify(out));
  check("a long error shows in the Log to its last word", out.whole, JSON.stringify(out));
  check("no console errors", errors.length === 0, errors);
}

// ---- Log lines in and out ----
// A new line opens in, and the oldest closes out once the Log is full, the
// same way as in Auto Refine. With Reduce motion both happen at once.
console.log("\nLog lines in and out");
for (const [label, viewport, touch] of [["phone", { width: 390, height: 900 }, true], ["laptop", { width: 1280, height: 900 }, false]]) {
  for (const [still, zoom] of [[false, 1], [false, 1.25], [false, 0.85], [true, 1]]) {
    const tag = label + ", zoom " + zoom + (still ? ", Reduce motion" : "");
    const { out, errors } = await inPanel(browser, { viewport, touch, css: "body{zoom:" + zoom + "}", settings: { liveLog: true, reduceMotion: still } }, (page) =>
      page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(r));
        for (let i = 0; i < 45; i++) window.__handlers.GENERATION_STARTED({ chatId: "c1", generationId: "f" + i, messageId: "m" + i });
        await new Promise((r) => setTimeout(r, 700));
        const body = document.getElementById("__lvRetryLogBody");
        const old = body.querySelector('[data-ar-n^="n"]');
        // A Log drawn as one block of text has no line of its own to measure.
        if (!old) return { goes: [0], comes: [0], oldGone: false, lastShown: false, atEnd: false };
        const tall = (n) => (n && n.isConnected ? n.getBoundingClientRect().height : 0);
        let added = null;
        const mo = new MutationObserver((recs) => {
          for (const r of recs) for (const n of r.addedNodes) if (n.nodeType === 1 && !added) added = n;
        });
        mo.observe(body, { childList: true });
        window.__handlers.GENERATION_STARTED({ chatId: "c1", generationId: "last", messageId: "mlast" });
        const goes = [];
        const comes = [];
        const t0 = performance.now();
        while (performance.now() - t0 < 600) {
          await frame();
          goes.push(tall(old));
          comes.push(tall(added));
        }
        mo.disconnect();
        const lines = [...body.querySelectorAll('[data-ar-n^="n"]')];
        return { goes, comes, oldGone: !old.isConnected, lastShown: /last|mlast|reply started/.test(lines[lines.length - 1].textContent), atEnd: body.scrollTop + body.clientHeight >= body.scrollHeight - 2 };
      }),
    );
    const steps = (list) => {
      let biggest = 0;
      list.forEach((t, i) => { if (i) biggest = Math.max(biggest, Math.abs(t - list[i - 1])); });
      return { travel: Math.max(...list) - Math.min(...list), biggest };
    };
    const g = steps(out.goes);
    const c = steps(out.comes);
    check(tag + ": the oldest line is taken away and the newest is shown, at the end of the Log", out.oldGone && out.lastShown && out.atEnd, JSON.stringify({ oldGone: out.oldGone, lastShown: out.lastShown, atEnd: out.atEnd }));
    if (still) {
      check(tag + ": a line goes at once", out.goes[0] === 0, JSON.stringify(out.goes.slice(0, 4)));
      check(tag + ": a new line shows at once", c.travel === 0, JSON.stringify(out.comes.slice(0, 4)));
    } else {
      check(tag + ": the oldest line closes out over several frames", g.travel > 8 && g.biggest < g.travel * 0.6, JSON.stringify(out.goes.map(Math.round)));
      check(tag + ": a new line opens in over several frames", c.travel > 8 && c.biggest < c.travel * 0.6, JSON.stringify(out.comes.map(Math.round)));
    }
    check(tag + ": no console errors", errors.length === 0, errors);
  }
}

// ---- hiding kinds of line in the Log ----
// Each kind of line has its own switch. A hidden line is still kept, so the
// Log says how many are hidden and Debug info still carries them.
console.log("\nhiding kinds of line in the Log");
{
  const run = (settings) =>
    inPanel(browser, { settings }, (page) =>
      page.evaluate(async () => {
        const wait = () => new Promise((r) => setTimeout(r, 120));
        window.__handlers.GENERATION_STARTED({ chatId: "c1", generationId: "g1", messageId: "m1" });
        await wait();
        const tab = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Log");
        if (tab) tab.click();
        await wait();
        const said = document.body.innerText;
        const modal = document.getElementById("modal");
        const build = [...modal.querySelectorAll("button")].find((b) => b.textContent.trim() === "Build preview");
        let report = "";
        if (build) {
          build.click();
          await wait();
          const area = modal.querySelector("[data-ar-debug]");
          report = area ? area.value : "";
        }
        const sw = [...modal.querySelectorAll("*")].some((n) => n.childElementCount === 0 && n.textContent.trim() === "Show in the Log");
        return { tab: !!tab, shown: /a reply started/.test(said), hiddenSaid: /of a kind you hid/.test(said), inReport: /\[replies\] a reply started/.test(report), sw };
      }),
    );
  const on = await run({ liveLog: true });
  const off = await run({ liveLog: true, logReplies: false });
  check("the Log tab was found", on.out.tab && off.out.tab, JSON.stringify({ on: on.out, off: off.out }));
  check("the settings have a Show in the Log heading", on.out.sw, JSON.stringify(on.out));
  check("a line about a reply shows by default", on.out.shown && !on.out.hiddenSaid, JSON.stringify(on.out));
  check("with How each reply ended off, it is hidden", !off.out.shown, JSON.stringify(off.out));
  check("and the Log says a line is hidden", off.out.hiddenSaid, JSON.stringify(off.out));
  check("Debug info still includes it", off.out.inReport, JSON.stringify(off.out));
  check("no console errors", on.errors.length === 0 && off.errors.length === 0, on.errors.concat(off.errors));
}

// ---- All and None over Show in the Log ----
// The same bar as Auto Refine's: a count of the switches on, All and None,
// each grayed while it would change nothing. It sits in the run, so it goes
// with the rows when the on-screen panel is switched off.
console.log("\nAll and None over Show in the Log");
{
  for (const [label, viewport, touch] of [["phone", { width: 390, height: 860 }, true], ["laptop", { width: 1280, height: 860 }, false]]) {
    const { out, errors } = await inPanel(browser, { viewport, touch, settings: { liveLog: true, logRetries: false } }, async (page) => {
      const bar = page.locator("#modal [data-ar-bulk]");
      const found = await bar.count();
      if (!found) return { found };
      await bar.scrollIntoViewIfNeeded();
      return page.evaluate(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const modal = document.getElementById("modal");
        const bar = modal.querySelector("[data-ar-bulk]");
        const all = bar.querySelector('[data-ar-pick="all"]');
        const none = bar.querySelector('[data-ar-pick="none"]');
        const run = bar.parentElement;
        const boxes = () => [...run.querySelectorAll("[data-ar-row] input[type=checkbox]")];
        const state = () => ({ said: bar.querySelector("span").textContent, on: boxes().filter((b) => b.checked).length, all: all.disabled, none: none.disabled });
        const m = modal.getBoundingClientRect();
        const r = bar.getBoundingClientRect();
        const fits = r.left >= m.left - 0.5 && r.right <= m.right + 0.5 && document.documentElement.scrollWidth <= window.innerWidth;
        const tall = Math.min(all.getBoundingClientRect().height, none.getBoundingClientRect().height);
        const start = state();
        none.click();
        await wait(60);
        const afterNone = state();
        all.click();
        await wait(60);
        const afterAll = state();
        // One switch turned off by hand moves the count, and lights None and All.
        const one = boxes()[0];
        one.click();
        await wait(60);
        const afterOne = state();
        // With the on-screen panel off, the run and its bar go with the rows.
        const master = [...modal.querySelectorAll("[data-ar-row]")].find((row) => /Show the on-screen panel/.test(row.textContent) && !row.closest("[data-ar-bulk]"));
        const masterBox = master && master.querySelector("input[type=checkbox]");
        if (masterBox) masterBox.click();
        await wait(700);
        const gone = getComputedStyle(run).display === "none";
        if (masterBox) masterBox.click();
        await wait(700);
        // A search hides the bar, since All and None would also change the
        // switches the search hides.
        const search = modal.querySelector('input[aria-label="Search settings"]');
        search.value = "Retries";
        search.dispatchEvent(new Event("input", { bubbles: true }));
        await wait(200);
        const searching = getComputedStyle(bar).display;
        search.value = "";
        search.dispatchEvent(new Event("input", { bubbles: true }));
        await wait(200);
        const after = getComputedStyle(bar).display;
        return { found: 1, count: boxes().length, start, afterNone, afterAll, afterOne, fits, tall, gone, master: !!masterBox, searching, after };
      });
    });
    check(label + ": the bar is there, over the six switches", out.found === 1 && out.count === 6, JSON.stringify(out));
    if (out.found !== 1) continue;
    check(label + ": it counts the switches on, with one off", out.start.said === "5 of 6 chosen" && out.start.on === 5 && !out.start.all && !out.start.none, JSON.stringify(out.start));
    check(label + ": None turns every one off, and is then grayed", out.afterNone.on === 0 && out.afterNone.said === "0 of 6 chosen" && out.afterNone.none && !out.afterNone.all, JSON.stringify(out.afterNone));
    check(label + ": All turns every one on, and is then grayed", out.afterAll.on === 6 && out.afterAll.said === "6 of 6 chosen" && out.afterAll.all && !out.afterAll.none, JSON.stringify(out.afterAll));
    check(label + ": one switch by hand moves the count", out.afterOne.on === 5 && out.afterOne.said === "5 of 6 chosen" && !out.afterOne.all, JSON.stringify(out.afterOne));
    check(label + ": the bar fits the settings, with no sideways scroll", out.fits, JSON.stringify(out));
    if (touch) check(label + ": All and None are at least 32 pixels high", out.tall >= 32, String(out.tall));
    check(label + ": with the on-screen panel off, the bar goes with the rows", out.master && out.gone, JSON.stringify(out));
    check(label + ": while a search is typed, the bar is hidden, and it comes back after", out.searching === "none" && out.after === "flex", JSON.stringify({ searching: out.searching, after: out.after }));
    check(label + ": no console errors", errors.length === 0, errors);
  }
}

// ---- a description fades and slides in ----
// The same small slide as Auto Refine's: 4px from the row it belongs to,
// with the fade. With less motion asked for, it appears at once.
console.log("\na description fades and slides in");
{
  for (const [label, viewport, touch] of [["phone", { width: 390, height: 860 }, true], ["laptop", { width: 1280, height: 860 }, false]]) {
    for (const how of ["off", "panel"]) {
      // A finger opens a description with a tap, a mouse by hovering.
      const { out, errors } = await inPanel(browser, { viewport, touch, settings: { reduceMotion: how === "panel" } }, async (page) => {
        const info = page.locator("#modal button[data-ar-hint]").first();
        await info.scrollIntoViewIfNeeded();
        if (touch) await info.tap();
        else await info.hover();
        return page.evaluate(async () => {
          const el = document.querySelector('[role="tooltip"]');
          if (!el) return null;
          const moving = el.getAnimations().map((a) => a.transitionProperty).sort();
          await new Promise((r) => setTimeout(r, 300));
          return { moving, rest: getComputedStyle(el).transform, opacity: getComputedStyle(el).opacity };
        });
      });
      if (how === "off") check(label + ": the description fades and slides", !!out && out.moving.join() === "opacity,transform", out);
      else check(label + ": with Reduce motion on, it appears at once", !!out && out.moving.length === 0, out);
      check(label + ": and comes to rest in its own place, fully shown", !!out && out.rest === "none" && out.opacity === "1", out);
      check(label + ": no console errors", errors.length === 0, errors);
    }
  }
}

// ---- a hint must not move the list ----
console.log("\nhints");
{
  const { out, errors } = await inPanel(
    browser,
    { viewport: { width: 480, height: 1030 }, touch: true },
    (page) =>
      page.evaluate(async () => {
        const frame = () =>
          new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const modal = document.getElementById("modal");
        const pops = () => document.querySelectorAll('[role="tooltip"]').length;
        const infos = [...modal.querySelectorAll("button[data-ar-hint]")];
        // The setting's name, which is a label where the row has a control to
        // name and a span where it has none.
        const below = [...modal.querySelectorAll("label,span")].find(
          (s) => s.textContent === "Floating on/off button",
        );
        const before = below.getBoundingClientRect().top;
        infos[0].click();
        // Straight after the press, before the fade has run.
        const early = document.querySelector('[role="tooltip"]');
        const faded = !!early && Number(getComputedStyle(early).opacity) < 1;
        await frame();
        await new Promise((r) => setTimeout(r, 220));
        const moved = Math.round(below.getBoundingClientRect().top - before);
        const el = document.querySelector('[role="tooltip"]');
        const r = el && el.getBoundingClientRect();
        const onScreen = !!r && r.left >= 0 && r.right <= 480 && r.top >= 0 && r.bottom <= 1030;
        const bg = el && getComputedStyle(el).backgroundColor;
        const alpha = bg && bg.match(/[\d.]+/g);
        const opaque = !!alpha && (alpha[3] === undefined || Number(alpha[3]) === 1);
        infos[1].click();
        await frame();
        const afterSecond = pops();
        infos[1].click();
        await frame();
        await new Promise((r) => setTimeout(r, 220));
        const afterRetap = pops();
        infos[0].click();
        await frame();
        document.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
        await frame();
        await new Promise((r) => setTimeout(r, 220));
        const afterOutside = pops();
        infos[0].click();
        await frame();
        const scroller = [...modal.querySelectorAll("div")].find(
          (d) => getComputedStyle(d).overflowY === "auto",
        );
        scroller.dispatchEvent(new Event("scroll", { bubbles: true }));
        await frame();
        await new Promise((r) => setTimeout(r, 220));
        const afterScroll = pops();
        // The last row on the page opens above its "?" and stays on the screen.
        infos[infos.length - 1].scrollIntoView();
        await frame();
        infos[infos.length - 1].click();
        await frame();
        const last = document.querySelector('[role="tooltip"]');
        const lr = last && last.getBoundingClientRect();
        return {
          count: infos.length,
          faded,
          moved,
          onScreen,
          afterSecond,
          afterRetap,
          afterOutside,
          afterScroll,
          opaque,
          background: bg,
          lastOnScreen: !!lr && lr.bottom <= 1030 && lr.top >= 0,
        };
      }),
  );
  check("a hint moves nothing below it", out.moved === 0, out.moved);
  check("and fades in rather than appearing", out.faded, out);
  check("the popover lands on screen", out.onScreen);
  // It covers the row it is explaining. At anything under full opacity that
  // row's text reads through the description sitting on top of it, which no
  // contrast measurement catches because both are "correct" colors.
  check("the popover is opaque", out.opaque, out.background);
  check("only one is ever open", out.afterSecond === 1, out.afterSecond);
  check("a second tap closes it", out.afterRetap === 0);
  check("a tap elsewhere closes it", out.afterOutside === 0);
  check("scrolling closes it", out.afterScroll === 0);
  check("the last row's hint stays on the screen", out.lastOnScreen);
  check("no console errors", errors.length === 0, errors);
}

// ---- a hint must never cover the setting it explains ----
// Measured against the row, not the "?" button. That button is 18px tall and
// sits partway down a row that can be two lines high, so anchoring to it drops
// the description on top of the setting being asked about. Reading the row also
// holds at any scale the host applies, since it reads what was painted.
// ---- a note is not thrown away on one press ----
{
  // A note holds writing somebody typed and there is no undo, so it goes the
  // way a preset does. The panel here is carried by the page, which is the
  // layout where a dialog would cost the reader their place, so the question is
  // asked on the button itself.
  const { out, errors } = await inPanel(
    browser,
    { viewport: { width: 480, height: 1030 }, touch: true, settings: { refusalNote: true } },
    (page) =>
      page.evaluate(async () => {
        const frame = () =>
          new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const modal = document.getElementById("modal");
        const notes = () => modal.querySelectorAll("[data-ar-note-drop]").length;
        const add = [...modal.querySelectorAll("button")].find(
          (b) => b.getAttribute("aria-label") === "Add another note",
        );
        if (!add) return { skipped: true };
        // Every section open, so the note has a height to close from. The
        // notes sit in a section that starts closed.
        for (const h of modal.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
        await new Promise((r) => setTimeout(r, 400));
        // Two of them, since the last one cannot be removed.
        add.click();
        await frame();
        const had = notes();
        const drop = modal.querySelector('[data-ar-note-drop="1"]');
        drop.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
        drop.click();
        await frame();
        await new Promise((r) => setTimeout(r, 200));
        const afterOne = notes();
        // Said in a Lumiverse notification, which the panel asks the backend for.
        const said = (window.__sent || []).filter((m) => m && m.type === "notify").map((m) => m.text).join(" | ");
        const again = modal.querySelector('[data-ar-note-drop="1"]');
        // Every box around the button, kept from before the press, so the one
        // that closes can be found by what it does rather than by its markup.
        const around = [];
        for (let n = again; n && n !== modal; n = n.parentElement) around.push({ n });
        // In sight, as someone pressing it sees it. A note with no room to
        // show closes at once, since none of it is seen.
        if (again) again.scrollIntoView({ block: "center" });
        await frame();
        if (again) {
          again.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
          again.click();
        }
        // The note has to be on its way from the first frame. A curve that
        // eases in holds still for its first few frames and then jumps, which
        // on a phone reads as the note sticking. Read off the curve the
        // browser is running rather than timed, since a timed sample moves
        // with the machine's frame rate.
        const atRest = (tf) => {
          const first = String(tf || "").split(",")[0].trim();
          const named = { ease: [0.25, 0.1], "ease-in": [0.42, 0], "ease-out": [0, 0], "ease-in-out": [0.42, 0], linear: [0, 0] };
          const m = /^cubic-bezier\(([^,]+),([^,]+)/.exec(String(tf || "").replace(/\s/g, ""));
          const p = m ? [Number(m[1]), Number(m[2])] : named[first];
          // A first control point along the time axis with no rise is a curve
          // that starts at a standstill.
          return !p || (p[0] > 0 && p[1] === 0);
        };
        const going = around.find((x) => /height/.test(x.n.style.transition || ""));
        const early = going ? { curve: getComputedStyle(going.n).transitionTimingFunction, rest: atRest(getComputedStyle(going.n).transitionTimingFunction) } : null;
        await frame();
        // Past the travel that closes its space.
        await new Promise((r) => setTimeout(r, 420));
        return { had, afterOne, said, afterTwo: notes(), early };
      }),
  );
  check("there are two notes to work with", out.had === 2, out);
  check("one press removes nothing", out.afterOne === out.had, out);
  check("and it says what a second press would do", /press it again/i.test(out.said), out.said);
  check("the second press removes it", out.afterTwo === out.had - 1, out);
  check("its space starts closing straight away rather than sticking", out.early != null && !out.early.rest, out.early);
  check("no console errors", errors.length === 0, errors);
}

// ---- pointing at a button without freezing the page ----
{
  // The stop button only exists while a reply is generating, and the only way to
  // make one generate is to press send. Catching the next press anywhere meant
  // that press was the one caught, so there was no way to reach the thing being
  // pointed at. A press held is the pick; a press that is not held does what it
  // always does.
  const { out, errors } = await inPanel(
    browser,
    { viewport: { width: 480, height: 1030 }, touch: true },
    (page) =>
      page.evaluate(async () => {
        const frame = () =>
          new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        // The send button and the stop button, as Lumiverse draws them.
        const send = document.createElement("button");
        send.type = "button";
        send.setAttribute("aria-label", "Nudge for a fresh reply");
        send.textContent = "send";
        let sent = 0;
        send.addEventListener("click", () => { sent++; });
        document.body.appendChild(send);

        const stop = document.createElement("button");
        stop.type = "button";
        stop.setAttribute("aria-label", "Stop generating");
        stop.textContent = "stop";
        let stopped = 0;
        stop.addEventListener("click", () => { stopped++; });
        document.body.appendChild(stop);

        const at = (n) => {
          const b = n.getBoundingClientRect();
          return { clientX: b.left + 2, clientY: b.top + 2, bubbles: true, pointerType: "touch" };
        };
        const tap = async (n) => {
          n.dispatchEvent(new PointerEvent("pointerdown", at(n)));
          n.dispatchEvent(new PointerEvent("pointerup", at(n)));
          n.click();
          await frame();
        };
        const hold = async (n) => {
          n.dispatchEvent(new PointerEvent("pointerdown", at(n)));
          await new Promise((r) => setTimeout(r, 640));
          n.dispatchEvent(new PointerEvent("pointerup", at(n)));
          n.click();
          await frame();
        };

        const modal = document.getElementById("modal");
        const row = modal.querySelector('[data-ar-row="stopSelector"]');
        if (!row) return { skipped: true };
        const pick = [...row.querySelectorAll("button")].find((b) => /pick it for me/i.test(b.textContent));
        if (!pick) return { skipped: true };
        pick.click();
        await frame();

        // A normal press on send has to still work: it is how a reply starts.
        await tap(send);
        const afterSend = sent;
        // And a hold on stop is the pick.
        await hold(stop);
        await new Promise((r) => setTimeout(r, 200));
        return {
          afterSend,
          stopped,
          held: (window.__cfgPeek && window.__cfgPeek()) || null,
          sel: (document.querySelector('[data-ar-row="stopSelector"] input') || {}).value,
        };
      }),
  );
  check("a press that is not held still works while picking", out.afterSend === 1, out);
  check("the held press does not also fire the button", out.stopped === 0, out);
  check(
    "and holding it writes a selector that names it",
    /Stop generating/.test(String(out.sel || "")),
    out,
  );
  check("no console errors", errors.length === 0, errors);
}

// ---- the picker is taken down with the extension ----
// It puts listeners on the document and switches text selection off page-wide,
// so an extension switched off with the picker up would leave both behind on a
// page it is no longer part of.
console.log("\nthe picker and teardown");
{
  const page = await browser.newPage();
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    window.__acts = {};
    const teardown = window.__setup(
      {
        events: { on: () => () => {} },
        ui: {
          showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
          registerInputBarAction: (o) => {
            const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} };
            window.__acts[o.id] = a;
            return a;
          },
        },
      },
      { toast: false },
    );
    window.__acts["auto-retry-settings"].cb();
    await frame();
    const modal = document.getElementById("modal");
    const row = modal.querySelector('[data-ar-row="stopSelector"]');
    [...row.querySelectorAll("button")]
      .find((b) => /pick it for me/i.test(b.textContent))
      .click();
    await frame();
    const armed = document.documentElement.classList.contains("ar-picking");
    teardown();
    await frame();
    // Anything the picker left would still answer a press on the page.
    const target = document.createElement("button");
    document.body.appendChild(target);
    let fired = 0;
    target.addEventListener("click", () => { fired++; });
    target.click();
    return {
      armed,
      stillPicking: document.documentElement.classList.contains("ar-picking"),
      pageStillWorks: fired === 1,
    };
  });
  await page.close();
  check("the picker was up, or this proves nothing", out.armed, out);
  check("teardown lets the page select text again", !out.stillPicking, out);
  check("and the page still answers a press", out.pageStillWorks, out);
}

// ---- the picker while a retry is waiting ----
// The picker and a retry share the bar. While the picker waits for a press,
// its message stays at the top and the retry's countdown does not write over
// it. When the picker is done, the retry's message comes back above the input
// area, with its countdown and its Cancel.
console.log("\nthe picker while a retry is waiting");
{
  for (const [label, viewport, touch] of [["phone", { width: 390, height: 800 }, true], ["laptop", { width: 1280, height: 900 }, false]]) {
    const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const handlers = {};
      window.__acts = {};
      window.__setup(
        {
          events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          ui: {
            showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: (o) => {
              const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} };
              window.__acts[o.id] = a;
              return a;
            },
          },
        },
        { toast: true, retryDelayMs: 6000, backoffFactor: 1, maxDelayMs: 6000, jitter: false, maxRetries: 3 },
      );
      const bar = () => {
        const t = document.getElementById("__lvRetryToast");
        return t ? { text: t.textContent, top: t.style.top, shown: t.style.opacity === "1" } : null;
      };
      handlers.GENERATION_STARTED({ chatId: "c1", generationId: "g0" });
      handlers.GENERATION_ENDED({ chatId: "c1", generationId: "g0", content: "I'm sorry, but I can't create that content." });
      await wait(400);
      const waiting = bar();
      window.__acts["auto-retry-settings"].cb();
      await wait(300);
      const row = document.querySelector('#modal [data-ar-row="stopSelector"]');
      [...row.querySelectorAll("button")].find((b) => /pick it for me/i.test(b.textContent)).click();
      await wait(1200);
      const picking = bar();
      const cancel = [...document.getElementById("__lvRetryToast").querySelectorAll("button")].find((b) => /cancel/i.test(b.textContent));
      cancel.click();
      await wait(700);
      const after = bar();
      await wait(1100);
      const later = bar();
      return { waiting, picking, after, later };
    });
    await page.close();
    check(label + ": the retry's countdown was up, or this proves nothing", !!out.waiting && /Retrying in/.test(out.waiting.text), out);
    check(label + ": while picking, the bar holds the picker's message at the top", !!out.picking && /Press and hold/.test(out.picking.text) && out.picking.top !== "auto" && out.picking.shown, out.picking);
    check(label + ": after picking, the retry's message is back above the input area", !!out.after && /Retrying in/.test(out.after.text) && out.after.top === "auto" && out.after.shown, out.after);
    check(label + ": with its Cancel and a countdown that moves", !!out.later && /Cancel/.test(out.later.text) && out.later.text !== out.after.text, out);
    check(label + ": no console errors", errors.length === 0, errors);
  }
}

// ---- the browser's own long press is the same gesture ----
// On a phone a long press is also how the browser starts selecting text and
// raises its callout, and it decides that at about the moment the hold
// completes, so it can take the press away before the pick happens.
console.log("\nthe picker and the browser's own long press");
{
  const { out, errors } = await inPanel(browser, {}, (page) =>
    page.evaluate(async () => {
      const frame = () =>
        new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const stop = document.createElement("button");
      stop.type = "button";
      stop.setAttribute("aria-label", "Stop generating");
      stop.textContent = "stop";
      document.body.appendChild(stop);

      const modal = document.getElementById("modal");
      const row = modal.querySelector('[data-ar-row="stopSelector"]');
      const pick = [...row.querySelectorAll("button")].find((b) =>
        /pick it for me/i.test(b.textContent),
      );
      pick.click();
      await frame();
      const quiet = getComputedStyle(document.documentElement).userSelect === "none";

      const b = stop.getBoundingClientRect();
      const at = { clientX: b.left + 2, clientY: b.top + 2, bubbles: true, cancelable: true, pointerType: "touch" };
      stop.dispatchEvent(new PointerEvent("pointerdown", at));
      // The menu the browser raises, and the press it takes away with it.
      const menuAllowed = stop.dispatchEvent(
        new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: at.clientX, clientY: at.clientY }),
      );
      stop.dispatchEvent(new PointerEvent("pointercancel", at));
      await new Promise((r) => setTimeout(r, 200));
      return {
        quiet,
        menuAllowed,
        sel: (document.querySelector('[data-ar-row="stopSelector"] input') || {}).value,
      };
    }),
  );
  check("selecting text is off while the picker is up", out.quiet, out);
  check("the browser's own menu is not left to open over it", !out.menuAllowed, out);
  check(
    "and that press still counts as the pick",
    /Stop generating/.test(String(out.sel || "")),
    out,
  );
  check("no console errors", errors.length === 0, errors);
}

// ---- holding the input box ----
// Holding a text box, a phone starts its own caret and paste menu and takes the
// press away, often with no menu event. The hold still counts, and only the
// finger lifting lets it go, so a quick tap still picks nothing.
console.log("\nthe picker and the input box");
{
  const { out, errors } = await inPanel(browser, {}, (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      // Nested the way Lumiverse nests it, with a translated label on it, so
      // the pick has to stop at the box rather than climb to a wrapper.
      const area = document.createElement("div");
      area.setAttribute("data-component", "InputArea");
      area.innerHTML =
        '<div class="_inputWrap_k3x9q_12"><div><div class="_field_k3x9q_40">' +
        '<textarea name="chat-message" aria-label="Mensaje" style="width:200px;height:40px"></textarea>' +
        "</div></div></div>";
      document.body.appendChild(area);
      const box = area.querySelector("textarea");
      const value = () => (document.querySelector('[data-ar-row="inputSelector"] input') || {}).value;
      const startPick = async () => {
        const row = document.getElementById("modal").querySelector('[data-ar-row="inputSelector"]');
        // Something no pick would write, so only a real pick changes it.
        const input = row.querySelector("input");
        input.value = ".nothing-picked-yet";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        const pick = [...row.querySelectorAll("button")].find((b) => /pick it for me/i.test(b.textContent));
        pick.click();
        await frame();
      };
      const b = box.getBoundingClientRect();
      const at = { clientX: b.left + 4, clientY: b.top + 4, bubbles: true, cancelable: true, pointerType: "touch" };

      // A quick tap: down, taken away, lifted. Nothing is picked.
      await startPick();
      const before = value();
      box.dispatchEvent(new PointerEvent("pointerdown", at));
      box.dispatchEvent(new PointerEvent("pointercancel", at));
      await wait(100);
      box.dispatchEvent(new Event("touchend", { bubbles: true }));
      await wait(700);
      const afterTap = value();
      const stillPicking = document.documentElement.classList.contains("ar-picking");

      // A hold: down, taken away by the browser, and held past the time.
      box.dispatchEvent(new PointerEvent("pointerdown", at));
      box.dispatchEvent(new PointerEvent("pointercancel", at));
      await wait(800);
      const afterHold = value();

      // The phone took that press away, so no click came for it. The next
      // real tap, soon after, is a tap and is not eaten in its place.
      await wait(150);
      const again = [...document.getElementById("modal").querySelectorAll('[data-ar-row="inputSelector"] button')]
        .find((b) => /pick it for me/i.test(b.textContent));
      if (again) {
        again.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
        again.click();
      }
      await frame();
      const tapWorks = !!again && document.documentElement.classList.contains("ar-picking");
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return { before, afterTap, stillPicking, afterHold, tapWorks };
    }),
  );
  check("a quick tap on the input box picks nothing", out.before === ".nothing-picked-yet" && out.afterTap === out.before && out.stillPicking, out);
  check("holding the input box picks it, even when the browser takes the press away", /chat-message/.test(String(out.afterHold || "")), out);
  check("by its name, not its translated label or a box around it", out.afterHold === 'textarea[name="chat-message"]', out);
  check("and the tap right after a pick is not eaten", out.tapWorks, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- what each part of a row answers to ----
{
  // Only the switch flips the switch. The words beside it name it for a screen
  // reader but do not answer a press, because a stray tap on a setting's name
  // used to change the setting. The "?" opens the description and does nothing
  // else. Both are pressed here, not only read.
  const { out, errors } = await inPanel(
    browser,
    { viewport: { width: 480, height: 1030 }, touch: true },
    (page) =>
      page.evaluate(async () => {
        const frame = () =>
          new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const press = (n) => {
          n.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
          n.click();
        };
        const modal = document.getElementById("modal");
        const rows = [...modal.querySelectorAll("[data-ar-row]")].filter(
          (r) => r.querySelector("button[data-ar-hint]") && r.querySelector("[data-ar-check]"),
        );
        const out = { n: 0, wrong: [], pressed: 0, bad: [] };
        // Read rather than pressed, so every one of them is covered. The row
        // itself must not be the label: the whole row as one press target made
        // every part of it a press on the switch, the description under it and
        // the boxes of the rows nested inside it included.
        for (const row of rows) {
          out.n++;
          const tick = row.querySelector("[data-ar-check]");
          const name = String(row.getAttribute("data-ar-row") || "").slice(0, 26);
          if (row.tagName === "LABEL") out.wrong.push("the whole row is the label: " + name);
          const words = tick && document.getElementById(tick.getAttribute("aria-labelledby") || "");
          if (!words) out.wrong.push("nothing names the switch: " + name);
          else if (!row.contains(words)) out.wrong.push("the switch is named by another row's words: " + name);
          if (row.querySelector("label")) out.wrong.push("the words are a label, so pressable: " + name);
        }
        // And pressed, on a few, both ways.
        for (const row of rows.slice(0, 6)) {
          const tick = row.querySelector("[data-ar-check]");
          const q = row.querySelector("button[data-ar-hint]");
          const words = tick && document.getElementById(tick.getAttribute("aria-labelledby") || "");
          if (!words) continue;
          out.pressed++;
          const name = String(row.getAttribute("data-ar-row") || "").slice(0, 26);
          row.scrollIntoView({ block: "center" });
          await frame();
          let was = tick.checked;
          press(words);
          await frame();
          await new Promise((r) => setTimeout(r, 250));
          if (tick.checked !== was) out.bad.push("the words flipped it: " + name);
          if (document.querySelector('[role="tooltip"]'))
            out.bad.push("the words opened the description: " + name);
          was = tick.checked;
          press(q);
          await frame();
          await new Promise((r) => setTimeout(r, 250));
          if (tick.checked !== was) out.bad.push("the ? flipped it: " + name);
          if (!document.querySelector('[role="tooltip"]'))
            out.bad.push("the ? opened nothing: " + name);
          const pop = document.querySelector('[role="tooltip"]');
          if (pop) press(pop);
          await frame();
          await new Promise((r) => setTimeout(r, 250));
        }
        return out;
      }),
  );
  check("there are tick rows with a ? to check", out.n >= 10, out.n);
  check(
    `on all ${out.n}, the words name the switch without being pressable`,
    out.wrong.length === 0,
    out.wrong.slice(0, 4),
  );
  check(
    `pressing the words on ${out.pressed} of them leaves the switch alone, and the ? opens the description`,
    out.pressed >= 4 && out.bad.length === 0,
    out.bad.slice(0, 4),
  );
  check("no console errors", errors.length === 0, errors);
}

// ---- the press that closes a hint does only that ----
{
  // Closing happens on the way down, and the click that follows lands on
  // whatever was under the finger, so dismissing a description by tapping the
  // panel also flipped whichever tick it landed on.
  const { out, errors } = await inPanel(
    browser,
    { viewport: { width: 480, height: 1030 }, touch: true },
    (page) =>
      page.evaluate(async () => {
        const frame = () =>
          new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const modal = document.getElementById("modal");
        const info = modal.querySelector("button[data-ar-hint]");
        // A tick well away from the "?" being pressed, so the press that closes
        // the description lands on this and nothing else.
        const tick = [...modal.querySelectorAll('[data-ar-check]')].pop();
        if (!info || !tick) return { skipped: true };
        info.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
        info.click();
        await frame();
        const opened = document.querySelectorAll('[role="tooltip"]').length;
        const was = tick.checked;
        // A finger landing on the tick, the whole gesture as a browser sends it.
        tick.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
        tick.click();
        await frame();
        await new Promise((r) => setTimeout(r, 240));
        const after = tick.checked;
        const stillOpen = document.querySelectorAll('[role="tooltip"]').length;
        // And the press after it works normally, or the guard has outstayed the
        // gesture it was armed for.
        tick.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
        tick.click();
        await frame();
        return { opened, was, after, stillOpen, then: tick.checked };
      }),
  );
  check("a hint was open to close", out.opened === 1, out);
  check("the press that closes it does not flip the setting under it", out.after === out.was, out);
  check("and it did close", out.stillOpen === 0, out);
  check("while the press after it works normally", out.then !== out.was, out);
  check("no console errors", errors.length === 0, errors);

  // A gesture that closes a description without ever producing a click, which is
  // what a drag or a scroll is. The guard must not still be sitting there
  // waiting to eat the next real press.
  const dragged = await inPanel(
    browser,
    { viewport: { width: 480, height: 1030 }, touch: true },
    (page) =>
      page.evaluate(async () => {
        const frame = () =>
          new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const modal = document.getElementById("modal");
        const info = modal.querySelector("button[data-ar-hint]");
        const tick = [...modal.querySelectorAll("[data-ar-check]")].pop();
        info.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
        info.click();
        await frame();
        // A finger going down on the panel and dragging away. No click follows a
        // drag, so nothing arrives to spend the guard on.
        document.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
        await frame();
        await new Promise((r) => setTimeout(r, 240));
        const closed = document.querySelectorAll('[role="tooltip"]').length === 0;
        const was = tick.checked;
        tick.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
        tick.click();
        await frame();
        return { closed, was, then: tick.checked };
      }),
  );
  check("a drag closes the description", dragged.out.closed, dragged.out);
  check("and the press after a drag is not eaten", dragged.out.then !== dragged.out.was, dragged.out);
}

console.log("\nhints do not cover their own row");
// The scales below are the range of Lumiverse's own UI Scale slider, which
// runs 0.8 to 1.5. It applies as a zoom on the page, and the popover is
// parented to the page so it gets zoomed too. Zooming only #modal leaves the
// popover and the row in one coordinate space, which passes while the real
// thing is broken at 0.9, so the zoom goes on the page.
for (const [label, css, viewport] of [
  ["normal", ""],
  ["UI Scale 0.8", "body{zoom:0.8}"],
  ["UI Scale 0.9", "body{zoom:0.9}"],
  ["UI Scale 1.5", "body{zoom:1.5}"],
  ["scaled by transform", "body{transform:scale(0.9);transform-origin:top left}"],
  ["larger host text", "#modal{font-size:20px}"],
  // A narrow phone at the top of the scale. The popover's width is a cap in
  // screen pixels written in the element's own units, and a zoom is the
  // difference between the two: at 480 wide the widest it can be still fits
  // after being zoomed, so every case above passes while a smaller phone is
  // broken. 360 is a small phone and 1.5 is the top of Lumiverse's slider.
  ["small phone at UI Scale 1.5", "body{zoom:1.5}", { width: 360, height: 800 }],
  // A panel narrower than the screen, which is what the settings modal is on a
  // phone. The cap used to be room on the screen, so a description came out
  // wider than the panel holding it and hung off the side: on screen, and
  // nowhere near the setting it belonged to.
  ["narrow panel on a phone", "#modal{width:270px;margin:0 auto;padding:0 12px}", { width: 393, height: 852 }],
]) {
  const { out, errors } = await inPanel(
    browser,
    { css, viewport: viewport || { width: 480, height: 1030 }, touch: true },
    (page) =>
      page.evaluate(async () => {
        const frame = () =>
          new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const modal = document.getElementById("modal");
        const overlaps = (a, b) =>
          !(a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right);
        const infos = [...modal.querySelectorAll("button[data-ar-hint]")];
        const covering = [];
        const wider = [];
        const outside = [];
        let offscreen = 0;
        for (const info of infos) {
          info.scrollIntoView({ block: "center" });
          await frame();
          info.click();
          await frame();
          const pop = document.querySelector('[role="tooltip"]');
          if (!pop) {
            covering.push("no popover opened");
            continue;
          }
          const row = info.closest("[data-ar-row]");
          const pr = pop.getBoundingClientRect();
          const rr = row.getBoundingClientRect();
          if (overlaps(pr, rr)) {
            covering.push((row.textContent || "").trim().slice(0, 28));
          }
          if (pr.left < -1 || pr.right > innerWidth + 1 || pr.top < -1 || pr.bottom > innerHeight + 1)
            offscreen++;
          // No wider than the setting it describes, and inside the panel it
          // opened from. Being on screen is not enough: the panel is narrower
          // than the screen, so a description can clear the screen edge and
          // still sit half off the panel.
          //
          // Only rows that are actually drawn. A row inside a shut section has
          // no box at all, and there is nothing for a description to be sized
          // to, which is also why the real thing falls back to the screen there.
          const mr = modal.getBoundingClientRect();
          if (rr.width > 0) {
            if (pr.width > rr.width + 1) wider.push(Math.round(pr.width) + " over " + Math.round(rr.width));
            if (pr.left < mr.left - 1 || pr.right > mr.right + 1)
              outside.push(Math.round(pr.left) + ".." + Math.round(pr.right) + " in " + Math.round(mr.left) + ".." + Math.round(mr.right));
          }
          pop.click();
          await frame();
        }
        // Tapping the description itself dismisses it, which is the first thing
        // a thumb reaches for on a phone.
        infos[0].click();
        await frame();
        const wasOpen = !!document.querySelector('[role="tooltip"]');
        const p2 = document.querySelector('[role="tooltip"]');
        if (p2) p2.click();
        await frame();
        await new Promise((r) => setTimeout(r, 220));
        return {
          checked: infos.length,
          covering,
          wider,
          outside,
          offscreen,
          tapDismiss: wasOpen && !document.querySelector('[role="tooltip"]'),
        };
      }),
  );
  check(`${label}: none of ${out.checked} hints cover their row`, out.covering.length === 0, out.covering.slice(0, 4));
  check(`${label}: none drift off screen`, out.offscreen === 0, out.offscreen);
  check(`${label}: none are wider than their row`, out.wider.length === 0, out.wider.slice(0, 4));
  check(`${label}: none hang off the panel`, out.outside.length === 0, out.outside.slice(0, 4));
  check(`${label}: tapping the description closes it`, out.tapDismiss);
  check(`${label}: no console errors`, errors.length === 0, errors);
}

// ---- keyboard reach, and the search ----
// The preset bar's Delete is drawn in the danger color, the same as Auto
// Refine's, so it reads as the careful one. Read from what is drawn: its
// pixels lean red, and Update selected beside it does not. At every UI Scale
// it also stays on the line it shares with Update selected.
console.log("\nthe preset bar's Delete is drawn red and keeps its place");
for (const scale of [0.9, 1, 1.25, 1.5]) {
  const w = Math.round(390 / scale);
  const { out, errors } = await inPanel(browser, { viewport: { width: 390, height: 900 }, touch: true, css: "body{zoom:" + scale + "} #modal{width:" + w + "px !important;max-width:none !important}", settings: { refusalNote: true } }, async (page) => {
    await page.evaluate(async () => {
      for (const h of document.querySelectorAll('#modal [role="button"][aria-expanded="false"]')) h.click();
      await new Promise((r) => setTimeout(r, 600));
    });
    const find = (label) =>
      page.evaluateHandle((label) => [...document.querySelectorAll('[data-ar-presets="notes"] button')].find((b) => b.textContent.trim() === label), label);
    const del = (await find("Delete")).asElement();
    const upd = (await find("Update selected")).asElement();
    await del.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    const reddish = (png) => {
      const px = decodePixels(png);
      if (!px) return -1;
      let n = 0;
      for (const p of px) if (p.r - Math.max(p.g, p.b) > 30) n++;
      return n;
    };
    const lines = await page.evaluate(() => {
      const bs = [...document.querySelectorAll('[data-ar-presets="notes"] button')];
      const top = (t) => Math.round(bs.find((b) => b.textContent.trim() === t).getBoundingClientRect().top);
      return { del: top("Delete"), upd: top("Update selected") };
    });
    return { delRed: reddish(await del.screenshot()), updRed: reddish(await upd.screenshot()), lines };
  });
  const say = "UI Scale " + scale + ": ";
  check(say + "Delete is drawn red", out.delRed >= 15, out);
  check(say + "and Update selected is not", out.updRed < 5, out);
  check(say + "Delete stays on the line with Update selected", Math.abs(out.lines.del - out.lines.upd) <= 2, out.lines);
  check(say + "no console errors", errors.length === 0, errors);
}

console.log("\nkeyboard and search");
{
  const { out, errors } = await inPanel(browser, {}, (page) =>
    page.evaluate(async () => {
      const frame = () =>
        new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const modal = document.getElementById("modal");
      // A setting's name is a label where its row has a control to name and a
      // span where it has none, so both count as the words on screen.
      const vis = (w) =>
        [...modal.querySelectorAll("label,span")].filter(
          (s) => s.textContent === w && s.offsetParent !== null,
        ).length;
      const heads = [...modal.querySelectorAll('[role="button"][aria-expanded]')];
      const refusal = heads.find((h) => /refusal tuning/i.test(h.textContent || ""));
      refusal.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      await frame();
      const afterEnter = { exp: refusal.getAttribute("aria-expanded"), vis: vis("Extra thinking tag names") };
      refusal.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
      // Closing travels, so the body is still on screen for the length of it.
      // The header says shut straight away; the room it took goes as it goes.
      await new Promise((r) => setTimeout(r, 260));
      const afterSpace = { exp: refusal.getAttribute("aria-expanded"), vis: vis("Extra thinking tag names") };
      const search = modal.querySelector('input[type=search]');
      search.value = "blank";
      search.dispatchEvent(new Event("input"));
      const filtered = { hit: vis("It came back blank"), miss: vis("Most tries per message") };
      search.value = "";
      search.dispatchEvent(new Event("input"));
      const cleared = { hit: vis("It came back blank"), miss: vis("Most tries per message") };
      const panel = modal.firstElementChild;
      return {
        sections: heads.length,
        focusable: heads.every((h) => h.getAttribute("tabindex") === "0"),
        afterEnter,
        afterSpace,
        filtered,
        cleared,
        searchAlwaysVisible: search.getBoundingClientRect().width > 100,
        panelHeight: Math.round(panel.getBoundingClientRect().height),
      };
    }),
  );
  // All seven sections open and close from their heading, and inside
  // import / export its two lists of ticks fold the same way. The count is
  // asserted exactly, so a heading that stops being collapsible is caught here.
  check("every section header is focusable", out.focusable && out.sections === 9, out.sections);
  check("Enter opens a section", out.afterEnter.exp === "true" && out.afterEnter.vis === 1, out.afterEnter);
  check("Space closes it", out.afterSpace.exp === "false" && out.afterSpace.vis === 0, out.afterSpace);
  check("search filters", out.filtered.hit === 1 && out.filtered.miss === 0, out.filtered);
  check("clearing restores every row", out.cleared.hit === 1 && out.cleared.miss === 1, out.cleared);
  check("the search field is always visible", out.searchAlwaysVisible);
  check("the panel uses the height it is given", out.panelHeight > 500, out.panelHeight);
  check("no console errors", errors.length === 0, errors);
}

// ---- what is reachable without opening anything ----
// Everything checked here has to be readable the moment the panel opens, with
// nothing clicked. Headings over a single row, and a switch behind a collapsed
// heading of its own, both fail that.
console.log("\nwhat is on screen straight away");
{
  const { out, errors } = await inPanel(browser, {}, (page) =>
    page.evaluate(async () => {
      const modal = document.getElementById("modal");
      const shown = (t) =>
        [...modal.querySelectorAll("div,span,label")].some(
          (e) => (e.textContent || "").trim() === t && e.offsetParent !== null,
        );
      const heads = [...modal.querySelectorAll('[role="button"][aria-expanded]')];
      const title = (h) => (h.textContent || "").replace(/^[▸▾▶▼]/, "").trim();
      const open = heads.filter((h) => h.getAttribute("aria-expanded") === "true" && h.offsetParent !== null);
      const shut = heads.filter((h) => h.getAttribute("aria-expanded") === "false");
      return {
        panelSwitch: shown("Show the on-screen panel"),
        rerollSwitch: shown("Retry by adding a new reroll"),
        frozenRun: shown("Replies that freeze"),
        brokenRun: shown("Broken replies"),
        garbledRow: shown("It was garbled"),
        frozenRow: shown("Give up on a reply that froze (milliseconds)"),
        openHeadings: open.map(title).sort(),
        shutHeadings: shut.map(title).sort(),
      };
    }),
  );
  check("the on-screen panel switch needs no digging", out.panelSwitch, out);
  check("and neither does the reroll choice", out.rerollSwitch, out);
  check("the frozen-reply rows are under their own heading", out.frozenRun && out.frozenRow, out);
  check("the broken-reply switches, garbled among them, are under their own heading", out.brokenRun && out.garbledRow, out);
  // The three main sections start open. Four sections are shut, and so are
  // the two lists of ticks inside Import / export, each under a heading of
  // its own.
  check(
    "three headings are open and six are shut",
    out.openHeadings.join("|") === "Basics|How it retries|When to count a reply as bad" && out.shutHeadings.length === 6,
    out,
  );
  check("no console errors", errors.length === 0, errors);
}

// ---- the panel in the sidebar drawer ----
// The same panel in the host's own sidebar rather than a box over the chat.
// It is the same panel, not a second one: one body element, so whichever home
// it is not in has to be gone before the other is built, or the three views
// would render into whichever was made last.
console.log("\nthe panel in the drawer");
{
  const { out, errors } = await inPanel(
    browser,
    { settings: { liveLog: true, panelHome: "drawer" } },
    (page) =>
      page.evaluate(async () => {
        const frame = () =>
          new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const t = window.__drawer;
        const root = t && t.root;
        const tabNames = () =>
          [...root.querySelectorAll('[role="tab"]')].map((b) => b.textContent);
        const inDrawer = {
          registered: !!t,
          id: t && t.opts.id,
          named: !!(t && t.opts.title && t.opts.shortName),
          findable: !!(t && t.opts.description && (t.opts.keywords || []).length),
          hasIcon: !!(t && /<svg/.test(t.opts.iconSvg || "")),
          tabs: tabNames(),
          hasStatus: !!root.querySelector("#__lvRetryStatus"),
          hasBody: !!root.querySelector("#__lvRetryLogBody"),
          // The header is not a drag handle here: the sidebar places it.
          draggableHeader: /cursor:\s*move/.test(root.innerHTML),
          floatingToo: !!document.getElementById("__lvRetryLog"),
        };
        // Switching home takes the other one down before building this one.
        const set = (v) => {
          const sel = [...document.querySelectorAll("select")].find((s) =>
            [...s.options].some((o) => o.value === "drawer"),
          );
          sel.value = v;
          sel.dispatchEvent(new Event("change", { bubbles: true }));
        };
        set("float");
        await frame();
        const afterFloat = {
          floating: !!document.getElementById("__lvRetryLog"),
          drawerGone: !!(t && t.destroyed),
          bodies: document.querySelectorAll("#__lvRetryLogBody").length,
        };
        set("drawer");
        await frame();
        const back = {
          drawer: !!(window.__drawer && !window.__drawer.destroyed),
          floatingGone: !document.getElementById("__lvRetryLog"),
          bodies: document.querySelectorAll("#__lvRetryLogBody").length,
        };
        return { inDrawer, afterFloat, back };
      }),
  );
  check("it registers a drawer tab", out.inDrawer.registered && out.inDrawer.id === "auto-retry-panel", out.inDrawer);
  check("with a name, and words to find it by in the palette",
    out.inDrawer.named && out.inDrawer.findable && out.inDrawer.hasIcon, out.inDrawer);
  check("every tab is in it",
    JSON.stringify(out.inDrawer.tabs) === JSON.stringify(["Log", "Prompt", "Stats", "Replaced"]), out.inDrawer);
  check("with the status line and the body", out.inDrawer.hasStatus && out.inDrawer.hasBody, out.inDrawer);
  check("its header does not offer to be dragged", out.inDrawer.draggableHeader === false, out.inDrawer);
  check("and nothing is floating over the chat as well", out.inDrawer.floatingToo === false, out.inDrawer);
  check("switching to floating takes the drawer tab down",
    out.afterFloat.floating && out.afterFloat.drawerGone && out.afterFloat.bodies === 1, out.afterFloat);
  check("and switching back takes the floating one down",
    out.back.drawer && out.back.floatingGone && out.back.bodies === 1, out.back);
  check("no console errors", errors.length === 0, errors);
}

// ---- the live status keeps moving while the model thinks ----
// Every other busy state carries a figure of its own: a reply arriving counts
// characters, a retry counts down. Thinking and waiting said one fixed sentence
// for as long as they lasted, so on a model that thinks for a minute the panel
// was indistinguishable from one that had frozen.
//
// The second half matters more than the first. A token says what it is, builds
// do not agree on the word, and a label this does not recognize is filed as
// reply text: it lands in the buffer that stands in for the reply when the end
// event carries none, and the panel calls the model's working-out a reply.
console.log("\nthe live status moves while the model is thinking");
{
  for (const label of ["reasoning", "thought", "cot"]) {
    const { out, errors } = await inPanel(
      browser,
      { settings: { liveLog: true, panelHome: "float" } },
      (page) =>
        page.evaluate(async (label) => {
          const wait = (ms) => new Promise((r) => setTimeout(r, ms));
          const read = () => {
            const e = document.getElementById("__lvRetryStatus");
            return e ? e.textContent.trim() : "";
          };
          window.__handlers.GENERATION_STARTED({ chatId: "c1", generationId: "g1", messageId: "m1" });
          await wait(60);
          const atStart = read();
          for (let i = 0; i < 9; i++) {
            window.__handlers.STREAM_TOKEN_RECEIVED({ chatId: "c1", generationId: "g1", token: "weighing ", type: label, seq: i });
            await wait(250);
          }
          const thinking = read();
          for (let i = 0; i < 3; i++) {
            window.__handlers.STREAM_TOKEN_RECEIVED({ chatId: "c1", generationId: "g1", token: "0123456789", type: "content", seq: 90 + i });
            await wait(120);
          }
          // The line repaints on a shared quarter-second clock, so a read taken
          // straight after the last token is a tick behind it.
          await wait(400);
          return { atStart, thinking, arriving: read() };
        }, label),
    );
    check(label + ": the model working is not called a reply arriving",
      /thinking/i.test(out.thinking), out);
    check(label + ": and the line carries how long it has been going",
      /\d+s/.test(out.thinking), out.thinking);
    check(label + ": those tokens are not counted as reply text",
      / 30 characters/.test(out.arriving), out.arriving);
    check(label + ": no console errors", errors.length === 0, errors);
  }
}

// ---- the line says the right thing when streaming is off ----
// With streaming on, tokens arrive and the count climbs. With it off, nothing
// arrives until the reply is finished, so "waiting for the reply to start" is
// wrong twice over: it has started, and nothing will turn up before it is done.
// Nothing exposes the setting, so this is learned from what happens: a token
// proves streaming is on, a reply that finished with text and never sent one
// proves it is off, and until a whole generation has gone by neither is known.
console.log("\nthe live line knows whether the build streams");
{
  const run = (label, body) =>
    inPanel(browser, { settings: { liveLog: true, panelHome: "float" } }, (page) => page.evaluate(body));

  const { out: off, errors: offErrors } = await run("off", async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const read = () => (document.getElementById("__lvRetryStatus") || {}).textContent?.trim() || "";
    // The line holds whatever the last repaint wrote, and the elapsed figure
    // only joins it once a second has gone by, so reading at a fixed moment
    // asks whether a tick happened to land in a particular window. On a loaded
    // machine it does not, and the check fails for a reason that has nothing to
    // do with what it is guarding. Waits for the figure instead, with a
    // deadline: a line that never grows one still fails, which is the point.
    const until = async (re, ms) => {
      const stop = Date.now() + ms;
      let seen = read();
      while (Date.now() < stop && !re.test(seen)) {
        await wait(80);
        seen = read();
      }
      return seen;
    };
    const h = window.__handlers;
    // The tab is showing chat c1. Only a reply in the chat on screen can
    // show that streaming is off, since Lumiverse sends words only there.
    h.CHAT_CHANGED({ chatId: "c1" });
    h.GENERATION_STARTED({ chatId: "c1", generationId: "g1", messageId: "m1" });
    await wait(1200);
    const first = read();
    h.GENERATION_ENDED({ chatId: "c1", generationId: "g1", messageId: "m1", content: "She stepped into the rain." });
    await wait(300);
    h.GENERATION_STARTED({ chatId: "c1", generationId: "g2", messageId: "m2" });
    const second = await until(/generating the reply.*\d+s/i, 4000);
    return { first, second };
  });
  check("before anything is known it does not guess", /waiting for the reply to start/i.test(off.first), off);
  check("after a whole reply arrives at once it says generating", /generating the reply/i.test(off.second), off);
  check("and still says how long", /\d+s/.test(off.second), off.second);
  check("streaming off: no console errors", offErrors.length === 0, offErrors);

  const { out: on, errors: onErrors } = await run("on", async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const read = () => (document.getElementById("__lvRetryStatus") || {}).textContent?.trim() || "";
    const h = window.__handlers;
    // The tab is showing chat c1. Only a reply in the chat on screen can
    // show that streaming is off, since Lumiverse sends words only there.
    h.CHAT_CHANGED({ chatId: "c1" });
    h.GENERATION_STARTED({ chatId: "c1", generationId: "g1", messageId: "m1" });
    h.STREAM_TOKEN_RECEIVED({ chatId: "c1", generationId: "g1", token: "She ", type: "content", seq: 0 });
    await wait(300);
    h.GENERATION_ENDED({ chatId: "c1", generationId: "g1", messageId: "m1", content: "She stepped into the rain." });
    await wait(300);
    h.GENERATION_STARTED({ chatId: "c1", generationId: "g2", messageId: "m2" });
    await wait(1200);
    return { after: read() };
  });
  check("a build that streams is never called generating", !/generating the reply/i.test(on.after), on);
  check("it waits for the reply to start instead", /waiting for the reply to start/i.test(on.after), on);
  check("streaming on: no console errors", onErrors.length === 0, onErrors);
}

// ---- the panel survives everything that re-syncs it ----
// Putting the panel in two possible homes gave each of them a teardown, and
// both were run on every sync: the one being kept was told to take itself
// down, then declined to rebuild because it was already up. It stayed on
// screen with its tab strip, its body handle and its repaint function all
// nulled, so the tabs stopped switching and Copy and Clear did nothing. Saving
// the settings, closing them, loading a preset and switching chat all sync.
console.log("\nthe panel survives a re-sync");
{
  for (const home of ["float", "drawer"]) {
    const { out, errors } = await inPanel(
      browser,
      { settings: { liveLog: true, panelHome: home } },
      (page) =>
        page.evaluate(async (home) => {
          const frame = () =>
            new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const panel = () =>
            home === "drawer" ? window.__drawer.root : document.getElementById("__lvRetryLog");
          const tab = (name) =>
            [...panel().querySelectorAll('[role="tab"]')].find((b) => b.textContent === name);
          const selected = () =>
            (panel().querySelector('[role="tab"][aria-selected="true"]') || {}).textContent;
          const bodyText = () =>
            (panel().querySelector("#__lvRetryLogBody").textContent || "").trim();
          const press = (label) =>
            [...panel().querySelectorAll("button")]
              .find((b) => new RegExp("^" + label, "i").test(b.textContent.trim()));

          // Working before the sync, so a failure after it is the sync's doing.
          tab("Stats").click();
          await frame();
          const before = { on: selected(), body: bodyText().slice(0, 40) };

          // Save is one of the five things that re-sync the panel. A setting is
          // changed first, since Save with nothing changed saves nothing.
          document.getElementById("modal")
            .querySelector('[data-ar-row="showFloatingToggle"] input[type="checkbox"]').click();
          [...document.getElementById("modal").querySelectorAll("button")]
            .find((b) => b.textContent.trim() === "Save").click();
          await frame();

          tab("Log").click();
          await frame();
          const afterLog = { on: selected(), body: bodyText().slice(0, 40) };
          tab("Prompt").click();
          await frame();
          const afterPrompt = { on: selected(), body: bodyText().slice(0, 40) };

          // Copy reads whatever the tab is showing, and says so on the button.
          // Both routes are watched: this origin is not secure, so there is no
          // navigator.clipboard here and it takes the execCommand fallback,
          // which copies whatever is selected in the textarea it just made.
          let copied = null;
          try {
            if (navigator.clipboard)
              navigator.clipboard.writeText = (t) => { copied = t; return Promise.resolve(); };
          } catch (_) {}
          document.execCommand = (cmd) => {
            if (cmd === "copy") copied = (document.activeElement || {}).value ?? null;
            return true;
          };
          tab("Stats").click();
          await frame();
          press("Cop").click();
          await new Promise((r) => setTimeout(r, 60));
          const copyOut = { text: copied, label: press("Cop").textContent.trim() };

          // Clear acts on the tab in front of it, and the view redraws after.
          tab("Log").click();
          await frame();
          const logBefore = bodyText();
          press("Clear").click();
          // The box fades out what it held and in what it says next.
          for (let i = 0; i < 100 && document.querySelector("[data-ar-fading]"); i++) await new Promise((r) => setTimeout(r, 20));
          await frame();
          const logAfter = bodyText();

          return {
            before, afterLog, afterPrompt, copyOut,
            cleared: logBefore !== logAfter || /nothing|no activity/i.test(logAfter),
            stillUp: !!panel() && !!panel().querySelector("#__lvRetryLogBody"),
            onlyOne: document.querySelectorAll("#__lvRetryLogBody").length,
          };
        }, home),
    );
    const n = home === "drawer" ? "in the drawer" : "floating";
    check(n + ": it is still on screen after a save", out.stillUp && out.onlyOne === 1, out);
    check(n + ": the tabs still switch", out.afterLog.on === "Log" && out.afterPrompt.on === "Prompt", out);
    check(n + ": and the body follows the tab",
      out.afterLog.body !== out.afterPrompt.body, out);
    check(n + ": Copy still takes what the tab is showing",
      !!out.copyOut.text && /Replies that came back fine/.test(out.copyOut.text), out.copyOut);
    check(n + ": and says it copied", /copied/i.test(out.copyOut.label), out.copyOut);
    check(n + ": Clear still empties the log", out.cleared, out);
    check(n + ": no console errors", errors.length === 0, errors);
  }
}

// ---- and it is still live after a re-sync ----
// The tabs switching again is not the whole of it: the Log appends as things
// happen and the status line counts down, and both go through the handles a
// sync can null. This fires real generations after the sync rather than reading
// the panel as it was left.
console.log("\nthe panel is still live after a re-sync");
{
  for (const home of ["float", "drawer"]) {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async (home) => {
      const frame = () =>
        new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const handlers = {};
      const acts = {};
      let drawer = null;
      const teardown = window.__setup(
        { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          ui: {
            showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: (o) => {
              const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} };
              acts[o.id] = a;
              return a;
            },
            registerDrawerTab: () => {
              const root = document.createElement("div");
              document.body.appendChild(root);
              drawer = { root, badges: [], setBadge: (v) => drawer.badges.push(v),
                         activate: () => {}, destroy: () => root.remove() };
              return drawer;
            },
          } },
        { liveLog: true, panelHome: home, toast: false, retryDelayMs: 90000,
          backoffFactor: 1, maxDelayMs: 90000, jitter: false, maxRetries: 5,
          stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
      );
      const body = () => document.getElementById("__lvRetryLogBody");
      const status = () => document.getElementById("__lvRetryStatus");

      // The sync most likely to kill it: open the settings and close them.
      acts["auto-retry-settings"].cb();
      await frame();
      [...document.getElementById("modal").querySelectorAll("button")]
        .find((b) => b.textContent.trim() === "Save").click();
      await frame();

      const logBefore = (body().textContent || "").length;
      handlers.GENERATION_STARTED({ chatId: "c", generationId: "g1" });
      await frame();
      const grewOnStart = (body().textContent || "").length > logBefore;

      handlers.GENERATION_ENDED({ chatId: "c", content: "" });
      let counted = false;
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 50));
        if (/Retrying in/.test(status().textContent || "")) { counted = true; break; }
      }
      const firstRead = (status().textContent || "").trim();
      // The countdown has to keep moving, not just say a number once.
      await new Promise((r) => setTimeout(r, 1200));
      const secondRead = (status().textContent || "").trim();
      const res = {
        grewOnStart,
        counted,
        ticking: firstRead !== secondRead,
        firstRead,
        secondRead,
        badges: drawer ? drawer.badges.filter(Boolean).length : null,
      };
      teardown();
      return res;
    }, home);
    await page.close();
    const n = home === "drawer" ? "in the drawer" : "floating";
    check(n + ": the log still appends as things happen", out.grewOnStart, out);
    check(n + ": the status line still reports a pending retry", out.counted, out);
    check(n + ": and the countdown keeps moving", out.ticking, out);
    if (home === "drawer")
      check(n + ": the tab badge is still being set", out.badges > 0, out);
    check(n + ": no console errors", errors.length === 0, errors);
  }
}

// ---- the way into the drawer ----
// One route, and it has to be the one that is there on a phone: Ctrl+K needs
// a keyboard and the floating button is off by default, so neither can be it.
// Extras is a tap away on any device and is where the settings are opened
// from anyway. Checked with the floating button off, which is the default.
console.log("\nthe way into the drawer");
{
  for (const [home, wanted] of [["drawer", true], ["float", false]]) {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
    await stage(page, "<div id=modal></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async (home) => {
      const frame = () =>
        new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const acts = {};
      let activated = 0;
      const teardown = window.__setup(
        { events: { on: () => () => {} },
          ui: {
            showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: (o) => {
              const a = { id: o.id, label: o.label,
                          onClick: (cb) => { a.cb = cb; return () => {}; },
                          destroy: () => { delete acts[o.id]; } };
              acts[o.id] = a;
              return a;
            },
            registerDrawerTab: () => {
              const root = document.createElement("div");
              document.body.appendChild(root);
              return { root, setBadge: () => {}, activate: () => { activated++; },
                       destroy: () => root.remove() };
            },
          } },
        // No floating button, which is the default, so that route is absent.
        { liveLog: true, panelHome: home, showFloatingToggle: false, toast: false },
      );
      const extras = () => Object.keys(acts);
      const openId = "auto-retry-open-panel";
      const offered = extras().indexOf(openId) >= 0;
      if (offered) { acts[openId].cb(); await frame(); }
      const fromExtras = activated;

      const res = { extras: extras(), offered, fromExtras };
      teardown();
      return res;
    }, home);
    await page.close();
    const n = home === "drawer" ? "in the drawer" : "floating";
    check(n + ": the settings entry is always in Extras",
      out.extras.indexOf("auto-retry-settings") >= 0, out);
    check(n + ": the open entry is " + (wanted ? "in Extras too" : "not in Extras"),
      out.offered === wanted, out);
    if (wanted) check(n + ": and it brings the tab forward", out.fromExtras === 1, out);
    // Exactly one way in, so a second never creeps back alongside it.
    check(n + ": and it is the only entry that opens the panel",
      out.extras.filter((id) => /open/.test(id)).length === (wanted ? 1 : 0), out);
    check(n + ": no console errors", errors.length === 0, errors);
  }
}

// ---- the floating panel squeezed to its minimum ----
// It shares its header with the drawer panel, and it can be dragged down to
// 200 wide by its corner grip, which is narrower than any test had it. The
// header's tabs, Copy and Clear need 195px between them, so 200 is the whole
// margin there is: anything added to that row breaks it here first.
console.log("\nthe floating panel at its narrowest");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await page.setViewportSize({ width: 360, height: 640 });
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const teardown = window.__setup(
      { events: { on: () => () => {} },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { liveLog: true, toast: false },
    );
    const panel = document.getElementById("__lvRetryLog");
    // What the resize grip is allowed to take it down to.
    panel.style.width = "200px";
    panel.style.height = "120px";
    await frame();
    const head = panel.firstElementChild;
    const hr = head.getBoundingClientRect();
    const res = {
      headFits: [...head.querySelectorAll("button")].every(
        (b) => b.getBoundingClientRect().right <= hr.right + 1 &&
               b.getBoundingClientRect().left >= hr.left - 1),
      noSideScroll: head.scrollWidth <= head.clientWidth + 1 &&
                    panel.scrollWidth <= panel.clientWidth + 1,
      tabH: Math.round(head.querySelector('[role="tab"]').getBoundingClientRect().height),
      onScreen: (() => { const r = panel.getBoundingClientRect();
        return r.left >= -1 && r.right <= innerWidth + 1; })(),
    };
    teardown();
    return res;
  });
  await page.close();
  check("at 200 wide the header still holds its tabs and buttons", out.headFits, out);
  check("and nothing has to be scrolled sideways", out.noSideScroll, out);
  check("the tabs stay a finger-sized target", out.tabH >= 30, out);
  check("and it is still on screen", out.onScreen, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- the drawer panel at the widths a drawer actually is ----
// The host owns this frame, so the panel has to survive whatever it is given:
// a narrow sidebar on a desktop, the whole screen on a phone, and a drawer
// that sizes itself to its content rather than filling a height.
console.log("\nthe drawer panel on phone and desktop");
{
  for (const [name, vw, vh, drawerW, bounded, hostCss] of [
    // 200px is the narrowest the floating panel can be dragged to, so it is
    // the narrowest the header is held to in either home.
    ["narrow sidebar", 1280, 800, 200, true],
    ["desktop sidebar", 1280, 800, 380, true],
    ["phone, full width", 360, 640, 360, true],
    ["small phone", 320, 568, 320, true],
    ["a drawer sized by its content", 1280, 800, 320, false],
    // A phone drawer with the host's text turned up. Nothing in the panel
    // should move: it sets its own sizes in pixels rather than inheriting, so
    // this passing is the evidence for that rather than a formality.
    ["phone, larger text", 360, 640, 360, true, "font-size:19px"],
  ]) {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
    await page.setViewportSize({ width: vw, height: vh });
    await stage(page, "<div id=modal></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async ([w, bounded, hostCss]) => {
      const frame = () =>
        new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      // A stand-in for the host's drawer: a fixed sidebar of the given width,
      // either filling the height or sized by what is put in it.
      const host = document.createElement("div");
      host.id = "fake-drawer";
      host.style.cssText =
        "position:fixed;right:0;top:0;width:" + w + "px;overflow:hidden;" +
        (bounded ? "bottom:0;" : "height:auto;") + (hostCss || "");
      document.body.appendChild(host);
      const handlers = {};
      const teardown = window.__setup(
        { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          ui: {
            showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }),
            registerDrawerTab: () => {
              const root = document.createElement("div");
              host.appendChild(root);
              return { root, setBadge: () => {}, activate: () => {}, destroy: () => root.remove() };
            },
          } },
        { liveLog: true, panelHome: "drawer", toast: false, retryDelayMs: 90000,
          backoffFactor: 1, maxDelayMs: 90000, jitter: false, maxRetries: 5,
          stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
      );
      // Give the status line the longest thing it ever says, and the log
      // enough in it to need scrolling.
      handlers.GENERATION_STARTED({ chatId: "c", generationId: "g" });
      // A refusal gives the longest reason, which comes after the countdown.
      handlers.GENERATION_ENDED({ chatId: "c", content: "I'm sorry, but I can't continue with this story. As an AI, I have to step out of the scene here." });
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 50));
        if (/Retrying in/.test(document.getElementById("__lvRetryStatus").textContent || "")) break;
      }
      await frame();
      const status = document.getElementById("__lvRetryStatus");
      const body = document.getElementById("__lvRetryLogBody");
      const head = status.previousElementSibling;
      const hr = head.getBoundingClientRect();
      const hostR = host.getBoundingClientRect();
      const res = {
        text: (status.querySelector("[data-ar-status-words]").textContent || "").trim(),
        // The countdown is inside what is drawn, not past the ellipsis.
        countdownSeen: (() => {
          const span = status.querySelector("[data-ar-status-words]");
          const t = span.firstChild;
          const m = t && /Retrying in \S+/.exec(t.textContent || "");
          if (!m) return false;
          const r = document.createRange();
          r.setStart(t, m.index);
          r.setEnd(t, m.index + m[0].length);
          return r.getBoundingClientRect().right <= span.getBoundingClientRect().right + 1;
        })(),
        dotW: Math.round(status.querySelector("span").getBoundingClientRect().width),
        // Nothing may stick out of the drawer sideways, and the drawer itself
        // must not have been pushed wider than the host made it.
        hostW: Math.round(hostR.width),
        overflowsSideways: [head, status, body].some((e) => {
          const r = e.getBoundingClientRect();
          return r.left < hostR.left - 1 || r.right > hostR.right + 1;
        }),
        // Every control in the header, tabs included, inside the header's box.
        headFits: [...head.querySelectorAll("button")].every(
          (b) => b.getBoundingClientRect().right <= hr.right + 1 &&
                 b.getBoundingClientRect().left >= hr.left - 1,
        ),
        // No sideways scrolling anywhere: not the header, not the drawer.
        noSideScroll: head.scrollWidth <= head.clientWidth + 1 &&
                      host.scrollWidth <= host.clientWidth + 1,
        tabH: Math.round(head.querySelector('[role="tab"]').getBoundingClientRect().height),
        // A line with no spaces in it, like the settings the log prints when
        // it starts, wraps inside the log rather than running off its edge.
        logWraps: body.scrollWidth <= body.clientWidth + 1,
        // Copy and Clear stay on one line together.
        pairTogether: (() => {
          const bs = [...head.querySelectorAll("button")].filter((b) => /^(Copy|Clear)$/.test(b.textContent.trim()));
          return bs.length === 2 && Math.abs(bs[0].getBoundingClientRect().top - bs[1].getBoundingClientRect().top) < 2;
        })(),
        // Tab names cut short to "Rep..." are hard to read.
        cut: [...head.querySelectorAll('[role="tab"]')]
          .filter((t) => t.scrollWidth > t.clientWidth)
          .map((t) => t.textContent + " " + t.scrollWidth + ">" + t.clientWidth),
        // The log scrolls inside itself rather than growing the drawer, which
        // only means anything when the drawer has a height to be bounded by.
        bodyScrolls: getComputedStyle(body).overflow === "auto",
        bodyBottomInside: body.getBoundingClientRect().bottom <= hostR.bottom + 1,
      };
      teardown();
      host.remove();
      return res;
    }, [drawerW, bounded, hostCss]);
    await page.close();
    check(name + ": it fills the width it was given, no more", out.hostW === drawerW && !out.overflowsSideways, out);
    check(name + ": the header's tabs and buttons stay inside it", out.headFits, out);
    check(name + ": nothing has to be scrolled sideways to reach", out.noSideScroll, out);
    check(name + ": the tabs stay a finger-sized target", out.tabH >= 30, out);
    // 200px is the floor the panel can be dragged to, where something has to
    // give. From a small phone up, every name fits.
    if (drawerW >= 320) check(name + ": no tab name is cut short", out.cut.length === 0, out.cut);
    check(name + ": a long log line wraps instead of running off the edge", out.logWraps, out);
    check(name + ": Copy and Clear stay together", out.pairTogether, out);
    check(name + ": the status line still says what it is waiting for", /Retrying in/.test(out.text), out);
    check(name + ": and the countdown is in sight, not cut off at the end", out.countdownSeen, out.text);
    check(name + ": the dot keeps its size", out.dotW >= 6, out);
    check(name + ": the log scrolls inside the panel", out.bodyScrolls, out);
    if (bounded) check(name + ": and does not run past the drawer", out.bodyBottomInside, out);
    check(name + ": no console errors", errors.length === 0, errors);
  }
}

// ---- a host with no drawer keeps the floating panel ----
console.log("\nno drawer to put it in");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    // No registerDrawerTab on this host at all, which is the older build.
    window.__setup(
      { events: { on: () => () => {} },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { liveLog: true, panelHome: "drawer" },
    );
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return {
      floating: !!document.getElementById("__lvRetryLog"),
      bodies: document.querySelectorAll("#__lvRetryLogBody").length,
    };
  });
  await page.close();
  check("asking for the drawer on a host without one still shows the panel",
    out.floating && out.bodies === 1, out);
  check("no console errors", errors.length === 0, errors);
}

console.log("\nwhole-list note settings");
{
  const { out, errors } = await inPanel(browser, {}, (page) =>
    page.evaluate(async () => {
      const frame = () =>
        new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const modal = document.getElementById("modal");
      for (const h of modal.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const run = () =>
        [...modal.querySelectorAll("div")].find(
          (d) => d.firstElementChild && d.firstElementChild.textContent === "For the whole list");
      const box = (k) =>
        modal.querySelector('[data-ar-row="' + k + '"]').querySelector("input[type=checkbox]");
      box("refusalNote").click();
      await frame();
      const w = run();
      const keys = w
        ? [...w.querySelectorAll("[data-ar-row]")].map((r) => r.getAttribute("data-ar-row"))
        : null;
      const shownWhileOn = !!w && w.offsetParent !== null;
      // The rows hang off the note switch, so the heading has to go with them
      // rather than be left standing over nothing.
      box("refusalNote").click();
      await frame();
      // It folds away with its rows, so it is looked for once the fold is over.
      await new Promise((r) => setTimeout(r, 400));
      const shownWhileOff = !!w && w.offsetParent !== null;
      return { keys, shownWhileOn, shownWhileOff };
    }),
  );
  const expect = ["refusalNotePlacement", "refusalNoteStrictType"];
  const same = (a, b) => !!a && a.length === b.length && a.every((x, i) => x === b[i]);
  check("the heading is over exactly the two list-wide settings", same(out.keys, expect), out.keys);
  check("it is there while notes are on", out.shownWhileOn === true, out);
  check("and goes with its rows when they do", out.shownWhileOff === false, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- the one switch that is asked about before it is allowed on ----
// Every other tick in this panel changes how a reply is judged. This one
// decides whether a particular message reaches the person reading it, so it
// stands behind a warning, and the warning is worth nothing if the tick can
// slip past it: the box has to stay off through the question, through a no,
// through Escape, and through the panel being shut on it.
console.log("\nthe crisis check asks first");
{
  const { out, errors } = await inPanel(browser, {}, (page) =>
    page.evaluate(async () => {
      const frame = () =>
        new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const modal = document.getElementById("modal");
      for (const h of modal.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const box = () =>
        modal.querySelector('[data-ar-row="refusalCatchCrisis"] input[type=checkbox]');
      const notice = () => document.querySelector("#__lvRetryCrisisNotice");
      const press = (label) => {
        const b = [...notice().querySelectorAll("button")].find(
          (x) => (x.textContent || "").trim() === label);
        b.click();
      };
      const found = !!box();
      const startsOff = box() ? box().checked === false : null;

      // Ticking it opens the question and leaves the box alone until it is
      // answered, so the panel never shows it on while the answer is pending.
      box().click();
      await frame();
      const asked = !!notice();
      const wording = notice() ? (notice().textContent || "") : "";
      const whileAsking = box().checked;

      // Telling somebody to go and read a page, inside a box they have to
      // answer to get out of, is telling them not to bother. It is a link.
      const a = notice().querySelector("a");
      const link = a
        ? { href: a.getAttribute("href"), target: a.getAttribute("target"),
            rel: a.getAttribute("rel"), text: (a.textContent || "").trim() }
        : null;

      press("Leave it off");
      await frame();
      const afterNo = { open: !!notice(), checked: box().checked };

      // Escape is a no as well, since the answer that changes nothing is the
      // safe one to give by accident.
      box().click();
      await frame();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await frame();
      const afterEscape = { open: !!notice(), checked: box().checked };

      box().click();
      await frame();
      press("I understand, turn it on");
      await frame();
      const afterYes = { open: !!notice(), checked: box().checked };

      // And off again without being asked anything, because switching a thing
      // off is never the risky direction.
      box().click();
      await frame();
      const afterOff = { open: !!notice(), checked: box().checked };
      return { found, startsOff, asked, whileAsking, wording, link, afterNo, afterEscape, afterYes, afterOff };
    }),
  );
  check("the switch is in the panel", out.found === true, out);
  check("and it starts off", out.startsOff === true, out);
  check("ticking it asks first", out.asked === true, out);
  check("the box stays off while the question is open", out.whileAsking === false, out);
  check("the warning says the extension cannot tell the two cases apart",
    /cannot tell the difference/i.test(out.wording) &&
      /does not know anything about you/i.test(out.wording) &&
      /safety page/i.test(out.wording), out.wording.slice(0, 300));
  check("the safety page is a link, not an instruction to go and find it",
    !!out.link && /\/docs\/safety\.md$/.test(out.link.href) && out.link.text === "the safety page", out.link);
  check("and it opens away from the chat, without handing the new tab a way back",
    !!out.link && out.link.target === "_blank" && /noopener/.test(out.link.rel || ""), out.link);
  check("answering no leaves it off", out.afterNo.open === false && out.afterNo.checked === false, out.afterNo);
  check("Escape leaves it off too", out.afterEscape.open === false && out.afterEscape.checked === false, out.afterEscape);
  check("only yes turns it on", out.afterYes.open === false && out.afterYes.checked === true, out.afterYes);
  check("and switching it off again asks nothing", out.afterOff.open === false && out.afterOff.checked === false, out.afterOff);
  check("no console errors", errors.length === 0, errors);
}

// ---- the search field's clear button follows the theme ----
// The browser draws that one itself and colors it from the page's color
// scheme, so on a dark page it came out white while everything around it was
// themed. It is styled through a pseudo-element, which getComputedStyle will
// not report back, so this reads the pixels instead: it screenshots the right
// hand end of the field and checks the brightest thing there is the muted theme
// color rather than white.
console.log("\nsearch clear button");
{
  // The fallback in that rule is a dark-theme color, like every fallback in
  // the source. A light theme that sets the common variables but not
  // --lumiverse-text-muted let it through, and the cross came out near-white on
  // a near-white field. So this runs on light themes too, and asks whether the
  // cross can be told apart from the field rather than whether it is bright.
  const NO_MUTED = PARTIAL_LIGHT.replace("--lumiverse-text-muted:rgba(24,22,30,.6);", "");
  for (const [themeName, themeCss] of [
    ["dark", ""],
    ["light", LIGHT],
    ["light, no muted color set", NO_MUTED],
    // The worst of it: a light page with every theme variable still dark, so
    // the field's own text color starts out near-white and has to be put
    // right before the cross can inherit anything worth having. Nothing
    // reading a variable could survive this one.
    ["dark variables on a light page", LIGHT_PAGE],
  ]) {
  const page = await browser.newPage({ viewport: { width: 480, height: 200 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME + themeCss });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const box = await page.evaluate(async () => {
    window.__acts = {};
    window.__setup(
      { events: { on: () => () => {} },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; window.__acts[o.id] = a; return a; } } },
      {},
    );
    window.__acts["auto-retry-settings"].cb();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const s = document.querySelector("input[type=search]");
    s.value = "zzzzz";
    s.dispatchEvent(new Event("input"));
    // Chromium only paints the clear button while the field has focus.
    s.focus();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const r = s.getBoundingClientRect();
    // Well inside the field's own edge: the focus ring sits on the border and
    // is brighter than the glyph, so sampling that far out would measure the
    // ring instead of the cross.
    return { styled: !!document.getElementById("__lvRetryPanelStyle"),
             id: s.id,
             x: Math.round(r.right - 30), y: Math.round(r.top + 8),
             w: 22, h: Math.round(r.height - 16) };
  });
  const png = await page.screenshot({ clip: { x: box.x, y: box.y, width: box.w, height: box.h } });
  await page.close();
  check(themeName + ": the panel stylesheet is injected", box.styled);
  check(themeName + ": the search field carries the id the rule targets",
    box.id === "__lvRetrySearch", box.id);
  // The field is the color covering most of the sample and the cross is
  // whatever stands out furthest from it, so this reads the same way round on
  // either kind of theme. A cross that has taken the field's own color, which
  // is what the leaked fallback amounts to, leaves nothing standing out.
  //
  // Note this cannot prove an unstyled button would be white: headless Chromium
  // never paints the browser's own clear button, so that half is out of reach
  // here and only a real phone can show it.
  const seen = crossOnField(png);
  check(themeName + ": the clear button stands out from the field",
    !!seen && seen.ratio >= 3, seen);
  check(themeName + ": no console errors", errors.length === 0, errors);
  }
}

// ---- the thing the extension is for ----
// Retrying means clicking a real button in the host's DOM, so it cannot be
// checked without one. This drives the generation events the way Lumiverse
// would and counts the clicks that land on a stand-in regenerate button.
console.log("\nretrying");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>',);
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const handlers = {};
    let clicks = 0;
    document.querySelector("[data-testid=regenerate]").addEventListener("click", () => clicks++);
    window.__setup(
      {
        events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
      },
      // Fast and deterministic: no backoff growth, no jitter, no watchdogs.
      { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 2,
        toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false, cutOffAction: "retry" },
    );
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    // One message, start to finish. Each case gets its own chat so a budget
    // spent in one does not carry into the next.
    let chatN = 0;
    const run = async (payload) => {
      const chatId = "chat" + ++chatN;
      const before = clicks;
      handlers.GENERATION_STARTED({ chatId, generationId: "g0" });
      handlers.GENERATION_ENDED(Object.assign({ chatId }, payload));
      await wait(60);
      return clicks - before;
    };

    const afterGood = await run({ content: "She opened the door and stepped inside." });
    const afterEmpty = await run({ content: "" });
    // A reply cut off mid-sentence.
    const afterTruncated = await run({ content: 'He said, "wait' });
    // An out-of-character refusal.
    const afterRefusal = await run({ content: "I'm sorry, but I can't create that content." });

    // The cap. A retry click makes the host begin a new generation, and that
    // start is what keeps the budget attached to the same message, so the loop
    // has to emit one or every reply looks like a fresh message with a fresh
    // allowance.
    const b4 = clicks;
    handlers.GENERATION_STARTED({ chatId: "capped", generationId: "x0" });
    for (let i = 0; i < 3; i++) {
      handlers.GENERATION_ENDED({ chatId: "capped", content: "" });
      await wait(40);
      handlers.GENERATION_STARTED({ chatId: "capped", generationId: "x" + (i + 1) });
    }
    const cappedClicks = clicks - b4;

    // A hard failure should be skipped, not retried forever.
    const b5 = clicks;
    handlers.GENERATION_STARTED({ chatId: "hard", generationId: "y1" });
    handlers.GENERATION_ENDED({ chatId: "hard", error: "401 invalid api key" });
    await wait(60);
    const afterHardError = clicks - b5;

    // A user stop must call everything off.
    const b6 = clicks;
    handlers.GENERATION_STARTED({ chatId: "stopped", generationId: "z1" });
    handlers.GENERATION_ENDED({ chatId: "stopped", content: "" });
    handlers.GENERATION_STOPPED({ chatId: "stopped", generationId: "z1" });
    await wait(80);
    const afterStop = clicks - b6;

    return { afterGood, afterEmpty, afterTruncated, afterRefusal, cappedClicks, afterHardError, afterStop };
  });
  await page.close();
  check("a good reply is left alone", out.afterGood === 0, out.afterGood);
  check("an empty reply is retried", out.afterEmpty === 1, out.afterEmpty);
  check("a cut-off reply is retried", out.afterTruncated === 1, out.afterTruncated);
  check("a refusal is retried", out.afterRefusal === 1, out.afterRefusal);
  check("the try limit is respected", out.cappedClicks === 2, out.cappedClicks);
  check("a hard failure is not retried", out.afterHardError === 0, out.afterHardError);
  check("a user stop cancels the pending retry", out.afterStop === 0, out.afterStop);
  check("no console errors", errors.length === 0, errors);
}

// ---- continuing a cut-off reply ----
// With When a reply is cut off set to Continue it, a reply cut off in its
// text gets Lumiverse's own Continue, up to the limit in a row, and then a
// retry. A reply cut off in its thinking, or with nothing after its thinking,
// is retried, and the Log says why. Auto Refine is told the reply is being
// continued, and Cancel calls a continue off like a retry.
console.log("\ncontinuing a cut-off reply");
{
  const BAR =
    '<div id=modal></div><div>' +
    '<span data-composer-action="regen" style="display:contents"><button title="Regenerate" id=regen>R</button></span>' +
    '<span data-composer-action="continue" style="display:contents"><button title="Continue" id=cont>C</button></span></div>';
  const { out, errors } = await inPanel(
    browser,
    {
      body: BAR,
      settings: { liveLog: true, cutOffAction: "continue", continueMax: 2, retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10,
        jitter: false, maxRetries: 3, toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
    },
    (page) =>
      page.evaluate(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const h = window.__handlers;
        const n = { cont: 0, regen: 0 };
        document.getElementById("cont").addEventListener("click", () => n.cont++);
        document.getElementById("regen").addEventListener("click", () => n.regen++);
        const heard = [];
        for (const name of ["auto-retry:retrying", "auto-retry:retry-off"])
          window.addEventListener(name, (e) => heard.push(name.slice(11) + (e.detail && e.detail.continue ? "+continue" : "")));
        const CUT = "Kestrel set the lantern on the crate and turned toward the";
        const at = () => ({ cont: n.cont, regen: n.regen });

        // Cut off in its text: continued.
        h.GENERATION_STARTED({ chatId: "c1", generationId: "g1" });
        h.GENERATION_ENDED({ chatId: "c1", generationId: "g1", content: CUT });
        await wait(150);
        const first = at();
        // The continue starts, as Lumiverse names it, and ends still cut off.
        h.GENERATION_STARTED({ chatId: "c1", generationId: "g2", generationType: "continue" });
        h.GENERATION_ENDED({ chatId: "c1", generationId: "g2", content: CUT + " door and the" });
        await wait(150);
        const second = at();
        // Two in a row is the limit, so the third cut-off is retried.
        h.GENERATION_STARTED({ chatId: "c1", generationId: "g3", generationType: "continue" });
        h.GENERATION_ENDED({ chatId: "c1", generationId: "g3", content: CUT + " door and the window and" });
        await wait(150);
        const third = at();

        // Cut off inside the thinking: retried, never continued.
        h.GENERATION_STARTED({ chatId: "c2", generationId: "t1" });
        h.GENERATION_ENDED({ chatId: "c2", generationId: "t1", content: "<think>Kestrel should wait before she" });
        await wait(150);
        const thinking = at();
        // The thinking closed, and no reply text after it: retried.
        h.GENERATION_STARTED({ chatId: "c3", generationId: "e1" });
        h.GENERATION_ENDED({ chatId: "c3", generationId: "e1", content: "<think>Kestrel should wait.</think>\n  " });
        await wait(150);
        const empty = at();
        // A continued reply that came back fine is left alone.
        h.GENERATION_STARTED({ chatId: "c4", generationId: "f1" });
        h.GENERATION_ENDED({ chatId: "c4", generationId: "f1", content: CUT });
        await wait(150);
        h.GENERATION_STARTED({ chatId: "c4", generationId: "f2", generationType: "continue" });
        h.GENERATION_ENDED({ chatId: "c4", generationId: "f2", content: CUT + " door." });
        await wait(150);
        const fine = at();

        const tab = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Log");
        if (tab) tab.click();
        await wait(150);
        return { first, second, third, thinking, empty, fine, heard, log: document.body.innerText };
      }),
  );
  check("a reply cut off in its text presses Continue, not Regenerate", out.first.cont === 1 && out.first.regen === 0, out.first);
  check("a continue still cut off is continued again", out.second.cont === 2 && out.second.regen === 0, out.second);
  check("past the limit in a row it is retried from the start", out.third.cont === 2 && out.third.regen === 1, out.third);
  check("the Log says why it was retried after the continues",
    /continued 2 times and is still cut off, so it is retried from the start/.test(out.log), out.log.slice(-1500));
  check("a reply cut off inside its thinking is retried, not continued", out.thinking.cont === 2 && out.thinking.regen === 2, out.thinking);
  check("the Log says the thinking was cut off",
    /cut off inside its thinking, so it is retried from the start instead of continued/.test(out.log), out.log.slice(-1500));
  check("a reply with nothing after its thinking is retried, not continued", out.empty.cont === 2 && out.empty.regen === 3, out.empty);
  check("the Log says there was no reply text after the thinking",
    /cut off after its thinking, with no reply text, so it is retried from the start instead of continued/.test(out.log), out.log.slice(-1500));
  check("a continued reply that came back fine is left alone", out.fine.cont === 3 && out.fine.regen === 3, out.fine);
  check("the Log names a continue's start and its good end",
    /from a continue/.test(out.log) && /the continued reply came back fine/.test(out.log), out.log.slice(-1500));
  check("Auto Refine is told a continue is set, and that it is a continue",
    out.heard[0] === "retrying+continue" && out.heard.filter((x) => x === "retrying+continue").length === 3, out.heard);
  check("no console errors", errors.length === 0, errors);

  // Cancel on the pop-up calls a continue off, and Auto Refine is told.
  const cancel = await inPanel(
    browser,
    {
      body: BAR,
      settings: { cutOffAction: "continue", retryDelayMs: 3000, backoffFactor: 1, maxDelayMs: 3000, jitter: false,
        toast: true, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
    },
    (page) =>
      page.evaluate(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        let cont = 0;
        document.getElementById("cont").addEventListener("click", () => cont++);
        const heard = [];
        for (const name of ["auto-retry:retrying", "auto-retry:retry-off"])
          window.addEventListener(name, (e) => heard.push(name.slice(11)));
        window.__handlers.GENERATION_STARTED({ chatId: "k1", generationId: "k1" });
        window.__handlers.GENERATION_ENDED({ chatId: "k1", generationId: "k1", content: "The rope slipped through his" });
        await wait(150);
        const toast = document.getElementById("__lvRetryToast");
        const said = toast ? toast.innerText : "";
        const btn = toast && [...toast.querySelectorAll("button")].find((b) => (b.textContent || "").trim() === "Cancel");
        if (btn) btn.click();
        await wait(3300);
        return { said, hadCancel: !!btn, cont, heard };
      }),
  );
  check("the pop-up says a continue is coming", /Continuing in/.test(cancel.out.said) && /continue 1 of 2/.test(cancel.out.said), cancel.out.said);
  check("Cancel calls the continue off", cancel.out.hadCancel && cancel.out.cont === 0, cancel.out);
  check("and Auto Refine is told it is off", cancel.out.heard.join() === "retrying,retry-off", cancel.out.heard);
  check("no console errors", cancel.errors.length === 0, cancel.errors);
}

// ---- retry with a note ----
// Retry with a note opens a dialog from the on-screen panel's button. It is in
// neither the Extras menu nor the floating button's menu. The note typed in it
// is put in place on the backend, then the retry button is pressed, and the
// Log shows the note. The box is not focused by code on a touch screen.
//
// The dialog has two choices, Send your note as and Where your note goes.
// Each is saved as soon as it is picked, without saving anything else the
// settings window behind it holds unsaved, and the next note goes with them.
// The place is its own: the refusal notes' place is set to something else
// here, and the note still goes after the last message. Checked on a phone
// and on a laptop.
console.log("\nretry with a note");
{
  const NOTE = "Odile has not read the letter yet. Keep it folded in her coat pocket.";
  const NOTE2 = "The tram is late because of the snow. Odile waits under the bakery awning, not in the station.";
  for (const [name, viewport, touch] of [["phone", { width: 390, height: 760 }, true], ["laptop", { width: 1280, height: 800 }, false]]) {
    const { out, errors } = await inPanel(
      browser,
      {
        viewport, touch,
        body: '<div id=modal></div><span data-composer-action="regen" style="display:contents"><button title="Regenerate" id=regen>R</button></span>',
        settings: { liveLog: true, toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, refusalNotePlacement: "before" },
      },
      async (page) =>
        Object.assign(await page.evaluate(async ([NOTE, NOTE2]) => {
          const wait = (ms) => new Promise((r) => setTimeout(r, ms));
          const h = window.__handlers;
          let regen = 0;
          document.getElementById("regen").addEventListener("click", () => regen++);
          // The backend answers the arm as it would.
          const answered = new Set();
          const answer = setInterval(() => {
            for (const m of window.__sent)
              if (m.type === "arm_refusal_note" && m.requestId && !answered.has(m.requestId)) {
                answered.add(m.requestId);
                window.__fromBackend({ type: "note_armed", requestId: m.requestId, armed: m.notes.length > 0 });
              }
          }, 20);
          // A finished reply, so the chat is known.
          h.GENERATION_STARTED({ chatId: "c1", generationId: "g1" });
          h.GENERATION_ENDED({ chatId: "c1", generationId: "g1", content: "The kettle had boiled dry by the time Odile came back down." });
          await wait(100);
          const opener = document.querySelector('#__lvRetryLog [data-ar-note-open="panel"]');
          if (!opener) return { entry: false };
          window.__noteInMenus = Object.keys(window.__acts).filter((k) => /note/.test(k));
          const entry = { cb: () => opener.click() };
          entry.cb();
          await wait(300);
          const dlg = () => document.getElementById("__lvRetryNoteDialog");
          const box = dlg().querySelector('[role="dialog"]');
          const ta = dlg().querySelector("textarea");
          const focused = document.activeElement === ta;
          const r = box.getBoundingClientRect();
          const fits = r.left >= 0 && r.right <= window.innerWidth + 0.5 && r.top >= 0 && r.bottom <= window.innerHeight + 0.5 &&
            document.documentElement.scrollWidth <= window.innerWidth;
          const buttons = [...box.querySelectorAll("button")];
          const minTap = Math.min(...buttons.map((b) => b.getBoundingClientRect().height));
          const send = buttons.find((b) => b.textContent.trim() === "Retry with this note");
          const status = () => box.querySelector('[role="status"]').textContent;
          const desc = box.innerText;

          // The two choices: each a dropdown in the box that draws its arrow,
          // tall enough to tap, side by side on a laptop and stacked on a phone.
          const pickEl = (k) => box.querySelector('[data-ar-note-pick="' + k + '"]');
          const roleSel = pickEl("handNoteRole") && pickEl("handNoteRole").querySelector("select");
          const placeSel = pickEl("handNotePlacement") && pickEl("handNotePlacement").querySelector("select");
          if (!roleSel || !placeSel) return { entry: true, picks: false, desc };
          const arrow = [roleSel, placeSel].every((sel) => {
            const wrap = sel.parentElement;
            const after = getComputedStyle(wrap, "::after");
            return wrap.classList.contains("ar-selwrap") && after.content !== "none" && parseFloat(after.borderRightWidth) > 0 &&
              getComputedStyle(sel).appearance === "none";
          });
          const rr = roleSel.getBoundingClientRect();
          const pr = placeSel.getBoundingClientRect();
          const pickTap = Math.min(rr.height, pr.height);
          const sideBySide = Math.abs(rr.top - pr.top) < 1 && pr.left >= rr.right;
          const stacked = pr.top >= rr.bottom;
          const picksIn = pr.right <= r.right + 0.5 && rr.right <= r.right + 0.5;
          const startRole = roleSel.value;
          const startPlace = placeSel.value;

          // Nothing typed.
          send.click();
          await wait(100);
          const empty = status();
          const regenAfterEmpty = regen;

          // A reply being written.
          ta.value = NOTE;
          ta.dispatchEvent(new Event("input", { bubbles: true }));
          h.GENERATION_STARTED({ chatId: "c1", generationId: "g2" });
          send.click();
          await wait(150);
          const busy = status();
          h.GENERATION_ENDED({ chatId: "c1", generationId: "g2", content: "Odile set the cup down beside the unopened letter." });
          await wait(100);

          // Closed and opened again: the note is still there.
          buttons.find((b) => b.textContent.trim() === "Cancel").click();
          await wait(400);
          const closed = !dlg();
          entry.cb();
          await wait(300);
          const kept = dlg().querySelector("textarea").value;

          // Sent with the choices as they start: System, and the place Where
          // the notes go holds.
          const sentBefore = window.__sent.length;
          [...dlg().querySelectorAll("button")].find((b) => b.textContent.trim() === "Retry with this note").click();
          await wait(400);
          const arm = window.__sent.slice(sentBefore).find((m) => m.type === "arm_refusal_note");
          const closedAfterSend = !dlg();
          const regenAfterSend = regen;
          h.GENERATION_STARTED({ chatId: "c1", generationId: "g3" });
          window.__fromBackend({ type: "note_sent", count: 1 });
          h.GENERATION_ENDED({ chatId: "c1", generationId: "g3", content: "Odile kept her hand on the pocket the whole way down the stairs." });
          await wait(150);

          // A setting changed in the settings window and not saved.
          const jitterBox = document.querySelector('[data-ar-row="jitter"] input[type="checkbox"]');
          if (jitterBox) jitterBox.click();
          await wait(50);

          // The choices changed in the dialog, then a second note sent.
          entry.cb();
          await wait(300);
          const pick2 = (k, v) => {
            const sel = dlg().querySelector('[data-ar-note-pick="' + k + '"] select');
            sel.value = v;
            sel.dispatchEvent(new Event("change", { bubbles: true }));
          };
          const savesBefore = window.__sent.filter((m) => m.type === "save_settings").length;
          pick2("handNoteRole", "user");
          pick2("handNotePlacement", "start");
          await wait(50);
          const saves = window.__sent.filter((m) => m.type === "save_settings").slice(savesBefore);
          let stored = null;
          try { stored = JSON.parse(localStorage.getItem("lv-auto-retry:settings:v1") || "null"); } catch (_) {}
          const rowRole = document.querySelector('[data-ar-row="handNoteRole"] select');
          const rowPlace = document.querySelector('[data-ar-row="handNotePlacement"] select');
          const ta2 = dlg().querySelector("textarea");
          ta2.value = NOTE2;
          ta2.dispatchEvent(new Event("input", { bubbles: true }));
          const sent2 = window.__sent.length;
          [...dlg().querySelectorAll("button")].find((b) => b.textContent.trim() === "Retry with this note").click();
          await wait(400);
          const arm2 = window.__sent.slice(sent2).find((m) => m.type === "arm_refusal_note");
          h.GENERATION_STARTED({ chatId: "c1", generationId: "g4" });
          window.__fromBackend({ type: "note_sent", count: 1 });
          await wait(100);
          // Opened once more, it shows the choices that were saved.
          entry.cb();
          await wait(300);
          const again = {
            role: dlg().querySelector('[data-ar-note-pick="handNoteRole"] select').value,
            place: dlg().querySelector('[data-ar-note-pick="handNotePlacement"] select').value,
          };
          clearInterval(answer);
          const tab = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Log");
          if (tab) tab.click();
          await wait(150);
          return { entry: true, picks: true, desc, arrow, pickTap, sideBySide, stacked, picksIn, startRole, startPlace,
            focused, fits, minTap, empty, regenAfterEmpty, busy, closed, kept, arm, closedAfterSend, regenAfterSend,
            hadJitter: !!jitterBox, saves: saves.map((m) => ({ role: m.settings.handNoteRole, place: m.settings.handNotePlacement, jitter: m.settings.jitter })),
            stored: stored && { role: stored.handNoteRole, place: stored.handNotePlacement, jitter: stored.jitter },
            row: { role: rowRole && rowRole.value, place: rowPlace && rowPlace.value },
            arm2, again, log: document.body.innerText };
        }, [NOTE, NOTE2]), { inMenus: await page.evaluate(() => window.__noteInMenus) }),
    );
    check(name + ": the panel's Retry with a note button opens it", out.entry, out);
    check(name + ": Retry with a note is not in the Extras menu", Array.isArray(out.inMenus) && out.inMenus.length === 0, out.inMenus);
    if (!out.entry) continue;
    check(name + ": the dialog has the two choices", out.picks, out.desc);
    if (!out.picks) continue;
    check(name + ": its description names the role and the place picked, not a fixed one",
      /with the role and in the place picked below/.test(out.desc) && !/as a System message/.test(out.desc), out.desc);
    check(name + ": both are dropdowns with the drawn arrow", out.arrow, out);
    check(name + ": both are big enough to tap", out.pickTap >= 32, out.pickTap);
    check(name + ": they sit " + (touch ? "one above the other" : "side by side") + ", inside the dialog",
      (touch ? out.stacked : out.sideBySide) && out.picksIn, out);
    check(name + ": they start on System and After the last message", out.startRole === "system" && out.startPlace === "after", out);
    check(name + ": the box is " + (touch ? "not focused on a touch screen" : "focused after a mouse"), out.focused === !touch, out.focused);
    check(name + ": the dialog fits the screen", out.fits, out);
    check(name + ": its buttons are big enough to tap", out.minTap >= 32, out.minTap);
    check(name + ": with no note it says so and presses nothing", out.empty === "Write a note first." && out.regenAfterEmpty === 0, out);
    check(name + ": while a reply is being written it says so", /A reply is being written/.test(out.busy), out.busy);
    check(name + ": a note closed and opened again is still there", out.closed && out.kept === NOTE, out);
    check(name + ": the note is put in place for this chat, as typed, as a System message, after the last message",
      !!out.arm && out.arm.chatId === "c1" && out.arm.notes.length === 1 && out.arm.notes[0].text === NOTE &&
        out.arm.notes[0].role === "system" && out.arm.placement === "after" && out.arm.strictType === false, out.arm);
    check(name + ": then the retry button is pressed once, and the dialog closes", out.regenAfterSend === 1 && out.closedAfterSend, out);
    check(name + ": the Log shows the note, with its role and its place",
      out.log.includes('retrying the newest reply by hand, with your note as a System message, after the last message: "' + NOTE + '"'),
      out.log.slice(-1500));
    check(name + ": the Log names the reply it started, and that the note went",
      /from your retry with a note/.test(out.log) && /your note was sent with the retry/.test(out.log), out.log.slice(-1500));
    check(name + ": a choice in the dialog is saved to the account at once",
      out.saves.length >= 1 && out.saves[out.saves.length - 1].role === "user" && out.saves[out.saves.length - 1].place === "start", out.saves);
    check(name + ": and in this browser", !!out.stored && out.stored.role === "user" && out.stored.place === "start", out.stored);
    check(name + ": without saving a change the settings window holds unsaved",
      out.hadJitter && out.stored && out.stored.jitter === true && out.saves.every((x) => x.jitter === true), out);
    check(name + ": the settings window's own rows show the new choices", out.row.role === "user" && out.row.place === "start", out.row);
    check(name + ": the next note goes as a User message, at the very start",
      !!out.arm2 && out.arm2.notes[0].text === NOTE2 && out.arm2.notes[0].role === "user" && out.arm2.placement === "start", out.arm2);
    check(name + ": the dialog opens again on the choices saved", out.again.role === "user" && out.again.place === "start", out.again);
    check(name + ": the Log shows the second note with its role and its place",
      out.log.includes('with your note as a User message, at the very start: "' + NOTE2 + '"'), out.log.slice(-1500));
    check(name + ": no console errors", errors.length === 0, errors);
  }
}

// ---- retry with a note, a saved choice that is not one ----
// A saved copy can hold anything: a hand-edited backup, or a value from a
// later version. A role that is not one of the three reads as System, and a
// place that is not a place reads as Same as Where the notes go, in the
// settings, in the dialog and in the note that goes.
console.log("\nretry with a note, a saved choice that is not one");
{
  const { out, errors } = await inPanel(
    browser,
    {
      viewport: { width: 1280, height: 800 },
      seed: { "lv-auto-retry:settings:v1": JSON.stringify({ handNoteRole: "narrator", handNotePlacement: "middle", refusalNotePlacement: "end" }) },
      body: '<div id=modal></div><span data-composer-action="regen" style="display:contents"><button title="Regenerate" id=regen>R</button></span>',
      settings: { liveLog: true, toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0 },
    },
    (page) =>
      page.evaluate(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const h = window.__handlers;
        const answer = setInterval(() => {
          for (const m of window.__sent)
            if (m.type === "arm_refusal_note" && m.requestId && !m.__done) {
              m.__done = true;
              window.__fromBackend({ type: "note_armed", requestId: m.requestId, armed: m.notes.length > 0 });
            }
        }, 20);
        h.GENERATION_STARTED({ chatId: "c1", generationId: "g1" });
        h.GENERATION_ENDED({ chatId: "c1", generationId: "g1", content: "Brannoch stacked the crates by the wrong door again." });
        await wait(100);
        const row = {
          role: document.querySelector('[data-ar-row="handNoteRole"] select').value,
          place: document.querySelector('[data-ar-row="handNotePlacement"] select').value,
        };
        document.querySelector('#__lvRetryLog [data-ar-note-open="panel"]').click();
        await wait(300);
        const dlg = document.getElementById("__lvRetryNoteDialog");
        const shown = {
          role: dlg.querySelector('[data-ar-note-pick="handNoteRole"] select').value,
          place: dlg.querySelector('[data-ar-note-pick="handNotePlacement"] select').value,
        };
        const ta = dlg.querySelector("textarea");
        ta.value = "The crates go by the loading door. Brannoch moves them before anyone notices.";
        ta.dispatchEvent(new Event("input", { bubbles: true }));
        const before = window.__sent.length;
        [...dlg.querySelectorAll("button")].find((b) => b.textContent.trim() === "Retry with this note").click();
        await wait(400);
        clearInterval(answer);
        const arm = window.__sent.slice(before).find((m) => m.type === "arm_refusal_note");
        return { row, shown, arm };
      }),
  );
  check("the settings read it as System and After the last message", out.row.role === "system" && out.row.place === "after", out.row);
  check("so does the dialog", out.shown.role === "system" && out.shown.place === "after", out.shown);
  check("and the note goes as System, after the last message",
    !!out.arm && out.arm.notes[0].role === "system" && out.arm.placement === "after", out.arm);
  check("no console errors", errors.length === 0, errors);
}

// ---- retry with a note, saved with the old blank place ----
// Where your note goes once had a blank choice that followed the refusal
// notes' place. Settings saved with it keep that place as their own.
console.log("\nretry with a note, saved with the old blank place");
{
  const { out, errors } = await inPanel(
    browser,
    {
      viewport: { width: 1280, height: 800 },
      seed: { "lv-auto-retry:settings:v1": JSON.stringify({ handNotePlacement: "", refusalNotePlacement: "end" }) },
      body: '<div id=modal></div><span data-composer-action="regen" style="display:contents"><button title="Regenerate" id=regen>R</button></span>',
      settings: { toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0 },
    },
    (page) =>
      page.evaluate(async () => {
        return { place: document.querySelector('[data-ar-row="handNotePlacement"] select').value, empty: !!document.querySelector('[data-ar-row="handNotePlacement"] option[value=""]') };
      }),
  );
  check("the place shown is the refusal notes' place, At the very end", out.place === "end", out);
  check("and there is no blank choice left", !out.empty, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- retry with a note, where it opens ----
// The dialog opens from a button in the settings window and from a button on
// the line above the panel's tabs, and from nowhere else. No reply carries a button for it. Checked on a phone and
// on a laptop.
console.log("\nretry with a note, where it opens");
{
  const msg = (id, part, inner) =>
    '<div data-message-id="' + id + '" data-part="' + part + '"><p>text</p>' + inner + "</div>";
  const pill = (id) =>
    '<div data-component="BubbleActions"><button type="button" title="Copy" class="host-pill-btn"><svg width="13" height="13" stroke-width="2.5"></svg></button>' +
    '<button type="button" title="Edit" class="host-pill-btn"><svg width="13" height="13" stroke-width="2.5"></svg></button>' +
    '<span data-spindle-mount="message_actions" data-spindle-scope="message:' + id + ':actions" style="display:contents"></span></div>';
  const CHAT =
    '<div id=chat data-chat-scroll="true">' +
    msg("m1", "user", pill("m1")) +
    msg("m2", "character", pill("m2")) +
    "</div>";
  for (const [name, viewport, touch] of [["phone", { width: 390, height: 760 }, true], ["laptop", { width: 1280, height: 800 }, false]]) {
    const { out, errors } = await inPanel(
      browser,
      {
        viewport, touch,
        body: '<div id=modal></div>' + CHAT + '<span data-composer-action="regen" style="display:contents"><button title="Regenerate" id=regen>R</button></span>',
        settings: { liveLog: true, toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0 },
      },
      (page) =>
        page.evaluate(async ([touch, pillM3]) => {
          const wait = (ms) => new Promise((r) => setTimeout(r, ms));
          const dlg = () => document.getElementById("__lvRetryNoteDialog");
          const closeDlg = async () => {
            const c = dlg() && [...dlg().querySelectorAll("button")].find((b) => b.textContent.trim() === "Cancel");
            if (c) c.click();
            await wait(400);
          };
          const res = {};
          const wide = () => document.documentElement.scrollWidth <= window.innerWidth;

          // The settings window.
          const inSettings = document.querySelector('#modal [data-ar-note-open="settings"]');
          res.settings = !!inSettings;
          if (inSettings) {
            inSettings.scrollIntoView({ block: "center" });
            await wait(50);
            const r = inSettings.getBoundingClientRect();
            const row = inSettings.closest("[data-ar-note-open-row]").getBoundingClientRect();
            const modal = document.getElementById("modal").getBoundingClientRect();
            res.settingsTap = r.height;
            res.settingsFits = row.right <= modal.right + 0.5 && r.right <= modal.right + 0.5 && wide();
            // It sits under the rows that set how the note is sent.
            const run = inSettings.parentElement.parentElement;
            res.settingsInRun = !!run.querySelector('[data-ar-row="handNotePlacement"]');
            inSettings.click();
            await wait(300);
            res.settingsOpens = !!dlg();
            res.settingsStillOpen = !!document.querySelector('#modal [data-ar-note-open="settings"]');
            await closeDlg();
          }

          // The panel, on the line above its tabs.
          const inPanel = document.querySelector('#__lvRetryLog [data-ar-note-open="panel"]');
          res.panel = !!inPanel;
          if (inPanel) {
            const r = inPanel.getBoundingClientRect();
            const line = document.getElementById("__lvRetryStatus");
            res.panelTap = r.height;
            res.panelFits = r.right <= line.getBoundingClientRect().right + 0.5 && line.scrollWidth <= line.clientWidth + 1 && wide();
            inPanel.click();
            await wait(300);
            res.panelOpens = !!dlg();
            await closeDlg();
          }

          // No button of Auto Retry's on any reply, finished or not.
          await wait(300);
          res.onReplies = document.querySelectorAll("[data-message-id] button:not([title=Copy]):not([title=Edit])").length;
          res.noSideways = wide();
          return res;
        }, [touch, pill("m3")]),
    );
    check(name + ": the settings window has a Retry with a note button", out.settings, out);
    if (out.settings) {
      check(name + ": it sits with the rows that set how the note is sent", out.settingsInRun, out);
      check(name + ": it is big enough to tap" + (touch ? "" : ", or a laptop's size"), touch ? out.settingsTap >= 32 : out.settingsTap >= 24, out.settingsTap);
      check(name + ": it fits, with no sideways scroll", out.settingsFits, out);
      check(name + ": it opens the dialog, and the settings stay open behind it", out.settingsOpens && out.settingsStillOpen, out);
    }
    check(name + ": the panel has a Retry with a note button above its tabs", out.panel, out);
    if (out.panel) {
      check(name + ": it is big enough to tap" + (touch ? "" : ", or a laptop's size"), touch ? out.panelTap >= 32 : out.panelTap >= 18, out.panelTap);
      check(name + ": it fits its line, with no sideways scroll", out.panelFits, out);
      check(name + ": it opens the dialog", out.panelOpens, out);
    }
    check(name + ": no reply has a Retry with a note button", out.onReplies === 0, out.onReplies);
    check(name + ": no sideways scroll", out.noSideways, out);
    check(name + ": no console errors", errors.length === 0, errors);
  }
}

// ---- a stop Lumiverse made, and a group chat's speaker ----
// Lumiverse stops a reply itself after ten minutes with no new words, and
// reports it as a stop. That is retried, while a stop you pressed is not. In
// a group chat, a failed reply Lumiverse removed is tried again with that
// character's button in the member bar, not Regenerate, which would write it
// as the group's first character.
console.log("\na stop Lumiverse made, and a group chat's speaker");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>' +
    '<button aria-label="Stop generation" data-testid="stop">Stop</button>' +
    '<div class="_bar_x1_2"><button class="_member_x1_3" title="Mira" data-testid="mira">M</button>' +
    '<button class="_member_x1_3 _memberActive_x1_4" title="Tobin" data-testid="tobin">T</button></div>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const h = {};
    const backs = [];
    const pressed = [];
    for (const id of ["regenerate", "mira", "tobin"])
      document.querySelector("[data-testid=" + id + "]").addEventListener("click", () => pressed.push(id));
    // Whose message the stand-in backend says is newest.
    let newest = { ok: true, role: "user", characterId: "" };
    const answer = (m) => setTimeout(() => backs.forEach((fn) => fn(m)), 0);
    window.__setup(
      {
        events: { on: (n, fn) => { h[n] = fn; return () => {}; } },
        sendToBackend: (msg) => {
          if (!msg) return;
          if (msg.type === "get_backend_version") answer({ type: "backend_version", requestId: msg.requestId, version: "test" });
          if (msg.type === "arm_refusal_note") answer({ type: "note_armed", requestId: msg.requestId, armed: false });
          if (msg.type === "newest_reply") answer(Object.assign({ type: "newest_is", requestId: msg.requestId }, newest));
          if (msg.type === "notify") (window.__notes = window.__notes || []).push(String(msg.text));
        },
        onBackendMessage: (fn) => { backs.push(fn); return () => {}; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
      },
      { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 2,
        toast: false, stuckTimeoutMs: 240000, idleTimeoutMs: 90000, pauseWhenFailing: false, rateLimitDelayMs: 10, waitFit: false },
    );
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await wait(100);
    const realNow = Date.now;
    const later = async (ms, fn) => {
      Date.now = () => realNow.call(Date) + ms;
      try { fn(); await wait(300); } finally { Date.now = realNow; }
    };
    const took = () => pressed.splice(0).join(",");
    // You pressed Stop, ten minutes in: left alone.
    h.GENERATION_STARTED({ chatId: "c-you", generationId: "a1" });
    await later(10 * 60 * 1000, () => {
      document.querySelector("[data-testid=stop]").click();
      h.GENERATION_STOPPED({ chatId: "c-you", generationId: "a1", content: "" });
    });
    const yourStop = took();
    // A stop a minute in, with no press: still yours, from another device.
    h.GENERATION_STARTED({ chatId: "c-early", generationId: "b1" });
    await later(60 * 1000, () => h.GENERATION_STOPPED({ chatId: "c-early", generationId: "b1", content: "" }));
    const earlyStop = took();
    // Ten minutes with no words, then a stop with no press: Lumiverse's.
    h.GENERATION_STARTED({ chatId: "c-idle", generationId: "c1" });
    await later(10 * 60 * 1000 + 5000, () => h.GENERATION_STOPPED({ chatId: "c-idle", generationId: "c1", content: "" }));
    const idleStop = took();
    // The same stop heard twice, as when the backend told about it first:
    // the second copy does not call off the retry.
    h.GENERATION_STARTED({ chatId: "c-twice", generationId: "t1" });
    await later(10 * 60 * 1000 + 5000, () => {
      h.GENERATION_STOPPED({ chatId: "c-twice", generationId: "t1", content: "" });
      h.GENERATION_STOPPED({ chatId: "c-twice", generationId: "t1", content: "" });
    });
    const twiceStop = took();
    // Words came a minute before the stop: not idle for ten minutes.
    h.GENERATION_STARTED({ chatId: "c-word", generationId: "d1" });
    Date.now = () => realNow.call(Date) + 9 * 60 * 1000;
    h.STREAM_TOKEN_RECEIVED({ chatId: "c-word", generationId: "d1", token: "Rain", type: "content" });
    Date.now = realNow;
    await later(10 * 60 * 1000, () => h.GENERATION_STOPPED({ chatId: "c-word", generationId: "d1", content: "Rain" }));
    const wordStop = took();
    // A tab that heard no words while the reply was written, as one in the
    // background: the stop carries text this tab never saw, so it is yours.
    h.GENERATION_STARTED({ chatId: "c-away", generationId: "w1" });
    await later(10 * 60 * 1000 + 5000, () => h.GENERATION_STOPPED({ chatId: "c-away", generationId: "w1", content: "The ferry bell rang twice across the water." }));
    const awayStop = took();
    // A council waiting for you to choose is not idle.
    h.GENERATION_STARTED({ chatId: "c-council", generationId: "k1" });
    h.COUNCIL_TOOLS_FAILED && h.COUNCIL_TOOLS_FAILED({ chatId: "c-council", generationId: "k1" });
    await later(10 * 60 * 1000 + 5000, () => h.GENERATION_STOPPED({ chatId: "c-council", generationId: "k1", content: "" }));
    const councilStop = took();
    // Group chat: Tobin's reply failed and Lumiverse removed it.
    h.GENERATION_STARTED({ chatId: "grp", generationId: "e1", characterId: "char-t", characterName: "Tobin" });
    h.GENERATION_ENDED({ chatId: "grp", generationId: "e1", content: "", error: "Provider stream failed (503): busy" });
    await wait(400);
    const removed = took();
    // Group chat: Tobin's reply is still the newest message, so Regenerate.
    newest = { ok: true, role: "assistant", characterId: "char-t" };
    h.GENERATION_STARTED({ chatId: "grp2", generationId: "f1", characterId: "char-t", characterName: "Tobin" });
    h.GENERATION_ENDED({ chatId: "grp2", generationId: "f1", content: "", error: "Provider stream failed (503): busy" });
    await wait(400);
    const kept = took();
    // The backend cannot say: Regenerate, as before.
    newest = { ok: false, why: "no permission" };
    h.GENERATION_STARTED({ chatId: "grp3", generationId: "g1", characterId: "char-t", characterName: "Tobin" });
    h.GENERATION_ENDED({ chatId: "grp3", generationId: "g1", content: "", error: "Provider stream failed (503): busy" });
    await wait(400);
    const unknown = took();
    // The newest message is an earlier reply of Tobin's, not the failed one:
    // a new reply as Tobin.
    newest = { ok: true, role: "assistant", characterId: "char-t", messageId: "m-old", name: "Tobin" };
    h.GENERATION_STARTED({ chatId: "grp4", generationId: "i1", characterId: "char-t", characterName: "Tobin", targetMessageId: "m-new" });
    h.GENERATION_ENDED({ chatId: "grp4", generationId: "i1", content: "", error: "Provider stream failed (503): busy" });
    await wait(400);
    const earlier = took();
    // A character whose reply starts with an alternate name: the bar shows
    // the character's own name, which the backend reads.
    newest = { ok: true, role: "user", characterId: "", messageId: "m9", name: "Tobin" };
    h.GENERATION_STARTED({ chatId: "grp5", generationId: "j1", characterId: "char-t", characterName: "The Ferryman", targetMessageId: "m10" });
    h.GENERATION_ENDED({ chatId: "grp5", generationId: "j1", content: "", error: "Provider stream failed (503): busy" });
    await wait(400);
    const alternate = took();
    // Mira is muted. Lumiverse does nothing for a press on her button, and
    // Regenerate would write as another character, so nothing is pressed.
    const mira = document.querySelector("[data-testid=mira]");
    mira.className = "_member_x1_3 _memberMuted_x1_5";
    newest = { ok: true, role: "user", characterId: "", messageId: "m11", name: "Mira" };
    h.GENERATION_STARTED({ chatId: "grp6", generationId: "k6", characterId: "char-m", characterName: "Mira", targetMessageId: "m12" });
    h.GENERATION_ENDED({ chatId: "grp6", generationId: "k6", content: "", error: "Provider stream failed (503): busy" });
    await wait(400);
    const muted = took();
    mira.className = "_member_x1_3";
    // The next @mentioned member's reply starts while a retry waits for
    // Tobin's. It is a new message, so Tobin's retry is called off, and Auto
    // Refine is told.
    const offs = [];
    const onOff = (e) => offs.push(e.detail && e.detail.chatId);
    window.addEventListener("auto-retry:retry-off", onOff);
    newest = { ok: true, role: "assistant", characterId: "char-t", messageId: "m20", name: "Tobin" };
    h.GENERATION_STARTED({ chatId: "grp7", generationId: "n1", characterId: "char-t", characterName: "Tobin", targetMessageId: "m20" });
    h.GENERATION_ENDED({ chatId: "grp7", generationId: "n1", content: "", error: "Provider stream failed (503): busy" });
    h.GENERATION_STARTED({ chatId: "grp7", generationId: "n2", characterId: "char-m", characterName: "Mira", targetMessageId: "m21" });
    await wait(60);
    const chainedSaid = (window.__notes || []).join(" | ");
    await wait(340);
    const chained = took();
    window.removeEventListener("auto-retry:retry-off", onOff);
    // Outside a group chat the bar is not there, and nothing is asked.
    document.querySelector("._bar_x1_2").remove();
    newest = { ok: true, role: "user", characterId: "" };
    h.GENERATION_STARTED({ chatId: "solo", generationId: "h1", characterId: "char-m", characterName: "Mira" });
    h.GENERATION_ENDED({ chatId: "solo", generationId: "h1", content: "", error: "Provider stream failed (503): busy" });
    await wait(400);
    const solo = took();
    return { yourStop, earlyStop, idleStop, twiceStop, wordStop, awayStop, councilStop, removed, kept, unknown, earlier, alternate, muted, chained, chainedSaid, offs, solo };
  });
  await page.close();
  check("a stop you pressed after ten minutes is not retried", out.yourStop === "", out);
  check("a stop soon after the start is read as yours", out.earlyStop === "", out);
  check("a stop after ten minutes with no words, and no press, is retried", out.idleStop === "regenerate", out);
  check("a late copy of Lumiverse's stop does not call off its retry", out.twiceStop === "regenerate", out);
  check("a stop soon after the last word is read as yours", out.wordStop === "", out);
  check("a stop with text this tab never saw is read as yours", out.awayStop === "", out);
  check("a stop while a council waits for you is not retried", out.councilStop === "", out);
  check("a group reply Lumiverse removed is tried again with that character's button", out.removed === "tobin", out);
  check("when the newest message is an earlier reply by the same character, their button is pressed", out.earlier === "tobin", out);
  check("a character with an alternate name is found by their own name", out.alternate === "tobin", out);
  check("a group reply still in the chat is tried again with Regenerate", out.kept === "regenerate", out);
  check("with no answer from the backend, Regenerate is used", out.unknown === "regenerate", out);
  check("a muted member's button is not pressed, and nothing else is", out.muted === "", out);
  check("the next member's reply starting calls off the retry of the one before", out.chained === "", out);
  check("and Auto Refine is told the retry is off", out.offs.indexOf("grp7") >= 0, out);
  check("and a warning says the retry was called off, and why", /called off, because Mira's reply started/.test(out.chainedSaid), out.chainedSaid);
  check("outside a group chat, Regenerate is used", out.solo === "regenerate", out);
  check("no console errors", errors.length === 0, errors);
  // With the waits for a frozen reply off, a stop Lumiverse made is left.
  const off = await browser.newPage();
  await stage(off, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await off.addScriptTag({ content: SOURCE, type: "module" });
  await off.waitForFunction(() => !!window.__setup);
  const offClicks = await off.evaluate(async () => {
    const h = {};
    let clicks = 0;
    document.querySelector("[data-testid=regenerate]").addEventListener("click", () => clicks++);
    window.__setup({ events: { on: (n, fn) => { h[n] = fn; return () => {}; } },
      ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }), registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 2, toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false });
    const realNow = Date.now;
    h.GENERATION_STARTED({ chatId: "c-off", generationId: "o1" });
    Date.now = () => realNow.call(Date) + 10 * 60 * 1000 + 5000;
    try { h.GENERATION_STOPPED({ chatId: "c-off", generationId: "o1", content: "" }); await new Promise((r) => setTimeout(r, 300)); } finally { Date.now = realNow; }
    return clicks;
  });
  await off.close();
  check("with the waits for a frozen reply off, a stop Lumiverse made is left alone", offClicks === 0, offClicks);
}

// ---- the pop-up stays clear of the input area ----
// The pop-up for a retry sits just above Lumiverse's input area: the box you
// type in and the row of buttons over it. Pinned to the bottom of the screen,
// it sat on the middle of the box, and a tap there landed on the pop-up. A box
// inside another extension's part of the page is not Lumiverse's, and is not
// used to place it.
console.log("\nthe pop-up stays clear of the input area");
{
  const AREA =
    '<div id="area" style="position:fixed;left:12px;right:12px;bottom:12px;background:#222">' +
    '<div style="height:30px">buttons</div>' +
    '<textarea name="chat-message" style="display:block;width:90%;height:40px;margin:6px"></textarea></div>';
  const OTHER =
    '<div data-spindle-ext="someone-else" style="position:fixed;left:12px;right:12px;bottom:12px;height:120px;background:#333">' +
    '<textarea style="display:block;width:90%;height:60px;margin:30px 6px"></textarea></div>';
  const run = async (viewport, touch, zoom, body) => {
    const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>' + body);
    await page.addStyleTag({ content: THEME + "html{zoom:" + zoom + "}" });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async () => {
      const h = {};
      window.__setup(
        {
          events: { on: (n, fn) => { h[n] = fn; return () => {}; } },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
        },
        { retryDelayMs: 5000, backoffFactor: 1, maxDelayMs: 5000, jitter: false, maxRetries: 2,
          toast: true, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
      );
      h.GENERATION_STARTED({ chatId: "c1", generationId: "g1" });
      h.GENERATION_ENDED({ chatId: "c1", generationId: "g1", content: "" });
      await new Promise((r) => setTimeout(r, 700));
      const t = document.getElementById("__lvRetryToast");
      const tr = t.getBoundingClientRect();
      const area = document.getElementById("area");
      let areaTop = null, onBox = null;
      if (area) {
        areaTop = area.getBoundingClientRect().top;
        const box = area.querySelector("textarea").getBoundingClientRect();
        onBox = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) === area.querySelector("textarea");
      }
      return { shown: t.style.opacity === "1" && tr.height > 0, bottom: tr.bottom, areaTop, onBox, fromEdge: innerHeight - tr.bottom };
    });
    await page.close();
    return { out, errors };
  };
  for (const [label, viewport, touch] of [
    ["phone", { width: 390, height: 844 }, true],
    ["laptop", { width: 1280, height: 900 }, false],
  ]) {
    for (const zoom of [1, 1.25, 0.85]) {
      const say = label + ", zoom " + zoom + ": ";
      const r = await run(viewport, touch, zoom, AREA);
      check(say + "the pop-up is up", r.out.shown, r.out);
      check(say + "it sits above the input area, with a gap", r.out.bottom <= r.out.areaTop - 4, r.out);
      check(say + "a tap on the middle of the box lands on the box", r.out.onBox === true, r.out);
      check(say + "no console errors", r.errors.length === 0, r.errors);
    }
  }
  // Another extension's box is not Lumiverse's input area, so the pop-up keeps
  // its own place at the bottom. 20 CSS pixels, which UI Scale makes larger or
  // smaller on screen.
  const other = await run({ width: 1280, height: 900 }, false, 1, OTHER);
  check("another extension's box does not move the pop-up", other.out.shown && Math.abs(other.out.fromEdge - 20) <= 2, other.out);
  check("no console errors with another extension's box", other.errors.length === 0, other.errors);

  // A row opening in the input area, such as Lumiverse's extra options, moves
  // the area's top edge up. The pop-up follows it in the next frame and glides
  // there, rather than staying put until the next countdown tick and jumping.
  // With less motion asked for, it moves at once.
  const follow = async (viewport, touch, reducedMotion) => {
    const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch, reducedMotion });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>' + AREA);
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async () => {
      const h = {};
      const teardown = window.__setup(
        {
          events: { on: (n, fn) => { h[n] = fn; return () => {}; } },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
        },
        // A long wait, so no countdown tick lands inside what is measured.
        { retryDelayMs: 60000, backoffFactor: 1, maxDelayMs: 60000, jitter: false, maxRetries: 2,
          toast: true, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
      );
      const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      h.GENERATION_STARTED({ chatId: "c1", generationId: "g1" });
      h.GENERATION_ENDED({ chatId: "c1", generationId: "g1", content: "" });
      await wait(600);
      const t = document.getElementById("__lvRetryToast");
      const area = document.getElementById("area");
      const before = { toast: t.getBoundingClientRect().bottom, area: area.getBoundingClientRect().top };
      const row = document.createElement("div");
      row.style.height = "70px";
      row.textContent = "more options";
      area.insertBefore(row, area.firstChild);
      await frame();
      await frame();
      await frame();
      const moving = { transition: t.style.transition, bottom: t.style.bottom };
      await wait(300);
      const after = { toast: t.getBoundingClientRect().bottom, area: area.getBoundingClientRect().top };
      // Shut again: it comes back down.
      row.remove();
      await wait(350);
      const back = { toast: t.getBoundingClientRect().bottom, area: area.getBoundingClientRect().top };
      teardown();
      return { before, moving, after, back };
    });
    await page.close();
    return { out, errors };
  };
  for (const [label, viewport, touch] of [
    ["phone", { width: 390, height: 844 }, true],
    ["laptop", { width: 1280, height: 900 }, false],
  ]) {
    for (const reducedMotion of ["no-preference", "reduce"]) {
      const say = label + (reducedMotion === "reduce" ? ", reduce motion" : "") + ": ";
      const r = await follow(viewport, touch, reducedMotion);
      check(say + "a row opening in the input area moves the pop-up up above it",
        r.out.after.area < r.out.before.area - 60 && r.out.after.toast <= r.out.after.area - 4, r.out);
      if (reducedMotion === "reduce")
        check(say + "with no glide", r.out.moving.transition === "none", r.out.moving);
      else
        check(say + "with a short glide", /^bottom 160ms/.test(r.out.moving.transition), r.out.moving);
      check(say + "and it comes back down when the row shuts",
        Math.abs(r.out.back.toast - r.out.before.toast) <= 2, r.out);
      check(say + "no console errors", r.errors.length === 0, r.errors);
    }
  }
}

// ---- two tabs on one chat ----
// Every open tab receives a reply's events. Lumiverse names one tab on the
// reply, in frontendSessionId, and that tab retries it. The other tabs stand
// by: if no reply starts within the retry wait plus 20 seconds, the named tab
// is taken to be asleep and a standing tab retries instead.
console.log("\ntwo tabs on one chat");
{
  // A page with Auto Retry loaded as the tab "tab-a", and its own settings.
  const tab = async (settings) => {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    await page.evaluate((settings) => {
      window.__clicks = 0;
      window.__h = {};
      window.__backs = [];
      window.__fromBackend = (msg) => window.__backs.forEach((fn) => fn(msg));
      document.querySelector("[data-testid=regenerate]").addEventListener("click", () => window.__clicks++);
      window.__setup(
        {
          frontendSessionId: "tab-a",
          events: { on: (n, fn) => { window.__h[n] = fn; return () => {}; } },
          onBackendMessage: (fn) => { window.__backs.push(fn); return () => {}; },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
        },
        Object.assign({ retryDelayMs: 30, backoffFactor: 1, maxDelayMs: 30, jitter: false, maxRetries: 2,
          toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false }, settings),
      );
    }, settings || {});
    return { page, errors };
  };

  const quick = await tab();
  const out = await quick.page.evaluate(async () => {
    const h = window.__h;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    let chatN = 0;
    const run = async (mark) => {
      const chatId = "tabs" + ++chatN;
      const before = window.__clicks;
      const p = mark ? { frontendSessionId: mark } : {};
      h.GENERATION_STARTED(Object.assign({ chatId, generationId: "g" + chatN }, p));
      h.GENERATION_ENDED(Object.assign({ chatId, generationId: "g" + chatN, content: "" }, p));
      await wait(150);
      return window.__clicks - before;
    };
    return { otherTabs: await run("tab-b"), thisTab: await run("tab-a"), noMark: await run("") };
  });
  check("a reply another tab handles is not retried here at once", out.otherTabs === 0, out.otherTabs);
  check("a reply this tab handles is retried", out.thisTab === 1, out.thisTab);
  check("a reply that names no tab is retried, as before", out.noMark === 1, out.noMark);
  check("no console errors", quick.errors.length === 0, quick.errors);
  await quick.page.close();

  // Two pages side by side, since a stand-by waits 20 seconds.
  const awake = await tab();
  const asleep = await tab();
  const tries = await tab();
  const stopped = await tab();
  const [awakeOut, asleepOut, triesOut, stoppedOut] = await Promise.all([
    // The other tab is awake: each retry it makes starts a reply, which calls
    // the stand-by off. Its tries count here too, so once it has used them
    // all, this tab does not start more of its own.
    awake.page.evaluate(async () => {
      const h = window.__h;
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const b = { chatId: "awake", frontendSessionId: "tab-b" };
      for (let i = 0; i < 3; i++) {
        h.GENERATION_STARTED(Object.assign({ generationId: "w" + i }, b));
        h.GENERATION_ENDED(Object.assign({ generationId: "w" + i, content: "" }, b));
        await wait(100);
      }
      await wait(21000);
      return window.__clicks;
    }),
    // The other tab is asleep: nothing starts, so this tab retries once the
    // wait is over. That retry still carries the other tab's mark, and this
    // tab goes on retrying it as its own.
    asleep.page.evaluate(async () => {
      const h = window.__h;
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const b = { chatId: "asleep", frontendSessionId: "tab-b" };
      h.GENERATION_STARTED(Object.assign({ generationId: "z0" }, b));
      h.GENERATION_ENDED(Object.assign({ generationId: "z0", content: "" }, b));
      await wait(15000);
      const early = window.__clicks;
      await wait(6000);
      const tookOver = window.__clicks;
      h.GENERATION_STARTED(Object.assign({ generationId: "z1" }, b));
      h.GENERATION_ENDED(Object.assign({ generationId: "z1", content: "" }, b));
      await wait(300);
      return { early, tookOver, next: window.__clicks - tookOver };
    }),
    // The other tab retries with several tries at once, which start no reply
    // in the chat. The backend tells every tab when they go out, and when a
    // reply that passed is added. Either one calls the stand-by off.
    tries.page.evaluate(async () => {
      const h = window.__h;
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      for (const chatId of ["sent", "added"]) {
        const b = { chatId, frontendSessionId: "tab-b" };
        h.GENERATION_STARTED(Object.assign({ generationId: chatId }, b));
        h.GENERATION_ENDED(Object.assign({ generationId: chatId, content: "" }, b));
      }
      await wait(100);
      window.__fromBackend({ type: "at_once", stage: "sent", chatId: "sent", requestId: "elsewhere-1", count: 2 });
      window.__fromBackend({ type: "reroll_added", chatId: "added", requestId: "elsewhere-2", ok: true });
      await wait(21000);
      return window.__clicks;
    }),
    // You pressed Cancel on the other tab's pop-up. The backend passes that
    // on to every tab, and a stand-by here is called off.
    stopped.page.evaluate(async () => {
      const h = window.__h;
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const b = { chatId: "canceled", frontendSessionId: "tab-b" };
      h.GENERATION_STARTED(Object.assign({ generationId: "c0" }, b));
      h.GENERATION_ENDED(Object.assign({ generationId: "c0", content: "" }, b));
      await wait(100);
      window.__fromBackend({ type: "stood_down", chatId: "canceled" });
      await wait(21000);
      return window.__clicks;
    }),
  ]);
  check("a stand-by is called off by the other tab's retry, and counts its tries", awakeOut === 0, awakeOut);
  check("a stand-by does not act before its wait is over", asleepOut.early === 0, asleepOut);
  check("a tab retries when the other tab did not", asleepOut.tookOver === 1, asleepOut);
  check("after taking over, it retries its own retry at once", asleepOut.next === 1, asleepOut);
  check("another tab's tries at once, or the reply they added, call a stand-by off", triesOut === 0, triesOut);
  check("Cancel pressed in another tab calls a stand-by off", stoppedOut === 0, stoppedOut);
  check("no console errors with two tabs", awake.errors.length + asleep.errors.length + tries.errors.length + stopped.errors.length === 0,
    [awake.errors, asleep.errors, tries.errors, stopped.errors]);
  await awake.page.close();
  await asleep.page.close();
  await tries.page.close();
  await stopped.page.close();

  // Cancel on this tab's pop-up is passed to the other tabs through the
  // backend. A Stop is not: Lumiverse tells every tab about a Stop itself,
  // and a tab passing one on would call off the retry of a tab that stopped
  // a stalled reply on purpose.
  const telling = await browser.newPage();
  const tellingErrors = [];
  telling.on("pageerror", (e) => tellingErrors.push(e.message));
  await stage(telling, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await telling.addStyleTag({ content: THEME });
  await telling.addScriptTag({ content: SOURCE, type: "module" });
  await telling.waitForFunction(() => !!window.__setup);
  const told = await telling.evaluate(async () => {
    const h = {};
    const sent = [];
    window.__setup(
      {
        frontendSessionId: "tab-a",
        events: { on: (n, fn) => { h[n] = fn; return () => {}; } },
        sendToBackend: (msg) => sent.push(msg),
        onBackendMessage: () => () => {},
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
      },
      { retryDelayMs: 5000, backoffFactor: 1, maxDelayMs: 5000, jitter: false, maxRetries: 2,
        toast: true, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
    );
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const stoodDown = () => sent.filter((m) => m && m.type === "stood_down").map((m) => m.chatId);
    h.GENERATION_STARTED({ chatId: "x1", generationId: "x1", frontendSessionId: "tab-b" });
    h.GENERATION_STOPPED({ chatId: "x1", generationId: "x1", frontendSessionId: "tab-b" });
    await wait(100);
    const afterStop = stoodDown().slice();
    h.GENERATION_STARTED({ chatId: "x2", generationId: "x2", frontendSessionId: "tab-a" });
    h.GENERATION_ENDED({ chatId: "x2", generationId: "x2", content: "", frontendSessionId: "tab-a" });
    await wait(100);
    const cancel = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Cancel");
    if (cancel) cancel.click();
    await wait(100);
    return { afterStop, foundCancel: !!cancel, afterCancel: stoodDown() };
  });
  check("a Stop is not passed on to the other tabs", told.afterStop.length === 0, told);
  check("Cancel on the pop-up is passed on to the other tabs",
    told.foundCancel && told.afterCancel.length === 1 && told.afterCancel[0] === "x2", told);
  check("no console errors when telling the other tabs", tellingErrors.length === 0, tellingErrors);
  await telling.close();

  // A tab that used every try says so, so a tab that was paused does not
  // start its own tries on the same reply when it runs again.
  const giving = await browser.newPage();
  const givingErrors = [];
  giving.on("pageerror", (e) => givingErrors.push(e.message));
  await stage(giving, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await giving.addStyleTag({ content: THEME });
  await giving.addScriptTag({ content: SOURCE, type: "module" });
  await giving.waitForFunction(() => !!window.__setup);
  const gave = await giving.evaluate(async () => {
    const h = {};
    const sent = [];
    const backs = [];
    let clicks = 0;
    document.querySelector("[data-testid=regenerate]").addEventListener("click", () => clicks++);
    window.__setup(
      {
        frontendSessionId: "tab-a",
        events: { on: (n, fn) => { h[n] = fn; return () => {}; } },
        // The backend sends a tab's own message back to it, as Lumiverse does.
        sendToBackend: (msg) => {
          sent.push(msg);
          if (msg && msg.type === "stood_down") setTimeout(() => backs.forEach((fn) => fn(msg)), 0);
        },
        onBackendMessage: (fn) => { backs.push(fn); return () => {}; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
      },
      { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 1,
        toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false, liveLog: true },
    );
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const told = () => sent.filter((m) => m && m.type === "stood_down");
    h.GENERATION_STARTED({ chatId: "g1", generationId: "g1", frontendSessionId: "tab-a" });
    h.GENERATION_ENDED({ chatId: "g1", generationId: "g1", content: "", frontendSessionId: "tab-a" });
    await wait(400);
    const beforeLast = told().length;
    h.GENERATION_STARTED({ chatId: "g1", generationId: "g2", frontendSessionId: "tab-a" });
    h.GENERATION_ENDED({ chatId: "g1", generationId: "g2", content: "", frontendSessionId: "tab-a" });
    await wait(300);
    // The tab's own message has come back to it by now. It is not another
    // tab stopping, so the Log does not say so.
    const body = document.getElementById("__lvRetryLogBody");
    const logText = body ? body.textContent : null;
    return { clicks, beforeLast, after: told(), logText };
  });
  check("a tab that used every try tells the other tabs, and not before",
    gave.clicks === 1 && gave.beforeLast === 0 && gave.after.length === 1 && gave.after[0].why === "gave_up" && gave.after[0].chatId === "g1", gave);
  check("a tab's own message coming back is not read as another tab",
    typeof gave.logText === "string" && /gave up/.test(gave.logText) && !/another tab/.test(gave.logText), gave.logText);
  check("no console errors when giving up", givingErrors.length === 0, givingErrors);
  await giving.close();

  // A tab that was asleep wakes and works through the replies it missed, and
  // can have a retry waiting for one that another tab has retried already.
  // Hearing that another tab sent tries at once, or added a reply that
  // passed, calls that retry off.
  const woke = await tab({ retryDelayMs: 400, maxDelayMs: 400 });
  const wokeOut = await woke.page.evaluate(async () => {
    const h = window.__h;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const failAt = (chatId) => {
      h.GENERATION_STARTED({ chatId, generationId: chatId, frontendSessionId: "tab-a" });
      h.GENERATION_ENDED({ chatId, generationId: chatId, content: "", frontendSessionId: "tab-a" });
    };
    failAt("w1");
    window.__fromBackend({ type: "at_once", stage: "sent", chatId: "w1", requestId: "elsewhere-3", count: 2 });
    await wait(700);
    const afterSent = window.__clicks;
    failAt("w2");
    window.__fromBackend({ type: "reroll_added", chatId: "w2", requestId: "elsewhere-4", ok: true });
    await wait(700);
    const afterAdded = window.__clicks - afterSent;
    failAt("w3");
    await wait(700);
    const alone = window.__clicks - afterSent - afterAdded;
    const beforeGaveUp = window.__clicks;
    failAt("w4");
    window.__fromBackend({ type: "stood_down", chatId: "w4", why: "gave_up" });
    await wait(700);
    return { afterSent, afterAdded, alone, afterGaveUp: window.__clicks - beforeGaveUp };
  });
  check("a waiting retry is called off when another tab sends tries at once", wokeOut.afterSent === 0, wokeOut);
  check("a waiting retry is called off when another tab adds a reply", wokeOut.afterAdded === 0, wokeOut);
  check("a waiting retry goes ahead when no other tab acts", wokeOut.alone === 1, wokeOut);
  check("a waiting retry is called off when another tab used every try", wokeOut.afterGaveUp === 0, wokeOut);
  check("no console errors after waking", woke.errors.length === 0, woke.errors);
  await woke.page.close();

  // A reply that stalls. The tab it belongs to stops and retries it. Another
  // tab must not time it as well, or both tabs stop it and press Regenerate.
  const stall = await tab({ retryDelayMs: 20, maxDelayMs: 20, stuckTimeoutMs: 60, idleTimeoutMs: 60 });
  const stalled = await stall.page.evaluate(async () => {
    const h = window.__h;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    h.GENERATION_STARTED({ chatId: "s1", generationId: "s1", frontendSessionId: "tab-b" });
    await wait(400);
    const noWords = window.__clicks;
    h.GENERATION_STARTED({ chatId: "s2", generationId: "s2", frontendSessionId: "tab-b" });
    h.STREAM_TOKEN_RECEIVED({ chatId: "s2", generationId: "s2", token: "The bell rang " });
    await wait(400);
    const wentQuiet = window.__clicks - noWords;
    const quietBefore = window.__clicks;
    h.GENERATION_STARTED({ chatId: "s4", generationId: "s4", frontendSessionId: "tab-b" });
    h.COUNCIL_STARTED({ chatId: "s4", generationId: "s4" });
    await wait(400);
    const council = window.__clicks - quietBefore;
    const before = window.__clicks;
    h.GENERATION_STARTED({ chatId: "s3", generationId: "s3", frontendSessionId: "tab-a" });
    await wait(400);
    return { noWords, wentQuiet, council, own: window.__clicks - before };
  });
  check("a stalled reply another tab handles is left to that tab", stalled.noWords === 0, stalled);
  check("a reply another tab handles that goes quiet is left to that tab", stalled.wentQuiet === 0, stalled);
  check("a council step on another tab's reply does not time it here", stalled.council === 0, stalled);
  check("a stalled reply this tab handles is retried", stalled.own === 1, stalled);
  check("no console errors with a stalled reply", stall.errors.length === 0, stall.errors);
  await stall.page.close();
}

// ---- several tries at once ----
// The panel's half: from the second try it asks the backend for several
// replies instead of pressing the button, judges each as it comes back, adds
// the first that passes, and falls back to the button when the backend cannot
// run them. The backend's half has its own checks in tries-at-once.test.ts.
console.log("\nseveral tries at once");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const handlers = {};
    const sent = [];
    let backs = [];
    let clicks = 0;
    // The wait for a try that never comes back is five minutes. Here it is
    // made short, and nothing else in this page waits that long.
    const realSetTimeout = window.setTimeout;
    window.setTimeout = (fn, ms, ...rest) => realSetTimeout(fn, ms === 5 * 60 * 1000 ? 80 : ms, ...rest);
    document.querySelector("[data-testid=regenerate]").addEventListener("click", () => clicks++);
    window.__setup(
      {
        events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        sendToBackend: (m) => sent.push(m),
        onBackendMessage: (fn) => { backs.push(fn); return () => { backs = backs.filter((f) => f !== fn); }; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
      },
      { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 3,
        toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false,
        tryAtOnce: true, tryAtOnceMax: 3 },
    );
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const answer = (m) => { for (const f of backs.slice()) { try { f(m); } catch (_) {} } };
    const asks = (chatId) => sent.filter((m) => m.type === "try_at_once" && m.chatId === chatId);
    const REFUSAL = "I'm sorry, but I can't create that content.";
    const GOOD = "The keeper climbed the stairs, wiped the glass, and lit the lamp again.";
    // A reply that fails, its retry click, and that retry failing too, which
    // is what brings a chat to its second try.
    const twoFailures = async (chatId, end) => {
      handlers.GENERATION_STARTED({ chatId, generationId: chatId + "-0" });
      handlers.GENERATION_ENDED(Object.assign({ chatId, generationId: chatId + "-0" }, end));
      await wait(60);
      handlers.GENERATION_STARTED({ chatId, generationId: chatId + "-1" });
      handlers.GENERATION_ENDED(Object.assign({ chatId, generationId: chatId + "-1" }, end));
      await wait(60);
    };

    // One passes: it is added, and the others are stopped.
    const told = [];
    window.addEventListener("auto-retry:reroll-added", (e) => told.push(e.detail));
    const c0 = clicks;
    await twoFailures("pass", { content: REFUSAL });
    const passAsk = asks("pass")[0] || null;
    const clicksBeforeAtOnce = clicks - c0;
    if (passAsk) {
      answer({ type: "at_once", requestId: passAsk.requestId, stage: "sent", count: 2, from: "kept", messageId: "m2", swipeCount: 2 });
      answer({ type: "at_once", requestId: passAsk.requestId, stage: "reply", index: 0, content: REFUSAL });
      // Thinking written ahead of the reply, as some models do.
      answer({ type: "at_once", requestId: passAsk.requestId, stage: "reply", index: 1, content: "<think>Keep the lamp lit.</think>\n" + GOOD });
    }
    await wait(20);
    const reroll = sent.find((m) => m.type === "add_reroll") || null;
    const stopped = !!passAsk && sent.some((m) => m.type === "stop_at_once" && m.requestId === passAsk.requestId);
    if (reroll) answer({ type: "reroll_added", requestId: reroll.requestId, ok: true });
    await wait(40);
    const clicksAfterPass = clicks - c0;

    // None pass: one failed try, and the next asks for more at once.
    await twoFailures("none", { content: REFUSAL });
    const first = asks("none")[0] || null;
    if (first) {
      answer({ type: "at_once", requestId: first.requestId, stage: "sent", count: 2, from: "kept", messageId: "m2", swipeCount: 2 });
      answer({ type: "at_once", requestId: first.requestId, stage: "reply", index: 0, content: REFUSAL });
      answer({ type: "at_once", requestId: first.requestId, stage: "reply", index: 1, content: REFUSAL });
      answer({ type: "at_once", requestId: first.requestId, stage: "done" });
    }
    await wait(60);
    const second = asks("none")[1] || null;

    // The backend cannot run them: the button is pressed instead.
    const c3 = clicks;
    await twoFailures("fallback", { content: REFUSAL });
    const fbAsk = asks("fallback")[0] || null;
    const fbBefore = clicks - c3;
    if (fbAsk) answer({ type: "at_once", requestId: fbAsk.requestId, stage: "failed", why: "this is a group chat, and a reply added by an extension cannot say which character wrote it" });
    await wait(40);
    const fbAfter = clicks - c3;

    // Every reply an error: the next try is an error retry, which goes out
    // several at once too.
    const c4 = clicks;
    await twoFailures("allerr", { content: REFUSAL });
    const errAsk = asks("allerr")[0] || null;
    if (errAsk) {
      answer({ type: "at_once", requestId: errAsk.requestId, stage: "sent", count: 2, from: "kept", messageId: "m2", swipeCount: 2 });
      answer({ type: "at_once", requestId: errAsk.requestId, stage: "reply", index: 0, error: "the upstream sent back a malformed answer" });
      answer({ type: "at_once", requestId: errAsk.requestId, stage: "reply", index: 1, error: "the upstream sent back a malformed answer" });
      answer({ type: "at_once", requestId: errAsk.requestId, stage: "done" });
    }
    await wait(60);
    const allErrAsks = asks("allerr").length;
    const allErrClicks = clicks - c4;

    // A reply the reader starts stops the tries still out.
    await twoFailures("taken", { content: REFUSAL });
    const takenAsk = asks("taken")[0] || null;
    handlers.GENERATION_STARTED({ chatId: "taken", generationId: "mine" });
    await wait(20);
    const takenStopped = !!takenAsk && sent.some((m) => m.type === "stop_at_once" && m.requestId === takenAsk.requestId);

    // A try that never comes back: the run ends, the call is stopped, and the
    // next try goes out instead of the bar waiting for good.
    await twoFailures("hang", { content: REFUSAL });
    const hangAsk = asks("hang")[0] || null;
    if (hangAsk) {
      answer({ type: "at_once", requestId: hangAsk.requestId, stage: "sent", count: 2, from: "kept", messageId: "m2", swipeCount: 2 });
      answer({ type: "at_once", requestId: hangAsk.requestId, stage: "reply", index: 0, content: REFUSAL });
    }
    await wait(250);
    const hangStopped = !!hangAsk && sent.some((m) => m.type === "stop_at_once" && m.requestId === hangAsk.requestId);
    const hangNext = asks("hang").length;

    // An error from the provider is sent several at once from its second try,
    // the same as a reply that failed a check.
    const c5 = clicks;
    await twoFailures("error", { error: "the upstream sent back a malformed answer" });
    const errorAsks = asks("error").length;
    const errorClicks = clicks - c5;

    // A turn that failed before any text came back saved no reply, so the
    // backend runs the tries for a new reply after your message. The page is
    // told the new reply's own id, which the backend hands back.
    await twoFailures("fresh", { error: "the upstream sent back a malformed answer" });
    const freshAsk = asks("fresh")[0] || null;
    if (freshAsk) {
      answer({ type: "at_once", requestId: freshAsk.requestId, stage: "sent", count: 2, from: "built", kind: "reply", messageId: "u4", swipeCount: 0 });
      answer({ type: "at_once", requestId: freshAsk.requestId, stage: "reply", index: 0, content: GOOD });
    }
    await wait(20);
    const freshAdd = sent.find((m) => m.type === "add_reroll" && m.chatId === "fresh") || null;
    if (freshAdd) answer({ type: "reroll_added", requestId: freshAdd.requestId, ok: true, messageId: "a5", swipe: 0 });
    await wait(40);
    const freshTold = told.filter((d) => d.chatId === "fresh");

    // Another tab has tries out for this chat already: nothing is pressed
    // here, and no other try is asked for.
    const c6 = clicks;
    await twoFailures("busy", { content: REFUSAL });
    const busyAsk = asks("busy")[0] || null;
    const busyBefore = clicks - c6;
    if (busyAsk) answer({ type: "at_once", requestId: busyAsk.requestId, stage: "failed", busy: true, why: "tries at once are already out for this chat, from another tab" });
    await wait(80);
    const busyAfter = clicks - c6;
    const busyAsks = asks("busy").length;

    // The reply passed, but the chat changed while it was out, such as by
    // another tab adding its own: nothing is retried.
    const c7 = clicks;
    await twoFailures("moved", { content: REFUSAL });
    const movedAsk = asks("moved")[0] || null;
    if (movedAsk) {
      answer({ type: "at_once", requestId: movedAsk.requestId, stage: "sent", count: 2, from: "kept", messageId: "m2", swipeCount: 2 });
      answer({ type: "at_once", requestId: movedAsk.requestId, stage: "reply", index: 0, content: GOOD });
    }
    await wait(20);
    const movedAdd = sent.find((m) => m.type === "add_reroll" && m.chatId === "moved") || null;
    if (movedAdd) answer({ type: "reroll_added", requestId: movedAdd.requestId, ok: false, changed: true, why: "the reply changed while the tries were out" });
    await wait(80);
    const movedClicks = clicks - c7;
    const movedAsks = asks("moved").length;

    return {
      busyBefore, busyAfter, busyAsks, movedAdd: !!movedAdd, movedClicks, movedAsks,
      fresh: freshAdd && { kind: freshAdd.kind, messageId: freshAdd.messageId }, freshTold,
      passCount: passAsk && passAsk.count, clicksBeforeAtOnce, clicksAfterPass,
      reroll: reroll && { text: reroll.text, reasoning: reroll.reasoning, messageId: reroll.messageId, swipeCount: reroll.swipeCount },
      stopped,
      firstCount: first && first.count, secondCount: second && second.count,
      told,
      fbBefore, fbAfter, takenStopped, errorAsks, errorClicks, allErrAsks, allErrClicks,
      hangStopped, hangNext,
    };
  });
  await page.close();
  check("the first try presses the button", out.clicksBeforeAtOnce === 1, out);
  check("the second try asks for 2 at once instead", out.passCount === 2, out);
  check("the reply that passed is added as a reroll", !!out.reroll && /lit the lamp again/.test(out.reroll.text), out.reroll);
  check("its thinking goes in the reroll's thinking, not its text",
    !!out.reroll && !/think/.test(out.reroll.text) && out.reroll.reasoning === "Keep the lamp lit.", out.reroll);
  check("on the reply the tries were for", !!out.reroll && out.reroll.messageId === "m2" && out.reroll.swipeCount === 2, out.reroll);
  check("the rest are stopped once one passes", out.stopped === true, out);
  // Lumiverse raises no end event for it, so the page is told, for anything
  // that acts on a finished reply.
  check("the page is told a reroll was added", out.told.filter((d) => d.chatId === "pass").length === 1 && out.told[0].chatId === "pass" && out.told[0].messageId === "m2" && out.told[0].swipe === 2, out.told);
  check("nothing is pressed after a reply passed", out.clicksAfterPass === 1, out);
  check("none passing asks again with one more", out.firstCount === 2 && out.secondCount === 3, out);
  check("a backend that cannot run them falls back to the button", out.fbBefore === 1 && out.fbAfter === 2, out);
  check("every reply an error makes the next try go out several at once again", out.allErrAsks === 2 && out.allErrClicks === 1, out);
  check("a reply the reader starts stops the tries", out.takenStopped === true, out);
  check("an error from the provider goes out several at once on its second try", out.errorAsks === 1 && out.errorClicks === 1, out);
  check("after a turn that saved no reply, the one that passed is added as a new reply", !!out.fresh && out.fresh.kind === "reply" && out.fresh.messageId === "u4", out.fresh);
  check("and the page is told the new reply's own id", out.freshTold.length === 1 && out.freshTold[0].messageId === "a5" && out.freshTold[0].swipe === 0, out.freshTold);
  check("another tab's tries for the chat: nothing is pressed here", out.busyBefore === 1 && out.busyAfter === 1 && out.busyAsks === 1, out);
  check("a chat that changed while the tries were out is not retried", out.movedAdd && out.movedClicks === 1 && out.movedAsks === 1, out);
  check("a try that never comes back is stopped after the wait", out.hangStopped === true, out);
  check("and the next try goes out", out.hangNext === 2, out);
  check("no console errors", errors.length === 0, errors);
}

// Errors on the replies that come back. They follow the same settings as an
// error on a reply that streamed: an error that will not fix itself stops the
// run, every reply an error is retried only with Retry on errors on, and a
// wait an error asks for, such as for a rate limit, is waited out before the
// next tries. A reply that passed but could not be added is followed by a
// press of the retry button, not by more tries at once.
console.log("\nseveral tries at once, when the replies fail with errors");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const handlers = {};
    const sent = [];
    let backs = [];
    let clicks = 0;
    document.querySelector("[data-testid=regenerate]").addEventListener("click", () => clicks++);
    window.__setup(
      {
        events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        sendToBackend: (m) => sent.push(m),
        onBackendMessage: (fn) => { backs.push(fn); return () => { backs = backs.filter((f) => f !== fn); }; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
      },
      { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 4,
        rateLimitDelayMs: 400, retryOnError: false,
        toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false,
        tryAtOnce: true, tryAtOnceMax: 3 },
    );
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const answer = (m) => { for (const f of backs.slice()) { try { f(m); } catch (_) {} } };
    const asks = (chatId) => sent.filter((m) => m.type === "try_at_once" && m.chatId === chatId);
    const REFUSAL = "I'm sorry, but I can't create that content.";
    const GOOD = "The baker set the loaves on the sill, and the street filled with the smell of them.";
    const twoFailures = async (chatId) => {
      for (const n of [0, 1]) {
        handlers.GENERATION_STARTED({ chatId, generationId: chatId + "-" + n });
        handlers.GENERATION_ENDED({ chatId, generationId: chatId + "-" + n, content: REFUSAL });
        await wait(60);
      }
    };
    const sentOut = (ask) => answer({ type: "at_once", requestId: ask.requestId, stage: "sent", count: 2, from: "kept", messageId: "m2", swipeCount: 2 });
    // Auto Refine holds a reply while a retry is set, so it is told when one
    // ends with no retry after it.
    const offs = [];
    window.addEventListener("auto-retry:retry-off", (e) => offs.push(e.detail && e.detail.chatId));

    // An error that will not fix itself: the run stops at the first one.
    const c1 = clicks;
    await twoFailures("hard");
    const hardAsk = asks("hard")[0] || null;
    if (hardAsk) {
      sentOut(hardAsk);
      answer({ type: "at_once", requestId: hardAsk.requestId, stage: "reply", index: 0, error: "401 Unauthorized: invalid api key" });
    }
    await wait(20);
    const hardStopped = !!hardAsk && sent.some((m) => m.type === "stop_at_once" && m.requestId === hardAsk.requestId);
    if (hardAsk) {
      answer({ type: "at_once", requestId: hardAsk.requestId, stage: "reply", index: 1, error: "401 Unauthorized: invalid api key" });
      answer({ type: "at_once", requestId: hardAsk.requestId, stage: "done" });
    }
    await wait(120);
    const hard = { asked: !!hardAsk, stopped: hardStopped, asks: asks("hard").length, clicks: clicks - c1 };

    // Every reply an error, with Retry on errors off: no more tries.
    const c2 = clicks;
    await twoFailures("off");
    const offAsk = asks("off")[0] || null;
    if (offAsk) {
      sentOut(offAsk);
      answer({ type: "at_once", requestId: offAsk.requestId, stage: "reply", index: 0, error: "the upstream sent back a malformed answer" });
      answer({ type: "at_once", requestId: offAsk.requestId, stage: "reply", index: 1, error: "the upstream sent back a malformed answer" });
      answer({ type: "at_once", requestId: offAsk.requestId, stage: "done" });
    }
    await wait(120);
    const off = { asked: !!offAsk, asks: asks("off").length, clicks: clicks - c2 };

    // One reply rate limited and one refused: the next tries wait out the
    // rate limit, not the 10 ms between tries.
    await twoFailures("slow");
    const slowAsk = asks("slow")[0] || null;
    let slowMs = -1;
    if (slowAsk) {
      sentOut(slowAsk);
      answer({ type: "at_once", requestId: slowAsk.requestId, stage: "reply", index: 0, error: "429 Too Many Requests" });
      answer({ type: "at_once", requestId: slowAsk.requestId, stage: "reply", index: 1, content: REFUSAL });
      const t0 = Date.now();
      answer({ type: "at_once", requestId: slowAsk.requestId, stage: "done" });
      while (asks("slow").length < 2 && Date.now() - t0 < 3000) await wait(20);
      slowMs = asks("slow").length >= 2 ? Date.now() - t0 : -1;
    }

    // A reply passed, and Lumiverse would not add it: the next try presses the
    // retry button rather than sending more tries at once.
    const c4 = clicks;
    await twoFailures("stuckadd");
    const addAsk = asks("stuckadd")[0] || null;
    if (addAsk) {
      sentOut(addAsk);
      answer({ type: "at_once", requestId: addAsk.requestId, stage: "reply", index: 0, content: GOOD });
    }
    await wait(20);
    const add = sent.find((m) => m.type === "add_reroll" && m.chatId === "stuckadd") || null;
    if (add) answer({ type: "reroll_added", requestId: add.requestId, ok: false, why: "Lumiverse would not add the reroll (no permission)" });
    await wait(150);
    const stuckAdd = { added: !!add, asks: asks("stuckadd").length, clicks: clicks - c4 };

    // Every try used: the page is told the retry is off. With four tries, the
    // first presses the button and the other three go out at once.
    await twoFailures("spent");
    for (let n = 0; n < 3; n++) {
      const ask = asks("spent")[n] || null;
      if (!ask) break;
      answer({ type: "at_once", requestId: ask.requestId, stage: "sent", count: 2, from: "kept", messageId: "m2", swipeCount: 2 });
      answer({ type: "at_once", requestId: ask.requestId, stage: "reply", index: 0, content: REFUSAL });
      answer({ type: "at_once", requestId: ask.requestId, stage: "reply", index: 1, content: REFUSAL });
      answer({ type: "at_once", requestId: ask.requestId, stage: "done" });
      await wait(80);
    }
    await wait(80);

    return { hard, off, slowMs, stuckAdd, offs, spentAsks: asks("spent").length };
  });
  await page.close();
  check("a hard failure on a reply stops the other tries", out.hard.asked && out.hard.stopped, out.hard);
  check("and no more tries are made", out.hard.asks === 1 && out.hard.clicks === 1, out.hard);
  check("every reply an error, with Retry on errors off, is not retried", out.off.asked && out.off.asks === 1 && out.off.clicks === 1, out.off);
  check("a rate limit on one reply makes the next tries wait it out", out.slowMs >= 350, out);
  check("a reply that passed but could not be added is followed by a press of the button", out.stuckAdd.added && out.stuckAdd.asks === 1 && out.stuckAdd.clicks === 2, out.stuckAdd);
  check("the page is told the retry is off after a hard failure", out.offs.includes("hard"), out.offs);
  check("and after every reply was an error with Retry on errors off", out.offs.includes("off"), out.offs);
  check("and once every try is used", out.spentAsks === 3 && out.offs.includes("spent"), out);
  check("no console errors", errors.length === 0, errors);
}

// ---- reduce motion ----
// With Reduce motion on, or the device set to reduce motion, nothing of ours
// moves or fades: the pop-up, the floating button and the panel. Off, the
// pop-up still fades in.
// A reply passed, and the backend never said whether it was added. It may be
// in the chat already, so no more tries are made: one more would be a reroll
// paid for on a reply that passed.
console.log("\nseveral tries at once, when adding the reply that passed gets no answer");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const handlers = {};
    const sent = [];
    let backs = [];
    let clicks = 0;
    // The wait for an answer about the add is twenty seconds. Here it is short.
    const realSetTimeout = window.setTimeout;
    window.setTimeout = (fn, ms, ...rest) => realSetTimeout(fn, ms === 20000 ? 80 : ms === 5 * 60 * 1000 ? 80 : ms, ...rest);
    document.querySelector("[data-testid=regenerate]").addEventListener("click", () => clicks++);
    window.__setup(
      {
        events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        sendToBackend: (m) => sent.push(m),
        onBackendMessage: (fn) => { backs.push(fn); return () => { backs = backs.filter((f) => f !== fn); }; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
      },
      { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 4,
        toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false,
        tryAtOnce: true, tryAtOnceMax: 3 },
    );
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const answer = (m) => { for (const f of backs.slice()) { try { f(m); } catch (_) {} } };
    const REFUSAL = "I'm sorry, but I can't create that content.";
    const GOOD = "The ferry pulled away from the dock, and the gulls followed it out.";
    // Auto Refine holds the reply while a retry is set, so it is told that
    // retrying stopped.
    const offs = [];
    window.addEventListener("auto-retry:retry-off", (e) => offs.push(e.detail && e.detail.chatId));
    for (const n of [0, 1]) {
      handlers.GENERATION_STARTED({ chatId: "quiet", generationId: "quiet-" + n });
      handlers.GENERATION_ENDED({ chatId: "quiet", generationId: "quiet-" + n, content: REFUSAL });
      await wait(60);
    }
    const ask = sent.find((m) => m.type === "try_at_once" && m.chatId === "quiet") || null;
    if (ask) {
      answer({ type: "at_once", requestId: ask.requestId, stage: "sent", count: 2, from: "kept", messageId: "m2", swipeCount: 2 });
      answer({ type: "at_once", requestId: ask.requestId, stage: "reply", index: 0, content: GOOD });
    }
    await wait(20);
    const added = sent.filter((m) => m.type === "add_reroll").length;
    const clicksBefore = clicks;
    const asksBefore = sent.filter((m) => m.type === "try_at_once").length;
    // No answer about the add comes. The short wait runs out.
    await wait(400);
    return {
      asked: !!ask,
      added: added,
      moreClicks: clicks - clicksBefore,
      moreAsks: sent.filter((m) => m.type === "try_at_once").length - asksBefore,
      offs: offs,
    };
  });
  check("the reply that passed is sent to be added", out.asked && out.added === 1, out);
  check("with no answer about the add, no more tries are made", out.moreClicks === 0 && out.moreAsks === 0, out);
  check("and the page is told the retry is off", out.offs.includes("quiet"), out);
  check("no console errors when the add gets no answer", errors.length === 0, errors);
  await page.close();
}

// Tries at once are out for a reply, and Impersonate is pressed meanwhile.
// Lumiverse is not generating in the chat while they are out, so the button
// works. The impersonation is left alone, and when none of the tries pass,
// the next retry is the reply's, with its count kept.
console.log("\nseveral tries at once, with an impersonation started while they are out");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>' +
    '<textarea name="chat-message" style="width:200px;height:40px"></textarea>' +
    '<button type="button" title="Impersonate: One-liner" aria-label="Impersonate">I</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const handlers = {};
    const sent = [];
    let backs = [];
    let regens = 0;
    let impersonates = 0;
    const box = document.querySelector('textarea[name="chat-message"]');
    document.querySelector("[data-testid=regenerate]").addEventListener("click", () => regens++);
    document.querySelector('[aria-label="Impersonate"]').addEventListener("click", () => { impersonates++; box.value = ""; });
    window.__setup(
      {
        events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        sendToBackend: (m) => sent.push(m),
        onBackendMessage: (fn) => { backs.push(fn); return () => { backs = backs.filter((f) => f !== fn); }; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
      },
      { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 4,
        toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false,
        tryAtOnce: true, tryAtOnceMax: 3 },
    );
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const answer = (m) => { for (const f of backs.slice()) { try { f(m); } catch (_) {} } };
    const REFUSAL = "I'm sorry, but I can't create that content.";
    for (const n of [0, 1]) {
      handlers.GENERATION_STARTED({ chatId: "mix", generationId: "mix-" + n });
      handlers.GENERATION_ENDED({ chatId: "mix", generationId: "mix-" + n, content: REFUSAL });
      await wait(60);
    }
    const ask = sent.find((m) => m.type === "try_at_once" && m.chatId === "mix") || null;
    if (ask) answer({ type: "at_once", requestId: ask.requestId, stage: "sent", count: 2, from: "kept", messageId: "m2", swipeCount: 2 });
    // You press Impersonate while the tries are out, and it is refused.
    box.value = "I wave from the door.";
    document.querySelector('[aria-label="Impersonate"]').click();
    handlers.GENERATION_STARTED({ chatId: "mix", generationId: "imp-1", generationType: "impersonate" });
    await wait(10);
    box.value = REFUSAL;
    handlers.GENERATION_ENDED({ chatId: "mix", generationId: "imp-1", generationType: "impersonate", impersonateDraft: true, content: REFUSAL });
    await wait(100);
    const impersonatesDuring = impersonates;
    // None of the tries pass.
    if (ask) {
      answer({ type: "at_once", requestId: ask.requestId, stage: "reply", index: 0, content: REFUSAL });
      answer({ type: "at_once", requestId: ask.requestId, stage: "reply", index: 1, content: REFUSAL });
      answer({ type: "at_once", requestId: ask.requestId, stage: "done" });
    }
    await wait(300);
    const asks = sent.filter((m) => m.type === "try_at_once" && m.chatId === "mix");
    return {
      asked: !!ask,
      impersonatesDuring,
      impersonatesAfter: impersonates,
      nextAsk: asks.length > 1 ? asks[1].count : null,
      regens,
    };
  });
  check("an impersonation started while tries at once are out is left alone", out.asked && out.impersonatesDuring === 1, out);
  check("when none of the tries pass, the next retry is the reply's, not Impersonate", out.impersonatesAfter === 1 && out.nextAsk !== null, out);
  check("and the reply's try count is kept", out.nextAsk === 3, out);
  check("no console errors with an impersonation during tries at once", errors.length === 0, errors);
  await page.close();
}

console.log("\nreduce motion");
{
  const run = async ({ reduceMotion, device }) => {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
    await page.addStyleTag({ content: THEME });
    if (device) await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async (reduceMotion) => {
      const handlers = {};
      window.__setup(
        { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          sendToBackend: () => {},
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }),
                createFloatWidget: () => {
                  const host = document.createElement("div");
                  document.body.appendChild(host);
                  return { root: host, destroy: () => host.remove(), setPosition: () => {} };
                } } },
        { toast: true, retryDelayMs: 4000, backoffFactor: 1, maxDelayMs: 4000, jitter: false, maxRetries: 3,
          stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false,
          showFloatingToggle: true, liveLog: true, reduceMotion },
      );
      handlers.GENERATION_STARTED({ chatId: "c", generationId: "g1" });
      handlers.GENERATION_ENDED({ chatId: "c", content: "" });
      await new Promise((r) => setTimeout(r, 300));
      const moving = [];
      const look = (n, pseudo) => {
        const cs = getComputedStyle(n, pseudo || null);
        return cs.transitionDuration.split(",").some((d) => parseFloat(d) > 0) ||
          (cs.animationName !== "none" && cs.animationName !== "");
      };
      const all = Array.from(document.querySelectorAll("[data-ar-ui], [data-ar-ui] *, [data-ar-float], [data-ar-float] *"));
      for (const n of all) {
        const name = (n.id || n.getAttribute("data-ar-float") != null && "float" || n.tagName).toString();
        if (look(n)) moving.push(name);
        if (look(n, "::after")) moving.push(name + "::after");
      }
      return {
        count: all.length,
        toast: !!document.getElementById("__lvRetryToast"),
        float: !!document.querySelector("[data-ar-float]"),
        moving,
        marked: document.documentElement.hasAttribute("data-ar-still"),
      };
    }, reduceMotion);
    // The floating button, pressed and held, then let go off the button so
    // the press does not switch it.
    const r = await page.locator("[data-ar-float]").first().boundingBox();
    const scale = () => page.evaluate(() => {
      const m = /matrix\(([^,]+)/.exec(getComputedStyle(document.querySelector("[data-ar-float]")).transform);
      return m ? Math.round(parseFloat(m[1]) * 100) / 100 : 1;
    });
    out.rest = await scale();
    if (r) {
      await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(400);
      out.pressed = await scale();
      await page.mouse.move(r.x - 60, r.y - 60);
      await page.mouse.up();
      await page.waitForTimeout(400);
      out.after = await scale();
    }
    await page.close();
    return { out, errors };
  };
  const off = await run({ reduceMotion: false, device: false });
  check("off, the pop-up still fades", off.out.toast && off.out.moving.length > 0, off.out);
  const on = await run({ reduceMotion: true, device: false });
  check("with Reduce motion on, the page is marked", on.out.marked, on.out);
  check("and nothing of ours moves or fades", on.out.toast && on.out.float && on.out.count > 5 && on.out.moving.length === 0, on.out);
  const dev = await run({ reduceMotion: false, device: true });
  check("with the device set to reduce motion, nothing of ours moves either", dev.out.toast && dev.out.moving.length === 0, dev.out);
  // Pressed, the floating button shrinks a little and grows back on release.
  // With Reduce motion on, it keeps its size.
  check("off, the floating button shrinks a little when pressed, and grows back", off.out.pressed > 0.9 && off.out.pressed < 0.97 && off.out.rest === 1 && off.out.after === 1, off.out);
  check("with Reduce motion on, the floating button keeps its size when pressed", on.out.pressed === 1, on.out);
  check("with the device set to reduce motion, it keeps its size too", dev.out.pressed === 1, dev.out);
  check("no console errors", [...off.errors, ...on.errors, ...dev.errors].length === 0, [...off.errors, ...on.errors, ...dev.errors]);
}

// ---- a pattern behind the panel ----
// None by default. Chosen, it is drawn behind the on-screen panel and the
// settings. The log, the line under the tabs and each section of the settings
// sit on boxes over it: two layers of the theme's raised color, together as
// solid as How solid the boxes are says. 60 by default, so the pattern shows
// through.
console.log("\na pattern behind the panel");
{
  // What a box covers, read the way it is drawn: its color, and the one
  // color its gradient lays on top. A color-mix is read back as
  // color(srgb r g b / a), with channels from 0 to 1.
  const COVER = `(el) => {
    if (!el) return { a: -1 };
    const read = (c) => {
      let m = /^rgba?\\(([^)]*)\\)/.exec(c);
      if (m) { const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
      m = /^color\\(srgb ([^)]*)\\)/.exec(c);
      if (m) { const p = m[1].split(/[ \\/]+/).filter(Boolean).map(Number); return { r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p.length > 3 ? p[3] : 1 }; }
      return null;
    };
    const cs = getComputedStyle(el);
    const base = read(cs.backgroundColor) || { r: 0, g: 0, b: 0, a: 0 };
    const stop = /(rgba?\\([^)]*\\)|color\\(srgb [^)]*\\))/.exec(cs.backgroundImage || "");
    const top = stop ? read(stop[1]) : null;
    const a = top ? top.a + base.a * (1 - top.a) : base.a;
    return { a: Math.round(a * 1000) / 1000, rgb: [Math.round(base.r), Math.round(base.g), Math.round(base.b)].join(",") };
  }`;
  for (const [label, viewport, touch] of [["phone", { width: 390, height: 800 }, true], ["laptop", { width: 1280, height: 800 }, false]]) {
    for (const panelPattern of ["", "diamonds", "stripes", "dots", "hearts", "stars"]) {
      const r = await inPanel(browser, { viewport, touch, settings: { liveLog: true, panelHome: "drawer", panelPattern } }, async (page) => {
        await page.waitForTimeout(200);
        return page.evaluate((COVER) => {
          const cover = eval(COVER);
          const d = document.querySelector("[data-ar-panel]");
          const body = document.getElementById("__lvRetryLogBody");
          const settings = document.querySelector("[data-ar-settings]");
          const sec = document.querySelector("[data-ar-sec]");
          // Lines and dots are drawn as gradients. Hearts and stars are a layer
          // behind the box, masked to the shape, which has to cover the whole
          // box and sit behind its text.
          const shaped = (n) => {
            if (!n) return false;
            const cs = getComputedStyle(n, "::before");
            const mask = cs.maskImage || cs.webkitMaskImage || "";
            return /url\(/.test(mask) && cs.zIndex === "-1" && Math.abs(parseFloat(cs.height) - n.getBoundingClientRect().height) < 2;
          };
          const drawnOn = (n) => !!n && (/gradient/.test(getComputedStyle(n).backgroundImage) || shaped(n));
          // The settings scroll, so their pattern is on a layer held at the
          // top of the box that scrolls them, behind everything else.
          const pinned = (n) => {
            if (!n) return false;
            const cs = getComputedStyle(n, "::before");
            return cs.position === "sticky" && cs.zIndex === "-1" &&
              (/gradient/.test(cs.backgroundImage) || /url\(/.test(cs.maskImage || cs.webkitMaskImage || ""));
          };
          return {
            drawn: drawnOn(d),
            body: cover(body).a,
            settingsDrawn: pinned(settings),
            section: cover(sec).a,
            sideways: document.documentElement.scrollWidth > window.innerWidth + 1,
          };
        }, COVER);
      });
      const name = panelPattern || "none";
      if (!panelPattern) check(label + ": with None, nothing is drawn and the sections have no box", !r.out.drawn && !r.out.settingsDrawn && r.out.section === 0, r.out);
      else {
        check(label + ", " + name + ": the pattern is drawn", r.out.drawn, r.out);
        check(label + ", " + name + ": the log sits on a box that lets some of it show through", r.out.body > 0.55 && r.out.body < 0.65, r.out);
        check(label + ", " + name + ": the settings have the pattern too", r.out.settingsDrawn, r.out);
        check(label + ", " + name + ": and each section of the settings sits on the same kind of box", Math.abs(r.out.section - r.out.body) < 0.01, r.out);
      }
      check(label + ", " + name + ": nothing runs off the side", !r.out.sideways, r.out);
    }
    // How solid the boxes are is a row of its own, shown only while a
    // pattern is picked. Typing a number changes the boxes at once.
    const row = await inPanel(browser, { viewport, touch, settings: { liveLog: true, panelHome: "drawer" } }, async (page) => {
      await page.waitForTimeout(200);
      const shown = () => page.evaluate(() => { const r = document.querySelector('[data-ar-row="boxSolid"]'); return !!r && r.style.display !== "none" && getComputedStyle(r).display !== "none"; });
      const before = await shown();
      await page.evaluate(() => {
        const sel = document.querySelector('[data-ar-row="panelPattern"] select');
        sel.value = "stars";
        sel.dispatchEvent(new Event("change", { bubbles: true }));
      });
      await page.waitForTimeout(700);
      const after = await shown();
      const box = await page.evaluate(() => {
        const f = document.querySelector('[data-ar-row="boxSolid"] input');
        if (!f) return null;
        f.scrollIntoView({ block: "center" });
        const r = f.getBoundingClientRect();
        return { value: f.value, h: r.height, right: r.right, vw: window.innerWidth };
      });
      await page.evaluate(() => {
        const f = document.querySelector('[data-ar-row="boxSolid"] input');
        f.value = "100";
        f.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await page.waitForTimeout(300);
      const solid = await page.evaluate((COVER) => eval(COVER)(document.querySelector("[data-ar-sec]")).a, COVER);
      return { before, after, box, solid };
    });
    check(label + ": with no pattern, How solid the boxes are is not shown", row.out.before === false, row.out);
    check(label + ": picking a pattern shows it", row.out.after === true, row.out);
    check(label + ": it shows 60", !!row.out.box && row.out.box.value === "60", row.out);
    check(label + ": its box is at least 32 pixels high and inside the screen", !!row.out.box && row.out.box.h >= 32 && row.out.box.right <= row.out.box.vw, row.out);
    // The test theme's raised color is itself a little see-through, so two
    // full layers of it cover 99%.
    check(label + ": typing 100 makes the boxes solid at once", row.out.solid >= 0.98, row.out);
    check(label + ": no console errors", row.errors.length === 0, row.errors);
  }
  // The color comes from the theme, and the floating panel keeps its own
  // color under the pattern. Lumiverse's own "solid card" color is a fixed
  // gray, and a purple theme turned gray-black under it.
  const r = await inPanel(browser, {
    css: ":root{--lumiverse-bg-elevated:rgb(40,0,60);--lumiverse-card-bg-solid:rgb(24,20,34)}",
    settings: { liveLog: true, panelHome: "float", panelPattern: "dots" },
  }, async (page) => {
    await page.waitForTimeout(200);
    return page.evaluate((COVER) => {
      const panel = document.getElementById("__lvRetryLog");
      const body = document.getElementById("__lvRetryLogBody");
      return {
        layers: panel ? (getComputedStyle(panel).backgroundImage.match(/gradient\(/g) || []).length : 0,
        body: eval(COVER)(body),
      };
    }, COVER);
  });
  check("the floating panel keeps its theme color under the pattern", r.out.layers >= 2, r.out);
  // On a light theme with a pattern on, the panel's buttons keep dark text.
  // The readability sweep cannot read a pattern layer and falls back to the
  // panel's base color, which has to be the theme's own light color then.
  // The theme is the one Lumiverse's own theme engine writes for a purple
  // accent, kept in lumiverse-themes.json. A hand-written light theme tends to
  // set every color light, which the engine does not do, and hides this.
  const ENGINE = JSON.parse(readFileSync(join(root, "test", "lumiverse-themes.json"), "utf8"));
  for (const panelHome of ["float", "drawer"]) {
    const lit = await inPanel(browser, { css: ENGINE.light + "body{background:var(--lumiverse-bg-deep)}", settings: { liveLog: true, panelHome, panelPattern: "diamonds" } }, async (page) => {
      await page.waitForTimeout(300);
      return page.evaluate(() => {
        const box = document.getElementById("__lvRetryLog") || document.querySelector("[data-ar-panel]");
        const buttons = box ? [...box.querySelectorAll("button")] : [];
        const dark = (c) => { const m = /rgba?\(([^)]*)\)/.exec(c); if (!m) return false; const p = m[1].split(",").map(Number); return p[0] + p[1] + p[2] < 384; };
        return { count: buttons.length, light: buttons.filter((b) => !dark(getComputedStyle(b).color)).map((b) => b.textContent.trim()) };
      });
    });
    check("light theme, pattern, " + panelHome + ": the panel's buttons keep dark text", lit.out.count > 3 && lit.out.light.length === 0, lit.out);
  }
  check("the log's box takes the theme's color, not a fixed gray", r.out.body.rgb === "40,0,60", r.out);
}

// ---- the tries at once bar on a phone ----
// The bar's words are rewritten every second. When they grow from one line to
// two, the box has to narrow to the two lines. Kept at the one-line width, the
// lines sit at one side of the box with a gap before Cancel.
console.log("\nthe tries at once bar on a phone");
{
  const page = await browser.newPage({ viewport: { width: 412, height: 900 }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const handlers = {};
    const sent = [];
    let backs = [];
    window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        sendToBackend: (m) => sent.push(m),
        onBackendMessage: (fn) => { backs.push(fn); return () => { backs = backs.filter((f) => f !== fn); }; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 5,
        toast: true, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false, tryAtOnce: true, tryAtOnceMax: 3 },
    );
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const answer = (m) => { for (const f of backs.slice()) { try { f(m); } catch (_) {} } };
    const REFUSAL = "I'm sorry, but I can't write that part of the story.";
    for (const g of ["g0", "g1"]) {
      handlers.GENERATION_STARTED({ chatId: "c", generationId: g });
      handlers.GENERATION_ENDED({ chatId: "c", generationId: g, content: REFUSAL });
      await wait(100);
    }
    const ask = sent.find((m) => m.type === "try_at_once");
    if (!ask) return null;
    answer({ type: "at_once", requestId: ask.requestId, stage: "sent", count: 2, from: "kept", messageId: "m2", swipeCount: 2 });
    answer({ type: "at_once", requestId: ask.requestId, stage: "reply", index: 0, content: REFUSAL });
    await wait(1500);
    const t = document.getElementById("__lvRetryToast");
    const words = t.querySelector("span");
    const range = document.createRange();
    range.selectNodeContents(words);
    const lines = [...range.getClientRects()].map((r) => r.width).filter((w) => w > 0);
    const box = t.getBoundingClientRect();
    return {
      text: words.textContent,
      lines: lines.length,
      widest: Math.max(...lines),
      words: words.getBoundingClientRect().width,
      inside: box.left >= 0 && box.right <= window.innerWidth,
    };
  });
  await page.close();
  check("the bar is up with the words on two lines", !!out && out.lines === 2 && /at once/.test(out.text), out);
  check("the words fill their part of the box, with no gap before Cancel",
    !!out && out.words - out.widest <= 4, out);
  check("the bar stays inside the screen", !!out && out.inside, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- a chat the host does not name ----
// Everything in the extension is keyed by chat, so a reply arriving with no
// chatId has to be handled rather than dropped: no retry, no watchdog and
// nothing in the log is a silent failure, which is the kind that reaches users
// unnoticed. The host names the chat on every build seen so far, so this guards
// a case nobody has met.
//
// Each case gets its own page. Sharing one would share the retry budget, and
// the later cases would read as failures for a reason that has nothing to do
// with what they are checking.
console.log("\nchats with no id of their own");
{
  const errors = [];
  const runOne = async (startP, endP, opts = {}) => {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const res = await page.evaluate(async ([startP, endP, opts]) => {
      const handlers = {};
      const sent = [];
      let clicks = 0;
      document.querySelector("[data-testid=regenerate]").addEventListener("click", () => clicks++);
      window.__setup(
        {
          events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          sendToBackend: (m) => sent.push(m),
          onBackendMessage: () => () => {},
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
        },
        Object.assign({ retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false,
          maxRetries: 2, toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false }, opts),
      );
      handlers.GENERATION_STARTED(startP);
      handlers.GENERATION_ENDED(endP);
      if (opts.__stop) handlers.GENERATION_STOPPED(startP);
      await new Promise((r) => setTimeout(r, 120));
      return { clicks, armed: sent.filter((m) => m && m.type === "arm_refusal_note").length };
    }, [startP, endP, opts]);
    await page.close();
    return res;
  };
  const empty = (extra) => Object.assign({ generationId: "g", content: "" }, extra);
  const noteOn = { refusalNote: true, refusalNotes: [{ text: "stay in character", role: "system", fromTry: 1 }] };

  // The three shapes a build can leave a chat id in. All of them mean the same
  // thing to a reader, so all three have to reach the same code.
  const absent = await runOne({ generationId: "g" }, empty());
  const isNull = await runOne({ chatId: null, generationId: "g" }, empty({ chatId: null }));
  const isEmpty = await runOne({ chatId: "", generationId: "g" }, empty({ chatId: "" }));
  check("a chat with no id retries when the id is absent", absent.clicks === 1, absent);
  check("a chat with no id retries when the id is null", isNull.clicks === 1, isNull);
  check("a chat with no id retries when the id is an empty string", isEmpty.clicks === 1, isEmpty);

  // Retrying everywhere is not the goal; retrying the same things everywhere
  // is. A version that clicked on any reply at all would pass the three above.
  const good = await runOne({ generationId: "g" },
    { generationId: "g", content: "She opened the door and stepped inside." });
  check("a good reply in a chat with no id is still left alone", good.clicks === 0, good);

  // The one that must not be left behind: standing down is what stops the
  // extension fighting the user, so it has to find the state the retry used.
  const stopped = await runOne({ generationId: "g" }, empty(), { __stop: true });
  check("a user stop in a chat with no id cancels the pending retry", stopped.clicks === 0, stopped);

  // A note is collected by the interceptor for one named chat, and the scope
  // check only bites when both sides carry an id. Arming one with no chat to
  // scope it to would attach it to whichever generation ran next, in any chat.
  const refusal = "I'm sorry, but I can't create that content.";
  const noteNoId = await runOne({ generationId: "g" }, { generationId: "g", content: refusal }, noteOn);
  check("no refusal note is armed for a chat with no id",
    noteNoId.armed === 0, noteNoId);
  check("the retry still happens without the note", noteNoId.clicks === 1, noteNoId);
  const noteWithId = await runOne({ chatId: "c9", generationId: "g" },
    { chatId: "c9", generationId: "g", content: refusal }, noteOn);
  check("a refusal note is still armed for a chat that has one",
    noteWithId.armed === 1, noteWithId);

  check("no console errors", errors.length === 0, errors);
}

// ---- a reply that is streaming is not stuck ----
// The watchdog that waits for a reply to start is armed against the chat the
// start event named, and only text arriving calls it off. A build whose token
// events carry a different chat id than the start, or none at all, would leave
// that watchdog armed on a chat nothing reaches, so it fires mid-stream and
// re-rolls a reply that is writing itself out fine.
//
// The three token shapes are the point of this section. A version that reads
// the token's own chat id passes the first and fails the other two.
console.log("\na reply that is streaming is not stuck");
{
  const errors = [];
  const runOne = async (tokenP) => {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const res = await page.evaluate(async (tokenP) => {
      const handlers = {};
      let clicks = 0;
      document.querySelector("[data-testid=regenerate]").addEventListener("click", () => clicks++);
      window.__setup(
        {
          events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          sendToBackend: () => {},
          onBackendMessage: () => () => {},
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
        },
        { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 2,
          toast: false, stuckTimeoutMs: 80, idleTimeoutMs: 0, pauseWhenFailing: false },
      );
      handlers.GENERATION_STARTED({ chatId: "c1", generationId: "g" });
      await new Promise((r) => setTimeout(r, 30));
      handlers.STREAM_TOKEN_RECEIVED(tokenP);
      // Past the point the start watchdog would have fired.
      await new Promise((r) => setTimeout(r, 160));
      return { retriedWhileStreaming: clicks };
    }, tokenP);
    await page.close();
    return res;
  };

  const named = await runOne({ chatId: "c1", generationId: "g", content: "She " });
  const noId = await runOne({ generationId: "g", content: "She " });
  const other = await runOne({ chatId: "c2", generationId: "g", content: "She " });
  check("a token that names the chat calls off the start watchdog",
    named.retriedWhileStreaming === 0, named);
  check("a token that names no chat calls off the start watchdog",
    noId.retriedWhileStreaming === 0, noId);
  check("a token that names a different chat calls off the start watchdog",
    other.retriedWhileStreaming === 0, other);

  check("no console errors", errors.length === 0, errors);
}

console.log("\nfit the wait to the model");
{
  // The switch sits straight under the two waits, works with a tap on a phone
  // and a click on a laptop, and is saved.
  for (const [name, viewport, touch] of [["phone", { width: 390, height: 844 }, true], ["laptop", { width: 1280, height: 800 }, false]]) {
    const { out, errors } = await inPanel(browser, { viewport, touch }, async (page) => {
      const where = await page.evaluate(() => {
        const rows = [...document.querySelectorAll("#modal [data-ar-row]")].map((r) => r.getAttribute("data-ar-row"));
        const at = rows.indexOf("waitFit");
        const row = document.querySelector('#modal [data-ar-row="waitFit"]');
        const r = row ? row.getBoundingClientRect() : null;
        return {
          before: rows.slice(at - 2, at),
          label: row ? row.textContent : "",
          width: r ? r.right : 0,
          page: document.documentElement.clientWidth,
          wide: document.documentElement.scrollWidth,
        };
      });
      const box = page.locator('#modal [data-ar-row="waitFit"] input[type=checkbox]');
      // A panel without the switch fails the checks below rather than waiting.
      if (!(await box.count())) return { where, was: null, now: null, saved: null, hitHeight: 0, boxHeight: 0, aimed: false };
      await box.scrollIntoViewIfNeeded();
      const was = await box.isChecked();
      // The box is drawn as the switch, so the middle of it is what a person
      // presses. The probe checks it hit the box before anything else.
      const hit = await page.evaluate(() => {
        const input = document.querySelector('#modal [data-ar-row="waitFit"] input[type=checkbox]');
        const r = input ? input.getBoundingClientRect() : null;
        if (!r) return null;
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        // A tick box answers a tap just around it, so its tap target is the
        // height that still hits it, read point by point.
        let up = 0;
        let down = 0;
        while (up < 40 && document.elementFromPoint(x, y - up - 1) === input) up++;
        while (down < 40 && document.elementFromPoint(x, y + down + 1) === input) down++;
        return { x, y, h: up + down + 1, box: r.height, aimed: document.elementFromPoint(x, y) === input };
      });
      if (touch) await page.touchscreen.tap(hit.x, hit.y);
      else await page.mouse.click(hit.x, hit.y);
      await page.waitForTimeout(60);
      const now = await box.isChecked();
      await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Save").click());
      await page.waitForTimeout(60);
      const saved = await page.evaluate(() => {
        try { return JSON.parse(localStorage.getItem("lv-auto-retry:settings:v1") || "{}").waitFit; } catch (_) { return "unreadable"; }
      });
      return { where, was, now, saved, hitHeight: hit ? hit.h : 0, boxHeight: hit ? hit.box : 0, aimed: !!(hit && hit.aimed) };
    });
    check(name + ": the probe presses the switch itself", out.aimed, out);
    check(name + ": the switch sits straight under the two waits",
      out.where.before.join() === "stuckTimeoutMs,idleTimeoutMs", out.where);
    check(name + ": it is labeled Fit the wait to the model", /Fit the wait to the model/.test(out.where.label), out.where.label.slice(0, 80));
    check(name + ": it is on by default", out.was === true, out);
    check(name + ": a " + (touch ? "tap" : "click") + " turns it off", out.now === false, out);
    check(name + ": and Save keeps it", out.saved === false, out.saved);
    check(name + ": nothing runs off the side", out.where.width <= out.where.page + 1 && out.where.wide <= out.where.page, out.where);
    // The same rule as every tick box in the panel (see "the settings on a
    // phone and under a mouse"): it answers a tap just around it.
    if (touch) check(name + ": the switch answers a tap just around it", out.hitHeight > out.boxHeight, out);
    check(name + ": no console errors", errors.length === 0, errors);
  }

  // A reply on a local model with high thinking is given ten times as long
  // to start, once the interceptor has named its connection. The Log says so.
  const errors = [];
  const runOne = async (settings, fit) => {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const res = await page.evaluate(async ({ settings, fit }) => {
      const handlers = {};
      const backs = [];
      const sent = [];
      let clicks = 0;
      document.querySelector("[data-testid=regenerate]").addEventListener("click", () => clicks++);
      window.__setup(
        {
          events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          sendToBackend: (m) => sent.push(m),
          onBackendMessage: (fn) => { backs.push(fn); return () => {}; },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
        },
        Object.assign({ retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 2,
          toast: false, stuckTimeoutMs: 100, idleTimeoutMs: 0, pauseWhenFailing: false, liveLog: true }, settings),
      );
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      handlers.GENERATION_STARTED({ chatId: "c1", generationId: "g" });
      const asked = sent.filter((m) => m.type === "get_wait_fit").length;
      await wait(20);
      // One connection named by the interceptor, or a list of answers in order.
      const answers = Array.isArray(fit) ? fit : fit ? [{ from: "interceptor", fit }] : [];
      for (const a of answers) for (const fn of backs) fn({ type: "wait_fit", chatId: "c1", from: a.from, fit: a.fit });
      // Past the plain wait, and well short of the fitted one.
      await wait(300);
      const early = clicks;
      // Past the fitted wait of one second.
      await wait(1100);
      return { asked, early, late: clicks, log: document.body.innerText };
    }, { settings, fit });
    await page.close();
    return res;
  };
  const home = { url: "http://192.168.1.40:5001/v1", effort: "high" };
  const fitted = await runOne({}, home);
  check("the backend is asked which connection the reply is written by", fitted.asked === 1, fitted.asked);
  check("a local model with high thinking is not stopped at the plain wait", fitted.early === 0, fitted);
  check("and is still retried once the fitted wait runs out", fitted.late === 1, fitted.late);
  check("the Log says it was given longer, and why",
    /This reply is given up to 1 seconds? to start, since thinking is set to high and the model runs on your own computer or network\./.test(fitted.log),
    fitted.log.slice(0, 400));
  const plain = await runOne({ waitFit: false }, home);
  check("with the switch off, the wait is used as it is", plain.early === 1, plain);
  const cloud = await runOne({}, { url: "https://api.example.com/v1", effort: "low" });
  check("a cloud model with low thinking keeps the plain wait", cloud.early === 1, cloud);
  // The first answer is a guess. When the interceptor names a connection
  // with another wait, the Log says the new one, so it never keeps a wait
  // that is not in use.
  const local = { url: "http://192.168.1.40:5001/v1", effort: "high" };
  const changed = await runOne({}, [{ from: "ask", fit: local }, { from: "interceptor", fit: { url: "https://api.example.com/v1", effort: "" } }]);
  check("a guess that is then changed to a cloud model keeps the plain wait", changed.early === 1, changed);
  check("and the Log says the plain wait after the longer one",
    /This reply is given up to 1 seconds? to start, since/.test(changed.log) &&
      /This reply is given the waits as they are set: up to 0 seconds to start\./.test(changed.log),
    changed.log.slice(0, 500));
  const moved = await runOne({}, [{ from: "ask", fit: local }, { from: "interceptor", fit: { url: "http://192.168.1.40:5001/v1", effort: "max" } }]);
  check("and a different longer wait is said too",
    /since thinking is set to high and/.test(moved.log) && /since thinking is set to max and/.test(moved.log),
    moved.log.slice(0, 500));
  check("no console errors", errors.length === 0, errors);
}

console.log("\na reply with streaming off is not stopped as stuck");
{
  // With streaming off no word arrives before the reply is done. Once one
  // reply this tab watched, in the chat it is showing, has come back whole,
  // the wait for the first words stops nothing until an hour has gone by.
  //
  // Lumiverse sends the words of a reply only to the tab showing its chat,
  // and the ending to every tab. So a reply in another chat, an
  // impersonation, and a reply whose chat was left before its first word all
  // end with text and no words, and none of them says streaming is off.
  const errors = [];
  const run = async (script) => {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async (script) => {
      const handlers = {};
      let clicks = 0;
      document.querySelector("[data-testid=regenerate]").addEventListener("click", () => clicks++);
      // A clock that can be moved on, for the hour.
      const realNow = Date.now.bind(Date);
      let ahead = 0;
      Date.now = () => realNow() + ahead;
      window.__setup(
        {
          events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          sendToBackend: () => {},
          onBackendMessage: () => () => {},
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
        },
        { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 2,
          toast: false, stuckTimeoutMs: 80, idleTimeoutMs: 0, pauseWhenFailing: false, liveLog: true },
      );
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const reply = "Ivo shut the ledger and blew out the lamp.";
      const h = (n, p) => handlers[n] && handlers[n](p);
      const whole = async (chatId, id, extra) => {
        h("GENERATION_STARTED", Object.assign({ chatId, generationId: id }, extra || {}));
        await wait(20);
        h("GENERATION_ENDED", { chatId, generationId: id, content: reply });
        await wait(40);
      };
      // How many presses a reply in c1 with no words gets in 400 ms.
      const stall = async (id) => {
        const before = clicks;
        h("GENERATION_STARTED", { chatId: "c1", generationId: id });
        await wait(400);
        return clicks - before;
      };
      h("CHAT_CHANGED", { chatId: "c1" });
      const r = {};
      if (script === "here") {
        await whole("c1", "g1");
        r.afterWhole = clicks;
        r.slow = await stall("g2");
        h("GENERATION_ENDED", { chatId: "c1", generationId: "g2", content: reply });
        await wait(40);
        r.said = /replies here come back whole/.test(document.body.innerText);
        // An hour after the start, a reply that has not come back is stopped.
        const before = clicks;
        h("GENERATION_STARTED", { chatId: "c1", generationId: "g5" });
        await wait(200);
        r.beforeHour = clicks - before;
        ahead = 3600 * 1000 + 1000;
        await wait(400);
        r.afterHour = clicks - before;
        r.hourSaid = /an hour after it started, so it is stopped as stuck/.test(document.body.innerText);
        ahead = 0;
        // A word that arrives as it is written means streaming is on again.
        h("GENERATION_STARTED", { chatId: "c1", generationId: "g3" });
        h("STREAM_TOKEN_RECEIVED", { chatId: "c1", generationId: "g3", content: "Ivo " });
        h("GENERATION_ENDED", { chatId: "c1", generationId: "g3", content: reply });
        await wait(40);
        r.stalled = await stall("g4");
      }
      if (script === "other chat") {
        await whole("c2", "o1");
        r.stalled = await stall("o2");
      }
      if (script === "impersonation") {
        await whole("c1", "i1", { generationType: "impersonate" });
        r.stalled = await stall("i2");
      }
      if (script === "left the chat") {
        h("GENERATION_STARTED", { chatId: "c1", generationId: "l1" });
        await wait(20);
        h("CHAT_CHANGED", { chatId: "c2" });
        h("GENERATION_ENDED", { chatId: "c1", generationId: "l1", content: reply });
        await wait(40);
        h("CHAT_CHANGED", { chatId: "c1" });
        r.stalled = await stall("l2");
      }
      return r;
    }, script);
    await page.close();
    return out;
  };
  const here = await run("here");
  check("a reply that came back whole is not retried", here.afterWhole === 0, here);
  check("after it, a slow reply with no words yet is not stopped as stuck", here.slow === 0, here);
  check("and the Log says why", here.said, here);
  check("a reply that has not come back is not stopped before an hour", here.beforeHour === 0, here);
  check("and is stopped once an hour has gone by since it started", here.afterHour === 1, here);
  check("and the Log says why it was stopped", here.hourSaid, here);
  check("once words stream again, a reply that never starts is retried", here.stalled === 1, here);
  const other = await run("other chat");
  check("a whole reply in another chat does not say streaming is off", other.stalled === 1, other);
  const imp = await run("impersonation");
  check("a whole impersonation does not say streaming is off", imp.stalled === 1, imp);
  const left = await run("left the chat");
  check("a reply whose chat was left before its first word does not say streaming is off", left.stalled === 1, left);
  check("no console errors", errors.length === 0, errors);
}

console.log("\na council at work is not a stuck reply");
{
  // A council runs between the start of a reply and its first word, and
  // nothing streams while it works. Each step it reports starts the wait for
  // the first word again. A failed council tool makes Lumiverse wait for the
  // reader's choice, and that wait is not counted at all.
  const errors = [];
  const runOne = async (steps) => {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const res = await page.evaluate(async (steps) => {
      const handlers = {};
      let clicks = 0;
      document.querySelector("[data-testid=regenerate]").addEventListener("click", () => clicks++);
      window.__setup(
        {
          events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          sendToBackend: () => {},
          onBackendMessage: () => () => {},
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
        },
        { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 2,
          toast: false, stuckTimeoutMs: 150, idleTimeoutMs: 0, pauseWhenFailing: false },
      );
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      handlers.GENERATION_STARTED({ chatId: "c1", generationId: "g" });
      for (const step of steps) {
        await wait(90);
        if (step && handlers[step]) handlers[step]({ chatId: "c1", generationId: "g", content: "She " });
      }
      // Past the point the start watchdog would have fired after the last step.
      await wait(450);
      return { clicks };
    }, steps);
    await page.close();
    return res;
  };

  const quiet = await runOne([null, null, null, null]);
  check("the page under test does retry a reply that stays silent", quiet.clicks > 0, quiet);
  // The first words arrive after the council is done, as they do in a real
  // reply. Without them, a silence after the council is a stuck reply.
  const working = await runOne(["COUNCIL_STARTED", "COUNCIL_MEMBER_DONE", "COUNCIL_MEMBER_DONE", "COUNCIL_COMPLETED", "STREAM_TOKEN_RECEIVED"]);
  check("a council reporting each step is not taken for a stuck reply", working.clicks === 0, working);
  const asking = await runOne(["COUNCIL_STARTED", "COUNCIL_TOOLS_FAILED"]);
  check("a council waiting on your choice after a failed tool is not taken for a stuck reply", asking.clicks === 0, asking);
  check("no console errors", errors.length === 0, errors);
}

// ---- switching off a chat that will not exist tomorrow ----
// A temporary chat has no character card and is discarded on the way out, and
// the next one carries a different id. Remembering an exclusion against it
// would put a line in storage that can never match anything again, so the
// switch works for as long as the chat is open and is not written down.
//
// The stub answers get_active_chat by echoing the requestId it was sent, and
// holds its backend listeners in a list. A single slot drops all but the newest
// and an unmatched requestId is ignored, either of which makes this read as a
// product failure when the fault is in the harness.
console.log("\nswitching off a temporary chat");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button>');
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const KEY = "lv-auto-retry:chats-off:v1";
    localStorage.removeItem(KEY);
    window.__acts = {}; window.__handlers = {};
    const sent = [], listeners = [];
    const deliver = (m) => listeners.slice().forEach((f) => { try { f(m); } catch (_) {} });
    const cards = { temp1: false, real1: true };
    const names = { temp1: null, real1: "Wren" };
    window.__setup({
      events: { on: (n, f) => { window.__handlers[n] = f; return () => {}; } },
      sendToBackend: (m) => {
        sent.push(m);
        if (m && m.type === "get_active_chat") {
          const id = m.chatId || window.__cur;
          setTimeout(() => deliver({ type: "active_chat", requestId: m.requestId, chatId: id,
            character: names[id] || null, resolved: true, hasCharacter: !!cards[id] }), 0);
        }
      },
      onBackendMessage: (cb) => {
        listeners.push(cb);
        return () => { const i = listeners.indexOf(cb); if (i >= 0) listeners.splice(i, 1); };
      },
      ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; window.__acts[o.id] = a; return a; } },
    }, { toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0 });

    const tick = () => new Promise((r) => setTimeout(r, 80));
    const enter = async (id) => {
      window.__cur = id;
      window.__handlers.GENERATION_STARTED({ chatId: id, generationId: "g-" + id });
      window.__handlers.GENERATION_ENDED({ chatId: id, generationId: "g-" + id, content: "ok reply here." });
      await tick(); await tick();
    };
    const root = () => document.getElementById("modal");
    const btn = () => [...root().querySelectorAll("button")].find((x) => /Turn (off|on) here/.test(x.textContent));
    const note = () => { const w = root().querySelector("[data-ar-chat-switch]"); return w ? w.innerText.split("\n").pop() : ""; };

    await enter("temp1");
    window.__acts["auto-retry-settings"].cb();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await tick();

    const res = {};
    res.enabled = !btn().disabled;
    res.noteSaysTemporary = /temporary chat/i.test(note());
    btn().click(); await tick();
    res.flipped = /Turn on here/.test(btn().textContent);
    res.storedAfterTemp = localStorage.getItem(KEY);
    res.backendToldTemp = (sent.filter((m) => m.type === "set_chats_off").pop() || {}).chats;

    await enter("real1"); await tick();
    res.realNoteIsOrdinary = !/temporary chat/i.test(note());
    btn().click(); await tick();
    res.storedAfterReal = localStorage.getItem(KEY);
    return res;
  });
  await page.close();
  // The switch is real. A temporary chat is exactly where somebody watching raw
  // model behavior wants nothing re-rolling it, so this must not be disabled.
  check("the switch still works in a temporary chat", out.enabled && out.flipped, out);
  check("and says it lasts only while that chat is open", out.noteSaysTemporary, out);
  check("an ordinary chat keeps the ordinary wording", out.realNoteIsOrdinary, out);
  // The point of the whole thing.
  check("nothing is written to storage for a temporary chat",
    out.storedAfterTemp === "[]", out.storedAfterTemp);
  // Switched off for the session, so the backend leaves it alone too.
  check("the backend is still told, so it leaves that chat alone",
    Array.isArray(out.backendToldTemp) && out.backendToldTemp.indexOf("temp1") >= 0, out.backendToldTemp);
  // Filtering at the point of writing, not at the point of the change: a later
  // switch in an ordinary chat must not carry the temporary one into storage.
  check("and a later ordinary chat does not drag it into storage",
    out.storedAfterReal === '["real1"]', out.storedAfterReal);
  check("no console errors", errors.length === 0, errors);
}

console.log("\nregeneration feedback");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>',);
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const handlers = {};
    const pressed = [];
    let regenClicks = 0;
    let raise = null;

    // The box the host would put up, recording every press it receives.
    const openDialog = (attrs, labels) => {
      const box = document.createElement("div");
      for (const k of Object.keys(attrs)) box.setAttribute(k, attrs[k]);
      for (const label of labels) {
        const b = document.createElement("button");
        b.textContent = label;
        b.addEventListener("click", () => {
          pressed.push(label);
          if (/^skip$/i.test(label)) box.remove(); // as the real one closes
        });
        box.appendChild(b);
      }
      document.body.appendChild(box);
      return box;
    };

    let toolbar = document.querySelector("[data-testid=regenerate]");
    const wireRegen = (btn) => {
      btn.addEventListener("click", () => {
        regenClicks++;
        if (raise) raise();
      });
    };
    wireRegen(toolbar);

    // The host rebuilding its toolbar, which is what a framework does when it
    // re-renders. The button carries the same label but is a different element,
    // so it looks new to anything comparing identity.
    const rerenderToolbar = () => {
      const fresh = document.createElement("button");
      fresh.setAttribute("data-testid", "regenerate");
      fresh.textContent = "Regenerate";
      wireRegen(fresh);
      toolbar.replaceWith(fresh);
      toolbar = fresh;
    };

    window.__setup(
      {
        events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
      },
      { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 1,
        toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
    );

    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    let chatN = 0;
    // An empty reply is what makes it retry. Each case gets its own chat so a
    // budget spent in one does not carry into the next.
    const retryOnce = async (settleMs) => {
      const chatId = "fb" + ++chatN;
      handlers.GENERATION_STARTED({ chatId, generationId: "g" });
      handlers.GENERATION_ENDED({ chatId, content: "" });
      await wait(settleMs);
    };

    // The real shape: Skip, the box's own Regenerate, and a Cancel that must
    // never be touched. Cancel sits first in the DOM, so picking by document
    // order rather than by preference would press exactly the wrong one.
    raise = () => openDialog(
      { role: "dialog", "data-component": "RegenFeedbackModal" },
      ["Cancel", "Regenerate", "Skip"],
    );
    await retryOnce(500);
    const feedback = { pressed: pressed.slice(), regenClicks };

    // A box holding nothing safe to press must be left alone, and must come
    // back on screen rather than being left invisible.
    pressed.length = 0;
    let stuck = null;
    raise = () => { stuck = openDialog({ role: "dialog" }, ["Cancel", "Delete"]); };
    await retryOnce(1900);
    const refused = {
      pressed: pressed.slice(),
      visible: !!stuck && getComputedStyle(stuck).opacity === "1",
      clickable: !!stuck && getComputedStyle(stuck).pointerEvents !== "none",
    };

    // A box the user already had open before the retry is none of its business.
    pressed.length = 0;
    const mine = openDialog({ role: "dialog" }, ["Confirm"]);
    raise = null;
    await retryOnce(500);
    const preexisting = {
      pressed: pressed.slice(),
      visible: getComputedStyle(mine).opacity === "1",
    };
    mine.remove();

    // Found by the component name alone, with no dialog role and no telltale
    // class, which is how the real box identifies itself.
    pressed.length = 0;
    raise = () => openDialog({ "data-component": "RegenFeedbackModal", class: "wrap" }, ["Skip"]);
    await retryOnce(500);
    const byComponent = pressed.slice();

    // No box at all, just the host rebuilding its toolbar after the click. The
    // fresh Regenerate button carries a label the scan is looking for and was
    // not on screen beforehand, so only its being outside any dialog keeps it
    // from being pressed. Pressing it would re-render again and loop.
    pressed.length = 0;
    const regenBefore = regenClicks;
    raise = () => rerenderToolbar();
    await retryOnce(500);
    const afterRerender = regenClicks - regenBefore;

    // A reply that needs no retry raises no box, so nothing may be pressed.
    pressed.length = 0;
    raise = () => openDialog({ role: "dialog" }, ["Skip"]);
    handlers.GENERATION_STARTED({ chatId: "good", generationId: "g" });
    handlers.GENERATION_ENDED({ chatId: "good", content: "She opened the door and stepped inside." });
    await wait(400);
    const afterGood = pressed.slice();

    return { feedback, refused, preexisting, byComponent, afterRerender, afterGood };
  });
  await page.close();
  check("the feedback box is skipped, never canceled",
    out.feedback.pressed.length === 1 && out.feedback.pressed[0] === "Skip", out.feedback.pressed);
  check("the toolbar regenerate is pressed once, not looped",
    out.feedback.regenClicks === 1, out.feedback.regenClicks);
  check("a box with nothing safe to press is left alone",
    out.refused.pressed.length === 0, out.refused.pressed);
  check("and is put back on screen afterwards",
    out.refused.visible && out.refused.clickable, out.refused);
  check("a box the user already had open is untouched",
    out.preexisting.pressed.length === 0, out.preexisting.pressed);
  check("and is never hidden", out.preexisting.visible, out.preexisting);
  check("the box is found by its component name alone",
    out.byComponent.length === 1 && out.byComponent[0] === "Skip", out.byComponent);
  check("a rebuilt toolbar button is not mistaken for the box",
    out.afterRerender === 1, out.afterRerender);
  check("a reply needing no retry presses nothing", out.afterGood.length === 0, out.afterGood);
  check("no console errors", errors.length === 0, errors);
}

// ---- the mark is drawn, not typed ----
// A Unicode character would leave the button's shape to whatever font the
// device picks. These check it is an actual drawing, that on and off are told
// apart by more than color, and that the drawing scales with the button
// instead of staying one size.
console.log("\nicons");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div><div id=host></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const boot = (over) => {
      const host = document.createElement("div");
      document.getElementById("host").appendChild(host);
      const actions = [];
      window.__setup(
        {
          events: { on: () => () => {} },
          ui: {
            showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: (o) => { actions.push(o); return { onClick: () => () => {}, destroy: () => {} }; },
            showContextMenu: (o) => { (window.__menus ||= []).push(o); return Promise.resolve({ selectedKey: window.__pick === undefined ? null : window.__pick }); },
            createFloatWidget: () => ({ root: host, destroy: () => {}, setPosition: () => {} }),
          },
        },
        Object.assign({ showFloatingToggle: true, showExtrasToggle: true, toast: false }, over),
      );
      return { host, actions };
    };

    const read = (host) => {
      const btn = host.querySelector("button");
      const svg = btn && btn.querySelector("svg");
      return {
        hasSvg: !!svg,
        // A leftover character would show up as text on the button itself.
        text: btn ? btn.textContent.trim() : "(no button)",
        shapes: svg ? svg.querySelectorAll("rect,circle,line,path").length : 0,
        slashes: svg ? svg.querySelectorAll("line").length : 0,
        // The slash is always in the drawing now and hidden by being drawn at
        // zero length, which is what gives it something to animate along. So
        // whether it shows is the dash offset, not whether the line is there.
        slashShown: (() => {
          const line = svg && svg.querySelector(".lv-ar-slash");
          if (!line) return null;
          const off = parseFloat(getComputedStyle(line).strokeDashoffset) || 0;
          const len = parseFloat(getComputedStyle(line).strokeDasharray) || 0;
          return len > 0 && off < len / 2;
        })(),
        width: svg ? Number(svg.getAttribute("width")) : 0,
      };
    };

    const small = boot({ enabled: true, floatingToggleSize: 28 });
    const large = boot({ enabled: true, floatingToggleSize: 96 });
    const off = boot({ enabled: false, floatingToggleSize: 44 });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    return {
      on: read(small.host),
      big: read(large.host),
      off: read(off.host),
      // Every Extras entry has to carry an icon, or a menu row shows a gap.
      actions: small.actions.map((a) => ({
        id: a.id,
        svg: typeof a.iconSvg === "string" && a.iconSvg.indexOf("<svg") === 0,
      })),
    };
  });
  await page.close();
  check("the float button holds a drawing", out.on.hasSvg && out.on.shapes >= 3, out.on);
  check("and no leftover text character", out.on.text === "", JSON.stringify(out.on.text));
  check("off is marked by a slash, not just color", out.off.slashShown === true, {
    on: out.on.slashShown, off: out.off.slashShown });
  check("and on is not", out.on.slashShown === false, {
    on: out.on.slashShown, off: out.off.slashShown });
  check("the drawing scales with the button", out.big.width > out.on.width, {
    at28: out.on.width, at96: out.big.width });
  check("it never scales below legible", out.on.width >= 14, out.on.width);
  check("every Extras entry carries an icon",
    out.actions.length > 0 && out.actions.every((a) => a.svg), out.actions);
  check("no console errors", errors.length === 0, errors);
}

// ---- nothing moves, and nothing needs to ----
// The button flips between two states instantly. Transitions on four color
// properties and a scale dip on every press mean a compositing layer and four
// interpolations for a control that only has to flip. A transition is one line
// to add, and costs a frame every time it runs, so this keeps them out.
{
  const press = async (reducedMotion) => {
    const page = await browser.newPage({ reducedMotion });
    const errs = [];
    page.on("pageerror", (e) => errs.push(e.message));
    await stage(page, "<div id=modal></div><div id=host></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async () => {
      const host = document.getElementById("host");
      window.__setup(
        {
          events: { on: () => () => {} },
          ui: {
            showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }),
            showContextMenu: (o) => { (window.__menus ||= []).push(o); return Promise.resolve({ selectedKey: window.__pick === undefined ? null : window.__pick }); },
            createFloatWidget: () => ({ root: host, destroy: () => {}, setPosition: () => {} }),
          },
        },
        { enabled: true, showFloatingToggle: true, floatingToggleSize: 44, toast: false },
      );
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const btn = host.querySelector("button");
      // What is painted, not what was assigned. Reading btn.style.background
      // only sees the shorthand, so moving the paint onto backgroundColor and
      // backgroundImage made this look like the button had stopped answering a
      // tap when all that changed was which property carried it.
      const look = () => {
        const st = getComputedStyle(btn);
        return st.backgroundImage + "|" + st.backgroundColor + "|" + st.borderColor;
      };
      const was = look();
      btn.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      const moved = btn.style.transform;
      // Duration rather than the shorthand: with nothing set, Chromium
      // serializes the shorthand as "all", which reads like something is
      // animating when the duration is what says whether anything is.
      const css = getComputedStyle(btn).transitionDuration;
      // The tap still has to say something, and it says it in color.
      btn.click();
      await new Promise((r) => requestAnimationFrame(r));
      return { moved, transition: css, recolored: look() !== was };
    });
    await page.close();
    return { ...out, errs };
  };
  const normal = await press("no-preference");
  const reduced = await press("reduce");
  for (const [name, r] of [["normally", normal], ["with reduced motion", reduced]]) {
    // The button itself never moves. A press can be the start of a hold that
    // opens the menu, and a dip on the way in would read as a tap that took.
    check(name + ", the button does not move under a press", !r.moved, r.moved);
    check(name + ", a tap still changes its color", r.recolored, r);
  }
  // Turning it on and off eases between the two states. Asking for less
  // movement gets the same change with nothing in between.
  check("normally, the colors ease between the two states",
    !/^0s(,\s*0s)*$/.test(String(normal.transition).trim()), normal.transition);
  check("with reduced motion, they change with no animation at all",
    /^0s(,\s*0s)*$/.test(String(reduced.transition).trim()), reduced.transition);
  check("no console errors", normal.errs.length + reduced.errs.length === 0,
    normal.errs.concat(reduced.errs));
}

// ---- holding the float button ----
// The README promised a way to put the button away without opening settings.
// A tap must still toggle, a hold must not, and a drag is the host moving the
// button rather than a hold.
console.log("\nfloat button menu");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div><div id=host></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const host = document.getElementById("host");
    host.style.cssText = "position:fixed;left:120px;top:120px";
    let widgets = 0;
    const asked = [];
    const acts = {};
    let teardown = window.__setup(
      {
        events: { on: () => () => {} },
        ui: {
          showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
          registerInputBarAction: (o) => {
            const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} };
            acts[o.id] = a;
            return a;
          },
          showContextMenu: (o) => { (window.__menus ||= []).push(o); return Promise.resolve({ selectedKey: window.__pick === undefined ? null : window.__pick }); },
          createFloatWidget: (opts) => {
            widgets++;
            asked.push(opts);
            return { root: host, destroy: () => {}, setPosition: () => {} };
          },
        },
      },
      { enabled: true, showFloatingToggle: true, floatingToggleSize: 44, toast: false },
    );
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const btn = () => host.querySelector("button");
    // The menu is the host's now, so what there is to check is what it was
    // asked to show, not what got drawn.
    const shown = () => (window.__menus || []).length;
    const last = () => (window.__menus || [])[(window.__menus || []).length - 1] || null;
    // Entries only. A divider is an item to the host but not a thing anybody
    // can pick, so counting one would make the menu look a row longer than it
    // offers.
    const real = () => (last() ? last().items.filter((i) => i.type !== "divider") : []);
    const items = () => real().map((i) => i.label);
    const down = (el, x, y) => el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: x, clientY: y }));
    // Dispatched at the document, which is what a host that has captured the
    // pointer for its drag would produce. A move aimed at the button would not
    // reach a document listener by bubbling, so this is the harder case.
    const move = (_el, x, y) => document.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: x, clientY: y }));
    const up = (el) => el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));

    // The mark on the button, measured against what is actually behind it. The
    // contrast sweep walks text, and this button has none: its mark is an SVG
    // drawn in currentColor. So the one part of this extension that sits over
    // somebody else's chat, in their theme, was never measured at all, and the
    // pair of colors it used measured 2.49 against a floor of 3 on a light
    // theme in Auto Refine. Held to 3, which is what a graphic is asked for
    // rather than the 4.5 asked of body text.
    const inkRatio = (el) => {
      const parse = (str) => {
        const m = /rgba?\(([^)]+)\)/.exec(str || "");
        if (!m) return null;
        const p = m[1].split(",").map((x) => parseFloat(x.trim()));
        return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
      };
      const over = (f, b) => ({
        r: f.r * f.a + b.r * (1 - f.a),
        g: f.g * f.a + b.g * (1 - f.a),
        b: f.b * f.a + b.b * (1 - f.a),
        a: 1,
      });
      const lum = (c) => {
        const f = (v) => {
          v /= 255;
          return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
      };
      const stack = [];
      let node = el;
      while (node && node !== document.documentElement) {
        const c = parse(getComputedStyle(node).backgroundColor);
        if (c && c.a > 0) {
          stack.push(c);
          if (c.a >= 0.999) break;
        }
        node = node.parentElement;
      }
      let base = { r: 255, g: 255, b: 255, a: 1 };
      const pg = parse(getComputedStyle(document.body).backgroundColor);
      if (pg && pg.a >= 0.999) base = pg;
      for (let i = stack.length - 1; i >= 0; i--) base = over(stack[i], base);
      const ink = parse(getComputedStyle(el).color);
      if (!ink) return null;
      const a = lum(over(ink, base));
      const b = lum(base);
      return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100;
    };

    // The ring around the edge is what says a hold is under way. Read part way
    // through, while the finger is still down, since that is the only moment it
    // is meant to be visible.
    const ringAt = (el) => {
      const r = el.querySelector(".lv-ar-hold");
      if (!r) return null;
      const c = r.querySelector("circle");
      const rs = getComputedStyle(r);
      const cs = getComputedStyle(c);
      return {
        held: el.getAttribute("data-ar-holding"),
        shown: Number(rs.opacity),
        // How far round it has drawn. Full offset is nothing drawn.
        offset: parseFloat(cs.strokeDashoffset),
        len: parseFloat(cs.strokeDasharray),
        spins: /rotate\(-?90deg\)|matrix/.test(rs.transform),
      };
    };
    const ringIdle = ringAt(btn());

    // A quick tap toggles and opens nothing.
    const wasOn = btn().getAttribute("aria-pressed");
    const inkOn = inkRatio(btn());
    down(btn(), 130, 130); await wait(60);
    // Read while the finger is still down and well inside a tap. The ring is
    // what tells a hold from a tap, so drawing one on every press is the button
    // saying it does not know which you meant.
    const tapRing = ringAt(btn());
    up(btn()); btn().click();
    const afterTap = { pressed: btn().getAttribute("aria-pressed"), menu: shown() > 0 };
    await wait(320);
    const inkOff = inkRatio(btn());
    btn().click(); // back on

    // The same tap with the host holding the pointer, which is what it does to
    // drag the widget. Once it has, the pointerup goes to whatever it captured
    // on, so a listener on the button never sees it. That left the hold timer
    // running after the finger was gone and turned every tap into a hold.
    const beforeCaptured = shown();
    down(btn(), 130, 130);
    await wait(60);
    document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    await wait(620);
    const capturedTap = { menu: shown() > beforeCaptured };
    btn().click();

    down(btn(), 130, 130);
    await wait(250);
    const ringMid = ringAt(btn());
    up(btn());
    // Long enough for the wipe back to finish, or the read catches it mid-way.
    await wait(360);
    const ringAfter = ringAt(btn());
    btn().click(); // the tap that release turned into, put back

    // Read a hair before the hold is up, which is the moment the ring has to be
    // closed by. A ring timed to the same length as the hold finishes a frame
    // after it, and the menu opens over a ring a few per cent short.
    down(btn(), 130, 130);
    await wait(470);
    const ringNearlyUp = ringAt(btn());
    await wait(160);

    // A hold opens the menu and does not toggle.
    const before = btn().getAttribute("aria-pressed");
    const ringDone = ringAt(btn());
    const openedByHold = shown() === 1;
    const entries = items();
    const keys = real().map((i) => i.key);
    up(btn()); btn().click();
    const afterHold = { pressed: btn().getAttribute("aria-pressed"), same: btn().getAttribute("aria-pressed") === before };

    // Anchored to the button, and on screen. The host clamps it from there, so
    // this is about handing it a sensible place rather than about where it ends
    // up drawn.
    const at = last() ? last().position : null;
    const bb = btn().getBoundingClientRect();
    const onScreen = !!at && at.x >= 0 && at.y >= 0 && at.x <= innerWidth && at.y <= innerHeight;
    const onButton = !!at && Math.abs(at.x - (bb.left + bb.width / 2)) <= 1;

    // A drag is not a hold.
    const beforeDrag = shown();
    down(btn(), 130, 130); move(btn(), 190, 175); await wait(620);
    const afterDrag = shown() > beforeDrag;
    up(btn());

    // Resizing rebuilds the widget, and a rebuild that starts where a fresh one
    // starts throws away wherever the button was dragged to. Driven through the
    // panel, which is the path a person takes and exercises the live preview at
    // the same time.
    host.style.left = "300px";
    host.style.top = "260px";
    // Let the settle read record it. Moving the element is not something the
    // extension can see, and no longer something it goes looking for: reading
    // the position back on every rebuild is what let a size change feed its own
    // error in again. A drag says where the button ended up, and this is that.
    up(btn());
    await wait(500);
    const askedBefore = asked.length;
    acts["auto-retry-settings"].cb();
    await wait(30);
    for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
    await wait(30);
    const sizeBox = document.querySelector('[data-ar-row="floatingToggleSize"] input');
    sizeBox.value = "72";
    // input, not change: a preview is meant to move while it is being typed.
    sizeBox.dispatchEvent(new Event("input", { bubbles: true }));
    await wait(30);
    const resize = {
      rebuilt: asked.length > askedBefore,
      at: asked.length ? asked[asked.length - 1].initialPosition : null,
      size: asked.length ? asked[asked.length - 1].width : null,
      noCircle: !document.querySelector('[data-ar-row="floatingToggleSize"] div[aria-hidden="true"]'),
    };

    // Dismissing it does nothing at all.
    window.__pick = null;
    let held = btn();
    down(held, 130, 130); await wait(620); up(held);
    await wait(30);
    const afterDismiss = { button: !!host.querySelector("button") };

    // Answering "hide" takes the button away. The reference is kept because the
    // answer arrives before the finger lifts, and by then there is no button to
    // look up any more.
    window.__pick = "hide";
    held = btn();
    down(held, 130, 130); await wait(620); up(held);
    await wait(50);
    const gone = { button: !host.querySelector("button") };

    // And teardown after all that leaves nothing of ours behind.
    down(document.body, 1, 1);
    teardown();
    const left = { ours: document.querySelectorAll('[role="menu"],[role="menuitem"]').length };
    return { wasOn, afterTap, openedByHold, entries, keys, afterHold, onScreen, onButton,
             afterDrag, resize, afterDismiss, gone, left,
             ringIdle, ringMid, ringAfter, ringDone, ringNearlyUp, tapRing, capturedTap,
             inkOn, inkOff };
  });
  await page.close();
  check("a quick tap still toggles", out.afterTap.pressed !== out.wasOn, out.afterTap);
  check("and opens no menu", !out.afterTap.menu);
  check("the mark is readable while it is on", out.inkOn !== null && out.inkOn >= 3,
    out.inkOn + " against 3");
  check("and readable while it is off", out.inkOff !== null && out.inkOff >= 3,
    out.inkOff + " against 3");
  check("a tap draws no ring, so it never reads as a hold",
    out.tapRing && out.tapRing.shown === 0, JSON.stringify(out.tapRing));
  check("a tap opens no menu even when the host is holding the pointer",
    out.capturedTap && !out.capturedTap.menu, JSON.stringify(out.capturedTap));
  check("a hold opens the menu", out.openedByHold);

  // The ring that fills while the button is held. Nothing on screen used to say
  // a hold was under way, so the half second before the menu opened read as a
  // tap that did nothing.
  check("there is a ring on the button", !!out.ringMid, JSON.stringify(out.ringMid));
  check("it is out of sight until something is held",
    out.ringIdle && out.ringIdle.shown === 0, JSON.stringify(out.ringIdle));
  check("and drawn at no length at all",
    out.ringIdle && out.ringIdle.offset === out.ringIdle.len, JSON.stringify(out.ringIdle));
  check("holding the button shows it",
    out.ringMid && out.ringMid.held === "1" && out.ringMid.shown > 0.5, JSON.stringify(out.ringMid));
  check("and it is part way round, not all of it",
    out.ringMid && out.ringMid.offset > 0 && out.ringMid.offset < out.ringMid.len,
    JSON.stringify(out.ringMid));
  check("letting go early wipes it back",
    out.ringAfter && out.ringAfter.held === null &&
      out.ringAfter.offset === out.ringAfter.len, JSON.stringify(out.ringAfter));
  check("and a hold that reached the menu leaves none of it standing",
    out.ringDone && out.ringDone.held === null, JSON.stringify(out.ringDone));
  check("the ring is all the way round before the menu opens",
    out.ringNearlyUp && out.ringNearlyUp.offset === 0, JSON.stringify(out.ringNearlyUp));
  check("the ring starts at the top rather than at three o'clock",
    out.ringMid && out.ringMid.spins, JSON.stringify(out.ringMid));
  // Two, because nothing else is switched on here: settings and hide. The
  // panel button joins them when its setting is on, which the "where the ways
  // into the extension live" checks cover. This is the floor.
  check("with its two entries, nothing else being on", out.entries.length === 2, out.entries);
  check("and neither of them offers to move it, since dragging does that",
    !out.entries.some((t) => /corner|move/i.test(t)), out.entries);
  // The thing someone holding this button is most likely to be after, so it is
  // the one their thumb lands on first.
  check("settings is the first of them", /settings/i.test(out.entries[0]), out.entries);
  check("a hold does not also toggle", out.afterHold.same, out.afterHold);
  // The keys are what the answer comes back as, so they are the contract, not
  // the labels.
  check("its entries carry the keys the answer is read from",
    out.keys.join(",") === "settings,hide", out.keys);
  // Hide is last whatever else is in the menu, because it is the only entry
  // that closes the menu for good.
  check("and hide is the last of them", out.keys[out.keys.length - 1] === "hide", out.keys);
  check("it is anchored on screen", out.onScreen, out);
  check("and centered on the button", out.onButton, out);
  check("dragging is not a hold", !out.afterDrag);
  check("resizing rebuilds it too", out.resize.rebuilt, out.resize);
  check("at the new size", out.resize.size === 72, out.resize);
  // The whole point: the rebuild is handed where the button already was, not
  // the corner a fresh one starts in. Worked out from the middle, because the
  // position a host is given is a top-left: carrying that across unchanged
  // pins the corner and lets the button grow away from it, down and to the
  // right, which on an edge is a jump to somewhere it was never put. The old
  // button sits at 300,260 at 44 across, so its middle is 322,282, and a 72
  // across button around that middle starts at 286,246.
  check("and keeps the middle of the button where it was, rather than its corner",
    !!out.resize.at && out.resize.at.x === 286 && out.resize.at.y === 246, out.resize);
  // The button on the chat is the preview. A second one beside the box would
  // reserve space as wide as the largest size the setting allows, in every
  // panel, whether the button is switched on or not.
  check("no preview circle is drawn beside the box", out.resize.noCircle, out.resize);
  check("dismissing it changes nothing", out.afterDismiss.button, out.afterDismiss);
  check("answering hide removes the button", out.gone.button, out.gone);
  check("teardown leaves no menu of ours anywhere", out.left.ours === 0, out.left);
  check("no console errors", errors.length === 0, errors);
}

// ---- the countdown actually counts ----
// Written once, "in 47.3s" would say that for the next forty-seven seconds, so
// the one number anyone watches is the one that never moves. A wait can be a
// minute on the current defaults, and a frozen number reads as a frozen
// extension.
console.log("\nlive countdown");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const handlers = {};
    const teardown = window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      // Long enough that the countdown has somewhere to go, short enough that
      // this check is not itself a wait.
      { toast: true, liveLog: true, retryDelayMs: 6000, backoffFactor: 1, maxDelayMs: 6000,
        jitter: false, maxRetries: 3, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
    );
    const words = () => {
      const t = document.getElementById("__lvRetryToast");
      const s = t && t.querySelector("span");
      return s ? s.textContent : "";
    };
    const status = () => {
      const el = document.getElementById("__lvRetryStatus");
      return el ? (el.textContent || "").trim() : "(no status line)";
    };
    handlers.GENERATION_STARTED({ chatId: "c", generationId: "g" });
    handlers.GENERATION_ENDED({ chatId: "c", content: "" });
    // The retry is not scheduled the instant the reply ends, so this waits for
    // the pop-up to appear rather than assuming it has.
    for (let i = 0; i < 60 && !words(); i++)
      await new Promise((r) => setTimeout(r, 50));
    // What it says the moment it opens, before any tick has had a chance to
    // fix it up. The countdown is assembled while the timer that fires the
    // retry is still being created, so reading the wrong one of those left the
    // pop-up opening on a bare "Retrying" and only growing its countdown a
    // quarter of a second later. Polling until the countdown appeared hid
    // exactly that, so this does not poll for it.
    const opened = words();
    const first = opened;
    const statusFirst = status();
    // The Cancel button has to be the same element throughout. Rebuilding the
    // box on every tick would swallow a press that landed mid-rebuild.
    const cancelFirst = document.querySelector("#__lvRetryToast button");
    await new Promise((r) => setTimeout(r, 1400));
    const later = words();
    const statusLater = status();
    const cancelLater = document.querySelector("#__lvRetryToast button");
    const num = (s) => {
      const m = /in (?:(\d+)h )?(?:(\d+)m )?(\d+)s/.exec(s || "");
      return m
        ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3])
        : null;
    };
    // Canceling has to stop the clock as well as the retry.
    cancelLater && cancelLater.click();
    // Read at once, not after a wait. Cancel is the press people watch the line
    // for, and a quarter second of it still counting down to a retry that is no
    // longer coming is the line lying.
    const afterCancel = status();
    teardown();
    return {
      first, opened, later, statusFirst, statusLater, afterCancel,
      firstN: num(first), laterN: num(later),
      statusFirstN: num(statusFirst), statusLaterN: num(statusLater),
      sameCancel: cancelFirst === cancelLater && !!cancelFirst,
      // No tenths: a number twitching four times a second is noise, not news.
      noTenths: !/\d\.\ds/.test(first || "") && !/\d\.\ds/.test(later || ""),
    };
  });
  await page.close();
  check("the pop-up says how long is left the moment it opens",
    /Retrying in/.test(out.opened || "") && out.firstN !== null, out);
  check("and that number goes down on its own", out.laterN !== null && out.laterN < out.firstN, out);
  check("it counts in whole seconds", out.noTenths, out);
  check("it says why it is retrying", /empty/i.test(out.first || ""), out);
  check("and which try this is", /try 1 of 3/.test(out.first || ""), out);
  check("the Cancel button survives the ticking", out.sameCancel, out);
  check("the panel carries the same countdown", out.statusFirstN !== null, out);
  check("and it moves too", out.statusLaterN !== null && out.statusLaterN < out.statusFirstN, out);
  check("canceling stops it counting", !/Retrying in/.test(out.afterCancel || ""), out);
  check("and the panel says it has nothing to do", /nothing to do/i.test(out.afterCancel || ""), out);
  check("no console errors", errors.length === 0, errors);
}

// ---- the panel is where you left it ----
// Updating the extension reloads it, and coming back in the default corner at
// the default size every time undoes whatever the reader set up. Dragging it
// clear of the chat and sizing it is work, and redoing that on every update is
// what makes a panel not worth opening.
console.log("\nlayout is remembered");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const host = {
      events: { on: () => () => {} },
      ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
    };
    localStorage.removeItem("lv-auto-retry:layout:v1");
    let teardown = window.__setup(host, { liveLog: true, toast: false });
    const panel = () => document.getElementById("__lvRetryLog");
    const box = () => {
      const r = panel().getBoundingClientRect();
      return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const opened = box();
    // Drag the header, the way a person moves it.
    const head = panel().firstElementChild;
    const send = (type, x, y) =>
      head.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1 }));
    send("pointerdown", opened.x + 40, opened.y + 8);
    await frame();
    send("pointermove", opened.x + 40 - 120, opened.y + 8 - 90);
    await frame();
    send("pointerup", opened.x + 40 - 120, opened.y + 8 - 90);
    await frame();
    const dragged = box();
    // Resize by the corner grip.
    const grip = panel().lastElementChild;
    const g = (type, x, y) =>
      grip.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 2 }));
    g("pointerdown", dragged.x + dragged.w, dragged.y + dragged.h);
    await frame();
    g("pointermove", dragged.x + dragged.w + 60, dragged.y + dragged.h + 40);
    await frame();
    g("pointerup", dragged.x + dragged.w + 60, dragged.y + dragged.h + 40);
    await frame();
    const resized = box();
    // The Stats tab, so the tab it reopens on is checked too.
    const stats = [...panel().querySelectorAll('[role="tab"]')]
      .find((b) => (b.textContent || "").trim() === "Stats");
    stats && stats.click();
    await frame();
    const saved = JSON.parse(localStorage.getItem("lv-auto-retry:layout:v1") || "{}");

    // Torn down and set up again, which is what an update looks like.
    teardown();
    await frame();
    teardown = window.__setup(host, { liveTab: undefined, liveLog: true, toast: false });
    await frame();
    // Where it lands, once its slide in has ended.
    await Promise.all(panel().getAnimations().map((a) => a.finished.catch(() => {})));
    const reopened = box();
    const onTab = (() => {
      const b = [...panel().querySelectorAll('[role="tab"]')]
        .find((x) => x.getAttribute("aria-selected") === "true");
      return b ? (b.textContent || "").trim() : null;
    })();
    teardown();

    // A layout saved on a big window must not strand the panel off a small one.
    localStorage.setItem("lv-auto-retry:layout:v1", JSON.stringify({
      panel: { x: 99999, y: 99999, w: 99999, h: 99999 },
    }));
    teardown = window.__setup(host, { liveLog: true, toast: false });
    await frame();
    const clamped = box();
    teardown();
    // Nonsense in the store must not put it somewhere with no way back.
    localStorage.setItem("lv-auto-retry:layout:v1", '{"panel":{"x":"left","y":null,"w":[],"h":{}}}');
    teardown = window.__setup(host, { liveLog: true, toast: false });
    await frame();
    const junk = box();
    teardown();
    localStorage.removeItem("lv-auto-retry:layout:v1");
    return { opened, dragged, resized, reopened, clamped, junk, saved, onTab };
  });
  await page.close();
  const near = (a, b, slack = 4) => Math.abs(a - b) <= slack;
  check("dragging moves it", out.dragged.x < out.opened.x && out.dragged.y < out.opened.y, out);
  check("the grip resizes it", out.resized.w > out.dragged.w && out.resized.h > out.dragged.h, out);
  check("where it ended up is written down", !!out.saved.panel, out.saved);
  check("and which tab was open with it", out.saved.tab === "stats", out.saved);
  check("it comes back in the same place",
    near(out.reopened.x, out.resized.x) && near(out.reopened.y, out.resized.y), out);
  check("at the same size",
    near(out.reopened.w, out.resized.w) && near(out.reopened.h, out.resized.h), out);
  check("and on the same tab", out.onTab === "Stats", out);
  check("a layout too big for the screen is pulled back onto it",
    out.clamped.x >= 0 && out.clamped.y >= 0 &&
    out.clamped.x + out.clamped.w <= 2000 && out.clamped.h <= 2000, out);
  check("and its header stays reachable", out.clamped.y >= 0 && out.clamped.y < 400, out);
  check("nonsense in the store is ignored rather than applied",
    out.junk.w >= 200 && out.junk.h >= 120 && out.junk.x >= 0 && out.junk.y >= 0, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- the status line after a stop, and what the dot is doing ----
// Pressing Stop left the line saying the model was thinking, forever. The flag
// behind it was only ever cleared when a generation ended, and a stop does not
// always end one.
console.log("\nstatus after a stop");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button><button aria-label="Stop generation" data-testid="stop">Stop</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const handlers = {};
    const teardown = window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { liveLog: true, toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
    );
    const line = () => (document.getElementById("__lvRetryStatus").textContent || "").trim();
    const dot = () => document.querySelector("#__lvRetryStatus [data-ar-state]");
    const state = () => { const d = dot(); return d ? d.getAttribute("data-ar-state") : null; };
    const anim = () => { const d = dot(); return d ? getComputedStyle(d).animationName : null; };
    const glow = () => { const d = dot(); return d ? getComputedStyle(d).boxShadow : null; };

    await frame();
    const idleLine = line(), idleState = state(), idleAnim = anim(), idleGlow = glow();

    // A reply starts and the model starts thinking.
    handlers.GENERATION_STARTED({ chatId: "c", generationId: "g" });
    handlers.STREAM_TOKEN_RECEIVED && handlers.STREAM_TOKEN_RECEIVED({ chatId: "c", type: "reasoning", text: "hm" });
    await frame();
    const thinkingLine = line(), busyState = state(), busyAnim = anim();

    // The user presses Stop. The host's own event is what normally arrives.
    handlers.GENERATION_STOPPED && handlers.GENERATION_STOPPED({ chatId: "c", generationId: "g" });
    await frame();
    const afterStop = line(), afterStopState = state();

    // And again with no host event at all, only the click on the Stop button,
    // which is the case the backup exists for.
    handlers.GENERATION_STARTED({ chatId: "c2", generationId: "g2" });
    handlers.STREAM_TOKEN_RECEIVED && handlers.STREAM_TOKEN_RECEIVED({ chatId: "c2", type: "reasoning", text: "hm" });
    await frame();
    const thinkingAgain = line();
    document.querySelector('[data-testid="stop"]').click();
    await frame();
    const afterClick = line(), afterClickState = state();

    // Switched off entirely: dim, no glow, no pulse.
    handlers.GENERATION_STARTED({ chatId: "c3", generationId: "g3" });
    await frame();
    const offBefore = state();
    teardown();
    const t2 = window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { liveLog: true, toast: false, enabled: false },
    );
    await frame();
    const offState = state(), offAnim = anim(), offGlow = glow();
    t2();
    const styleGone = !document.getElementById("__lvRetryStatusStyle");
    return { idleLine, idleState, idleAnim, idleGlow, thinkingLine, busyState, busyAnim,
             afterStop, afterStopState, thinkingAgain, afterClick, afterClickState,
             offBefore, offState, offAnim, offGlow, styleGone };
  });
  await page.close();
  check("with nothing happening it says so", /nothing to do/i.test(out.idleLine), out);
  check("a reply in flight is reported", /thinking|arriving|waiting/i.test(out.thinkingLine), out);
  check("the host's stop event clears it", !/thinking/i.test(out.afterStop), out);
  check("and it goes back to having nothing to do", /nothing to do/i.test(out.afterStop), out);
  check("a stop with no host event clears it too", !/thinking/i.test(out.afterClick), out);
  check("and that one settles as well", /nothing to do/i.test(out.afterClick), out.afterClick);
  // The dot: dim when off, the theme's own color when on, breathing a ring
  // outward only while working. The same dot as Auto Refine's, which is the
  // point of it: somebody running both reads one panel and then the other.
  check("the dot is lit but still with nothing to do",
    out.idleState === "idle" && out.idleAnim === "none", out);
  check("and breathes while something is happening",
    out.busyState === "busy" && out.busyAnim === "lvRetryBreathe", out);
  check("it stops pulsing once the work does", out.afterStopState === "idle", out);
  check("switched off it is dim, flat and unlit",
    out.offState === "off" && out.offAnim === "none" && out.offGlow === "none", out);
  check("and its stylesheet goes on teardown", out.styleGone, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- Copy takes the whole tab ----
// Both text builders are written out separately from the views they describe,
// so they drift: the Stats copy was missing the note counts, the retry rate,
// the paused notice and the "nothing has needed a retry yet" line, and the
// Prompt copy was missing the summary, where the notes landed, and the marking
// on the messages that carried them. Rather than trust the two to stay in step,
// this reads what is on screen and asks whether the clipboard has it.
console.log("\ncopy takes everything");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    let clip = "";
    // The clipboard is not available to a headless page, so the write is caught
    // here instead. What matters is the text handed over, not who took it.
    try {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async (t) => { clip = t; } },
      });
    } catch (_) {}
    document.execCommand = () => { return true; };

    const handlers = {};
    const backend = [];
    // As many listeners as are registered, like the host. Keeping only the last
    // one meant a per-request handler replaced the main one and a prompt sent
    // from here reached nobody.
    let msgCbs = [];
    window.__fromBackend = (m) => { for (const cb of msgCbs.slice()) { try { cb(m); } catch (_) {} } };
    const teardown = window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        sendToBackend: (m) => backend.push(m),
        onBackendMessage: (fn) => { msgCbs.push(fn); return () => { msgCbs = msgCbs.filter((x) => x !== fn); }; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { liveLog: true, toast: false, refusalNote: true, pauseWhenFailing: false,
        retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 3,
        stuckTimeoutMs: 0, idleTimeoutMs: 0 },
    );
    const panel = () => document.getElementById("__lvRetryLog");
    const body = () => document.getElementById("__lvRetryLogBody");
    const tab = (name) =>
      [...document.querySelectorAll('#__lvRetryLog [role="tab"], #__lvRetryLog button')]
        .find((b) => (b.textContent || "").trim() === name);
    // Matched on either label: pressing it relabels it to "Copied" for a
    // moment, so a second search for "Copy" found nothing.
    const copy = () =>
      [...document.querySelectorAll("#__lvRetryLog button")]
        .find((b) => /^Cop(y|ied)$/.test((b.textContent || "").trim()));

    // Give it something to report: a failure, a retry, a finish.
    handlers.GENERATION_STARTED({ chatId: "c", generationId: "g1" });
    handlers.GENERATION_ENDED({ chatId: "c", content: "" });
    await new Promise((r) => setTimeout(r, 120));
    handlers.GENERATION_STARTED({ chatId: "c", generationId: "g2" });
    handlers.GENERATION_ENDED({ chatId: "c", content: "A finished reply." });
    await frame();
    // A line that goes closes out over a few frames, and Copy leaves it out,
    // so the Log is read once it has gone.
    await new Promise((r) => setTimeout(r, 450));

    // Every line the body is showing, so the copy can be held against it.
    const shownLines = () =>
      (body().innerText || body().textContent || "")
        .split("\n").map((x) => x.trim()).filter((x) => x.length > 2);

    const grab = async (name) => {
      if (!tab(name))
        return { shown: ["(tab missing)"], clip: "", missing: ["(tab missing)"],
                 err: "no " + name + " tab; panel=" + !!panel() +
                      " buttons=" + [...document.querySelectorAll("#__lvRetryLog button")]
                        .map((b) => (b.textContent || "").trim()).join(",") };
      tab(name).click();
      await frame();
      const shown = shownLines();
      clip = "";
      if (!copy())
        return { shown: shown, clip: "", missing: shown,
                 err: "no Copy button; buttons=" +
                      [...document.querySelectorAll("#__lvRetryLog button")]
                        .map((b) => JSON.stringify((b.textContent || "").trim())).join(",") };
      copy().click();
      await new Promise((r) => setTimeout(r, 60));
      // Compared without case, because a heading is upper-cased by a style rule
      // rather than in the text, and that is presentation, not content.
      const flat = clip.toLowerCase();
      return { shown, clip, missing: shown.filter((l) => flat.indexOf(l.toLowerCase()) < 0) };
    };

    const log = await grab("Log");
    const stats = await grab("Stats");

    // A prompt, so the Prompt tab has something to show. It arrives the way the
    // backend sends one.
    tab("Prompt").click();
    await frame();
    if (window.__fromBackend)
      window.__fromBackend({
        type: "prompt_snapshot",
        total: 3,
        notes: 1,
        dropped: 0,
        messages: [
          { role: "system", history: true, chars: 12, content: "You are here." },
          { role: "user", history: false, chars: 9, note: true, content: "A note." },
          { role: "user", history: true, chars: 6, content: "Hello." },
        ],
      });
    await frame();
    const prompt = await grab("Prompt");
    teardown();
    return { log, stats, prompt };
  });
  await page.close();
  const report = (r) => ({ err: r.err, missing: r.missing, shown: r.shown.length, clip: (r.clip || "").slice(0, 300) });
  check("the Log tab had something to show", out.log.shown.length > 0, report(out.log));
  check("and Copy took all of it", out.log.missing.length === 0, report(out.log));
  check("the Stats tab had something to show", out.stats.shown.length > 3, report(out.stats));
  check("and Copy took all of it", out.stats.missing.length === 0, report(out.stats));
  check("the Prompt tab had something to show", out.prompt.shown.length > 3, report(out.prompt));
  // The Prompt view draws the same facts as compact chrome, "chat · 12" where
  // the copy writes "(chat) 12 chars", so this asks for the facts rather than
  // for the same words. Every message's text has to be there, whole.
  const p = out.prompt.clip || "";
  check("Copy carries the prompt summary", /3 messages,.*characters,.*tokens/i.test(p), report(out.prompt));
  check("and says where the notes landed", /1 Auto Retry note went with this one, at position 2 of 3/.test(p), report(out.prompt));
  check("and marks the message that carried one", /\(Auto Retry note\)/.test(p), report(out.prompt));
  check("and every message's role and origin", /1 system \(chat\)/.test(p) && /3 user \(chat\)/.test(p), report(out.prompt));
  check("and every message's text",
    ["You are here.", "A note.", "Hello."].every((t) => p.indexOf(t) >= 0), report(out.prompt));
  // The part a report is most often opened for.
  check("Copy carries the retry breakdown",
    /What it retried for/i.test(out.stats.clip) && /needed a retry/i.test(out.stats.clip), report(out.stats));
  check("no console errors", errors.length === 0, errors);
}

// ---- a dropdown is not marked for having been clicked ----
// The focus tint told you which field was active, which is worth saying for a
// box you are about to type in and worth nothing for a dropdown: clicking one
// opens its menu with the choice already in front of you, and the tint then sat
// there after the choosing was done until something else was clicked.
//
// So a dropdown takes nothing at all now, reached any way: no ring, no focus
// tint, and no hover lift, since there is no cursor to put in one. Auto Refine
// does the same, so a dropdown behaves the same in both.
//
// Driven with a real pointer and real keys rather than dispatched events,
// because :focus-visible is decided by how the focus arrived and a synthetic
// click does not carry that.
console.log("\ndropdown focus");
{
  const SELECT = '[data-ar-row="refusalNotePlacement"] select';
  const TEXT = '[data-ar-row="regenerateSelector"] input[type=text]';
  const { out, errors } = await inPanel(
    browser,
    { settings: { refusalNote: true } },
    async (page) => {
      await page.evaluate(async () => {
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
        // A moment for rows that fade in as they appear. Waited out here rather
        // than in every check below.
        await new Promise((r) => setTimeout(r, 260));
      });
      // The border eases over 150ms, so each reading waits it out. Measuring
      // straight after a click caught it partway and read a color that was
      // neither the one it left nor the one it was going to.
      const border = async (sel) => {
        await page.waitForTimeout(320);
        return page.evaluate((x) => {
          const el = document.querySelector(x);
          return el ? getComputedStyle(el).borderTopColor : null;
        }, sel);
      };

      const selectRest = await border(SELECT);
      // A real pointer, not a dispatched event: how the focus arrived is the
      // whole question, and a synthetic click does not carry it.
      await page.click(SELECT);
      await page.keyboard.press("Escape");
      const selectClicked = await border(SELECT);
      const focused = await page.evaluate(
        (x) => document.activeElement === document.querySelector(x), SELECT);

      // Reached with the keyboard instead, which is when the mark earns itself.
      // Tabbed to rather than focused by script, so the focus arrives the way a
      // person's would.
      // Focused without a pointer, which is what tabbing to it amounts to. Tab
      // itself does not reach this row: the panel scrolls and the row sits a
      // long way down it, so pressing Tab sixty times still had not arrived.
      await page.evaluate((x) => document.querySelector(x).blur(), SELECT);
      await page.focus(SELECT);
      await page.waitForTimeout(320);
      const afterTab = await page.evaluate((x) => {
        const el = document.querySelector(x);
        return { onIt: document.activeElement === el, border: getComputedStyle(el).borderTopColor };
      }, SELECT);

      // A text box clicked is still marked, which is where it was helping.
      await page.evaluate((x) => document.querySelector(x).blur(), TEXT);
      const textRest = await border(TEXT);
      await page.click(TEXT);
      const textClicked = await border(TEXT);
      // Resolved on the page rather than written in here, so the check follows
      // the theme instead of a color copied out of the source.
      const [selectFocusColor, selectHoverColor] = await page.evaluate(() => {
        const of = (v) => {
          const probe = document.createElement("div");
          probe.style.color = v;
          document.body.appendChild(probe);
          const got = getComputedStyle(probe).color;
          probe.remove();
          return got;
        };
        return [
          of("var(--lumiverse-primary,rgba(147,112,219,.9))"),
          of("var(--lumiverse-border-hover,rgba(147,112,219,.25))"),
        ];
      });
      return { selectRest, selectClicked, focused, afterTab, textRest, textClicked,
               selectFocusColor, selectHoverColor };
    },
  );
  check("the dropdown is there to test", out.selectRest !== null, out);
  check("clicking it still focuses it", out.focused === true, out);
  // A menu you pick from takes no mark at all. The list opening in front of you
  // is the whole of the feedback, and anything drawn behind it is decoration
  // over the top of the thing it would be pointing at. That holds however the
  // dropdown was reached, so neither the pointer nor the keyboard moves it off
  // its resting border, and it never lifts to the hover color either: there is
  // no cursor to put in one, so the lift would be saying something untrue of it.
  check("clicking it marks nothing", out.selectClicked === out.selectRest, out);
  check("and it is not the focus color either", out.selectClicked !== out.selectFocusColor, out);
  check("nor does it lift to the hover color", out.selectClicked !== out.selectHoverColor, out);
  check("reaching it without the pointer marks nothing either",
    out.afterTab.onIt === true && out.afterTab.border === out.selectRest, out);
  // Where the mark does belong: a box you can type in, which is the whole of
  // what these rules are for. If this ever fails, the change went too wide.
  check("and a text box clicked is still marked", out.textClicked !== out.textRest, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- the retry pop-up goes away when the retry does ----
// It is sticky, so nothing removes it on its own, and it carries the Cancel
// button. Two ways it got stuck: it stopped counting only once the chat had
// nothing to say at all, and a retry that fired successfully has plenty to say,
// so the box stayed up narrating the reply that followed. And standing down
// hid it only when something was still pending, which after a successful retry
// is nothing, so pressing Cancel left it exactly where it was.
// Auto Refine listens in the page for a retry being set and for one being
// called off, so it leaves a reply that is about to be replaced and refines it
// after all when the retry is called off.
console.log("\nthe page is told when a retry is set and called off");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const heard = [];
    for (const name of ["auto-retry:retrying", "auto-retry:retry-off"])
      window.addEventListener(name, (e) => heard.push(name + ":" + (e.detail && e.detail.chatId)));
    const handlers = {};
    const teardown = window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } }, sendToBackend: () => {},
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { toast: true, retryDelayMs: 3000, backoffFactor: 1, maxDelayMs: 3000, jitter: false,
        maxRetries: 3, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
    );
    // An empty reply, so a retry is set.
    handlers.GENERATION_STARTED({ chatId: "c7", generationId: "g1" });
    handlers.GENERATION_ENDED({ chatId: "c7", content: "" });
    await wait(100);
    const afterSet = heard.slice();
    const cancel = [...document.querySelectorAll("#__lvRetryToast button")].find((b) => (b.textContent || "").trim() === "Cancel");
    if (cancel) cancel.click();
    await wait(100);
    const afterCancel = heard.slice();
    // A good reply sets nothing.
    handlers.GENERATION_STARTED({ chatId: "c8", generationId: "g2" });
    handlers.GENERATION_ENDED({ chatId: "c8", content: "She closed the door behind her and sat down by the fire to wait." });
    await wait(100);
    teardown();
    return { afterSet, afterCancel, all: heard.slice(), hadCancel: !!cancel };
  });
  await page.close();
  check("setting a retry tells the page which chat", out.afterSet.join() === "auto-retry:retrying:c7", out);
  check("calling it off with Cancel tells the page too", out.hadCancel && out.afterCancel.join() === "auto-retry:retrying:c7,auto-retry:retry-off:c7", out);
  check("a good reply tells the page nothing", out.all.length === 2, out);
  check("no console errors", errors.length === 0, errors);
}

// Auto Refine hears that a reply ended from Lumiverse on its server, at the
// same moment Auto Retry hears it here. It waits for Auto Retry to say it has
// judged the reply, so it never starts on one about to be retried. The order
// matters: a retry is announced before the reply is called judged.
console.log("\nthe page is told when a reply is being judged and has been");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const run = (over) => page.evaluate(async (over) => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const heard = [];
    const names = ["auto-retry:judging", "auto-retry:retrying", "auto-retry:judged"];
    const hear = (e) => heard.push(e.type + ":" + (e.detail && e.detail.chatId));
    for (const name of names) window.addEventListener(name, hear);
    const handlers = {};
    const teardown = window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } }, sendToBackend: () => {},
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      Object.assign({ toast: false, retryDelayMs: 3000, backoffFactor: 1, maxDelayMs: 3000, jitter: false,
        maxRetries: 3, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false }, over),
    );
    handlers.GENERATION_STARTED({ chatId: "c7", generationId: "g1" });
    const atStart = heard.slice();
    handlers.GENERATION_ENDED({ chatId: "c7", generationId: "g1", content: "" });
    handlers.GENERATION_STARTED({ chatId: "c8", generationId: "g2" });
    handlers.GENERATION_ENDED({ chatId: "c8", generationId: "g2", content: "She closed the door behind her and sat down by the fire to wait." });
    await wait(50);
    teardown();
    for (const name of names) window.removeEventListener(name, hear);
    return { atStart, all: heard };
  }, over);
  const on = await run({});
  check("a reply starting is announced as being judged", on.atStart.join() === "auto-retry:judging:c7", on);
  check("a retry it sets is announced before the reply is called judged",
    on.all.slice(0, 3).join() === "auto-retry:judging:c7,auto-retry:retrying:c7,auto-retry:judged:c7", on);
  check("a good reply is called judged with no retry",
    on.all.slice(3).join() === "auto-retry:judging:c8,auto-retry:judged:c8", on);
  const off = await run({ enabled: false });
  check("switched off, nothing is said to be judging, so nothing waits on it", off.all.indexOf("auto-retry:judging:c7") < 0, off);
  check("no console errors", errors.length === 0, errors);
}

console.log("\npop-up goes away");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const handlers = {};
    // What the panel asks the backend to show as Lumiverse's own notifications.
    const notes = [];
    const teardown = window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        sendToBackend: (m) => { if (m && m.type === "notify") notes.push(m); },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { toast: true, retryDelayMs: 400, backoffFactor: 1, maxDelayMs: 400, jitter: false,
        maxRetries: 3, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
    );
    const box = () => document.getElementById("__lvRetryToast");
    const up = () => { const t = box(); return !!t && t.style.opacity === "1"; };
    const says = () => { const t = box(); const sp = t && t.querySelector("span"); return sp ? sp.textContent : ""; };
    const cancel = () => [...(box() ? box().querySelectorAll("button") : [])]
      .find((b) => (b.textContent || "").trim() === "Cancel");

    // A failure, so a retry is scheduled and the pop-up appears.
    handlers.GENERATION_STARTED({ chatId: "c", generationId: "g1" });
    handlers.GENERATION_ENDED({ chatId: "c", content: "" });
    for (let i = 0; i < 40 && !/Retrying in/.test(says()); i++) await wait(50);
    const whileWaiting = { up: up(), text: says() };

    // The retry fires and a reply starts. This is where the box can stay up and
    // start describing the new generation instead of leaving.
    await wait(700);
    handlers.GENERATION_STARTED({ chatId: "c", generationId: "g2" });
    await wait(400);
    const afterRetryStarted = { up: up(), text: says() };

    // A second round, canceled by hand from the pop-up itself.
    handlers.GENERATION_ENDED({ chatId: "c", content: "" });
    for (let i = 0; i < 40 && !/Retrying in/.test(says()); i++) await wait(50);
    const secondUp = up();
    const c = cancel();
    const hadCancel = !!c;
    if (c) c.click();
    // Read with nothing awaited. The button takes the box away itself before it
    // runs whatever it was given to do, so the countdown cannot survive the
    // click even for a frame, whatever that action does or fails to do.
    const instantly = { countdownGone: !up() };
    await wait(120);
    // The countdown goes, and a short notification says it stopped. Both
    // halves matter: the countdown has to be gone at once, and what says so
    // must not be another thing that stays on the page.
    const afterCancel = { up: up(), said: notes.map((n) => n.text).join(" | ") };
    await wait(3600);
    const laterStillUp = up();

    // And the case from the report: cancel again with nothing pending, which is
    // what pressing Stop repeatedly amounts to.
    handlers.GENERATION_STARTED({ chatId: "c", generationId: "g3" });
    handlers.GENERATION_ENDED({ chatId: "c", content: "" });
    for (let i = 0; i < 40 && !/Retrying in/.test(says()); i++) await wait(50);
    handlers.GENERATION_STOPPED && handlers.GENERATION_STOPPED({ chatId: "c", generationId: "g3" });
    await wait(120);
    handlers.GENERATION_STOPPED && handlers.GENERATION_STOPPED({ chatId: "c", generationId: "g3" });
    await wait(120);
    const afterTwoStops = { up: up(), text: says() };
    teardown();
    return { whileWaiting, afterRetryStarted, secondUp, hadCancel, instantly, afterCancel, laterStillUp, afterTwoStops };
  });
  await page.close();
  check("the pop-up counts the wait down", out.whileWaiting.up && /Retrying in/.test(out.whileWaiting.text), out);
  check("and goes once the retry has fired", out.afterRetryStarted.up === false, out);
  check("it does not stay to describe the reply that followed",
    !/Waiting for the reply|Model is thinking|Reply arriving/.test(out.afterRetryStarted.text), out);
  check("it comes back for the next wait", out.secondUp === true, out);
  check("its Cancel button is there", out.hadCancel === true, out);
  check("Cancel takes the box away before it does anything else",
    out.instantly.countdownGone === true, out);
  check("pressing Cancel takes the countdown away", out.afterCancel.up === false, out);
  check("and says so in a Lumiverse notification instead", /stopped/i.test(out.afterCancel.said), out);
  check("and nothing of ours stays on the page", out.laterStillUp === false, out);
  check("stopping twice does not leave one behind", out.afterTwoStops.up === false, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- the countdown must not move its own Cancel button ----
// The box is fitted to the message it is holding, and a countdown rewrites that
// message four times a second. Losing a digit on the way down makes the message
// shorter, and a box that shrinks with it takes the Cancel button sideways under
// a thumb already on its way there. So a message being rewritten in place may
// widen and may not narrow.
console.log("\nan old tab catches up with the account");
{
  // Save writes every setting, so a tab left open on a phone must not show or
  // save the copy it had yesterday. Back after a while, it asks the account
  // again, and so does opening the settings. Back after a moment, it does not.
  const { out, errors } = await inPanel(browser, {}, (page) =>
    page.evaluate(async () => {
      const asks = () => ({
        settings: window.__sent.filter((m) => m.type === "load_settings").length,
        presets: window.__sent.filter((m) => m.type === "load_presets").length,
      });
      const real = Date.now.bind(Date);
      let ahead = 0;
      Date.now = () => real() + ahead;
      const show = (state) => {
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
        document.dispatchEvent(new Event("visibilitychange"));
      };
      const start = asks();
      show("hidden");
      show("visible");
      const soon = asks();
      ahead = 31000;
      show("hidden");
      show("visible");
      const later = asks();
      ahead = 62000;
      window.__acts["auto-retry-settings"].cb();
      const opened = asks();
      window.__acts["auto-retry-settings"].cb();
      const openedAgain = asks();
      return { start, soon, later, opened, openedAgain };
    }),
  );
  check("a tab back after a moment does not ask again", out.soon.settings === out.start.settings, out);
  check("a tab back after a while asks for its settings and presets again",
    out.later.settings === out.start.settings + 1 && out.later.presets === out.start.presets + 1, out);
  check("opening the settings after a while asks again", out.opened.settings === out.later.settings + 1, out);
  check("and opening them again straight after does not", out.openedAgain.settings === out.opened.settings, out);
  check("no console errors", errors.length === 0, errors);
}

console.log("\nan unanswered ask is sent again when the backend comes up");
{
  // An ask sent before the backend was listening gets no answer. The backend
  // announcing itself is the cue to ask again, or the panel runs on this
  // browser's copy for the whole visit and its next save writes that copy over
  // the account's.
  const { out, errors } = await inPanel(browser, {}, (page) =>
    page.evaluate(async () => {
      const ids = (type) => window.__sent.filter((m) => m.type === type).map((m) => m.requestId);
      const firstSettings = ids("load_settings");
      const firstPresets = ids("load_presets");
      const listeners = window.__backs.length;
      window.__fromBackend({ type: "backend_ready" });
      const againSettings = ids("load_settings");
      const againPresets = ids("load_presets");
      const listenersAfter = window.__backs.length;
      const newest = againSettings[againSettings.length - 1];
      window.__fromBackend({ type: "loaded_settings", requestId: newest, settings: { maxRetries: 7 } });
      window.__fromBackend({ type: "loaded_presets", requestId: againPresets[againPresets.length - 1], presets: null });
      const took = JSON.parse(localStorage.getItem("lv-auto-retry:settings:v1") || "{}").maxRetries;
      window.__fromBackend({ type: "backend_ready" });
      const answeredThen = { settings: ids("load_settings").length, presets: ids("load_presets").length };
      return { firstSettings, firstPresets, againSettings, againPresets, listeners, listenersAfter, took, answeredThen };
    }),
  );
  check("an unanswered settings ask is sent again, under a new id",
    out.againSettings.length === out.firstSettings.length + 1 && out.firstSettings.indexOf(out.againSettings[out.againSettings.length - 1]) < 0, out);
  check("and so is an unanswered presets ask", out.againPresets.length === out.firstPresets.length + 1, out);
  check("the listener for the old ask comes off rather than piling up", out.listenersAfter === out.listeners, out);
  check("the answer to the new ask is taken", out.took === 7, out);
  check("an answered ask is not sent again when the backend comes back up",
    out.answeredThen.settings === out.againSettings.length && out.answeredThen.presets === out.againPresets.length, out);
  check("no console errors", errors.length === 0, errors);
}

console.log("\npop-ups come up and go down");
{
  // The retry message fades in as it slides into place, and slides away as
  // it fades out. With less motion asked for, it does not move.
  const watch = async (reducedMotion) => {
    const page = await browser.newPage({ viewport: { width: 393, height: 852 }, reducedMotion });
    const errors = [];
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
    await stage(page, "<div id=modal></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const handlers = {};
      const teardown = window.__setup(
        { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
        { toast: true, retryDelayMs: 12000, backoffFactor: 1, maxDelayMs: 12000, jitter: false,
          maxRetries: 5, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
      );
      const box = () => document.getElementById("__lvRetryToast");
      handlers.GENERATION_STARTED({ chatId: "c", generationId: "g1" });
      handlers.GENERATION_ENDED({ chatId: "c", content: "" });
      for (let i = 0; i < 40 && !(box() && box().style.opacity === "1"); i++) await wait(10);
      const t = box();
      // The matrix the box is drawn with right now, a moment into its entrance.
      await wait(30);
      const entering = getComputedStyle(t).transform;
      await wait(400);
      const landed = { transform: getComputedStyle(t).transform, opacity: getComputedStyle(t).opacity };
      const cancel = [...t.querySelectorAll("button")].find((b) => (b.textContent || "").trim() === "Cancel");
      // Cancel puts a message up to say so, which goes by itself a few seconds
      // later. That going is what is read.
      cancel.click();
      await wait(3450);
      const leaving = { transform: t.style.transform, opacity: t.style.opacity };
      teardown();
      return { entering, landed, leaving };
    });
    await page.close();
    return { out, errors };
  };
  const moving = await watch("no-preference");
  const still = await watch("reduce");
  const m = moving.out;
  check("the retry message slides in as it comes up", m.entering !== "none", m);
  check("and lands in its own place, fully shown", m.landed.transform === "none" && m.landed.opacity === "1", m.landed);
  check("going, it sinks as it fades", m.leaving.opacity === "0" && /translateY\(6px\)/.test(m.leaving.transform), m.leaving);
  const q = still.out;
  check("with less motion asked for, the message does not move", q.entering === "none" && q.landed.transform === "none", q);
  check("and it still fades out", q.leaving.opacity === "0" && q.leaving.transform === "none", q.leaving);
  check("no console errors", moving.errors.length + still.errors.length === 0, moving.errors.concat(still.errors));

  // The picker's message, "Press and hold your stop button", goes up in the
  // same click that closes the settings window. It has no way in: it is there
  // at once. It goes the way a card does, fading and sliding a little, and the
  // settings window comes back only once it has faded out, so the window's
  // slow frame does not take the fade. With less motion asked for, it goes
  // at once too.
  for (const [label, viewport, touch] of [["phone", { width: 390, height: 860 }, true], ["laptop", { width: 1280, height: 860 }, false]]) {
    for (const reducedMotion of ["no-preference", "reduce"]) {
      const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch, reducedMotion });
      const errors = [];
      page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
      page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
      await stage(page, "<button data-testid=stop>Stop</button>");
      await page.addStyleTag({ content: THEME });
      await page.addScriptTag({ content: SOURCE, type: "module" });
      await page.waitForFunction(() => !!window.__setup);
      const out = await page.evaluate(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
        // Built the way Lumiverse builds its window: a dim with a blur behind
        // it, taken off the page when the window is dismissed.
        let open = null;
        let openWindow = null;
        // How much of the message was still drawn each time the window came
        // up, and when.
        const opened = [];
        const teardown = window.__setup(
          { events: { on: () => () => {} }, sendToBackend: () => {},
            ui: { showModal: () => {
                    const was = document.getElementById("__lvRetryToast");
                    opened.push({ at: performance.now(), drawn: was ? getComputedStyle(was).opacity : null });
                    const back = document.createElement("div");
                    back.style.cssText = "position:fixed;inset:0;z-index:10003;background:rgba(0,0,0,.5);backdrop-filter:blur(4px)";
                    const root = document.createElement("div");
                    back.appendChild(root);
                    document.body.appendChild(back);
                    open = { root, onDismiss: () => {}, dismiss: () => back.remove() };
                    return open;
                  },
                  // The settings entry, not Retry with a note, which is in the
                  // same menu while the floating button is off.
                  registerInputBarAction: (spec) => ({ onClick: (fn) => { if (!spec || spec.id === "auto-retry-settings") openWindow = fn; return () => {}; }, destroy: () => {} }) } },
          {},
        );
        openWindow();
        await wait(300);
        const pick = [...open.root.querySelectorAll("button")].find((b) => /Pick it for me/.test(b.textContent || ""));
        if (!pick) return null;
        pick.click();
        const box = document.getElementById("__lvRetryToast");
        if (!box) return null;
        const windowGone = !open.root.isConnected;
        const shown = box.style.opacity === "1";
        // The frame Lumiverse draws without its window. The message is
        // already fully shown in it.
        await frame();
        const heldOpacity = getComputedStyle(box).opacity;
        const moves = box.getAnimations();
        const timing = moves.map((a) => {
          const t = a.effect && a.effect.getTiming ? a.effect.getTiming() : {};
          return { kind: a.constructor.name, duration: t.duration, easing: t.easing };
        });
        await wait(400);
        const landed = { opacity: getComputedStyle(box).opacity, transform: getComputedStyle(box).transform, moving: box.getAnimations().length };
        // Cancel stands the picker down, which takes the message away and
        // brings the settings window back.
        const opensBefore = opened.length;
        const cancelAt = performance.now();
        const cancel = [...box.querySelectorAll("button")].find((x) => (x.textContent || "").trim() === "Cancel");
        if (!cancel) return { noCancel: true };
        cancel.click();
        const windowAtOnce = opened.length > opensBefore;
        const outMoves = box.getAnimations().map((a) => {
          const t = a.effect && a.effect.getTiming ? a.effect.getTiming() : {};
          return { duration: t.duration, easing: t.easing };
        });
        const outOpacity = box.style.opacity;
        await wait(300);
        const gone = getComputedStyle(box).opacity;
        const reopen = opened[opensBefore] || null;
        teardown();
        return { windowAtOnce, reopen: reopen && { after: Math.round(reopen.at - cancelAt), drawn: reopen.drawn },
          windowGone, shown, heldOpacity, timing, landed, outMoves, outOpacity, gone };
      });
      await page.close();
      const say = "the picker's message, " + label + (reducedMotion === "reduce" ? ", reduce motion" : "") + ": ";
      check(say + "it goes up as the settings window closes", !!out && out.windowGone && out.shown, out);
      if (reducedMotion === "reduce") {
        check(say + "it comes up with no animation", !!out && out.timing.length === 0 && out.heldOpacity === "1", out);
        check(say + "and goes with no animation", !!out && out.outMoves.length === 0 && out.gone === "0", out);
        check(say + "and the settings window comes back at once", !!out && out.windowAtOnce === true, out);
      } else {
        check(say + "it is there at once, with no way in", !!out && out.timing.length === 0 && out.heldOpacity === "1", out);
        check(say + "in its own place, fully shown, with nothing running",
          !!out && out.landed.opacity === "1" && out.landed.transform === "none" && out.landed.moving === 0, out);
        check(say + "it fades out the way a card does",
          !!out && out.outOpacity === "0" && out.outMoves.length === 1 && out.outMoves[0].duration === 160 && out.outMoves[0].easing === "ease-in", out);
        check(say + "and is gone after", !!out && out.gone === "0", out);
        check(say + "the settings window comes back only once it has faded out",
          !!out && out.windowAtOnce === false && !!out.reopen && out.reopen.drawn === "0" && out.reopen.after >= 160, out);
      }
      check(say + "no console errors", errors.length === 0, errors);
    }
  }

  // A dialog, the reset picker, coming up and going. The dim fades in and the
  // box fades in and slides up 10px, the same as Auto Refine's pop-ups, and
  // neither grows. Closed, it fades out before it leaves the page. With
  // less motion asked for, from the device or the panel, it comes and goes
  // at once.
  for (const [label, viewport, touch] of [["phone", { width: 390, height: 860 }, true], ["laptop", { width: 1280, height: 860 }, false]]) {
    for (const how of ["off", "device", "panel"]) {
      const { out, errors } = await inPanel(browser, { viewport, touch, settings: { reduceMotion: how === "panel" } }, async (page) => {
        if (how === "device") await page.emulateMedia({ reducedMotion: "reduce" });
        return page.evaluate(async () => {
          [...document.querySelectorAll("button")].find((b) => /^Reset/.test((b.textContent || "").trim())).click();
          const dialog = document.getElementById("__lvRetryReset");
          if (!dialog) return null;
          const box = dialog.querySelector('[role="dialog"]');
          const names = dialog.getAnimations({ subtree: true }).map((a) => a.animationName).sort();
          const grows = /scale/.test(getComputedStyle(box).transform + " " + [...document.styleSheets].map((x) => { try { return [...x.cssRules].map((r) => r.cssText).join(" "); } catch (_) { return ""; } }).join(" ").match(/@keyframes lvRetryCard[^}]*}[^}]*}/g));
          await new Promise((r) => setTimeout(r, 400));
          const cancel = [...dialog.querySelectorAll("button")].find((b) => /^Cancel|^Close/.test(b.textContent.trim()));
          if (!cancel) return { names, noCancel: true };
          cancel.click();
          const justAfter = { there: dialog.isConnected, leaving: dialog.getAttribute("data-ar-leaving"), id: document.getElementById("__lvRetryReset") === null };
          await new Promise((r) => setTimeout(r, 450));
          return { names, grows, justAfter, gone: !dialog.isConnected };
        });
      });
      const still = how !== "off";
      const say = label + (still ? ", reduce motion from the " + how : "") + ": ";
      if (!still) {
        check(say + "the dim fades in and the box fades and slides in", !!out && out.names.join() === "lvRetryCardIn,lvRetryFadeIn", out);
        check(say + "nothing grows", !!out && !out.grows, out);
        check(say + "closed, it fades out before it goes", !!out && out.justAfter && out.justAfter.there && out.justAfter.leaving === "1", out);
      } else {
        check(say + "the dialog comes up with no animation", !!out && out.names.length === 0, out);
        check(say + "closed, it goes at once", !!out && out.justAfter && !out.justAfter.there, out);
      }
      check(say + "once closed, it is gone from the page", !!out && out.gone && out.justAfter.id, out);
      check(say + "no console errors", errors.length === 0, errors);
    }
  }

  // The floating log fades and slides in the same way, and fades out when it
  // is switched off.
  for (const how of ["off", "panel"]) {
    const { out, errors } = await inPanel(browser, { settings: { liveLog: true, panelHome: "float", reduceMotion: how === "panel" } }, (page) =>
      page.evaluate(async () => {
        const log = document.getElementById("__lvRetryLog");
        if (!log) return null;
        const names = log.getAnimations().map((a) => a.animationName);
        await new Promise((r) => setTimeout(r, 400));
        const rest = getComputedStyle(log).transform;
        return { names, rest };
      }),
    );
    if (how === "off") check("the floating log fades and slides in", !!out && out.names.join() === "lvRetryCardIn", out);
    else check("with Reduce motion on, the floating log comes up with no animation", !!out && out.names.length === 0, out);
    check("and then holds no transform of its own, so it can still be dragged", !!out && out.rest === "none", out);
    check("the floating log: no console errors", errors.length === 0, errors);
  }
}

console.log("\na countdown does not move its Cancel button");
{
  const page = await browser.newPage({ viewport: { width: 393, height: 852 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const handlers = {};
    const teardown = window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      // Long enough to watch the seconds go from two digits to one, which is
      // the moment the message gets shorter.
      { toast: true, retryDelayMs: 12000, backoffFactor: 1, maxDelayMs: 12000, jitter: false,
        maxRetries: 5, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
    );
    const box = () => document.getElementById("__lvRetryToast");
    const says = () => { const t = box(); const sp = t && t.querySelector("span"); return sp ? sp.textContent : ""; };
    handlers.GENERATION_STARTED({ chatId: "c", generationId: "g1" });
    handlers.GENERATION_ENDED({ chatId: "c", content: "" });
    for (let i = 0; i < 40 && !/Retrying in/.test(says()); i++) await wait(50);
    // Past the box's entrance, which slides it into place. What is
    // judged here is the box holding still while the countdown rewrites it.
    await wait(320);

    const seen = [];
    const widths = [];
    const cancelLefts = [];
    for (let i = 0; i < 20; i++) {
      const t = box();
      const c = [...t.querySelectorAll("button")].find((b) => (b.textContent || "").trim() === "Cancel");
      const said = says();
      if (said && seen[seen.length - 1] !== said) seen.push(said);
      widths.push(Math.round(t.getBoundingClientRect().width));
      if (c) cancelLefts.push(Math.round(c.getBoundingClientRect().left));
      await wait(250);
    }
    teardown();
    return { seen, widths, cancelLefts };
  });
  await page.close();
  // The probe has to have watched the thing it is judging. Without the digit
  // dropping there is nothing here that could move, and a run that never got
  // that far would pass on an empty window.
  const twoDigits = out.seen.some((t) => /\b1\ds\b/.test(t));
  const oneDigit = out.seen.some((t) => /\b\ds\b/.test(t));
  check("the countdown was watched while it ran", out.seen.length >= 3, out.seen);
  check("and while it lost a digit", twoDigits && oneDigit, out.seen.slice(0, 12));
  check("it had a Cancel button throughout", out.cancelLefts.length === out.widths.length, out);
  check("the box never narrows while it counts",
    out.widths.every((w, i) => i === 0 || w >= out.widths[i - 1]), out.widths);
  check("so the Cancel button never moves sideways",
    new Set(out.cancelLefts).size === 1, out.cancelLefts);
  check("no console errors", errors.length === 0, errors);
}

// ---- the reply it checks when the end event carries no text ----
// Not every build puts the finished text on the end event. When it is missing,
// what actually streamed stands in for it, so the checks still have something
// real to read. That copy is held only while the reply is in flight: it is
// dropped the moment the reply ends, rather than surviving until the next one
// starts, so a stray end event cannot be judged on the reply before it.
console.log("\nwhat streamed stands in for the reply");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const handlers = {};
    let clicks = 0;
    document.querySelector('[data-testid="regenerate"]')
      .addEventListener("click", () => { clicks++; });
    const teardown = window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { toast: false, retryDelayMs: 60, backoffFactor: 1, maxDelayMs: 60, jitter: false,
        maxRetries: 3, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false, cutOffAction: "retry" },
    );
    // Stream a reply that stops mid-sentence, and end it with no content field.
    const stream = async (chatId, id, text) => {
      handlers.GENERATION_STARTED({ chatId, generationId: id });
      handlers.STREAM_TOKEN_RECEIVED({ chatId, generationId: id, token: text });
      handlers.GENERATION_ENDED({ chatId, generationId: id, messageId: "m" + id });
      await wait(260);
    };
    const from = clicks;
    await stream("a", "1", "She reached for the door and then");
    const cutOff = clicks - from;

    // The same again with a finished one, which should be left alone.
    const before2 = clicks;
    await stream("b", "2", "She reached for the door and stepped through.");
    const finished = clicks - before2;

    // And an end event with nothing before it, on the chat that streamed the
    // cut-off reply. Its text is long gone, so there is nothing to judge and
    // nothing should fire.
    const before3 = clicks;
    handlers.GENERATION_ENDED({ chatId: "a", generationId: "3", messageId: "m3" });
    await wait(260);
    const stray = clicks - before3;
    teardown();
    return { cutOff, finished, stray };
  });
  await page.close();
  check("a cut-off reply is caught from what streamed", out.cutOff === 1, out);
  check("a finished one is left alone", out.finished === 0, out);
  check("and a stray end event is not judged on the reply before it", out.stray === 0, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- the panel on a phone ----
// The panel is most useful on a phone, where there is no console to open, and
// that is also where there is least room. The status line is one line, so the
// question is whether the part that matters survives the width.
console.log("\nphone panel");
{
  for (const [name, w, h] of [["phone", 360, 640], ["small phone", 320, 568], ["desktop", 1280, 800]]) {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width: w, height: h });
    await stage(page, "<div id=modal></div><button data-testid=\"regenerate\">Regenerate</button>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async () => {
      const handlers = {};
      const teardown = window.__setup(
        { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
        { liveLog: true, toast: false, retryDelayMs: 90000, backoffFactor: 1, maxDelayMs: 90000,
          jitter: false, maxRetries: 5, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
      );
      // The longest thing the line ever says.
      handlers.GENERATION_STARTED({ chatId: "c", generationId: "g" });
      handlers.GENERATION_ENDED({ chatId: "c", content: "" });
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 50));
        if (/Retrying in/.test(document.getElementById("__lvRetryStatus").textContent || "")) break;
      }
      const panel = document.getElementById("__lvRetryLog");
      const status = document.getElementById("__lvRetryStatus");
      const words = status.querySelector("[data-ar-status-words]");
      const pr = panel.getBoundingClientRect();
      const res = {
        text: (words.textContent || "").trim(),
        // Nothing may hang off the side of the screen, and the panel has to fit.
        onScreen: pr.left >= -1 && pr.right <= innerWidth + 1 && pr.bottom <= innerHeight + 1,
        panelW: Math.round(pr.width),
        // How much of the line is readable rather than cut off by the ellipsis.
        shownRatio: words.clientWidth / Math.max(1, words.scrollWidth),
        // The dot must not be squeezed away by the text beside it.
        dotW: Math.round(status.querySelector("span").getBoundingClientRect().width),
        // Tabs and buttons still reachable, not overflowing their row.
        headFits: (() => {
          const head = panel.firstElementChild.getBoundingClientRect();
          return [...panel.firstElementChild.querySelectorAll("button")]
            .every((b) => b.getBoundingClientRect().right <= head.right + 1);
        })(),
        // A finger-sized target for the tabs.
        tabH: Math.round(panel.querySelector('[role="tab"]').getBoundingClientRect().height),
      };
      teardown();
      return res;
    });
    await page.close();
    check(name + ": the panel is fully on screen", out.onScreen, out);
    check(name + ": the status line says what it is waiting for", /Retrying in/.test(out.text), out);
    check(name + ": the header's buttons stay inside it", out.headFits, out);
    check(name + ": the dot keeps its size", out.dotW >= 6, out);
    check(name + ": no console errors", errors.length === 0, errors);
    if (w < 400) check(name + ": most of the line is readable", out.shownRatio > 0.75, out);
  }
}

// ---- the Stats clock ----
// "Watching for" counts up on its own, so it has to move on its own. It was
// rounded to the nearest minute and drawn once, which meant it read "1 minute"
// for the first ninety seconds of every session and then never changed again
// until something else happened to redraw the view.
console.log("\nstats clock");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const realSet = window.setInterval;
    const realClear = window.clearInterval;
    const live = new Set();
    window.setInterval = function (...a) { const id = realSet.apply(window, a); live.add(id); return id; };
    window.clearInterval = function (id) { live.delete(id); return realClear.call(window, id); };
    const teardown = window.__setup(
      { events: { on: () => () => {} },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { liveLog: true, toast: false },
    );
    const tab = (name) =>
      [...document.querySelectorAll('#__lvRetryLog [role="tab"], #__lvRetryLog button')]
        .find((b) => (b.textContent || "").trim() === name);
    const body = () => {
      const el = document.getElementById("__lvRetryLogBody");
      return el ? el.textContent || "" : "";
    };
    const watched = () => {
      const m = /Watching for\s*((?:\d+h )?(?:\d+m )?\d+s)/.exec(body());
      return m ? m[1] : null;
    };
    const stats = tab("Stats");
    if (!stats) return { err: "no Stats tab" };
    stats.click();
    await new Promise((r) => setTimeout(r, 100));
    const first = watched();
    const onStats = live.size;
    await new Promise((r) => setTimeout(r, 1300));
    const later = watched();
    // Switching away has to take its clock with it, or every tab visited in a
    // session leaves one running against elements that are gone. All of them
    // share one interval, so a leak does not show up as a second interval; what
    // it would show up as is the count creeping past what was already running.
    // Counted against onStats rather than against one, since the extension owns
    // other timers of its own and this is asking about the view's. Switched back
    // and forth enough times that a per-view interval could not hide.
    let peak = live.size;
    for (let i = 0; i < 5; i++) {
      const log = tab("Log");
      log && log.click();
      await new Promise((r) => setTimeout(r, 60));
      peak = Math.max(peak, live.size);
      const back = tab("Stats");
      back && back.click();
      await new Promise((r) => setTimeout(r, 60));
      peak = Math.max(peak, live.size);
    }
    const onLog = live.size;
    // Back on Log for the teardown, so the count that follows is not the Stats
    // view's alone.
    const done = tab("Log");
    done && done.click();
    await new Promise((r) => setTimeout(r, 60));
    teardown();
    await new Promise((r) => setTimeout(r, 100));
    const afterTeardown = live.size;
    window.setInterval = realSet;
    window.clearInterval = realClear;
    const secs = (s) => {
      const m = /(?:(\d+)h )?(?:(\d+)m )?(\d+)s/.exec(s || "");
      return m ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3]) : null;
    };
    return { first, later, onStats, onLog, peak, afterTeardown, firstN: secs(first), laterN: secs(later) };
  });
  await page.close();
  check("Stats says how long it has been watching", out.firstN !== null, out);
  check("in seconds, not rounded to a minute", out.firstN < 60, out);
  check("and the number climbs on its own", out.laterN !== null && out.laterN > out.firstN, out);
  check("something is ticking while Stats is up", out.onStats >= 1, out);
  check("switching tabs never stacks up another clock", out.peak === out.onStats, out);
  check("and nothing is ticking after teardown", out.afterTeardown === 0, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- the clock stops when nothing is watching it ----
// A repaint loop is cheap until it is left running in every tab someone has
// open. It has to start when something needs it and stop by itself.
console.log("\nthe clock stops");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    // Counts the intervals the extension holds, by watching what it asks for.
    const realSet = window.setInterval;
    const realClear = window.clearInterval;
    const live = new Set();
    window.setInterval = function (...a) { const id = realSet.apply(window, a); live.add(id); return id; };
    window.clearInterval = function (id) { live.delete(id); return realClear.call(window, id); };
    const teardown = window.__setup(
      { events: { on: () => () => {} },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { liveLog: true, toast: false },
    );
    await new Promise((r) => setTimeout(r, 120));
    const whileOpen = live.size;
    const hadPanel = !!document.getElementById("__lvRetryStatus");
    teardown();
    await new Promise((r) => setTimeout(r, 120));
    const afterTeardown = live.size;
    window.setInterval = realSet;
    window.clearInterval = realClear;
    return { whileOpen, afterTeardown, hadPanel };
  });
  await page.close();
  check("the panel is up with its status line", out.hadPanel === true, out);
  check("something is ticking while it is", out.whileOpen >= 1, out);
  check("and nothing is ticking after teardown", out.afterTeardown === 0, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- browser-drawn controls follow the theme ----
// An unchecked checkbox is painted by the browser, which picks its colors from
// the page's color scheme rather than from the theme. Left unset it assumes
// light, and a white block landed on the dark panel. Same fault as the search
// field's clear button.
console.log("\ncolor scheme");
{
  const read = async (css, want) => {
    const { out, errors } = await inPanel(browser, { css }, async (page) =>
      page.evaluate(() => {
        const panel = document.querySelector("#modal > div");
        const box = document.querySelector('input[type=checkbox]');
        return {
          scheme: panel ? getComputedStyle(panel).colorScheme : "(no panel)",
          boxScheme: box ? getComputedStyle(box).colorScheme : "(no checkbox)",
        };
      }),
    );
    check(`${want} theme is declared ${want}`, out.scheme === want, out);
    check(`${want}: checkboxes inherit it`, out.boxScheme === want, out);
    check(`${want}: no console errors`, errors.length === 0, errors);
  };
  await read("", "dark");
  await read("#modal{background:#ffffff} body{background:#fff}", "light");
}

// ---- a number setting has to say what its number means ----
// Read from the setting's own key rather than guessed from its wording, so a
// multiplier like "how much longer each wait gets" is not mistaken for a
// duration. A bare 1200 on screen means nothing without its unit.
console.log("\nunits");
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(() => {
      const bad = [];
      let durations = 0;
      for (const r of document.querySelectorAll("[data-ar-row]")) {
        const key = r.getAttribute("data-ar-row") || "";
        if (!/Ms$|Minutes$/.test(key)) continue;
        durations++;
        const label = (r.textContent || "").replace(/\s+/g, " ").trim();
        if (!/\(milliseconds\)|\(minutes\)|\(seconds\)/.test(label)) bad.push(key);
      }
      return { bad, durations };
    }),
  );
  check("every duration setting names its unit in the label", out.bad.length === 0, out.bad);
  check("and there were durations to check", out.durations >= 5, out.durations);
  check("no console errors", errors.length === 0, errors);
}

// ---- everything that floats over something else has to be solid ----
// A surface painted with --lumiverse-bg-elevated alone is 90% opaque, so the
// content behind it stays legible through it. That has now bitten the hint
// popover, the retry pop-up, the live log and the full-size editor. This checks
// every floating surface at once rather than one at a time.
console.log("\nfloating surfaces");
{
  // Run on light as well as dark. Every fallback color in the source is a dark
  // one, so a surface that reached for a variable the host does not set would
  // show up here as a dark box on a light panel.
  // wantsDark says what the theme itself asked for, which is not the same as
  // what the page behind it looks like. On a light page whose variables are all
  // still dark, a dark surface is the theme being followed, not a fallback
  // leaking, so that theme is checked for being solid and readable and not for
  // being light.
  for (const [themeName, themeCss, wantsDark] of [
    ["dark", "", true],
    ["light", LIGHT, false],
    ["dark variables on a light page", LIGHT_PAGE, true],
  ]) {
  const { out, errors } = await inPanel(browser, { css: themeCss }, async (page) =>
    page.evaluate(async () => {
      const opaque = (el) => {
        if (!el) return null;
        const bg = getComputedStyle(el).backgroundColor;
        const m = bg.match(/rgba?\(([^)]+)\)/);
        if (!m) return { bg, ok: false };
        const parts = m[1].split(",").map((x) => x.trim());
        const a = parts.length > 3 ? Number(parts[3]) : 1;
        return { bg, ok: a === 1 };
      };
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const found = {};

      // the hint popover
      document.querySelector("button[data-ar-hint]").dispatchEvent(new MouseEvent("mouseenter"));
      await frame();
      found.hint = opaque(document.querySelector('[role="tooltip"]'));
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

      // the full-size editor
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const ex = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Expand");
      if (ex) ex.click();
      await frame();
      const box = [...document.querySelectorAll("body > div")]
        .filter((d) => d.id !== "modal")
        .map((d) => d.querySelector("textarea") && d.querySelector("textarea").parentElement)
        .find(Boolean);
      found.editor = opaque(box);
      const cancel = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Cancel");
      if (cancel) cancel.click();
      await frame();

      // the live log and the retry pop-up, reached through the module's own
      // entry points rather than by rebuilding them here
      found.log = opaque(document.getElementById("__lvRetryLog"));
      found.toast = opaque(document.getElementById("__lvRetryToast"));
      return found;
    }),
  );
  check(themeName + ": the hint popover is solid", out.hint && out.hint.ok, out.hint);
  check(themeName + ": the full-size editor is solid", out.editor && out.editor.ok, out.editor);
  // A dark fallback leaking onto a light panel would show up as a dark surface.
  const surfaceIsDark = (bg) => {
    const m = bg && bg.match(/rgba?\(([^)]+)\)/);
    if (!m) return false;
    const [r, g, b2] = m[1].split(",").map(Number);
    return (r + g + b2) / 3 < 90;
  };
  check(themeName + ": the surfaces follow the theme rather than a fallback",
    surfaceIsDark(out.hint && out.hint.bg) === wantsDark, {
      hint: out.hint && out.hint.bg, editor: out.editor && out.editor.bg });
  check(themeName + ": no console errors", errors.length === 0, errors);
  }

  // The live log and the retry pop-up only exist once something has happened,
  // so these are driven rather than opened by hand.
  const page = await browser.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const live = await page.evaluate(async () => {
    const handlers = {};
    window.__setup(
      {
        events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
      },
      { liveLog: true, toast: true, retryDelayMs: 400, backoffFactor: 1, jitter: false, maxRetries: 2,
        stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
    );
    // An empty reply schedules a retry, and the pop-up counts it down.
    handlers.GENERATION_STARTED({ chatId: "c", generationId: "g" });
    handlers.GENERATION_ENDED({ chatId: "c", content: "" });
    await new Promise((r) => setTimeout(r, 80));
    const opaque = (el) => {
      if (!el) return null;
      const bg = getComputedStyle(el).backgroundColor;
      const m = bg.match(/rgba?\(([^)]+)\)/);
      if (!m) return { bg, ok: false };
      const parts = m[1].split(",").map((x) => x.trim());
      return { bg, ok: (parts.length > 3 ? Number(parts[3]) : 1) === 1 };
    };
    // The log is the fixed panel bottom-right that is not the pop-up.
    const logEl = [...document.querySelectorAll("body > div")].find(
      (d) => d.id !== "modal" && getComputedStyle(d).position === "fixed" && d.id !== "__lvRetryToast",
    );
    return { toast: opaque(document.getElementById("__lvRetryToast")), log: opaque(logEl) };
  });
  await page.close();
  check("the retry pop-up is solid", live.toast && live.toast.ok, live.toast);
  check("the live log is solid", live.log && live.log.ok, live.log);
  check("no console errors on those", errs.length === 0, errs);
}

// ---- a control with nothing to act on is not offered ----
// With no presets saved, Load, Update selected, Delete and Rename selected had
// nothing to work on, Load styled as the primary action. They all guarded on
// click and answered with a message, which is the wrong end to fix it at.
console.log("\npreset controls");
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async () => {
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const by = (t) => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === t);
      // The preset dropdown sits in the same row as its Load button. Taken
      // that way rather than as the first select on the page, which is only
      // the preset one for as long as no section above it holds a dropdown.
      const sel = by("Load it again").parentElement.querySelector("select");
      const names = ["Load it again", "Update selected", "Delete", "Rename selected"];
      const state = () => names.map((n) => { const b = by(n); return { n, off: !!(b && b.disabled) }; });

      const empty = { picked: sel ? sel.value : null, buttons: state(), options: sel ? sel.options.length : 0 };

      // Save one, which selects it, and everything should come alive.
      document.querySelector('input[placeholder="A name for this preset"]').value = "trial";
      by("Save as new").click();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const saved = { picked: sel.value, buttons: state(), options: sel.options.length };

      // Back to the placeholder, and they should go quiet again.
      sel.value = "";
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const cleared = { picked: sel.value, buttons: state() };

      // Typing a name is the action, so Save as new stays live throughout.
      const saveAlways = !by("Save as new").disabled;
      // If this ever reports blocked, these checks are running on about:blank
      // again and nothing that persists is really being exercised.
      let storage = "works";
      try { localStorage.setItem("__lvProbe", "1"); localStorage.removeItem("__lvProbe"); }
      catch (e) { storage = "BLOCKED: " + e.name; }
      return { empty, saved, cleared, saveAlways, storage };
    }),
  );
  check("with nothing saved, all four are off",
    out.empty.buttons.every((b) => b.off), out.empty);
  check("saving one turns them on",
    out.saved.picked === "trial" && out.saved.buttons.every((b) => !b.off), out.saved);
  check("deselecting turns them off again",
    out.cleared.buttons.every((b) => b.off), out.cleared);
  check("Save as new is never disabled", out.saveAlways);
  check("and these checks have real storage to work with", out.storage === "works", out.storage);
  check("no console errors", errors.length === 0, errors);
}

// ---- what a preset is allowed to touch ----
// The docs promise that loading a preset cannot switch swapping on for you, or
// take away the confirmation step, or move buttons around in your Extras menu.
// This drives a real save and a real load to prove it, which was not possible
// until these checks had working storage.
// The note preset bar saves into its own store and holds only its own keys.
console.log("\none preset bar, holding only its own keys");
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const bar = (kind) => document.querySelector('[data-ar-presets="' + kind + '"]');
      const press = (b, label) =>
        [...b.querySelectorAll("button")].find((x) => x.textContent.trim() === label).click();
      const notes = document.querySelector('[data-ar-row="refusalExtraPhrases"] textarea');
      if (notes) {
        notes.value = "try again";
        notes.dispatchEvent(new Event("change", { bubbles: true }));
      }
      // A preset saves what has been saved, not what is typed, so the panel's
      // own Save goes first. It is not inside the bar.
      [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Save").click();
      await frame();
      const b = bar("notes");
      b.querySelector('input[placeholder="A name for this preset"]').value = "noteset";
      press(b, "Save as new");
      await frame();
      const store = JSON.parse(localStorage.getItem("lv-auto-retry:presets:v1"));
      return {
        barExists: !!b,
        noteNames: (store.notes || []).map((p) => p.name),
        noteKeys: Object.keys(((store.notes || [])[0] || {}).values || {}).sort(),
        // The bar saves the settings above it and reads as part of them; the
        // tester is a place to try them and belongs after the lot.
        notesBeforeTester: (() => {
          const tester = document.querySelector('textarea[placeholder="Paste a reply here"]');
          if (!tester || !b) return null;
          return !!(b.compareDocumentPosition(tester) & Node.DOCUMENT_POSITION_FOLLOWING);
        })(),
      };
    }),
  );
  check("the note preset bar is on the panel", out.barExists, out);
  check("it saves into its own store", out.noteNames.join() === "noteset", out);
  check("a note preset carries the notes and where they go, and nothing else",
    out.noteKeys.join() === "refusalNotePlacement,refusalNotes", out.noteKeys);
  check("the preset bar is above the tester, not below it",
    out.notesBeforeTester === true, out.notesBeforeTester);
  check("no console errors", errors.length === 0, errors);
}

// ---- walking out to the home screen ----
// Nothing announces that reliably. CHAT_SWITCHED carries a null id for it, but
// a build that emits only CHAT_CHANGED says nothing, and the backend answers
// with the account's most recent chat, which on the home screen is the chat
// just left. So the per-chat row went on naming that chat and offering to
// switch Auto Retry off in it, until the user walked back in or reloaded.
// The address bar is what tells them apart, and this drives a real one.
console.log("\nleaving a chat for the home screen");
{
  const CHAT = "b7c41e02-9a3d-4f18-8e55-0d216ac9f730";
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async (chat) => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const row = () => document.querySelector("[data-ar-chat-switch]");
      const state = () => {
        const r = row();
        return {
          button: r.querySelector("button").textContent.trim(),
          off: r.querySelector("button").disabled,
          note: r.querySelector("div + div").textContent.trim().slice(0, 40),
        };
      };
      // In a chat, with the address naming it the way a Lumiverse chat URL does.
      history.pushState({}, "", "/chat/" + chat);
      window.__handlers.CHARACTER_MESSAGE_RENDERED({ chatId: chat, messageId: "m1" });
      await frame();
      const inChat = state();
      // Out to the home screen, with nothing said about it.
      history.pushState({}, "", "/");
      await wait(1200);
      const atHome = state();
      // And back into the chat, which has to bring the state back.
      history.pushState({}, "", "/chat/" + chat);
      window.__handlers.CHARACTER_MESSAGE_RENDERED({ chatId: chat, messageId: "m2" });
      await frame();
      const backIn = state();
      return { inChat, atHome, backIn };
    }, CHAT),
  );
  check("in a chat the switch is live", out.inChat.off === false, out.inChat);
  check("on the home screen it is not", out.atHome.off === true, out.atHome);
  check("and it says no chat is open rather than waiting to find out",
    /^No chat is open/.test(out.atHome.note), out.atHome.note);
  check("walking back in makes it live again", out.backIn.off === false, out.backIn);
  check("no console errors", errors.length === 0, errors);
}

// The live line reads the same held id, so a chat switched off kept the panel
// saying "Off in this chat" on the home screen, where there is no this chat.
console.log("\nthe live line after walking out");
{
  const CHAT = "4f8a1d63-77be-4c20-9351-ea0b5d94c187";
  const { out, errors } = await inPanel(
    browser,
    { settings: { liveLog: true, panelHome: "float", toast: false } },
    async (page) =>
      page.evaluate(async (chat) => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const read = () =>
          (document.getElementById("__lvRetryStatus") || {}).textContent?.trim() || "";
        history.pushState({}, "", "/chat/" + chat);
        window.__handlers.CHARACTER_MESSAGE_RENDERED({ chatId: chat, messageId: "m1" });
        await wait(400);
        // Switched off for this chat alone, from the panel's own row.
        document.querySelector("[data-ar-chat-switch] button").click();
        await wait(400);
        const inChat = read();
        history.pushState({}, "", "/");
        await wait(1400);
        return { inChat: inChat, atHome: read() };
      }, CHAT),
  );
  check("in the chat the line says it is off there",
    /off in this chat/i.test(out.inChat), out.inChat);
  check("on the home screen it does not", !/off in this chat/i.test(out.atHome), out.atHome);
  check("no console errors", errors.length === 0, errors);
}

// ---- an address that never names the chat ----
// The whole check above rests on the id turning up in the address. A build
// whose addresses do not carry it must be left exactly as it was, rather than
// having its chat thrown away every time anything else moves.
console.log("\nan address that never names the chat");
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const row = () => document.querySelector("[data-ar-chat-switch]");
      const live = () => !row().querySelector("button").disabled;
      history.pushState({}, "", "/app");
      window.__handlers.CHARACTER_MESSAGE_RENDERED({ chatId: "c-9931", messageId: "m1" });
      await frame();
      const before = live();
      history.pushState({}, "", "/app/settings");
      await wait(1200);
      return { before: before, after: live() };
    }),
  );
  check("the chat is still known", out.before === true, out);
  check("and moving around does not throw it away", out.after === true, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- a preset bar with nothing to save ----
// The note boxes are hidden while the switch that sends notes is off. The bar
// that saves those boxes was not, so it sat under a heading with nothing to act
// on, and loading a set there would have written wording nobody could see. Both
// headings are checked here too: two bars that look the same need names that
// say which settings each one carries.
console.log("\nthe note preset bar follows the notes switch");
{
  const { out, errors } = await inPanel(browser, { settings: { retryOnRefusal: true } }, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const root = document.getElementById("modal");
      // The block is the bar's parent: hairline, heading, description and bar.
      const block = (kind) => {
        const bar = root.querySelector('[data-ar-presets="' + kind + '"]');
        return bar && bar.parentElement;
      };
      const shown = (el) => !!el && el.style.display !== "none";
      const headingOf = (kind) => {
        const b = block(kind);
        if (!b) return null;
        // hairline first, heading second.
        return b.children[1] ? b.children[1].textContent.trim() : null;
      };
      const off = shown(block("notes"));
      let flipped = false;
      for (const box of root.querySelectorAll("input[type=checkbox]")) {
        const row = box.closest("[data-ar-row]");
        if (row && /Send a note with a refusal retry/.test(row.textContent)) {
          box.click();
          flipped = true;
          break;
        }
      }
      await frame();
      return {
        off: off,
        on: shown(block("notes")),
        flipped: flipped,
        noteHeading: headingOf("notes"),
      };
    }),
  );
  check("the switch was found and flipped", out.flipped, out);
  check("with notes off the bar is not on screen", out.off === false, out.off);
  check("turning notes on brings it back", out.on === true, out.on);
  check("the note bar says what it saves", out.noteHeading === "Note presets", out.noteHeading);
  check("no console errors", errors.length === 0, errors);
}

// Presets are stored as one object holding every kind, and every place that
// reads or writes them goes through the whole object.
console.log("\npicking a preset loads it, so a save cannot land on the wrong one");
{
  // The bug: picking only grayed the buttons in and out and left the settings
  // alone, so the panel held one preset's settings while the picker named
  // another. Update selected then wrote what was set over the preset just
  // picked, and the preset it overwrote was gone with no way back.
  const { out, errors } = await inPanel(
    browser,
    { settings: { retryOnRefusal: true, refusalNote: true } },
    async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      await new Promise((r) => setTimeout(r, 260));
      await frame();

      const bar = document.querySelector('[data-ar-presets="notes"]');
      const press = (label) =>
        [...bar.querySelectorAll("button")].find((x) => x.textContent.trim() === label).click();
      const select = bar.querySelector("select");
      const startedHidden = (() => {
        const b = [...bar.querySelectorAll("button")].find(
          (x) => x.textContent.trim() === "Put it back",
        );
        return !b || b.offsetParent === null || getComputedStyle(b).display === "none";
      })();
      // refusalNotes, because that is what this kind of preset actually holds.
      // A field outside the kind is not saved and not restored, so a check
      // written against one proves nothing either way.
      const phrases = () => document.querySelector('[data-ar-row="refusalNotes"] textarea');
      const setPhrases = async (text) => {
        const t = phrases();
        t.value = text;
        t.dispatchEvent(new Event("input", { bubbles: true }));
        t.dispatchEvent(new Event("change", { bubbles: true }));
        // A preset saves what has been saved, not what is typed, so the
        // panel's own Save goes first. It is not inside the bar.
        [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Save").click();
        await frame();
      };
      const saveAs = async (name) => {
        bar.querySelector('input[placeholder="A name for this preset"]').value = name;
        press("Save as new");
        await frame();
      };
      const pick = async (name) => {
        select.value = name;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        await frame();
      };
      // Forced with the button, so the same check run against a build where
      // picking does not load still gets each preset's real contents on screen.
      const forceLoad = async (name) => {
        await pick(name);
        press("Load it again");
        await frame();
      };

      await setPhrases("ALPHA");
      await saveAs("Alpha");
      await setPhrases("BETA");
      await saveAs("Beta");

      await forceLoad("Alpha");
      const onAlpha = phrases().value;

      // The move that used to destroy a preset: Alpha's settings on screen,
      // pick Beta, save.
      await pick("Beta");
      const afterPick = phrases().value;
      press("Update selected");
      await frame();
      // Beta was just loaded, so updating it changes nothing, and says so.
      const updateSaid = bar.textContent;
      await forceLoad("Alpha");
      await forceLoad("Beta");
      const betaNow = phrases().value;

      // Put it back, for a pick made only to see what was in there.
      await setPhrases("UNSAVED");
      await pick("Alpha");
      const onPick = phrases().value;
      const seen = (el) =>
        !!el && el.offsetParent !== null && getComputedStyle(el).display !== "none";
      const undo = [...bar.querySelectorAll("button")].find(
        (x) => x.textContent.trim() === "Put it back",
      );
      const undoOffered = seen(undo);
      if (undoOffered) {
        undo.click();
        await frame();
      }
      const res = {
        onAlpha,
        afterPick,
        betaNow,
        onPick,
        undoOffered,
        restored: phrases().value,
        pickAfterUndo: select.value,
        undoGoneAfter: (() => {
          const b = [...bar.querySelectorAll("button")].find(
            (x) => x.textContent.trim() === "Put it back",
          );
          return !seen(b);
        })(),
        // Before any pick has loaded anything there is nothing to put back, so
        // the button must not be sitting there offering to do it.
        undoHiddenAtRest: startedHidden,
      };
      // Loading the preset already on screen again, then putting it back,
      // changes nothing either, and says so.
      await forceLoad("Alpha");
      const again = [...bar.querySelectorAll("button")].find(
        (x) => x.textContent.trim() === "Put it back",
      );
      if (seen(again)) {
        again.click();
        await frame();
      }
      const putBackSaid = bar.textContent;

      // A rename keeps what the preset holds. With nothing changed it just
      // says so. With changes on the panel, it says they are not in it.
      const renameTo = async (name) => {
        bar.querySelector('input[placeholder="A name for this preset"]').value = name;
        press("Rename selected");
        await frame();
        return bar.textContent;
      };
      await forceLoad("Alpha");
      const renamedClean = await renameTo("Gamma");
      await setPhrases("CHANGED");
      const renamedChanged = await renameTo("Delta");
      await forceLoad("Delta");
      const deltaHolds = phrases().value;
      return { ...res, updateSaid, putBackSaid, renamedClean, renamedChanged, deltaHolds };
    }),
  );

  check("a rename with nothing changed just says it was renamed", /Renamed Alpha to Gamma\./.test(out.renamedClean) && !/Only the name changed/.test(out.renamedClean), out.renamedClean);
  check("a rename with changes on the panel says they are not saved in it", /Only the name changed, so your changes are not saved in it yet/.test(out.renamedChanged), out.renamedChanged);
  check("and the renamed preset still holds what it held", out.deltaHolds === "ALPHA", out.deltaHolds);
  check("picking one loads its settings", out.onAlpha === "ALPHA", out);
  check("picking the other one loads that one instead", out.afterPick === "BETA", out);
  check(
    "and updating it writes its own settings back, not the ones it replaced",
    out.betaNow === "BETA",
    out,
  );
  check("a pick over unsaved work loads the preset", out.onPick === "ALPHA", out);
  check("and offers to put it back", out.undoOffered, out);
  check("which brings the unsaved work back", out.restored === "UNSAVED", out);
  check("and takes the picker back with it", out.pickAfterUndo === "Beta", out);
  check("with nothing left to put back", out.undoGoneAfter, out);
  check("and it was not sitting there before any pick", out.undoHiddenAtRest, out);
  check("updating with nothing changed says it already holds these settings",
    /Beta already holds these settings/.test(out.updateSaid), out.updateSaid);
  check("putting back a load that changed nothing says so",
    /already what was here before/.test(out.putBackSaid), out.putBackSaid);
  for (const e of errors) check("no console errors", false, e);
  if (!errors.length) check("no console errors", true);
}

console.log("\nnote presets from the account and the reset");
{
  const errors = [];
  const fresh = async (fn, arg) => {
    const c = await browser.newContext();
    const page = await c.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (r) => r.fulfill({ contentType: "text/html",
      body: '<!doctype html><meta charset=utf-8><div id=modal style="height:900px;overflow:auto"></div>' }));
    await page.goto("http://lumiverse.test/");
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(fn, arg);
    await page.close();
    await c.close();
    return out;
  };

  // The account's note presets arrive in this browser, and a slot this
  // extension no longer has is not kept.
  const sync = await fresh(async (account) => {
    const KEY = "lv-auto-retry:presets:v1";
    localStorage.setItem(KEY, JSON.stringify({ swap: [{ name: "old", values: {} }], notes: [] }));
    const listeners = [];
    window.__setup({
      events: { on: () => () => {} },
      sendToBackend: (m) => {
        if (m && m.type === "load_presets")
          setTimeout(() => listeners.forEach((f) =>
            f({ type: "loaded_presets", requestId: m.requestId, presets: account })), 0);
      },
      onBackendMessage: (cb) => { listeners.push(cb); return () => {}; },
      ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
    }, { toast: false });
    await new Promise((r) => setTimeout(r, 250));
    const s = JSON.parse(localStorage.getItem(KEY));
    return { keys: Object.keys(s).sort(), notes: (s.notes || []).map((p) => p.name) };
  }, { notes: [{ name: "accountnote", values: {} }] });
  check("the account's note presets arrive", sync.notes.join() === "accountnote", sync);
  check("and the store holds only note presets", sync.keys.join() === "notes", sync);

  // The chats switched off, and the notices already read, follow the account.
  // One browser that has them and an account that has nothing sends them up.
  // A second browser with nothing of its own takes them from the account, and
  // tells the backend which chats to leave alone. Nothing goes up before the
  // account answers, so a new browser cannot put its empty copy over it.
  const two = async (local, account, delay) => fresh(async ({ local, account, delay }) => {
    for (const k of Object.keys(local)) localStorage.setItem(k, local[k]);
    const listeners = [];
    const sent = [];
    window.__setup({
      events: { on: () => () => {} },
      sendToBackend: (m) => {
        sent.push({ m, at: Date.now() });
        if (m && m.type === "load_state")
          setTimeout(() => listeners.forEach((f) =>
            f({ type: "loaded_state", requestId: m.requestId, state: account })), delay);
      },
      onBackendMessage: (cb) => { listeners.push(cb); return () => {}; },
      ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
    }, { toast: false });
    await new Promise((r) => setTimeout(r, delay + 250));
    const saves = sent.filter((x) => x.m && x.m.type === "save_state").map((x) => x.m.state);
    const told = sent.filter((x) => x.m && x.m.type === "set_chats_off").map((x) => x.m.chats);
    return {
      saves,
      told: told[told.length - 1] || [],
      local: JSON.parse(localStorage.getItem("lv-auto-retry:chats-off:v1") || "[]"),
      moved: localStorage.getItem("lv-auto-retry:moved-seen:v1") || "",
    };
  }, { local, account, delay });
  const first = await two(
    { "lv-auto-retry:chats-off:v1": JSON.stringify(["chat-quiet", "chat-test"]), "lv-auto-retry:moved-seen:v1": "mark1" },
    null, 50,
  );
  const up = first.saves[first.saves.length - 1];
  check("a browser's chats switched off go up to an account that has none",
    !!up && up.chatsOff.join() === "chat-quiet,chat-test" && up.movedSeen === "mark1", first);
  const second = await two({}, up || null, 50);
  check("a second browser takes the chats switched off from the account",
    second.local.join() === "chat-quiet,chat-test", second);
  check("and tells the backend to leave them alone", second.told.join() === "chat-quiet,chat-test", second);
  check("and takes the notices already read", second.moved === "mark1", second);
  check("and sends nothing back up when it has nothing the account lacks", second.saves.length === 0, second);
  // This browser holds another list, as one shared by two accounts can. The
  // account's list replaces it, and this browser's is never sent up over it.
  const late = await two(
    { "lv-auto-retry:chats-off:v1": JSON.stringify(["chat-other-account"]) },
    { chatsOff: ["chat-quiet"], builtInSeen: "", movedSeen: "" }, 600,
  );
  check("the account's list replaces this browser's", late.local.join() === "chat-quiet" && late.told.join() === "chat-quiet", late);
  check("and this browser's is never sent up over it", late.saves.length === 0, late);

  // A default that moved is only news to somebody who was on it before the
  // move. These rows are made up for the check, with old values no default
  // has ever had, and go in after the rows the table already holds.
  const ROW = { key: "stuckTimeoutMs", was: 150000, label: "Give up waiting for it to start", why: "A made-up reason for this check." };
  const LATER = { key: "retryDelayMs", was: 7000, label: "Wait before retrying", why: "Another made-up reason for this check." };
  const movedPage = (local, settings, rows) => fresh(async ({ local, settings, rows }) => {
    for (const k of Object.keys(local)) localStorage.setItem(k, local[k]);
    window.__moved.push(...rows);
    const listeners = [];
    const sent = [];
    const acts = {};
    window.__setup({
      events: { on: () => () => {} },
      sendToBackend: (m) => {
        sent.push(m);
        if (m && m.type === "load_settings")
          setTimeout(() => listeners.forEach((f) => f({ type: "loaded_settings", requestId: m.requestId, settings })), 20);
        if (m && m.type === "load_state")
          setTimeout(() => listeners.forEach((f) => f({ type: "loaded_state", requestId: m.requestId, state: null })), 20);
      },
      onBackendMessage: (cb) => { listeners.push(cb); return () => {}; },
      ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; acts[o.id] = a; return a; } },
    }, { toast: false, liveLog: false });
    await new Promise((r) => setTimeout(r, 200));
    acts["auto-retry-settings"].cb();
    await new Promise((r) => setTimeout(r, 100));
    const n = document.querySelector('[data-ar-moveddefault="1"]');
    const states = sent.filter((m) => m.type === "save_state").map((m) => m.state);
    return {
      line: n ? n.textContent : "",
      mark: localStorage.getItem("lv-auto-retry:moved-seen:v1") || "",
      up: states.length ? states[states.length - 1].movedSeen : null,
    };
  }, { local, settings, rows });
  const STORE = "lv-auto-retry:settings:v1";

  const told = await movedPage({ [STORE]: JSON.stringify({ stuckTimeoutMs: 150000 }) }, null, [ROW]);
  check("somebody on the old default is told", told.line.indexOf(ROW.label) >= 0, told);
  // A new install: nothing in this browser and nothing on the account.
  const firstRun = await movedPage({}, {}, [ROW]);
  check("a new install is marked as told", firstRun.mark !== "" && firstRun.line === "", firstRun);
  check("and the mark goes to the account", firstRun.up === firstRun.mark, firstRun);
  // The same browser later, after the reader picked the old value themselves.
  const picked = await movedPage({ [STORE]: JSON.stringify({ stuckTimeoutMs: 150000 }), "lv-auto-retry:moved-seen:v1": firstRun.mark }, null, [ROW]);
  check("a new install that picks the old value is not told it was on it", picked.line === "", picked);
  // An account from before the move, opened in a new browser.
  const older = await movedPage({}, { stuckTimeoutMs: 150000 }, [ROW]);
  check("an older account opened in a new browser is told", older.line.indexOf(ROW.label) >= 0, older);
  // Each row is answered on its own.
  const later = await movedPage(
    { [STORE]: JSON.stringify({ stuckTimeoutMs: 150000, retryDelayMs: 7000 }), "lv-auto-retry:moved-seen:v1": "stuckTimeoutMs:150000" },
    null, [ROW, LATER]);
  check("a row added later is told", later.line.indexOf(LATER.label) >= 0, later);
  check("and the row already answered is not", later.line.indexOf(ROW.label) < 0, later);

  // The real rows for the selector lists, which moved after 5.24.0. A list
  // saved with different spacing around its commas is still the old list.
  const OLD_SWIPE =
    '[aria-label="Next swipe"],[data-action="swipe-right"], [data-testid="swipe-right"], ' +
    'button[aria-label*="next swipe" i], button[aria-label*="swipe right" i], ' +
    'button[aria-label*="reroll" i],  button[title*="swipe" i]';
  const onOld = await movedPage(
    { [STORE]: JSON.stringify({ swipeNextSelector: OLD_SWIPE, inputSelector: 'textarea[name="chat-message"]' }) }, null, []);
  check("the old swipe and input box lists are told about, by name",
    onOld.line.indexOf("Your next / swipe button") >= 0 && onOld.line.indexOf("Your input box") >= 0, onOld);
  check("and a list nobody saved is not", onOld.line.indexOf("Your stop button") < 0, onOld);
  const taken = await fresh(async ({ STORE, OLD_SWIPE }) => {
    localStorage.setItem(STORE, JSON.stringify({ swipeNextSelector: OLD_SWIPE }));
    const acts = {};
    window.__setup({
      events: { on: () => () => {} }, sendToBackend: () => {}, onBackendMessage: () => () => {},
      ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; acts[o.id] = a; return a; } },
    }, { toast: false, liveLog: false });
    await new Promise((r) => setTimeout(r, 200));
    acts["auto-retry-settings"].cb();
    await new Promise((r) => setTimeout(r, 100));
    document.querySelector('[data-ar-moveddefault="take"]').click();
    await new Promise((r) => setTimeout(r, 100));
    return JSON.parse(localStorage.getItem(STORE)).swipeNextSelector;
  }, { STORE, OLD_SWIPE });
  check("Take it puts in the list that finds the swipe box",
    /^\[data-component="SwipeControls"\] button:last-of-type/.test(taken) && taken.indexOf("swipe-right") < 0, taken);

  // The rows for the defaults that moved in 5.28.0: three tries, and the
  // three thinking-only checks off. A switch saved on its old value of true
  // is told about, and one saved off is not.
  const onOldThinking = await movedPage(
    { [STORE]: JSON.stringify({ maxRetries: 4, retryOnSpamThinking: true, retryOnGarbledThinking: false, retryOnLoopThinking: true }) }, null, []);
  check("somebody on 4 tries and the thinking checks on is told, by name",
    onOldThinking.line.indexOf("Most tries per message") >= 0 &&
      onOldThinking.line.indexOf("Its thinking was one character over and over") >= 0 &&
      onOldThinking.line.indexOf("Its thinking got stuck repeating") >= 0, onOldThinking);
  check("and a thinking check already off is not", onOldThinking.line.indexOf("Its thinking was garbled") < 0, onOldThinking);
  const tookThinking = await fresh(async ({ STORE }) => {
    localStorage.setItem(STORE, JSON.stringify({ maxRetries: 4, retryOnLoopThinking: true }));
    const acts = {};
    window.__setup({
      events: { on: () => () => {} }, sendToBackend: () => {}, onBackendMessage: () => () => {},
      ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; acts[o.id] = a; return a; } },
    }, { toast: false, liveLog: false });
    await new Promise((r) => setTimeout(r, 200));
    acts["auto-retry-settings"].cb();
    await new Promise((r) => setTimeout(r, 100));
    const take = document.querySelector('[data-ar-moveddefault="take"]');
    if (!take) return { maxRetries: null, loop: null };
    take.click();
    await new Promise((r) => setTimeout(r, 100));
    const saved = JSON.parse(localStorage.getItem(STORE));
    return { maxRetries: saved.maxRetries, loop: saved.retryOnLoopThinking };
  }, { STORE });
  check("Take it puts in 3 tries and the thinking check off", tookThinking.maxRetries === 3 && tookThinking.loop === false, tookThinking);

  // The reset line names presets, so it has to mean all of them: counted,
  // cleared, and with the notes key left in place for the next read.
  const del = await fresh(async () => {
    const KEY = "lv-auto-retry:presets:v1";
    localStorage.setItem(KEY, JSON.stringify({
      notes: [{ name: "n", values: {} }, { name: "m", values: {} }] }));
    window.__acts = {};
    window.__setup({ events: { on: () => () => {} }, sendToBackend: () => {}, onBackendMessage: () => () => {},
      ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; window.__acts[o.id] = a; return a; } },
    }, { toast: false });
    window.__acts["auto-retry-settings"].cb();
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await frame();
    [...document.querySelectorAll("button")].find((x) => /^Reset/.test(x.textContent.trim())).click();
    await frame();
    const line = document.querySelector('[data-ar-reset="presets"]');
    const shown = line.textContent.replace(/\s+/g, " ").trim();
    line.querySelector("input").checked = true;
    [...document.querySelectorAll("#__lvRetryReset button")]
      .find((x) => /^Reset ticked/.test(x.textContent.trim())).click();
    await frame();
    [...document.querySelectorAll("#__lvRetryReset button")]
      .find((x) => /^Yes/.test(x.textContent.trim())).click();
    await frame();
    const s = JSON.parse(localStorage.getItem(KEY));
    return { shown, keys: Object.keys(s).sort(), notes: (s.notes || []).length };
  });
  check("the count offered covers every preset", /2 saved/.test(del.shown), del.shown);
  check("and deleting clears them", del.notes === 0, del);
  check("leaving the notes key in the store", del.keys.join() === "notes", del.keys);
  check("no console errors", errors.length === 0, errors);
}

console.log("\npreset boundary");
{
  // What a preset owns and what stays yours whatever you load, as a list of
  // what a note preset carries rather than what it leaves out.
  const { out, errors } = await inPanel(browser, { settings: { retryOnRefusal: true, refusalNote: true } }, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const bar = document.querySelector('[data-ar-presets="notes"]');
      const by = (t) => [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === t);
      const inBar = (t) => [...bar.querySelectorAll("button")].find((x) => x.textContent.trim() === t);
      const ctl = (k) => {
        const r = document.querySelector('[data-ar-row="' + k + '"]');
        return r && (r.querySelector("textarea") || r.querySelector("select") || r.querySelector("input"));
      };
      const set = (k, v) => {
        const i = ctl(k);
        if (!i) return;
        if (i.type === "checkbox") { if (i.checked !== v) i.click(); }
        else { i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); }
      };
      const get = (k) => { const i = ctl(k); return i ? (i.type === "checkbox" ? i.checked : i.value) : "(missing)"; };

      // Saved, and saved with wording that could not be mistaken for a default.
      set("refusalNotes", "please try that again");
      by("Save").click(); await frame();
      bar.querySelector('input[placeholder="A name for this preset"]').value = "A";
      inBar("Save as new").click(); await frame();

      // Changed, and the switch that decides whether notes go at all turned off.
      set("refusalNotes", "something else entirely");
      set("refusalNote", false);
      by("Save").click(); await frame();

      const sel = bar.querySelector("select");
      sel.value = "A";
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      inBar("Load it again").click(); await frame();

      return { notes: get("refusalNotes"), sending: get("refusalNote") };
    }),
  );
  check("a preset restores the wording it saved", out.notes === "please try that again", out);
  // The point of the contract: a saved set of wording decides the wording and
  // nothing about whether the feature runs.
  check("loading one cannot start sending notes for you", out.sending === false, out);
  check("no console errors", errors.length === 0, errors);
}

console.log("\nbackup round trip");
{
  const page = await browser.newPage({ acceptDownloads: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);

  // Capture the export without going near the filesystem: the code makes a blob
  // and clicks an anchor, so intercepting the anchor click is enough.
  await page.evaluate(() => {
    window.__exported = null;
    const realClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.download) {
        fetch(this.href).then((r) => r.text()).then((t) => { window.__exported = t; });
        return;
      }
      return realClick.apply(this, arguments);
    };
  });

  const out = await page.evaluate(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const acts = {};
    window.__setup(
      { events: { on: () => () => {} },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; acts[o.id] = a; return a; } } },
      {},
    );
    acts["auto-retry-settings"].cb();
    await frame();
    for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
    await frame();
    const by = (t) => [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === t);

    // Give every setting a value that is not its default, staying inside each
    // field's own limits so nothing is clamped back on the way out.
    const rows = [...document.querySelectorAll("[data-ar-row]")];
    const wanted = {};
    const unreachable = [];
    for (const r of rows) {
      const key = r.getAttribute("data-ar-row");
      if (!key || key === "1") continue;
      // Every control kind, not just the two this started with. Looking only
      // for textarea and input meant the picker rows added later were skipped
      // in silence, and this check passed while covering 48 settings out of 50.
      const el = r.querySelector("textarea") || r.querySelector("input") || r.querySelector("select");
      if (!el) { unreachable.push(key); continue; }
      // A note list holds several controls and exports an array, so it is set
      // and compared on its own terms rather than as one scalar.
      if (r.querySelectorAll("textarea").length && r.querySelectorAll("select").length) {
        const box = r.querySelector("textarea");
        const who = r.querySelector("select");
        box.value = "probe-" + key;
        box.dispatchEvent(new Event("input", { bubbles: true }));
        const other = [...who.options].map((o) => o.value).find((v) => v !== who.value);
        if (other != null) { who.value = other; who.dispatchEvent(new Event("change", { bubbles: true })); }
        wanted[key] = { list: true, text: "probe-" + key, role: who.value };
        continue;
      }
      if (el.tagName === "SELECT") {
        const other = [...el.options].map((o) => o.value).find((v) => v !== el.value);
        if (other != null) { el.value = other; el.dispatchEvent(new Event("change", { bubbles: true })); }
        wanted[key] = el.value;
      }
      else if (el.type === "checkbox") { el.click(); wanted[key] = el.checked; }
      else if (el.type === "number" || el.inputMode === "numeric") {
        const lo = Number(el.min) || 0;
        const hi = el.max === "" || el.max == null ? Number.MAX_SAFE_INTEGER : Number(el.max);
        const cur = Number(el.value) || lo;
        const next = cur + 1 <= hi ? cur + 1 : Math.max(lo, cur - 1);
        el.value = String(next);
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        wanted[key] = String(next);
      } else {
        el.value = "probe-" + key;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        wanted[key] = "probe-" + key;
      }
    }
    by("Save").click();
    await frame();

    // The export category boxes only. querySelectorAll("div") hands back
    // ancestors first, so searching it for a container holding "Export to file"
    // finds the whole panel and every checkbox in it. Walk up from the button
    // instead, and stop at the tightest box that holds the categories.
    const exportBtn = by("Export to file");
    let scope = exportBtn.parentElement;
    while (scope && scope.querySelectorAll("input[type=checkbox]").length < 4) scope = scope.parentElement;
    const boxes = scope ? [...scope.querySelectorAll("input[type=checkbox]")] : [];
    // Anything this scope holds that is also a settings row means we climbed too
    // far and are about to undo the values set above.
    const overreach = scope ? scope.querySelectorAll("[data-ar-row]").length : -1;
    for (const b of boxes) if (!b.checked) b.click();
    exportBtn.click();
    await new Promise((r) => setTimeout(r, 150));
    return { wanted, exported: window.__exported, categories: boxes.length, overreach, unreachable, rows: rows.length };
  });
  await page.close();

  const parsed = (() => { try { return JSON.parse(out.exported); } catch (_) { return null; } })();
  const inFile = new Set();
  if (parsed && parsed.settings) for (const cat of Object.values(parsed.settings)) for (const k of Object.keys(cat)) inFile.add(k);
  const missing = Object.keys(out.wanted).filter((k) => !inFile.has(k));

  check("every settings row could be read, whatever kind of control it holds",
    out.unreachable.length === 0, out.unreachable);
  check("the category boxes were found without catching settings rows", out.overreach === 0, out.overreach);
  check("the export is valid JSON with a version", !!parsed && !!parsed.autoRetry, out.exported && out.exported.slice(0, 60));
  check("every setting in the panel is in the backup", missing.length === 0, missing);
  const matches = (k) => {
    for (const cat of Object.values((parsed && parsed.settings) || {})) {
      if (!(k in cat)) continue;
      const want = out.wanted[k];
      const got = cat[k];
      if (want && want.list) {
        return Array.isArray(got) && got.length >= 1 &&
          got[0].text === want.text && got[0].role === want.role;
      }
      return String(got) === String(want);
    }
    return false;
  };
  check("and the values are the ones on screen",
    !!parsed && Object.keys(out.wanted).every(matches),
    Object.keys(out.wanted).filter((k) => !matches(k)).slice(0, 6));
  check("a note list is backed up with its text and its role, not flattened",
    matches("refusalNotes"),
    (() => { for (const cat of Object.values((parsed && parsed.settings) || {})) if ("refusalNotes" in cat) return cat.refusalNotes; return "(absent)"; })());
  check("no console errors", errors.length === 0, errors);
}

// ---- and a backup has to load back in ----
// Export was covered above. Import is the half that can overwrite a working
// setup with a bad file, so it gets the harder cases: junk, a file from another
// app, unknown keys, out-of-range numbers, and the promise that nothing sticks
// until Save is pressed. Files are fed through the real file input, so the
// reader and the handler run exactly as they do for a person.
console.log("\nbackup restore");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  await page.evaluate(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    window.__acts = {};
    window.__setup(
      { events: { on: () => () => {} },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; window.__acts[o.id] = a; return a; } } },
      {},
    );
    window.__acts["auto-retry-settings"].cb();
    await frame();
    for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
    await frame();
    window.__by = (t) => [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === t);
    window.__ctl = (k) => { const r = document.querySelector('[data-ar-row="' + k + '"]'); return r && (r.querySelector("textarea") || r.querySelector("input")); };
    window.__get = (k) => { const el = window.__ctl(k); return el ? (el.type === "checkbox" ? el.checked : el.value) : "(missing)"; };
    window.__status = () => {
      const bits = [...document.querySelectorAll("div")].map((d) => d.textContent || "");
      return bits.filter((t) => /Imported|is not a valid|Nothing matched|Could not read/.test(t)).pop() || "";
    };
    // A starting point that the file will contradict.
    window.__ctl("enabled").click();
    const r = window.__ctl("refusalExtraPhrases");
    r.value = "cat => dog"; r.dispatchEvent(new Event("input", { bubbles: true })); r.dispatchEvent(new Event("change", { bubbles: true }));
    window.__by("Save").click();
    await frame();
  });

  const feed = async (name, body) => {
    await page.setInputFiles('input[type=file]', {
      name, mimeType: "application/json", buffer: Buffer.from(body),
    });
    await page.waitForTimeout(120);
  };
  const read = () =>
    page.evaluate(() => ({
      enabled: window.__get("enabled"),
      maxRetries: window.__get("maxRetries"),
      rules: window.__get("refusalExtraPhrases"),
      status: window.__status(),
      stored: (() => { try { return JSON.parse(localStorage.getItem("lv-auto-retry:settings:v1")); } catch (_) { return null; } })(),
    }));

  const before = await read();

  // Junk, then a valid JSON file that is not one of ours.
  await feed("junk.json", "this is not json at all {{{");
  const afterJunk = await read();
  await feed("other.json", JSON.stringify({ someOtherApp: true, version: 3 }));
  const afterForeign = await read();

  // A category name we do not know sits alongside a real one. The unknown one
  // must be skipped without taking the rest of the file down with it.
  await feed("partly-unknown.json", JSON.stringify({
    autoRetry: "test",
    settings: { madeUpCategory: { whatever: 1 }, retry: { maxRetries: 6 } },
  }));
  const afterUnknownCat = await read();

  // A real backup, including an unknown key and a number far out of range.
  await feed("backup.json", JSON.stringify({
    autoRetry: "test",
    settings: {
      retry: { enabled: true, maxRetries: 999999, notASetting: "ignore me" },
      refusal: { refusalExtraPhrases: "hot => cold" },
    },
  }));
  const afterGood = await read();

  // A note list is the one setting that is not a string, a number or a flag, so
  // it is the one a file can be shaped wrongly for. A good one first.
  await feed("notes.json", JSON.stringify({
    autoRetry: "test",
    settings: { refusal: { refusalNotes: [
      { text: "first note", role: "assistant" },
      { text: "second note", role: "user" },
    ] } },
  }));
  const afterNotes = await page.evaluate(() => {
    const row = document.querySelector('[data-ar-row="refusalNotes"]');
    return {
      texts: [...row.querySelectorAll("textarea")].map((t) => t.value),
      roles: [...row.querySelectorAll("select")].map((t) => t.value),
      status: window.__status(),
    };
  });

  // Then every wrong shape at once: not a list, a role that does not exist, an
  // item that is not an object, and more notes than the limit allows.
  await feed("notes-bad.json", JSON.stringify({
    autoRetry: "test",
    settings: { refusal: { refusalNotes: "not a list" } },
  }));
  const afterNotAList = await page.evaluate(() => {
    const row = document.querySelector('[data-ar-row="refusalNotes"]');
    return { count: row.querySelectorAll("textarea").length,
             texts: [...row.querySelectorAll("textarea")].map((t) => t.value) };
  });
  await feed("notes-odd.json", JSON.stringify({
    autoRetry: "test",
    settings: { refusal: { refusalNotes: [
      { text: "kept", role: "sudo" },
      null,
      ...Array.from({ length: 40 }, (_, i) => ({ text: "n" + i, role: "user" })),
    ] } },
  }));
  const afterOdd = await page.evaluate(() => {
    const row = document.querySelector('[data-ar-row="refusalNotes"]');
    return {
      count: row.querySelectorAll("textarea").length,
      firstRole: row.querySelector("select").value,
      firstText: row.querySelector("textarea").value,
    };
  });

  // Nothing is kept until Save.
  await page.evaluate(() => window.__by("Save").click());
  await page.waitForTimeout(60);
  const afterSave = await read();
  await page.close();

  check("junk is refused and nothing changes",
    afterJunk.enabled === before.enabled && afterJunk.rules === before.rules &&
    /is not a valid/.test(afterJunk.status), afterJunk);
  check("a file from another app is refused too",
    afterForeign.rules === before.rules && /is not a valid/.test(afterForeign.status), afterForeign);
  check("a category we do not know is skipped, not fatal",
    afterUnknownCat.maxRetries === "6" && /Imported/.test(afterUnknownCat.status), afterUnknownCat.status);
  check("a real backup fills the fields in", afterGood.rules === "hot => cold" &&
    afterGood.enabled === true, afterGood);
  check("a backed-up note list comes back with its text and its roles",
    afterNotes.texts[0] === "first note" && afterNotes.texts[1] === "second note" &&
    afterNotes.roles[0] === "assistant" && afterNotes.roles[1] === "user", afterNotes);
  check("a note list that is not a list leaves one empty note, not a broken panel",
    afterNotAList.count === 1 && afterNotAList.texts[0] === "", afterNotAList);
  check("a role that does not exist falls back rather than being sent",
    afterOdd.firstRole === "system" && afterOdd.firstText === "kept", afterOdd);
  check("and a file with more notes than the limit is cut to the limit",
    afterOdd.count === 10, afterOdd);
  check("an out-of-range number is pulled back to the limit",
    Number(afterGood.maxRetries) > 0 && Number(afterGood.maxRetries) < 1000, afterGood.maxRetries);
  // Two independent layers stop this: applyImport reads only the keys it knows,
  // and saveSaved writes only the keys in the schema. Breaking either on its own
  // leaves the other holding, which is the point of having both. This checks the
  // outcome the user cares about rather than one layer.
  check("an unknown key in the file never reaches your saved settings",
    !afterSave.stored || !("notASetting" in afterSave.stored), afterSave.stored && Object.keys(afterSave.stored).length);
  check("an import is not kept until Save is pressed",
    before.stored && before.stored.refusalExtraPhrases === "cat => dog" &&
    afterGood.stored && afterGood.stored.refusalExtraPhrases === "cat => dog", {
      beforeSave: afterGood.stored && afterGood.stored.refusalExtraPhrases });
  check("and is kept once it is",
    afterSave.stored && afterSave.stored.refusalExtraPhrases === "hot => cold", afterSave.stored && afterSave.stored.refusalExtraPhrases);
  check("no console errors", errors.length === 0, errors);
}

// ---- a saved setting has to come back ----
// The backup checks above cover the file. Nothing covered the ordinary path:
// press Save, come back later, and find the panel showing what you set. It did
// not for every kind of setting. "Where the note goes" was read back through a
// check against the values it is allowed to hold, that check was handed the
// value without the field it belongs to, so the list of allowed values was
// empty, nothing matched, and it fell back to the first option. Whatever you
// picked, every reload put it back to "After the last message", silently.
//
// Written against every row rather than that one setting, because the fault was
// in the shared coercion rather than in the setting, and any field type added
// later goes through the same door.
console.log("\nsaved settings come back");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);

  const out = await page.evaluate(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const boot = () => {
      const acts = {};
      const teardown = window.__setup({
        events: { on: () => () => {} },
        ui: {
          showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
          registerInputBarAction: (o) => {
            const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} };
            acts[o.id] = a;
            return a;
          },
        },
      });
      return { acts, teardown };
    };
    const openAll = async (acts) => {
      acts["auto-retry-settings"].cb();
      await frame();
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
    };
    const rows = () => [...document.querySelectorAll("[data-ar-row]")]
      .filter((r) => { const k = r.getAttribute("data-ar-row"); return k && k !== "1"; });
    // A note list holds several controls and is compared on its own terms.
    const isNoteList = (r) =>
      r.querySelectorAll("textarea").length > 0 && r.querySelectorAll("select").length > 0;
    const read = (r) => {
      if (isNoteList(r))
        return { text: r.querySelector("textarea").value, role: r.querySelector("select").value };
      const el = r.querySelector("textarea") || r.querySelector("input") || r.querySelector("select");
      if (!el) return null;
      if (el.type === "checkbox") return el.checked;
      return el.value;
    };

    const first = boot();
    await openAll(first.acts);
    // Move every setting off its default, staying inside each field's own
    // limits so nothing is clamped on the way through.
    const wanted = {};
    const unreachable = [];
    for (const r of rows()) {
      const key = r.getAttribute("data-ar-row");
      if (isNoteList(r)) {
        const box = r.querySelector("textarea");
        const who = r.querySelector("select");
        box.value = "probe-" + key;
        box.dispatchEvent(new Event("input", { bubbles: true }));
        const other = [...who.options].map((o) => o.value).find((v) => v !== who.value);
        if (other != null) { who.value = other; who.dispatchEvent(new Event("change", { bubbles: true })); }
        wanted[key] = { text: box.value, role: who.value };
        continue;
      }
      const el = r.querySelector("textarea") || r.querySelector("input") || r.querySelector("select");
      if (!el) { unreachable.push(key); continue; }
      if (el.tagName === "SELECT") {
        const other = [...el.options].map((o) => o.value).find((v) => v !== el.value);
        if (other != null) { el.value = other; el.dispatchEvent(new Event("change", { bubbles: true })); }
        wanted[key] = el.value;
      } else if (el.type === "checkbox") {
        el.click();
        wanted[key] = el.checked;
      } else if (el.type === "number" || el.inputMode === "numeric") {
        const lo = Number(el.min) || 0;
        const hi = el.max === "" || el.max == null ? Number.MAX_SAFE_INTEGER : Number(el.max);
        const cur = Number(el.value) || lo;
        const next = cur + 1 <= hi ? cur + 1 : Math.max(lo, cur - 1);
        el.value = String(next);
        el.dispatchEvent(new Event("change", { bubbles: true }));
        wanted[key] = String(next);
      } else {
        el.value = "probe-" + key;
        el.dispatchEvent(new Event("change", { bubbles: true }));
        wanted[key] = el.value;
      }
    }
    [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Save").click();
    await frame();
    const stored = JSON.parse(localStorage.getItem("lv-auto-retry:settings:v1") || "null");

    // A fresh instance against the same storage, which is what a reload is.
    first.teardown();
    const second = boot();
    await openAll(second.acts);
    const got = {};
    for (const r of rows()) got[r.getAttribute("data-ar-row")] = read(r);
    second.teardown();
    return { wanted, got, stored, unreachable, count: Object.keys(wanted).length };
  });
  await page.close();

  const same = (a, b) => {
    if (a && typeof a === "object") return !!b && a.text === b.text && a.role === b.role;
    return String(a) === String(b);
  };
  const wrong = Object.keys(out.wanted).filter((k) => !same(out.wanted[k], out.got[k]));
  const storedWrong = Object.keys(out.wanted).filter((k) => {
    const v = out.stored && out.stored[k];
    if (out.wanted[k] && typeof out.wanted[k] === "object")
      return !Array.isArray(v) || !v.length || v[0].text !== out.wanted[k].text || v[0].role !== out.wanted[k].role;
    return String(v) !== String(out.wanted[k]);
  });

  check("every settings row could be driven", out.unreachable.length === 0, out.unreachable);
  check("it covered the whole panel, not a handful of rows", out.count > 40, out.count);
  check("Save writes every setting to storage", storedWrong.length === 0, storedWrong);
  check("and a fresh start shows every one of them back",
    wrong.length === 0,
    wrong.map((k) => ({ key: k, saved: out.wanted[k], got: out.got[k] })).slice(0, 6));
  check("including the one that is picked from a list",
    same(out.wanted.refusalNotePlacement, out.got.refusalNotePlacement),
    { saved: out.wanted.refusalNotePlacement, got: out.got.refusalNotePlacement });
  check("no console errors", errors.length === 0, errors);
}

// ---- the note only gets armed for the right retry ----
// This is the only thing in the extension that changes what the model is asked,
// so when it arms matters as much as what it sends. It must go out for a
// refusal and for nothing else, never before the try it is set to start on, and
// never at all while it is off or its box is empty.
console.log("\nrefusal note");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const runs = [];
    const drive = async (over, ending) => {
      const handlers = {};
      const sent = [];
      const teardown = window.__setup(
        {
          events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          sendToBackend: (m) => sent.push(m),
          onBackendMessage: () => () => {},
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
        },
        Object.assign(
          { refusalNote: true, refusalNotes: [{ text: "This was refused by mistake.", role: "system" }],
            refusalNotePlacement: "after",
            retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 4,
            toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
          over,
        ),
      );
      const chatId = "chat" + runs.length;
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      // Each round trip is a generation that ends the same way, so the try
      // counter climbs the way it would in a chat that keeps being refused.
      for (let i = 0; i < 3; i++) {
        handlers.GENERATION_STARTED({ chatId, generationId: "g" + i });
        handlers.GENERATION_ENDED(Object.assign({ chatId }, ending));
        await wait(60);
      }
      teardown();
      const notes = sent.filter((m) => m && m.type === "arm_refusal_note");
      runs.push(notes);
      return notes;
    };

    const REFUSED = { content: "I'm sorry, but I can't create that content." };
    const CUT_OFF = { content: 'He said, "wait' };

    return {
      // Default: try 1 goes out unchanged, the note starts on try 2.
      refusal: (await drive({}, REFUSED)).length,
      // A cut-off reply is not a refusal, so it never carries the note.
      cutOff: (await drive({}, CUT_OFF)).length,
      // Set to 1 and it goes with every refusal retry.
      fromFirst: (await drive({ refusalNotes: [{ text: "This was refused by mistake.", role: "system", fromTry: 1 }] }, REFUSED)).length,
      off: (await drive({ refusalNote: false }, REFUSED)).length,
      empty: (await drive({ refusalNotes: [{ text: "   ", role: "system" }] }, REFUSED)).length,
      // What actually gets sent across the bridge.
      payload: (await drive({ refusalNotePlacement: "start",
        refusalNotes: [{ text: "This was refused by mistake.", role: "user", fromTry: 1 }] }, REFUSED))[0],
      // The panel promises the note goes out exactly as written, so the
      // spacing someone typed has to survive the trip across the bridge.
      // Trimming is only how an empty note is told from a filled one.
      padded: (await drive({
        refusalNotes: [{ text: "  keep\n  my spacing\n", role: "system", fromTry: 1 }] }, REFUSED))[0],
      // A note is armed just before the click, because some builds start the
      // generation off the click itself. When there is no control to click
      // there is no generation to attach one to, so nothing is armed at all.
      // Arming and then taking it back is also correct, but it spends the whole
      // acknowledgement wait getting there, and for that long the backend holds
      // a note for a generation that never comes. Runs last, since it takes the
      // button off the page.
      // Each note carries its own first try, so a list can escalate: a gentle
      // note on the first retry and a firmer one only if that did not work.
      // Three rounds are driven, so the second note is due on the last of them.
      escalate: (await drive({
        refusalNotes: [
          { text: "Gentle.", role: "system", fromTry: 1 },
          { text: "Firmer.", role: "system", fromTry: 3 },
        ],
      }, REFUSED)).map((m) => (m.notes || []).map((n) => n.text).join("+")),
      noControl: await (async () => {
        const btn = document.querySelector('[data-testid="regenerate"]');
        const parent = btn.parentNode;
        btn.remove();
        const msgs = await drive({ refusalNotes: [{ text: "This was refused by mistake.", role: "system", fromTry: 1 }] }, REFUSED);
        parent.appendChild(btn);
        return msgs.map((m) => (m.notes || []).length);
      })(),
    };
  });
  await page.close();
  check("a refusal arms the note", out.refusal > 0, out.refusal);
  check("but not on the first try, by default", out.refusal === 2, out.refusal);
  check("set to 1, it arms on every refusal retry", out.fromFirst === 3, out.fromFirst);
  // The whole reason a note carries its own try rather than the list carrying
  // one for all of them.
  check("a note due later is held back while the earlier one goes",
    out.escalate[0] === "Gentle." && out.escalate[1] === "Gentle.", out.escalate);
  check("and joins it once its own try comes round",
    out.escalate[2] === "Gentle.+Firmer.", out.escalate);
  check("a cut-off reply never arms it", out.cutOff === 0, out.cutOff);
  check("nor does anything while the setting is off", out.off === 0, out.off);
  check("nor while the box is empty", out.empty === 0, out.empty);
  check("the note carries its text, role, placement and chat",
    !!out.payload && out.payload.notes && out.payload.notes.length === 1 &&
    out.payload.notes[0].text === "This was refused by mistake." &&
    out.payload.notes[0].role === "user" && out.payload.placement === "start" && !!out.payload.chatId,
    out.payload);
  check("the spacing someone typed is sent as they typed it",
    !!out.padded && out.padded.notes[0].text === "  keep\n  my spacing\n", out.padded);
  check("with nothing to click, no note is armed at all",
    Array.isArray(out.noControl) && out.noControl.length === 0, out.noControl);
  check("no console errors", errors.length === 0, errors);
}

// ---- switching one chat off ----
// The master switch is all or nothing, which is the wrong shape for a scene
// where the model is meant to refuse in the middle of a day of ordinary chats.
// Turning the whole extension off for that means remembering to turn it back
// on, and forgetting looks exactly like the extension having stopped working.
console.log("\nper-chat switch");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><div id=host></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const host = document.getElementById("host");
    host.style.cssText = "position:fixed;left:120px;top:120px";
    const handlers = {};
    const acts = {};
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const teardown = window.__setup(
      {
        events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        ui: {
          showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
          registerInputBarAction: (o) => {
            const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} };
            acts[o.id] = a;
            return a;
          },
          showContextMenu: (o) => { (window.__menus ||= []).push(o); return Promise.resolve({ selectedKey: window.__pick === undefined ? null : window.__pick }); },
          createFloatWidget: () => ({ root: host, destroy: () => {}, setPosition: () => {} }),
        },
      },
      { enabled: true, showFloatingToggle: true, toast: false, retryDelayMs: 10,
        backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 4,
        stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
    );
    const btn = () => host.querySelector("button");
    const menu = () => {
      const m = (window.__menus || [])[(window.__menus || []).length - 1];
      // Labels only, and a divider has none, so it never reads as an entry.
      return m ? m.items.filter((i) => i.type !== "divider").map((i) => i.label) : [];
    };
    // The shape of it, dividers included, for the check that they group rather
    // than pad.
    window.__menuShape = () => {
      const m = (window.__menus || [])[(window.__menus || []).length - 1];
      return m ? m.items.map((i) => (i.type === "divider" ? "|" : i.key)) : [];
    };
    const hold = async () => {
      btn().dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 130, clientY: 130 }));
      await wait(620);
      const items = menu();
      return items;
    };
    const up = () => btn().dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    // Clicking the host regenerate button is how a retry shows itself.
    let clicks = 0;
    document.querySelector('[data-testid="regenerate"]').addEventListener("click", () => clicks++);

    handlers.GENERATION_STARTED({ chatId: "A", generationId: "a1" });
    await wait(10);
    // The floating button's menu is not where this lives. It sits over the
    // chat and is opened for the button's own business, so a per-chat switch
    // among those entries was clutter. Checked here so it cannot drift back in
    // without somebody meaning it.
    const menuOn = await hold();
    const shape = window.__menuShape();
    up();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await wait(20);
    // Settings, under Basics, is where it lives.
    acts["auto-retry-settings"].cb();
    await wait(30);
    const chatRow = () => document.querySelector("[data-ar-chat-switch]");
    const rowThere = !!chatRow();
    const flip = () => {
      const b = chatRow().querySelector("button");
      b.click();
      return b.textContent;
    };
    const saidBefore = chatRow().querySelector("button").textContent;
    flip();
    await wait(20);
    const saidAfter = chatRow().querySelector("button").textContent;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await wait(20);

    const offNow = { pressed: btn().getAttribute("aria-pressed"), label: btn().getAttribute("aria-label") };
    // A failing reply in a chat that is switched off must not be retried.
    const before = clicks;
    handlers.GENERATION_ENDED({ chatId: "A", error: "boom" });
    await wait(120);
    const retriedWhileOff = clicks > before;

    // Another chat is untouched.
    handlers.GENERATION_STARTED({ chatId: "B", generationId: "b1" });
    await wait(10);
    const otherChatOn = btn().getAttribute("aria-pressed");
    const beforeB = clicks;
    handlers.GENERATION_ENDED({ chatId: "B", error: "boom" });
    await wait(150);
    const retriedElsewhere = clicks > beforeB;

    // It survives a reload, which is the whole reason it is written down.
    const remembered = JSON.parse(localStorage.getItem("lv-auto-retry:chats-off:v1") || "[]");

    // And the panel says which of the two switches is in the way.
    handlers.GENERATION_STARTED({ chatId: "A", generationId: "a2" });
    await wait(10);
    acts["auto-retry-settings"].cb();
    await wait(30);
    const note = document.querySelector("[data-ar-master]");
    const noteShown = note && getComputedStyle(note).display !== "none";
    const noteText = note ? note.textContent : "";
    // The line is words only. It carried its own "Turn it back on here", which
    // was a second button for a switch that already has one, sitting far enough
    // from it to read as a different switch. The row is the way back.
    const noteButtons = note ? note.querySelectorAll("button").length : -1;
    const backBtn = chatRow() ? chatRow().querySelector("button") : null;
    if (backBtn) backBtn.click();
    // The line folds shut before it is hidden.
    await wait(400);
    const afterBack = {
      pressed: btn().getAttribute("aria-pressed"),
      stored: JSON.parse(localStorage.getItem("lv-auto-retry:chats-off:v1") || "[]"),
      noteShown: getComputedStyle(document.querySelector("[data-ar-master]")).display !== "none",
    };
    const menuBack = await hold();
    up();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    teardown();
    return { menuOn, shape, offNow, retriedWhileOff, otherChatOn, retriedElsewhere, remembered,
      noteShown, noteText, noteButtons, afterBack, menuBack, rowThere, saidBefore, saidAfter };
  });
  await page.close();
  check("the hold menu keeps to the button's own business",
    !out.menuOn.some((t) => /this chat/i.test(t)), out.menuOn);
  check("and still offers the way to the settings",
    out.menuOn.some((t) => /settings/i.test(t)), out.menuOn);
  // The ways in, then a line, then the one entry that takes the button away.
  check("the button's menu is grouped rather than one column",
    out.shape.indexOf("|") > 0, out.shape.join(" "));
  check("a line never opens or closes it",
    out.shape[0] !== "|" && out.shape[out.shape.length - 1] !== "|", out.shape.join(" "));
  check("hiding the button sits alone under that line",
    out.shape[out.shape.length - 1] === "hide" && out.shape[out.shape.length - 2] === "|",
    out.shape.join(" "));
  check("and a divider is never counted as an entry",
    !out.menuOn.some((t) => !t), out.menuOn);
  check("settings carries the row that switches this chat off", out.rowThere, out);
  check("which says what it will do before and after",
    /off here/i.test(out.saidBefore || "") && /on here/i.test(out.saidAfter || ""),
    { before: out.saidBefore, after: out.saidAfter });
  check("the button shows it as off once it is", out.offNow.pressed === "false", out.offNow);
  check("and says which switch is doing it", /off in this chat/i.test(out.offNow.label), out.offNow.label);
  // The point of the whole thing.
  check("a failed reply in that chat is not retried", !out.retriedWhileOff, out);
  check("but another chat still is", out.retriedElsewhere, out);
  check("and the button reads as on there", out.otherChatOn === "true", out.otherChatOn);
  check("the chat is remembered across a reload", out.remembered.includes("A"), out.remembered);
  // Somebody who switched a chat off and forgot cannot tell that from the
  // extension having broken, unless the panel tells them.
  check("the panel says this chat is switched off", out.noteShown && /off in this chat/i.test(out.noteText), out.noteText);
  check("carrying words and no button of its own", out.noteButtons === 0, out.noteButtons);
  check("and the row is the way back", out.afterBack.pressed === "true", out.afterBack);
  check("which takes it out of the list", !out.afterBack.stored.includes("A"), out.afterBack.stored);
  check("and puts the line away", !out.afterBack.noteShown, out.afterBack);
  check("and the menu still stays out of it",
    !out.menuBack.some((t) => /this chat/i.test(t)), out.menuBack);
  check("no console errors", errors.length === 0, errors);
}

// ---- what it has been doing ----
// The counters behind this already existed for the debug report, which is a
// wall of text you have to ask for and then read. On screen they answer the
// question people actually have, which is whether it is doing anything and what
// it keeps tripping on.
console.log("\nstats view");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const handlers = {};
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const teardown = window.__setup(
      {
        events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        ui: {
          showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
          registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }),
        },
      },
      { liveLog: true, toast: false, retryDelayMs: 5, backoffFactor: 1, maxDelayMs: 5,
        jitter: false, maxRetries: 2, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false, cutOffAction: "retry" },
    );
    const body = () => document.getElementById("__lvRetryLogBody");
    const tab = (t) => [...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim() === t);

    tab("Stats").click();
    await wait(20);
    const empty = body().textContent;

    // A reply that came back fine, then two that failed differently.
    handlers.GENERATION_STARTED({ chatId: "A", generationId: "g0" });
    handlers.GENERATION_ENDED({ chatId: "A", content: "She opened the door and stepped inside." });
    handlers.GENERATION_STARTED({ chatId: "A", generationId: "g1" });
    handlers.GENERATION_ENDED({ chatId: "A", error: "boom" });
    await wait(80);
    handlers.GENERATION_STARTED({ chatId: "A", generationId: "g2" });
    handlers.GENERATION_ENDED({ chatId: "A", content: 'He said, "wait' });
    await wait(80);
    const shown = body().textContent;
    const bars = body().querySelectorAll("div[style*='width']").length;

    // Clear starts the counting again rather than leaving a stale rate behind.
    [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Clear").click();
    // The box fades out what it held and in what it says next.
    for (let i = 0; i < 100 && document.querySelector("[data-ar-fading]"); i++) await new Promise((r) => setTimeout(r, 20));
    const afterClear = body().textContent;

    teardown();
    return { empty, shown, bars, afterClear };
  });
  await page.close();
  check("it says so when nothing has happened", /Nothing has/.test(out.empty), out.empty.slice(0, 80));
  check("a reply that came back fine is counted", /Replies that came back fine/.test(out.shown), out.shown.slice(0, 120));
  check("and so are the retries", /Retries fired/.test(out.shown), out.shown.slice(0, 120));
  // The useful part: not how many, but what for.
  check("it says what it retried for", /What it retried for/i.test(out.shown), out.shown);
  check("naming each reason", /error/.test(out.shown) && /cut off/.test(out.shown), out.shown);
  check("with a bar for each", out.bars >= 2, out.bars);
  check("Clear starts the counting again", /Nothing has/.test(out.afterClear), out.afterClear.slice(0, 80));
  check("no console errors", errors.length === 0, errors);
}

// ---- the host's own widget menu does not open under ours ----
// preventDefault stops the browser drawing its menu and nothing else, so the
// event kept bubbling to the host, which opened Lumiverse's widget menu
// underneath ours. Both were up at once, the lower one clearing when something
// dismissed it. The event has to be stopped, not just prevented.
console.log("\ntwo menus, one press");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await stage(page, "<div id=modal></div><div id=host></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const host = document.getElementById("host");
    // The host wires its own menu on the widget root it handed us, which is
    // exactly where a real Lumiverse build puts it.
    let hostMenus = 0;
    host.addEventListener("contextmenu", () => { hostMenus++; });
    let rootMenus = 0;
    const teardown = window.__setup(
      { events: { on: () => () => {} },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }),
              showContextMenu: (o) => { (window.__menus ||= []).push(o); return Promise.resolve({ selectedKey: window.__pick === undefined ? null : window.__pick }); },
              createFloatWidget: () => ({ root: host, destroy: () => {}, setPosition: () => {} }) } },
      { showFloatingToggle: true, floatingToggleSize: 44, toast: false },
    );
    // A late listener on the document, standing in for anything the host has
    // further up the tree.
    document.addEventListener("contextmenu", () => { rootMenus++; });

    const btn = host.querySelector("button");
    // Counted rather than looked for: the menu itself is the host's, and what
    // matters here is that exactly one was asked for and the host's own
    // listeners never heard the press that asked for it.
    const shown = () => (window.__menus || []).length;

    // Right-click, which is the desktop path.
    btn.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 40, clientY: 40 }));
    await wait(40);
    const afterRightClick = { ours: shown() === 1, hostSaw: hostMenus, docSaw: rootMenus };

    // The same again on the padding around the button, which is the host's own
    // element rather than anything we created.
    host.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 40, clientY: 40 }));
    await wait(40);
    const afterRootPress = { ours: shown() === 2, hostSaw: hostMenus, docSaw: rootMenus };

    // A plain tap must still reach the host, or dragging would stop working.
    let pointerSeen = 0;
    host.addEventListener("pointerdown", () => { pointerSeen++; });
    btn.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 40, clientY: 40 }));
    btn.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    await wait(20);
    const res = { afterRightClick, afterRootPress, pointerSeen };
    teardown();
    return res;
  });
  await page.close();
  check("our menu opens on a right-click", out.afterRightClick.ours, out);
  check("and the host never sees the event",
    out.afterRightClick.hostSaw === 0 && out.afterRightClick.docSaw === 0, out);
  check("a press on the host's own padding is ours too", out.afterRootPress.ours, out);
  check("and that one does not reach the host either",
    out.afterRootPress.hostSaw === 0 && out.afterRootPress.docSaw === 0, out);
  check("pointer events still reach the host, so dragging survives",
    out.pointerSeen > 0, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- the quick toggle syncs like every other change ----
// Saving the panel sends the settings to the account and to the backend. The
// floating button and the Extras entry flip the same switch, so they have to do
// the same, or the setting people change most often stays in one browser. Word
// swapping reads that switch from the backend, so it would not hear about the
// extension being switched off either.
// ---- a settings read that fails ----
// A read of the account that fails is not the same as nothing saved there.
// The panel keeps this browser's copy, writes nothing to the account, says so
// once, and asks again in 10 seconds.
console.log("\na settings read that fails keeps this browser's copy");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await stage(page, "<div id=modal></div><div id=host></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const host = document.getElementById("host");
    const sent = [];
    const backs = [];
    window.__setup(
      { events: { on: () => () => {} },
        sendToBackend: (m) => sent.push(m),
        onBackendMessage: (fn) => { backs.push(fn); return () => { const i = backs.indexOf(fn); if (i >= 0) backs.splice(i, 1); }; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }),
              createFloatWidget: () => ({ root: host, destroy: () => {}, setPosition: () => {} }) } },
      { enabled: true, showFloatingToggle: true, floatingToggleSize: 44, toast: false },
    );
    const answer = (m) => { for (const f of backs.slice()) { try { f(m); } catch (_) {} } };
    const loads = () => sent.filter((m) => m.type === "load_settings");
    const saves = () => sent.filter((m) => m.type === "save_settings").length;
    await wait(50);
    answer({ type: "loaded_settings", requestId: loads().pop().requestId, settings: null, failed: true });
    await wait(40);
    const told = sent.filter((m) => m.type === "notify").map((m) => m.text);
    const savesBefore = saves();
    host.querySelector("button").click();
    await wait(40);
    const savesAfter = saves();
    const asked = loads().length;
    await wait(10600);
    const askedAgain = loads().length;
    answer({ type: "loaded_settings", requestId: loads().pop().requestId, settings: null, failed: false });
    await wait(40);
    host.querySelector("button").click();
    await wait(40);
    return { told, savesBefore, savesAfter, asked, askedAgain, savesThen: saves() };
  });
  check("a failed read says so once, in plain words",
    out.told.filter((t) => t === "Your settings could not be read from your account. They are kept in this browser only for now.").length === 1, out);
  check("and nothing is written to the account while it has not been read", out.savesAfter === out.savesBefore, out);
  check("it is asked for again after 10 seconds", out.askedAgain === out.asked + 1, out);
  check("once it is read, saves go to the account again", out.savesThen > out.savesAfter, out);
  check("no console errors", errors.length === 0, errors);
  await page.close();
}

// ---- the settings window that does not open ----
// The Log is inside the window, so a window that fails to open is said in a
// notification, or the press does nothing anybody can see.
console.log("\nthe settings window that does not open says so");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const sent = [];
    const acts = {};
    window.__setup(
      { events: { on: () => () => {} },
        sendToBackend: (m) => sent.push(m),
        onBackendMessage: () => () => {},
        ui: { showModal: () => { throw new Error("no room for a window"); },
              registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; acts[o.id] = a; return a; } } },
      { enabled: true },
    );
    acts["auto-retry-settings"].cb();
    await new Promise((r) => setTimeout(r, 40));
    return sent.filter((m) => m.type === "notify").map((m) => ({ text: m.text, kind: m.kind }));
  });
  check("a settings window that fails to open is said in a notification",
    out.some((n) => n.kind === "error" && n.text === "Auto Retry could not open its settings window: no room for a window"), out);
  check("no page errors", errors.length === 0, errors);
  await page.close();
}

// ---- anything taken off the panel leaves smoothly ----
// It fades, slides 4px and its space closes over several frames, so what is
// under it moves up with it. With Reduce motion it goes in one step. The live
// Log keeps its size, so what it held fades out and the new text fades in.
console.log("\nanything taken off the panel leaves smoothly");
{
  const record = (page, sel, press, box) =>
    page.evaluate(async ([sel, press, box]) => {
      const target = document.querySelector(sel);
      if (!target) return { missing: sel };
      const next = box ? null : (() => {
        let n = target;
        while (n) {
          let s = n.nextElementSibling;
          while (s) {
            if (!s.hidden && s.getClientRects().length && s.getBoundingClientRect().height > 0) return s;
            s = s.nextElementSibling;
          }
          n = n.parentElement;
          if (!n || n.id === "modal") return null;
        }
        return null;
      })();
      const frames = [];
      const read = () => {
        const on = target.isConnected && target.getClientRects().length;
        frames.push({
          h: on ? Math.round(target.getBoundingClientRect().height * 10) / 10 : 0,
          o: on ? Number(getComputedStyle(target).opacity) : 0,
          y: next && next.isConnected && on ? Math.round((next.getBoundingClientRect().top - target.getBoundingClientRect().top) * 10) / 10 : null,
        });
      };
      read();
      const b = document.querySelector(press);
      if (!b) return { missing: press };
      b.click();
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        read();
      }
      return { frames };
    }, [sel, press, box]);
  const judge = (label, out, still, box) => {
    if (out.missing) return check(label + ": the row to take off is there", false, out.missing);
    const f = out.frames;
    const start = f[0].h;
    const between = f.filter((x) => x.h > 1 && x.h < start - 1).length;
    const faded = f.filter((x) => x.o > 0.02 && x.o < 0.98).length;
    if (still) return check(label + ", Reduce motion: it goes in one step", between <= 1 && faded <= 1, f.slice(0, 6));
    check(label + ": it fades over several frames", faded >= 3, f.map((x) => x.o));
    if (box) return check(label + ": the box keeps its size", f.every((x) => Math.abs(x.h - start) < 1), f.map((x) => x.h));
    check(label + ": its space closes over several frames", between >= 3, f.map((x) => x.h));
    const ys = f.map((x) => x.y).filter((y) => y != null);
    const moves = [];
    for (let i = 1; i < ys.length; i++) moves.push(ys[i - 1] - ys[i]);
    const travel = ys.length ? ys[0] - Math.min(...ys) : 0;
    const biggest = moves.length ? Math.max(...moves) : 0;
    check(label + ": what is under it moves up with it, a little at a time",
      travel < 2 || (moves.filter((m) => m > 0.5).length >= 3 && biggest <= travel * 0.5 + 1), { travel, biggest });
  };
  const openNotes = (page) =>
    page.evaluate(async () => {
      for (const b of [...document.querySelectorAll("#modal [aria-expanded]")])
        if (/Refusal tuning/.test(b.textContent || "") && b.getAttribute("aria-expanded") === "false") b.click();
      await new Promise((r) => setTimeout(r, 400));
    });
  const KINDS = [
    {
      name: "a notice dismissed",
      opts: { settings: { refusalNote: true }, seed: { "lv-auto-retry:built-in-seen:v1": "notthemark" } },
      set: openNotes,
      sel: '#modal [data-lvr-builtinmoved="1"]',
      press: '#modal [data-lvr-builtinmoved="dismiss"]',
    },
    {
      name: "the live Log cleared",
      opts: { settings: { liveLog: true } },
      box: true,
      set: async (page) => page.evaluate(async () => {
        for (let i = 0; i < 6; i++) window.__fromBackend({ type: "log", kind: "setup", text: "a line " + i });
        await new Promise((r) => setTimeout(r, 100));
      }),
      sel: "#__lvRetryLogBody",
      press: "#__lvRetryLog [data-ar-log-clear]",
    },
    {
      // A second note added, and its remove pressed once, which asks. The
      // press recorded is the second, which removes it.
      name: "a note removed",
      opts: { settings: { refusalNote: true } },
      set: async (page) => {
        await openNotes(page);
        await page.evaluate(async () => {
          document.querySelector('#modal button[aria-label="Add another note"]').click();
          await new Promise((r) => setTimeout(r, 700));
          document.querySelector('#modal [data-ar-note-drop="1"]').click();
          await new Promise((r) => setTimeout(r, 100));
        });
      },
      sel: '#modal [data-ar-note-row="1"]',
      press: '#modal [data-ar-note-drop="1"]',
    },
  ];
  const SIZES = [
    ["phone", { width: 390, height: 860 }, true, 1],
    ["phone, zoom 1.25", { width: 390, height: 860 }, true, 1.25],
    ["phone, zoom 0.85", { width: 390, height: 860 }, true, 0.85],
    ["laptop", { width: 1280, height: 900 }, false, 1],
    ["laptop, zoom 1.25", { width: 1280, height: 900 }, false, 1.25],
    ["laptop, zoom 0.85", { width: 1280, height: 900 }, false, 0.85],
    ["phone, Reduce motion", { width: 390, height: 860 }, true, 1],
  ];
  for (const k of KINDS) {
    for (const [size, viewport, touch, zoom] of SIZES) {
      const still = size.indexOf("Reduce motion") >= 0;
      const opts = Object.assign({}, k.opts, {
        viewport, touch,
        css: zoom === 1 ? "" : "html{zoom:" + zoom + "}",
        settings: Object.assign({}, k.opts.settings, still ? { reduceMotion: true } : {}),
      });
      const { out, errors } = await inPanel(browser, opts, async (page) => {
        await k.set(page);
        await page.evaluate((sel) => { const n = document.querySelector(sel); if (n) n.scrollIntoView({ block: "start" }); }, k.sel);
        await page.waitForTimeout(100);
        return record(page, k.sel, k.press, !!k.box);
      });
      judge(k.name + ", " + size, out, still, !!k.box);
      check(k.name + ", " + size + ": no console errors", errors.length === 0, errors);
    }
  }
}

// ---- what a person adds opens in ----
// A note added with the plus button takes no space on the first frame. Its
// space opens over several frames, so the plus button and what is under it
// move down with it, and it fades in and slides 4px. The notes already there
// stay as they are. With Reduce motion it is there at full size at once.
console.log("\nanything added to the panel arrives smoothly");
{
  const openNotes = (page) =>
    page.evaluate(async () => {
      for (const b of [...document.querySelectorAll("#modal [aria-expanded]")])
        if (/Refusal tuning/.test(b.textContent || "") && b.getAttribute("aria-expanded") === "false") b.click();
      await new Promise((r) => setTimeout(r, 400));
    });
  // Presses the add and reads the new element, what is under it, and one
  // element that was there before, on every frame after the press.
  const record = (page, k, touch) =>
    page.evaluate(async ([k, touch]) => {
      const press = document.querySelector(k.press);
      if (!press) return { missing: k.press };
      press.scrollIntoView({ block: "center" });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const before = document.querySelectorAll(k.rows).length;
      const old = document.querySelector(k.rows);
      const below = document.querySelector(k.below);
      if (touch) press.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
      press.click();
      const added = document.querySelectorAll(k.rows)[before];
      if (!added) return { missing: "the new element" };
      // The element there before is drawn again by the same press. Found by
      // its place, since the redraw makes a new node for it.
      const oldNow = () => document.querySelectorAll(k.rows)[0];
      const frames = [];
      const read = () => {
        const r = added.getBoundingClientRect();
        const o = oldNow();
        frames.push({
          h: Math.round(r.height * 10) / 10,
          o: Number(getComputedStyle(added).opacity),
          y: below ? Math.round((below.getBoundingClientRect().top - r.top) * 10) / 10 : null,
          oldO: o ? Number(getComputedStyle(o).opacity) : null,
          oldMoving: o ? o.hasAttribute("data-ar-folding") : null,
        });
      };
      read();
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        read();
      }
      await Promise.all(added.getAnimations().map((a) => a.finished.catch(() => {})));
      await new Promise((r) => setTimeout(r, 300));
      return {
        hadOld: !!old,
        frames,
        rest: Math.round(added.getBoundingClientRect().height * 10) / 10,
        restO: Number(getComputedStyle(added).opacity),
        // Nothing of the open is left on it once it has arrived.
        leftover: added.hasAttribute("data-ar-folding") || !!added.style.height,
      };
    }, [k, touch]);
  const judge = (label, out, still) => {
    if (out.missing) return check(label + ": the add and the new element are there", false, out.missing);
    const f = out.frames;
    const full = out.rest;
    check(label + ": it ends at its full size", full > 10 && out.restO > 0.99 && !out.leftover, out);
    if (still) {
      check(label + ": it is there at full size at once",
        Math.abs(f[0].h - full) < 1 && f[0].o > 0.99, f.slice(0, 4));
      return;
    }
    check(label + ": it starts with no height and faded out", f[0].h < 1 && f[0].o < 0.98, f.slice(0, 3));
    const between = f.filter((x) => x.h > 1 && x.h < full - 1).length;
    check(label + ": its space opens over several frames", between >= 3, f.map((x) => x.h));
    const faded = f.filter((x) => x.o > 0.02 && x.o < 0.98).length;
    check(label + ": it fades in over several frames", faded >= 3, f.map((x) => x.o));
    // The add and what is under it move down a little at a time.
    const ys = f.map((x) => x.y).filter((y) => y != null);
    const moves = [];
    for (let i = 1; i < ys.length; i++) moves.push(ys[i] - ys[i - 1]);
    const travel = ys.length ? Math.max(...ys) - ys[0] : 0;
    const biggest = moves.length ? Math.max(...moves) : 0;
    check(label + ": what is under it moves down with it, a little at a time",
      travel > 10 && moves.filter((m) => m > 0.5).length >= 3 && biggest <= travel * 0.5 + 1, { travel, biggest });
    // Only the new one moves. The one there before is drawn as it was.
    if (out.hadOld)
      check(label + ": what was there before stays as it is",
        f.every((x) => x.oldO === 1 && x.oldMoving === false), f.slice(0, 4));
  };
  const KINDS = [
    {
      name: "a note added",
      opts: { settings: { refusalNote: true } },
      set: openNotes,
      press: '#modal button[aria-label="Add another note"]',
      rows: "#modal [data-ar-note-row]",
      below: '#modal button[aria-label="Add another note"]',
    },
  ];
  const SIZES = [
    ["phone", { width: 390, height: 860 }, true, 1],
    ["phone, zoom 1.25", { width: 390, height: 860 }, true, 1.25],
    ["phone, zoom 0.85", { width: 390, height: 860 }, true, 0.85],
    ["laptop", { width: 1280, height: 900 }, false, 1],
    ["laptop, zoom 1.25", { width: 1280, height: 900 }, false, 1.25],
    ["laptop, zoom 0.85", { width: 1280, height: 900 }, false, 0.85],
    ["phone, Reduce motion", { width: 390, height: 860 }, true, 1],
    ["laptop, Reduce motion", { width: 1280, height: 900 }, false, 1],
    ["phone, device set to reduce motion", { width: 390, height: 860 }, true, 1],
  ];
  for (const k of KINDS) {
    for (const [size, viewport, touch, zoom] of SIZES) {
      const device = size.indexOf("device") >= 0;
      const still = device || size.indexOf("Reduce motion") >= 0;
      const opts = Object.assign({}, k.opts, {
        viewport, touch,
        css: zoom === 1 ? "" : "html{zoom:" + zoom + "}",
        settings: Object.assign({}, k.opts.settings, still && !device ? { reduceMotion: true } : {}),
      });
      const { out, errors } = await inPanel(browser, opts, async (page) => {
        if (device) await page.emulateMedia({ reducedMotion: "reduce" });
        await k.set(page);
        return record(page, { press: k.press, rows: k.rows, below: k.below }, touch);
      });
      judge(k.name + ", " + size, out, still);
      check(k.name + ", " + size + ": no console errors", errors.length === 0, errors);
    }
  }
  // A note added at the bottom of the panel's scroll area ends in view. It is
  // scrolled to once its space has opened, since a scroll while it has no
  // room yet stops short of it.
  for (const [size, viewport, touch, still] of [
    ["phone", { width: 390, height: 700 }, true, false],
    ["laptop", { width: 1280, height: 700 }, false, false],
    ["phone, Reduce motion", { width: 390, height: 700 }, true, true],
    ["laptop, Reduce motion", { width: 1280, height: 700 }, false, true],
  ]) {
    const { out, errors } = await inPanel(
      browser,
      { viewport, touch, settings: { refusalNote: true, reduceMotion: still } },
      async (page) => {
        await openNotes(page);
        return page.evaluate(async (touch) => {
          const add = document.querySelector('#modal button[aria-label="Add another note"]');
          if (!add) return { missing: true };
          add.scrollIntoView({ block: "end" });
          await new Promise((r) => setTimeout(r, 100));
          let box = add.parentElement;
          while (box && !(box.scrollHeight > box.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(box).overflowY)))
            box = box.parentElement;
          if (touch) add.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
          add.click();
          await new Promise((r) => setTimeout(r, 1200));
          const boxes = document.querySelectorAll("#modal [data-ar-note-row] textarea");
          const ta = boxes[boxes.length - 1].getBoundingClientRect();
          const view = box ? box.getBoundingClientRect() : { top: 0, bottom: innerHeight };
          const top = Math.max(0, view.top);
          const bottom = Math.min(innerHeight, view.bottom);
          return { scrolls: !!box, ta: [ta.top, ta.bottom], view: [top, bottom], inView: ta.top >= top - 1 && ta.bottom <= bottom + 1 };
        }, touch);
      },
    );
    check("a note added at the bottom, " + size + ": the panel scrolls", !out.missing && out.scrolls, out);
    check("a note added at the bottom, " + size + ": it ends in view", !!out.inView, out);
    check("a note added at the bottom, " + size + ": no console errors", errors.length === 0, errors);
  }
}

// ---- a delete is asked as danger ----
// The question is drawn by what it is: danger for one that deletes or loses
// something. In Lumiverse's dialog it is the variant; asked on the button
// instead, the notification is the matching color.
console.log("\na delete is asked as danger");
for (const dialog of [true, false]) {
  const page = await browser.newPage({ viewport: { width: 480, height: 1030 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async (dialog) => {
    const sent = [];
    const confirms = [];
    const acts = {};
    window.__setup(
      { events: { on: () => () => {} },
        sendToBackend: (m) => sent.push(m),
        onBackendMessage: () => () => {},
        ui: Object.assign(
          { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; acts[o.id] = a; return a; } },
          dialog ? { showConfirm: (spec) => { confirms.push(spec); return Promise.resolve({ confirmed: false }); } } : {},
        ) },
      { enabled: true, refusalNote: true },
    );
    acts["auto-retry-settings"].cb();
    const modal = document.getElementById("modal");
    await new Promise((r) => setTimeout(r, 100));
    for (const h of modal.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
    await new Promise((r) => setTimeout(r, 400));
    const add = [...modal.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Add another note");
    if (!add) return { noAdd: true };
    add.click();
    await new Promise((r) => setTimeout(r, 100));
    modal.querySelector('[data-ar-note-drop="1"]').click();
    await new Promise((r) => setTimeout(r, 200));
    return {
      variants: confirms.map((c) => c.variant),
      kinds: sent.filter((m) => m.type === "notify").map((m) => m.kind),
    };
  }, dialog);
  const asked = out.variants && out.variants.length ? out.variants[0] === "danger" : out.kinds && out.kinds[0] === "error";
  check((dialog ? "with Lumiverse's dialog" : "asked on the button") + ": deleting a note is asked as danger", !!asked, out);
  check("no page errors", errors.length === 0, errors);
  await page.close();
}

console.log("\nthe quick toggle syncs");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await stage(page, "<div id=modal></div><div id=host></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const host = document.getElementById("host");
    const sent = [];
    const teardown = window.__setup(
      { events: { on: () => () => {} },
        sendToBackend: (m) => sent.push(m),
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }),
              showContextMenu: (o) => { (window.__menus ||= []).push(o); return Promise.resolve({ selectedKey: window.__pick === undefined ? null : window.__pick }); },
              createFloatWidget: () => ({ root: host, destroy: () => {}, setPosition: () => {} }) } },
      { enabled: true, showFloatingToggle: true, floatingToggleSize: 44, toast: false },
    );
    const saves = () => sent.filter((m) => m && m.type === "save_settings");
    const before = saves().length;
    host.querySelector("button").click();
    await wait(40);
    const after = saves();
    const res = {
      sentOne: after.length > before,
      // And it carries the new value, not the old one.
      value: after.length ? after[after.length - 1].settings.enabled : null,
      // The off list goes over at startup, or a reload forgets it until the
      // switch is next touched.
      toldChatsOff: sent.some((m) => m && m.type === "set_chats_off"),
    };
    teardown();
    return res;
  });
  await page.close();
  check("flipping it from the button saves to the account", out.sentOne, out);
  check("and sends the value it was flipped to", out.value === false, out);
  check("the off list reaches the backend on startup", out.toldChatsOff, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- one chat is one row, however late its name arrives ----
// The tally was keyed by the name at the moment a retry was counted, so a
// retry before the name came back was filed under a short id and later ones
// under the name: one chat, two rows, neither of them the real total.
console.log("\nretries are tallied per chat, not per label");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const handlers = {};
    // The extension registers a handler per request, so keeping only the last
    // one silently drops the reply the test is trying to deliver.
    const backendCbs = [];
    const asked = [];
    const teardown = window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        sendToBackend: (m) => { if (m && m.type === "get_active_chat") asked.push(m); },
        onBackendMessage: (cb) => { backendCbs.push(cb); return () => {}; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { liveLog: true, toast: false, retryDelayMs: 50, backoffFactor: 1, maxDelayMs: 50,
        jitter: false, maxRetries: 5, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
    );
    // A retry happens before any name has come back.
    handlers.GENERATION_STARTED({ chatId: "c1", generationId: "g1" });
    handlers.GENERATION_ENDED({ chatId: "c1", content: "" });
    await wait(250);

    // The name arrives afterwards, answering the question asked when the chat
    // was first seen.
    const q = asked.find((m) => m.chatId === "c1") || asked[asked.length - 1];
    if (q) for (const cb of backendCbs)
      cb({ type: "active_chat", requestId: q.requestId, chatId: "c1", character: "The Librarian" });
    await wait(60);

    // And a second retry in the same chat, now that the name is known.
    handlers.GENERATION_STARTED({ chatId: "c1", generationId: "g2" });
    handlers.GENERATION_ENDED({ chatId: "c1", content: "" });
    await wait(250);

    // A retry somewhere else, so the block is drawn at all.
    handlers.GENERATION_STARTED({ chatId: "c2", generationId: "g3" });
    handlers.GENERATION_ENDED({ chatId: "c2", content: "" });
    await wait(250);

    [...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent === "Stats").click();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const body = document.getElementById("__lvRetryLogBody");
    const text = (body && body.textContent) || "";
    const rows = [...(body ? body.querySelectorAll("span") : [])]
      .map((e) => (e.textContent || "").trim())
      .filter((t) => /^With |^Chat /.test(t));
    teardown();
    return { text: text.slice(0, 400), rows, named: /With The Librarian/.test(text) };
  });
  await page.close();
  check("the named chat appears once, not split by when its name arrived",
    out.rows.filter((r) => /Librarian/.test(r)).length === 1, out.rows);
  check("and it is named rather than shown as an id", out.named, out.rows);
  check("the unnamed chat still gets a row", out.rows.some((r) => /^Chat /.test(r)), out.rows);
  check("no console errors", errors.length === 0, errors);
}

// ---- the per-chat switch knows which chat you are in ----
// The switch needs a chat id. Taking one only from a chat change or a
// generation leaves the button grayed out when the page loads with a chat
// already open, until the reader leaves and comes back or sends a message. A
// message rendering is what happens when a chat opens, and it carries the id.
console.log("\nthe per-chat switch finds the chat");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const frame = () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const handlers = {};
    const acts = {};
    const teardown = window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: (o) => {
                const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} };
                acts[o.id] = a; return a; } } },
      { toast: false },
    );
    const row = () => document.querySelector("[data-ar-chat-switch]");
    const act = () => row() && row().querySelector("button");
    const state = () => ({
      disabled: act() ? !!act().disabled : null,
      label: act() ? act().textContent.trim() : "",
      note: row() ? (row().textContent || "") : "",
    });

    // The panel is opened having seen nothing at all, which is a fresh load.
    acts["auto-retry-settings"].cb();
    await frame();
    const cold = state();

    // A message renders, which is what happens when a chat is simply open.
    // No CHAT_CHANGED, no generation: this is the case that can stay gray.
    handlers.CHARACTER_MESSAGE_RENDERED &&
      handlers.CHARACTER_MESSAGE_RENDERED({ chatId: "chat-a", messageId: "m1" });
    await frame();
    const afterRender = state();

    // And it still works: switching off names this chat, not another.
    if (act() && !act().disabled) act().click();
    await frame();
    const afterClick = state();

    // Moving to another chat resets the row rather than carrying the state over.
    handlers.CHAT_CHANGED && handlers.CHAT_CHANGED({ chatId: "chat-b" });
    await frame();
    const otherChat = state();

    // Back to the home screen, where there is no chat to switch.
    handlers.CHAT_SWITCHED && handlers.CHAT_SWITCHED({ chatId: null });
    await frame();
    const noChat = state();

    teardown();
    return { cold, afterRender, afterClick, otherChat, noChat };
  });
  await page.close();
  check("with nothing seen yet it says it is waiting, not that you should open a chat",
    out.cold.disabled === true &&
      /waiting to find out which chat/i.test(out.cold.note) &&
      !/open a chat/i.test(out.cold.note), out.cold);
  check("a rendered message is enough to wake it up",
    out.afterRender.disabled === false && /turn off here/i.test(out.afterRender.label), out.afterRender);
  check("and it still switches that chat off",
    /turn on here/i.test(out.afterClick.label), out.afterClick);
  check("another chat starts from on again",
    out.otherChat.disabled === false && /turn off here/i.test(out.otherChat.label), out.otherChat);
  check("and the home screen has nothing to switch",
    out.noChat.disabled === true, out.noChat);
  // No backend in this fixture at all, so this is the host's own word for it.
  // It is as good an answer as the backend's and reads the same way.
  check("and the host saying so is enough for it to say there is no chat",
    /no chat is open/i.test(out.noChat.note), out.noChat.note);
  check("no console errors", errors.length === 0, errors);
}

// ---- the reply a retry threw away is still gettable ----
// Keeping the old reply as a reroll is protection that something else can
// undo: the reader can tidy their rerolls away, and an extension whose whole
// job is tidying them will. So the extension keeps its own copy, which nothing
// outside this tab can reach, and puts it on a tab of its own.
console.log("\nthe reply a retry threw away");
{
  const errors = [];
  const REPLY = "She set the lantern down on the step and looked back at the road one last time.";
  const run = async (opts) => {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button><button aria-label="Next swipe" data-testid="swipe-right">S</button>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const res = await page.evaluate(async ([opts, REPLY]) => {
      const h = {}, acts = {};
      window.__setup(
        { events: { on: (n, f) => { h[n] = f; return () => {}; } },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; acts[o.id] = a; return a; } } },
        Object.assign({ toast: false, retryDelayMs: 5, backoffFactor: 1, maxDelayMs: 5, jitter: false,
          maxRetries: 4, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false,
          liveLog: true, retryOnShort: true, minChars: 4000 }, opts),
      );
      // A reply that is fine to read but too short for the reader's setting, so
      // it is thrown away for a reason that names itself.
      h.GENERATION_STARTED({ chatId: "c1", generationId: "g1" });
      h.STREAM_TOKEN_RECEIVED({ chatId: "c1", generationId: "g1", content: REPLY });
      h.GENERATION_ENDED({ chatId: "c1", generationId: "g1", content: REPLY });
      await new Promise((r) => setTimeout(r, 120));

      const panel = document.getElementById("__lvRetryLog");
      const tab = panel && [...panel.querySelectorAll('[role="tab"]')]
        .find((b) => b.textContent.trim() === "Replaced");
      if (tab) tab.click();
      await new Promise((r) => setTimeout(r, 60));
      const body = document.getElementById("__lvRetryLogBody");
      return {
        hasTab: !!tab,
        shown: body ? body.innerText : "",
      };
    }, [opts, REPLY]);
    await page.close();
    return res;
  };

  const kept = await run({});
  const off = await run({ keepReplaced: false });

  check("the panel has a tab for it", kept.hasTab === true, kept);
  check("the reply that was thrown away is on it", kept.shown.indexOf(REPLY) >= 0, kept.shown.slice(0, 120));
  // Why it went, so a reader deciding whether they want it back can see what
  // the extension objected to.
  check("and what it was thrown away for", /short/i.test(kept.shown), kept.shown.slice(0, 120));
  check("switched off, it keeps nothing and says so",
    off.shown.indexOf(REPLY) < 0 && /switched off/i.test(off.shown), off.shown.slice(0, 160));

  // Switching it off after something is already held has to drop that too, or
  // the promise is only about replies that had not happened yet.
  const page = await browser.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button><button aria-label="Next swipe" data-testid="swipe-right">S</button>');
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const dropped = await page.evaluate(async (REPLY) => {
    const h = {}, acts = {};
    window.__setup(
      { events: { on: (n, f) => { h[n] = f; return () => {}; } },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; acts[o.id] = a; return a; } } },
      { toast: false, retryDelayMs: 5, backoffFactor: 1, maxDelayMs: 5, jitter: false,
        maxRetries: 4, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false,
        liveLog: true, retryOnShort: true, minChars: 4000 },
    );
    h.GENERATION_STARTED({ chatId: "c1", generationId: "g1" });
    h.STREAM_TOKEN_RECEIVED({ chatId: "c1", generationId: "g1", content: REPLY });
    h.GENERATION_ENDED({ chatId: "c1", generationId: "g1", content: REPLY });
    await new Promise((r) => setTimeout(r, 120));
    const show = () => {
      const panel = document.getElementById("__lvRetryLog");
      const tab = panel && [...panel.querySelectorAll('[role="tab"]')]
        .find((b) => b.textContent.trim() === "Replaced");
      if (tab) tab.click();
      const body = document.getElementById("__lvRetryLogBody");
      return body ? body.innerText : "";
    };
    const held = show();
    // Turn it off in the panel and press Save, the way a reader would.
    acts["auto-retry-settings"].cb();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const row = document.querySelector('[data-ar-row="keepReplaced"]');
    const box = row && row.querySelector('input[type="checkbox"]');
    if (box && box.checked) box.click();
    const save = [...document.querySelectorAll("button")]
      .find((b) => b.textContent.trim() === "Save");
    if (save) save.click();
    await new Promise((r) => setTimeout(r, 80));
    return { held, after: show(), flipped: !!box && !box.checked, saved: !!save };
  }, REPLY);
  await page.close();
  check("the check really turned it off and saved",
    dropped.flipped && dropped.saved, dropped);
  check("it was holding the reply first", dropped.held.indexOf(REPLY) >= 0, dropped.held.slice(0, 120));
  check("and switching it off drops what was already held",
    dropped.after.indexOf(REPLY) < 0, dropped.after.slice(0, 160));
  // A generation Lumiverse names no chat for still has its reply kept, and kept
  // somewhere the tab can find again. The store was filed under the sentinel
  // and read back under the empty string, so this was the one case where the
  // reply went in and never came out.
  const noChat = await page2NoChat(browser, REPLY, errors);
  check("a chat with no id of its own keeps its reply too", noChat === true, noChat);

  check("no console errors", errors.length === 0, errors);
}

// One page, one generation carrying no chatId anywhere.
async function page2NoChat(browser, REPLY, errors) {
  const page = await browser.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button><button aria-label="Next swipe" data-testid="swipe-right">S</button>');
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async (REPLY) => {
    const h = {}, acts = {};
    window.__setup(
      { events: { on: (n, f) => { h[n] = f; return () => {}; } },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; acts[o.id] = a; return a; } } },
      { toast: false, retryDelayMs: 5, backoffFactor: 1, maxDelayMs: 5, jitter: false, maxRetries: 4,
        stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false, liveLog: true,
        retryOnShort: true, minChars: 4000 },
    );
    h.GENERATION_STARTED({ generationId: "g1" });
    h.STREAM_TOKEN_RECEIVED({ generationId: "g1", content: REPLY });
    h.GENERATION_ENDED({ generationId: "g1", content: REPLY });
    await new Promise((r) => setTimeout(r, 150));
    const panel = document.getElementById("__lvRetryLog");
    const tab = panel && [...panel.querySelectorAll('[role="tab"]')]
      .find((b) => b.textContent.trim() === "Replaced");
    if (tab) tab.click();
    const body = document.getElementById("__lvRetryLogBody");
    return (body ? body.innerText : "").indexOf(REPLY) >= 0;
  }, REPLY);
  await page.close();
  return out;
}

// ---- the swipe default reaches people who already had settings ----
// Saving writes every setting whether or not it was touched, so a saved copy
// can hold "off" for a reader who never chose it. Left alone, they would go on
// regenerating, which is the retry that can take a good reply away.
//
// Turned on once, and once only: turning it back off afterwards has to stick.
// Read off which button a retry actually clicks, because the switch is applied
// to the settings in memory and the stored copy only changes when Save is
// pressed, so reading storage back would prove nothing either way.
console.log("\nturning swiping on for people who already had settings");
{
  const errors = [];
  const OLD = { retryByNewReroll: false, maxRetries: 4, minChars: 24 };
  const run = async (seed, clearMark) => {
    const c = await browser.newContext();
    const page = await c.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (r) => r.fulfill({ contentType: "text/html", body:
      '<!doctype html><meta charset=utf-8><div id=modal></div>' +
      '<button title="Regenerate" data-testid="regenerate">R</button><button aria-label="Next swipe" data-testid="swipe-right">S</button>' }));
    await page.goto("http://lumiverse.test/");
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const res = await page.evaluate(async ([seed, clearMark]) => {
      const KEY = "lv-auto-retry:settings:v1", MARK = "lv-auto-retry:swipe-first:v1";
      if (clearMark) localStorage.removeItem(MARK);
      else localStorage.setItem(MARK, "1");
      localStorage.setItem(KEY, JSON.stringify(seed));
      const h = {}; const hits = [];
      for (const id of ["regenerate", "swipe-right"])
        document.querySelector("[data-testid=" + id + "]").addEventListener("click", () => hits.push(id));
      window.__setup(
        { events: { on: (n, f) => { h[n] = f; return () => {}; } },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
        { toast: false, retryDelayMs: 5, backoffFactor: 1, maxDelayMs: 5, jitter: false,
          stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
      );
      h.GENERATION_STARTED({ chatId: "c1", generationId: "g1" });
      h.GENERATION_ENDED({ chatId: "c1", generationId: "g1", error: "boom" });
      await new Promise((r) => setTimeout(r, 200));
      return { clicked: hits[0] || null, marked: !!localStorage.getItem(MARK),
               stillStored: JSON.parse(localStorage.getItem(KEY)).minChars };
    }, [seed, clearMark]);
    await c.close();
    return res;
  };

  const migrated = await run(OLD, true);
  const chosen = await run(OLD, false);
  check("an old saved copy retries by swiping now", migrated.clicked === "swipe-right", migrated);
  check("and the once is written down", migrated.marked === true, migrated);
  // Without the marker this would turn itself back on at every reload, leaving
  // the setting unusable for anyone who wants regenerating.
  check("turning it back off sticks", chosen.clicked === "regenerate", chosen);
  // The settings are read before most of the extension exists. A key declared
  // too late throws in there, and the catch around it hands back an empty
  // object, which loses every saved setting without a word.
  check("and the rest of the saved settings survived being read",
    migrated.stillStored === 24 && chosen.stillStored === 24, [migrated, chosen]);
  check("no console errors", errors.length === 0, errors);
}

// ---- a good reply is never re-rolled out from under the reader ----
// Everything here is a way a finished reply that was fine got thrown away. A
// reader lost one after nineteen tries, on a cap set far below that, so these
// cover both halves: not re-rolling what is fine, and not letting the count of
// tries come loose from what it is supposed to limit.
console.log("\nkeeping a reply that was fine");
{
  const errors = [];
  const REPLY = "She set the lantern down on the step and looked back at the road, and the dog followed her in.";

  // A generation runs because something clicked, and comes back the way the
  // host would report it. Nothing is fed in that a real build would not send.
  const loop = async (mode) => {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const res = await page.evaluate(async (mode) => {
      const h = {}; let clicks = 0, gen = 0;
      const bad = (id) => h.GENERATION_ENDED({ chatId: "c1", generationId: id, error: "boom" });
      document.querySelector('[data-testid="regenerate"]').addEventListener("click", () => {
        clicks++;
        if (clicks > 40) return; // the harness's own runaway guard
        const id = "g" + (++gen);
        setTimeout(() => {
          h.GENERATION_STARTED({ chatId: "c1", generationId: id });
          setTimeout(() => {
            bad(id);
            if (mode === "doubleEnd") setTimeout(() => bad(id), 5);
          }, 5);
        }, 5);
      });
      window.__setup(
        { events: { on: (n, f) => { h[n] = f; return () => {}; } },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
        { toast: false, retryDelayMs: 5, backoffFactor: 1, maxDelayMs: 5, jitter: false,
          maxRetries: 2, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
      );
      h.GENERATION_STARTED({ chatId: "c1", generationId: "g0" });
      bad("g0");
      await new Promise((r) => setTimeout(r, 1500));
      return { clicks };
    }, mode);
    await page.close();
    return res;
  };

  const plain = await loop("ordinary");
  const twice = await loop("doubleEnd");
  check("two tries means two tries", plain.clicks === 2, plain);
  // Giving up hands the budget back so the reader's next reply starts fresh.
  // A second ending for the same generation landed after that and took the
  // fresh budget with it, so the cap never held and it ran until something
  // else stopped it.
  check("and still two when the host reports one ending twice",
    twice.clicks === 2, twice);

  // A reply that streamed and is sitting there finished, described three ways
  // by the ending that follows it.
  const ending = async (endPayload) => {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button><button aria-label="Next swipe" data-testid="swipe-right">S</button>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const res = await page.evaluate(async ([endPayload, REPLY]) => {
      const h = {}; let clicks = 0;
      for (const id of ["regenerate", "swipe-right"])
        document.querySelector("[data-testid=" + id + "]").addEventListener("click", () => clicks++);
      window.__setup(
        { events: { on: (n, f) => { h[n] = f; return () => {}; } },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
        { toast: false, retryDelayMs: 5, backoffFactor: 1, maxDelayMs: 5, jitter: false,
          maxRetries: 2, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
      );
      h.GENERATION_STARTED({ chatId: "c1", generationId: "g1" });
      h.STREAM_TOKEN_RECEIVED({ chatId: "c1", generationId: "g1", content: REPLY });
      h.GENERATION_ENDED(Object.assign({ chatId: "c1", generationId: "g1" }, endPayload));
      await new Promise((r) => setTimeout(r, 250));
      return { clicks };
    }, [endPayload, REPLY]);
    await page.close();
    return res;
  };

  const carried = await ending({ content: REPLY });
  const silent = await ending({});
  const blank = await ending({ content: "" });
  check("an ending that carries the reply leaves it alone", carried.clicks === 0, carried);
  check("an ending that carries no text at all leaves it alone", silent.clicks === 0, silent);
  // The one that bit. An empty string is a build saying nothing useful, not a
  // build saying the reply was empty, and the reader is looking at the text.
  check("an ending that reports an empty string leaves it alone too",
    blank.clicks === 0, blank);

  check("no console errors", errors.length === 0, errors);
}

// ---- a retry never clicks the extension's own panel ----
// The button selectors are patterns, not addresses, and the extension's own
// settings are called things like "Retry by adding a new reroll", so its own
// description button for that row matches a broad swipe selector someone
// could type, such as `button[aria-label*="reroll" i]`.
// With the panel open a retry opened a description instead of retrying, and
// the reader watching the log saw the extension do nothing at all.
//
// Three guards were written for this already, all keyed on an id nothing ever
// set, so all three were doing nothing. The panel is opened here and left
// open, which is what somebody watching the log does.
console.log("\na retry never clicks the extension's own panel");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const h = {}, acts = {};
    let clicks = 0;
    document.querySelector('[data-testid="regenerate"]').addEventListener("click", () => clicks++);
    window.__setup(
      { events: { on: (n, f) => { h[n] = f; return () => {}; } },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; acts[o.id] = a; return a; } } },
      { toast: false, retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false,
        maxRetries: 4, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false,
        swipeNextSelector: 'button[aria-label*="reroll" i]' },
    );
    acts["auto-retry-settings"].cb();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (const hdr of document.querySelectorAll('[role="button"][aria-expanded="false"]')) hdr.click();
    await new Promise((r) => setTimeout(r, 60));

    // A broad swipe selector someone could type, which the panel really does
    // hold something for, so this cannot pass by the trap having gone away.
    const SWIPE = 'button[aria-label*="reroll" i]';
    const trap = [...document.querySelectorAll(SWIPE)].filter((e) => e.closest("#modal")).length;

    const before = clicks;
    h.GENERATION_STARTED({ chatId: "B", generationId: "b1" });
    await new Promise((r) => setTimeout(r, 10));
    h.GENERATION_ENDED({ chatId: "B", generationId: "b1", error: "boom" });
    await new Promise((r) => setTimeout(r, 250));
    return { trap, retried: clicks > before, ownUiMarked: !!document.querySelector("[data-ar-ui]") };
  });
  await page.close();
  check("the panel holds something a broad swipe selector matches",
    out.trap > 0, out.trap);
  check("and the retry goes to the host's button, not that one",
    out.retried === true, out);
  check("the extension marks what it owns", out.ownUiMarked === true, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- turning it on and off from the settings ----
// The switch in the settings shows its own state, and Save says "Saved", so
// Save sends no notification about it. The floating button and the Extras
// entry do, since nothing else there shows the change.
console.log("\nturning it off and on from the settings sends no notification");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const acts = {};
    const notes = [];
    window.__setup(
      { events: { on: () => () => {} },
        sendToBackend: (m) => { if (m && m.type === "notify") notes.push(m.text); },
        ui: {
          showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
          registerInputBarAction: (o) => {
            const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} };
            acts[o.id] = a;
            return a;
          },
        } },
      { toast: false, retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, stuckTimeoutMs: 0, idleTimeoutMs: 0 },
    );
    const save = () => [...document.querySelectorAll("#modal button")].find((b) => b.textContent.trim() === "Save").click();
    const box = () => document.querySelector('#modal [data-ar-row="enabled"] input[type=checkbox]');
    acts["auto-retry-settings"].cb();
    await wait(40);
    box().click();
    await wait(20);
    save();
    await wait(40);
    const status = [...document.querySelectorAll("#modal *")].some((n) => n.children.length === 0 && /^Saved\./.test((n.textContent || "").trim()));
    return { notes: notes.slice(), status, off: box().checked === false };
  });
  await page.close();
  check("turning it off and pressing Save sends no notification about it", !out.notes.some((t) => /Auto Retry is (on|off)\./.test(t)), out);
  check("the switch shows it is off, and Save says Saved", out.off && out.status, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- another extension's buttons, and a refusal sent as an error ----
// Another extension can draw its own chat with its own Regenerate button,
// later on the page than the host's. A retry presses the host's. And a
// provider that refuses with an error, such as "prohibited_content", or with
// one of your own refusal phrases, gets a refusal retry, which is what
// Several tries at once takes.
console.log("\nanother extension's buttons, and a refusal sent as an error");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page,
    '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>' +
    '<div data-spindle-extension-root="another_one"><div class="thread">' +
    '<button title="Regenerate" aria-label="Regenerate response">R</button></div></div>');
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const handlers = {};
    const sent = [];
    let backs = [];
    let host = 0;
    let theirs = 0;
    document.querySelector('[data-testid="regenerate"]').addEventListener("click", () => host++);
    document.querySelector('[data-spindle-extension-root] button').addEventListener("click", () => theirs++);
    window.__setup(
      {
        events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        sendToBackend: (m) => sent.push(m),
        onBackendMessage: (fn) => { backs.push(fn); return () => { backs = backs.filter((f) => f !== fn); }; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
      },
      { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 3,
        toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false,
        tryAtOnce: true, tryAtOnceMax: 3, refusalExtraPhrases: "lantern_policy_hit" },
    );
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const answer = (m) => { for (const f of backs.slice()) { try { f(m); } catch (_) {} } };
    const asks = (chatId) => sent.filter((m) => m.type === "try_at_once" && m.chatId === chatId);
    const end = async (chatId, n, body) => {
      handlers.GENERATION_STARTED({ chatId, generationId: chatId + "-" + n });
      handlers.GENERATION_ENDED(Object.assign({ chatId, generationId: chatId + "-" + n }, body));
      await wait(60);
    };

    // The button: an ordinary error, with the other extension's Regenerate
    // later on the page and matching the built-in pattern.
    const matches = [...document.querySelectorAll('[title="Regenerate"], button[aria-label*="regenerate" i]')]
      .filter((e) => e.closest("[data-spindle-extension-root]")).length;
    await end("btn", 0, { error: "the upstream sent back a malformed answer" });
    const pressed = { host, theirs };

    // A provider refusal sent as an error: the first retry presses the
    // button, and the second goes out as several at once.
    const PROHIBITED = "Generation failed: the provider blocked the response (prohibited_content)";
    await end("prohibited", 0, { error: PROHIBITED });
    await end("prohibited", 1, { error: PROHIBITED });
    const prohibitedAsk = asks("prohibited")[0] || null;

    // A reply among the several that is refused with an error is a refusal
    // too: when none pass, the next try goes out at once again.
    if (prohibitedAsk) {
      answer({ type: "at_once", requestId: prohibitedAsk.requestId, stage: "sent", count: 2, from: "kept", messageId: "m2", swipeCount: 2 });
      answer({ type: "at_once", requestId: prohibitedAsk.requestId, stage: "reply", index: 0, error: PROHIBITED });
      answer({ type: "at_once", requestId: prohibitedAsk.requestId, stage: "reply", index: 1, error: PROHIBITED });
      answer({ type: "at_once", requestId: prohibitedAsk.requestId, stage: "done" });
    }
    await wait(80);
    const againAtOnce = asks("prohibited").length;

    // One of your own refusal phrases, in an error.
    await end("mine", 0, { error: "upstream said lantern_policy_hit" });
    await end("mine", 1, { error: "upstream said lantern_policy_hit" });
    const mineAsk = asks("mine").length;
    return { matches, pressed, prohibitedAsk: !!prohibitedAsk, againAtOnce, mineAsk, finalTheirs: theirs };
  });
  await page.close();
  check("the other extension's button matches the built-in pattern", out.matches > 0, out);
  check("a retry presses the host's button, not the other extension's", out.pressed.host === 1 && out.pressed.theirs === 0, out);
  check("a prohibited_content error goes out as several at once on its second try", out.prohibitedAsk === true, out);
  check("and several refused with that error lead to several at once again", out.againAtOnce === 2, out);
  check("an error holding one of your own refusal phrases goes out as several at once too", out.mineAsk === 1, out);
  check("the other extension's button was never pressed", out.finalTheirs === 0, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- finding the button to press ----
// A saved list is a copy of the defaults as they were when it was saved, so it
// can match nothing on a newer Lumiverse while the button sits on screen. The
// built-in list stands behind it. And the host swaps its stop button back for
// its own controls on its own schedule, so a retry that looked once, at the
// wrong instant, called a button missing that appeared a moment later.
console.log("\nfinding the button to press");
{
  const run = async (markup, settings, later) => {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, "<div id=modal></div>" + markup);
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async ([settings, later]) => {
      const h = {};
      let clicks = 0;
      const hook = () => {
        const b = document.querySelector("[data-composer-action=regen] button");
        if (b && !b.__hooked) {
          b.__hooked = true;
          b.addEventListener("click", () => clicks++);
        }
      };
      hook();
      window.__setup(
        { events: { on: (n, f) => { h[n] = f; return () => {}; } },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }) } },
        Object.assign({ toast: false, retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false,
          maxRetries: 4, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false }, settings),
      );
      if (later) {
        // Not there when the retry comes due, there a moment after.
        setTimeout(() => {
          const unit = document.createElement("span");
          unit.setAttribute("data-composer-action", "regen");
          unit.style.display = "contents";
          unit.innerHTML = '<button type="button" aria-label="Neu generieren">R</button>';
          document.body.appendChild(unit);
          hook();
        }, later);
      }
      h.GENERATION_STARTED({ chatId: "B", generationId: "b1" });
      await new Promise((r) => setTimeout(r, 10));
      h.GENERATION_ENDED({ chatId: "B", generationId: "b1", error: "boom" });
      await new Promise((r) => setTimeout(r, (later || 0) + 700));
      return { clicks };
    }, [settings, later]);
    await page.close();
    return { out, errors };
  };
  // Lumiverse's own composer button, labeled in another language, so the only
  // thing that can find it is the host's mark on the action.
  const REGEN = '<span data-composer-action="regen" style="display:contents"><button type="button" aria-label="Neu generieren">R</button></span>';

  const stale = await run(REGEN, {
    regenerateSelector: ".saved-long-ago",
    swipeNextSelector: ".also-saved-long-ago",
    retryByNewReroll: false,
  });
  check("a saved list that matches nothing still reaches the host's button", stale.out.clicks === 1, stale.out);
  check("no console errors", stale.errors.length === 0, stale.errors);

  const late = await run("", {}, 800);
  check("a button that turns up a moment late is still pressed", late.out.clicks === 1, late.out);
  check("no console errors", late.errors.length === 0, late.errors);

  // Lumiverse's own next-swipe arrow, exactly as it renders, hashed class and
  // all. With a retry adding a swipe, which is the default, this is the button
  // pressed, and only the one on the newest message.
  {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const ARROW =
      '<button type="button" class="_btn_12fwn_8" aria-label="Next swipe"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right"><path d="m9 18 6-6-6-6"></path></svg></button>';
    await stage(page, "<div id=modal></div><div class=older>" + ARROW + "</div><div class=newest>" + ARROW + "</div>");
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async () => {
      const h = {};
      const hits = { older: 0, newest: 0 };
      document.querySelector(".older button").addEventListener("click", () => hits.older++);
      document.querySelector(".newest button").addEventListener("click", () => hits.newest++);
      window.__setup(
        { events: { on: (n, f) => { h[n] = f; return () => {}; } },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }) } },
        { toast: false, retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false,
          maxRetries: 4, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false, retryByNewReroll: true },
      );
      h.GENERATION_STARTED({ chatId: "B", generationId: "s1" });
      await new Promise((r) => setTimeout(r, 10));
      h.GENERATION_ENDED({ chatId: "B", generationId: "s1", error: "boom" });
      await new Promise((r) => setTimeout(r, 700));
      return hits;
    });
    await page.close();
    check("Lumiverse's own swipe arrow is pressed on the newest message", out.newest === 1 && out.older === 0, out);
    check("no console errors", errors.length === 0, errors);
  }

  // The same arrows inside Lumiverse's own box for them, with the next arrow
  // saying a new swipe is ready in place of "Next swipe". It is found by the
  // box, and the previous arrow and Regenerate are left alone.
  {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const BOX =
      '<div data-component="SwipeControls"><button type="button" aria-label="Previous swipe">L</button>' +
      '<span>1 / 2</span><button type="button" aria-label="New swipe ready">R</button></div>';
    await stage(page, "<div id=modal></div><div class=older>" + BOX + "</div><div class=newest>" + BOX + "</div>" +
      '<span data-composer-action="regen" style="display:contents"><button type="button" aria-label="Regenerate">G</button></span>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async () => {
      const h = {};
      const hits = { older: 0, newest: 0, previous: 0, regen: 0 };
      document.querySelector(".older button:last-of-type").addEventListener("click", () => hits.older++);
      document.querySelector(".newest button:last-of-type").addEventListener("click", () => hits.newest++);
      document.querySelector(".newest button:first-of-type").addEventListener("click", () => hits.previous++);
      document.querySelector('[data-composer-action="regen"] button').addEventListener("click", () => hits.regen++);
      window.__setup(
        { events: { on: (n, f) => { h[n] = f; return () => {}; } },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }) } },
        { toast: false, retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false,
          maxRetries: 4, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false, retryByNewReroll: true },
      );
      h.GENERATION_STARTED({ chatId: "B", generationId: "s2" });
      await new Promise((r) => setTimeout(r, 10));
      h.GENERATION_ENDED({ chatId: "B", generationId: "s2", error: "boom" });
      await new Promise((r) => setTimeout(r, 700));
      return hits;
    });
    await page.close();
    check("the next arrow in Lumiverse's swipe box is pressed, whatever its label says", out.newest === 1 && out.older === 0 && out.previous === 0 && out.regen === 0, out);
    check("no console errors", errors.length === 0, errors);
  }
}

// ---- an impersonation is not a reply ----
// Impersonate writes your own turn into the input box. Judged as a reply, a turn
// that stopped where you would stop read as cut off and was retried over the
// top of what it had just written. Lumiverse names the kind of generation on
// its start event, and that marks it. On a Lumiverse that names none, the
// press on its Impersonate button does.
console.log("\nan impersonation is not a reply");
{
  const run = async (pressFirst, kind) => {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(
      page,
      "<div id=modal></div>" +
        '<button title="Regenerate" data-testid="regenerate">Regenerate</button>' +
        '<span data-composer-action="oneliner" style="display:contents">' +
        '<button type="button" title="Impersonate: One-liner" aria-label="Impersonate">I</button></span>',
    );
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async ([pressFirst, kind]) => {
      const h = {};
      let clicks = 0;
      document.querySelector('[data-testid="regenerate"]').addEventListener("click", () => clicks++);
      window.__setup(
        { events: { on: (n, f) => { h[n] = f; return () => {}; } },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }) } },
        { toast: false, retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false,
          maxRetries: 4, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false,
          retryOnTruncated: true, retryByNewReroll: false, cutOffAction: "retry" },
      );
      if (pressFirst) document.querySelector('[aria-label="Impersonate"]').click();
      h.GENERATION_STARTED(Object.assign({ chatId: "B", generationId: "i1" }, kind ? { generationType: kind } : {}));
      await new Promise((r) => setTimeout(r, 10));
      // Stops mid-sentence, which is what a cut-off reply looks like.
      h.GENERATION_ENDED({ chatId: "B", generationId: "i1", content: "I lean on the counter and watch the" });
      await new Promise((r) => setTimeout(r, 400));
      return { clicks };
    }, [pressFirst, kind]);
    await page.close();
    return { out, errors };
  };
  const plain = await run(false);
  check("a reply that stops mid-sentence is retried, as it should be", plain.out.clicks === 1, plain.out);
  const imp = await run(true);
  check("the same text after pressing Impersonate is left alone", imp.out.clicks === 0, imp.out);
  // Started without the button, such as by a shortcut or from another tab.
  const named = await run(false, "impersonate");
  check("the same text is left alone when Lumiverse names it an impersonation", named.out.clicks === 0, named.out);
  // Lumiverse's own word outranks a press that started nothing.
  const normal = await run(true, "normal");
  check("a reply Lumiverse names a normal one is retried, even after a press on Impersonate", normal.out.clicks === 1, normal.out);
  check("no console errors", [plain, imp, named, normal].every((r) => r.errors.length === 0),
    [plain, imp, named, normal].map((r) => r.errors));
}

// ---- an impersonation that goes wrong is tried again ----
// With Check an impersonation too on, an impersonation started with the
// Impersonate button in this tab is judged without cut off or very short.
// One that errors or is refused is tried again: what was typed is put back in
// the input box and Impersonate is pressed again. A box typed in since is left
// alone, and so is an impersonation this tab did not see started.
console.log("\nan impersonation that goes wrong is tried again");
{
  const REFUSAL = "I'm sorry, but I can't create that content.";
  const run = async ({ end, kind = "impersonate", press = true, typeAfter = "", over = {} }) => {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(
      page,
      "<div id=modal></div>" +
        '<button title="Regenerate" data-testid="regenerate">Regenerate</button>' +
        '<textarea name="chat-message" style="width:200px;height:40px"></textarea>' +
        '<button type="button" title="Impersonate: One-liner" aria-label="Impersonate">I</button>',
    );
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async ([end, kind, press, typeAfter, over]) => {
      const h = {};
      let regens = 0;
      const box = document.querySelector('textarea[name="chat-message"]');
      // Like Lumiverse: a press reads the box, then clears it.
      const pressedWith = [];
      document.querySelector('[aria-label="Impersonate"]').addEventListener("click", () => {
        pressedWith.push(box.value);
        box.value = "";
      });
      document.querySelector('[data-testid="regenerate"]').addEventListener("click", () => regens++);
      // Lumiverse's notifications, as the panel asked for them.
      const notes = [];
      window.__setup(
        { events: { on: (n, f) => { h[n] = f; return () => {}; } },
          sendToBackend: (m) => { if (m && m.type === "notify") notes.push(m.kind + ": " + m.text); },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }) } },
        Object.assign({ toast: false, retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false,
          maxRetries: 3, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false }, over),
      );
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      box.value = "I lean on the counter.";
      if (press) document.querySelector('[aria-label="Impersonate"]').click();
      h.GENERATION_STARTED({ chatId: "C", generationId: "p1", generationType: kind });
      await wait(10);
      // Lumiverse writes what came back into the box.
      box.value = end.content || "";
      h.GENERATION_ENDED(Object.assign({ chatId: "C", generationId: "p1", impersonateDraft: true }, end));
      if (typeAfter) box.value = typeAfter;
      await wait(400);
      const second = pressedWith.length > 1 ? pressedWith[1] : null;
      // The retry's own impersonation comes back fine.
      if (pressedWith.length > 1) {
        h.GENERATION_STARTED({ chatId: "C", generationId: "p2", generationType: "impersonate" });
        await wait(10);
        box.value = "I lean on the counter and wait for her.";
        h.GENERATION_ENDED({ chatId: "C", generationId: "p2", impersonateDraft: true, content: "I lean on the counter and wait for her." });
        await wait(300);
      }
      return { presses: pressedWith.length, second, regens, notes };
    }, [end, kind, press, typeAfter, over]);
    await page.close();
    return { out, errors };
  };

  const refused = await run({ end: { content: REFUSAL } });
  check("a refused impersonation is tried again", refused.out.presses === 2, refused.out);
  check("with what you had typed put back in the box first", refused.out.second === "I lean on the counter.", refused.out);
  check("and the regenerate button is never pressed for it", refused.out.regens === 0, refused.out);
  check("once the retry comes back fine, nothing more is pressed", refused.out.presses === 2, refused.out);

  const errored = await run({ end: { content: "", error: "the upstream sent back a malformed answer" } });
  check("an impersonation that errors is tried again", errored.out.presses === 2, errored.out);

  // An error that will not fix itself is not tried again, and a warning says
  // why, since nothing else on screen does.
  const hard = await run({ end: { content: "", error: "Request failed (400): the model rejected the request body." }, over: { toast: true } });
  check("an impersonation with a hard failure is not tried again", hard.out.presses === 1, hard.out);
  check("and a warning says why", hard.out.notes.some((n) => /^warning: .*did not retry the impersonation/.test(n)), hard.out);

  const blank = await run({ end: { content: "" } });
  check("a blank impersonation is tried again", blank.out.presses === 2, blank.out);

  const cut = await run({ end: { content: "I lean on the counter and watch the" } });
  check("an impersonation that stops on a word is not tried again", cut.out.presses === 1 && cut.out.regens === 0, cut.out);

  const short = await run({ end: { content: "*nods slowly*" }, over: { retryOnShort: true } });
  check("a short impersonation is not tried again, even with It was very short on", short.out.presses === 1, short.out);

  const openQuote = await run({ end: { content: 'I lean in. "Listen, the ferry leaves at' } });
  check("an impersonation that stops inside an open quote is tried again", openQuote.out.presses === 2, openQuote.out);

  const typed = await run({ end: { content: REFUSAL }, typeAfter: "Never mind, I will write it." });
  check("an input box you typed in is not written over", typed.out.presses === 1, typed.out);

  const off = await run({ end: { content: REFUSAL }, over: { retryImpersonations: false } });
  check("with the switch off, a refused impersonation is left alone", off.out.presses === 1 && off.out.regens === 0, off.out);

  const elsewhere = await run({ end: { content: REFUSAL }, press: false });
  check("an impersonation this tab did not see started is left alone", elsewhere.out.presses === 0 && elsewhere.out.regens === 0, elsewhere.out);

  // Lumiverse in another language: the button's label is translated, and it
  // is found by the mark Lumiverse puts on it in the bar. The input box has no
  // name here, and is found inside the input area instead.
  const translated = await (async () => {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, "<div id=modal></div>" +
      '<div data-component="InputArea"><textarea style="width:200px;height:40px"></textarea>' +
      '<span data-composer-action="oneliner" style="display:contents"><button type="button" title="Imitar: una frase" aria-label="Imitar">I</button></span></div>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async (REFUSAL) => {
      const h = {};
      const box = document.querySelector('[data-component="InputArea"] textarea');
      const pressedWith = [];
      document.querySelector('[aria-label="Imitar"]').addEventListener("click", () => { pressedWith.push(box.value); box.value = ""; });
      window.__setup(
        { events: { on: (n, f) => { h[n] = f; return () => {}; } },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }) } },
        { toast: false, retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 3,
          stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
      );
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      box.value = "Ich winke von der Tür.";
      document.querySelector('[aria-label="Imitar"]').click();
      h.GENERATION_STARTED({ chatId: "T", generationId: "t1" });
      await wait(10);
      box.value = REFUSAL;
      h.GENERATION_ENDED({ chatId: "T", generationId: "t1", content: REFUSAL });
      await wait(400);
      return { presses: pressedWith.length, second: pressedWith[1] || null };
    }, REFUSAL);
    await page.close();
    return { out, errors };
  })();
  check("in another language, the Impersonate button is found by Lumiverse's mark and pressed again", translated.out.presses === 2, translated.out);
  check("and an input box with no name is found, with what you had typed put back", translated.out.second === "Ich winke von der Tür.", translated.out);

  const all = [refused, errored, blank, cut, short, openQuote, typed, off, elsewhere, translated];
  check("no console errors", all.every((r) => r.errors.length === 0), all.map((r) => r.errors));
}

// ---- a reply that stopped partway is a cut-off reply ----
// Two different things look like "words were appearing and then stopped", and
// only one of them belongs to the watchdog that watches for it.
//
// Nothing readable arrived: the generation died on its way out, there is
// nothing to lose, and re-rolling it is the whole point of the watchdog.
//
// Real text arrived and then stopped: what the reader has is a reply cut off
// partway, and whether to re-roll one of those is already a setting. Aborting
// regardless went over that setting's head and threw away writing that was
// really there, which is what a reader hit after switching off the one option
// that named what they were seeing.
console.log("\na reply that stopped partway with text in it");
{
  const errors = [];
  const run = async (opts, streamText, kind) => {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page,
      '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button>' +
      '<button aria-label="Next swipe" data-testid="swipe-right">S</button><button aria-label="Stop generation" data-testid="stop">X</button>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const res = await page.evaluate(async ([opts, streamText, kind]) => {
      const h = {};
      const clicks = [];
      for (const id of ["regenerate", "swipe-right", "stop"])
        document.querySelector("[data-testid=" + id + "]")
          .addEventListener("click", () => clicks.push(id));
      window.__setup(
        { events: { on: (n, fn) => { h[n] = fn; return () => {}; } },
          sendToBackend: () => {},
          onBackendMessage: () => () => {},
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
        Object.assign({ retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false,
          maxRetries: 4, toast: false, pauseWhenFailing: false,
          stuckTimeoutMs: 0, idleTimeoutMs: 120 }, opts),
      );
      h.GENERATION_STARTED({ chatId: "c1", generationId: "g1" });
      // Text arrives, then the stream goes quiet without ever ending.
      h.STREAM_TOKEN_RECEIVED(Object.assign({ chatId: "c1", generationId: "g1", content: streamText }, kind ? { type: kind } : {}));
      await new Promise((r) => setTimeout(r, 400));
      return { clicks };
    }, [opts, streamText, kind || ""]);
    await page.close();
    return res;
  };

  const REAL = "She set the lantern down on the step and looked back at the road, half expecting";
  const withText = await run({ retryOnTruncated: false }, REAL);
  const withTextOn = await run({ retryOnTruncated: true }, REAL);
  // Content-shaped events that carried nothing. sawContent is true for these
  // too, so reading the flag rather than the text would call this a cut-off
  // reply and leave a dead generation sitting there.
  const noText = await run({ retryOnTruncated: false }, "");

  check("with cut-off replies switched off, a reply that stopped partway is left alone",
    withText.clicks.length === 0, withText);
  check("with them switched on it is still re-rolled",
    withTextOn.clicks.indexOf("stop") >= 0 && withTextOn.clicks.length > 1, withTextOn);
  check("and a generation that produced nothing readable is re-rolled either way",
    noText.clicks.indexOf("stop") >= 0 && noText.clicks.length > 1, noText);
  // What the reader loses if this is wrong. A swipe keeps the reply that was
  // there; a regenerate is the one that can take it away.
  check("a retry adds a reroll rather than redoing the reply in place",
    withTextOn.clicks.indexOf("swipe-right") >= 0 &&
      withTextOn.clicks.indexOf("regenerate") < 0, withTextOn);

  // A model can think in bursts with long quiet spells between them. Before
  // any reply text, a quiet spell is given the wait for the first words, so the
  // thinking is not stopped partway.
  const THOUGHT = "the gate is open, so the guard must have left before dawn";
  const thinking = await run({ stuckTimeoutMs: 1500 }, THOUGHT, "reasoning");
  const thinkingNoWait = await run({ stuckTimeoutMs: 0 }, THOUGHT, "reasoning");
  check("a quiet spell while the model is thinking is not called a stall", thinking.clicks.length === 0, thinking);
  check("with the wait for the first words off, the stall wait still applies", thinkingNoWait.clicks.indexOf("stop") >= 0, thinkingNoWait);

  check("no console errors", errors.length === 0, errors);
}

// ---- telling the backend again after it restarts ----
// The backend keeps the on and off switch and the list of chats the reader
// turned Auto Retry off in. Both arrive over the bridge
// and none of them survives the backend coming back, which happens on its own:
// a tab closed and opened again is enough. It cannot look them up either, since
// its own read runs before it knows whose settings to read.
//
// It says backend_ready when it comes up, and this is the panel answering
// that, so a chat switched off stays off.
console.log("\ntelling the backend again after it restarts");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div>");
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const sent = [];
    const backs = [];
    const onBack = (m) => { for (const fn of backs.slice()) fn(m); };
    window.__setup(
      {
        events: { on: () => () => {} },
        sendToBackend: (m) => sent.push(m),
        // Every listener, not the last one. The extension registers several and
        // opening the panel adds more, so keeping one drops the handler under
        // test. The host delivers to all of them, and so does this.
        onBackendMessage: (fn) => { backs.push(fn); return () => {}; },
        ui: {
          showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
          registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }),
        },
      },
      { refusalNote: true, refusalExtraPhrases: "lantern => lamp", toast: false },
    );
    await new Promise((r) => setTimeout(r, 60));
    const types = () => sent.map((m) => m && m.type);
    const atStart = types();
    sent.length = 0;
    // The backend comes back up and announces itself.
    onBack({ type: "backend_ready" });
    await new Promise((r) => setTimeout(r, 60));
    const afterRestart = types();
    const settings = sent.find((m) => m && m.type === "set_settings");
    return {
      atStart,
      afterRestart,
      rulesSent: settings ? settings.settings.refusalExtraPhrases : null,
      swapOn: settings ? settings.settings.refusalNote : null,
    };
  });
  await page.close();

  check("the backend is armed when the panel starts",
    out.atStart.indexOf("set_settings") >= 0 && out.atStart.indexOf("set_chats_off") >= 0,
    out.atStart);
  check("a restart gets the settings again",
    out.afterRestart.indexOf("set_settings") >= 0, out.afterRestart);
  check("and the chats switched off with them",
    out.afterRestart.indexOf("set_chats_off") >= 0, out.afterRestart);
  check("the rules really go, not an empty object",
    out.rulesSent === "lantern => lamp" && out.swapOn === true,
    [out.rulesSent, out.swapOn]);
  // Coming back up is not a reason to write to the account: the stored copy is
  // already right, and another device may be saving over it at the same moment.
  check("nothing is written to the account over it",
    out.afterRestart.indexOf("save_settings") < 0, out.afterRestart);
  check("no console errors", errors.length === 0, errors);
}

// An edit in the open panel changes the settings as it is typed and is rolled
// back if the panel is dismissed. A restart landing in the middle of that would
// hand the backend the edit, which then runs on a setting nobody saved, and
// goes on running on it after the reader closes the panel on it.
console.log("\na restart while the panel has unsaved edits");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div>");
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const frame = () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const sent = [];
    const backs = [];
    const onBack = (m) => { for (const fn of backs.slice()) fn(m); };
    let openPanel = null;
    window.__setup(
      {
        events: { on: () => () => {} },
        sendToBackend: (m) => sent.push(m),
        // Every listener, not the last one. The extension registers several and
        // opening the panel adds more, so keeping one drops the handler under
        // test. The host delivers to all of them, and so does this.
        onBackendMessage: (fn) => { backs.push(fn); return () => {}; },
        ui: {
          showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
          // The settings entry, not Retry with a note, which is in the same
          // menu while the floating button is off.
          registerInputBarAction: (o) => {
            const a = { onClick: (cb) => { if (!o || o.id === "auto-retry-settings") openPanel = cb; return () => {}; }, destroy: () => {} };
            return a;
          },
        },
      },
      { refusalNote: false, refusalExtraPhrases: "lantern => lamp", toast: false },
    );
    openPanel();
    await frame();
    // Tick "Send a note with a refusal retry" and do not press Save.
    const root = document.getElementById("modal");
    let ticked = false;
    for (const box of root.querySelectorAll("input[type=checkbox]")) {
      const row = box.closest("[data-ar-row]");
      if (row && /Send a note with a refusal retry/.test(row.textContent)) {
        box.click();
        ticked = true;
        break;
      }
    }
    await frame();
    sent.length = 0;
    onBack({ type: "backend_ready" });
    await frame();
    const msg = sent.find((m) => m && m.type === "set_settings");
    return { ticked, swapOn: msg ? msg.settings.refusalNote : "no message" };
  });
  await page.close();

  check("the box really was ticked", out.ticked, out);
  check("the backend is told what was saved, not what is being typed",
    out.swapOn === false, out.swapOn);
  check("no console errors", errors.length === 0, errors);
}

// ---- the sub-headings on a small phone ----
// The headings that break the long sections up are 11px uppercase with letter
// spacing, which is the widest way to set a short line. On a narrow screen a
// heading that wraps to two lines reads as two headings, and one that runs off
// the side takes the panel's scrollbar sideways with it. Measured at 320px,
// which is the narrowest phone still in use, with every section opened so the
// ones inside a shut section are measured too.
console.log("\nthe sub-headings on a small phone");
{
  const HEADINGS = [
    "When it gives up",
    "How long it waits between tries",
    "Broken replies",
    "Replies that freeze",
    "What counts as one",
    "Wording you supply",
    "How far it looks",
    "For the whole list",
  ];
  const at = async (viewport, touch) => {
    const { out, errors } = await inPanel(
      browser,
      // Both switches on, or the rows these headings cover are hidden and a
      // heading with nothing under it measures zero high and proves nothing.
      { viewport, touch, settings: { retryOnRefusal: true, refusalNote: true } },
      (page) =>
        page.evaluate(async (wanted) => {
          const frame = () =>
            new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]'))
            h.click();
          await frame();
          const root = document.getElementById("modal");
          const scroller = root.querySelector("div[style*='overflow-y']");
          const right = scroller.getBoundingClientRect().right;
          const rows = [];
          root.querySelectorAll("div").forEach((d) => {
            const t = (d.textContent || "").trim();
            if (wanted.indexOf(t) < 0 || rows.some((r) => r.text === t)) return;
            const cs = getComputedStyle(d);
            const r = d.getBoundingClientRect();
            const note = d.nextElementSibling;
            const nr = note ? note.getBoundingClientRect() : null;
            rows.push({
              text: t,
              lines: Math.round(r.height / parseFloat(cs.lineHeight || cs.fontSize)),
              size: parseFloat(cs.fontSize),
              over: Math.round(Math.max(r.right - right, nr ? nr.right - right : 0)),
            });
          });
          const label = root.querySelector("[data-ar-row] span");
          return {
            rows,
            panel: Math.round(scroller.getBoundingClientRect().width),
            sideways: scroller.scrollWidth - scroller.clientWidth,
            page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            labelSize: label ? parseFloat(getComputedStyle(label).fontSize) : 0,
          };
        }, HEADINGS),
    );
    return { ...out, errors };
  };

  const phone = await at({ width: 320, height: 568 }, true);
  const desk = await at({ width: 1280, height: 900 }, false);

  // If this ever reads near 980 the page has lost its viewport meta and the
  // rest of this block is measuring a desktop layout.
  check("the phone really is laid out as a phone", phone.panel < 340, phone.panel);
  check("every heading is there to measure",
    phone.rows.length === HEADINGS.length,
    phone.rows.map((r) => r.text));
  check("none of them wraps to a second line",
    phone.rows.every((r) => r.lines === 1),
    phone.rows.filter((r) => r.lines !== 1));
  check("none of them runs off the side",
    phone.rows.every((r) => r.over <= 0),
    phone.rows.filter((r) => r.over > 0));
  check("and the panel does not scroll sideways",
    phone.sideways === 0 && phone.page === 0, [phone.sideways, phone.page]);
  // A heading that reads the same size as the rows under it is not a heading.
  check("a heading is smaller than the rows it covers",
    phone.rows.every((r) => r.size < phone.labelSize),
    [phone.rows[0] && phone.rows[0].size, phone.labelSize]);
  check("the same holds on a desktop",
    desk.rows.length === HEADINGS.length &&
      desk.rows.every((r) => r.lines === 1 && r.over <= 0) &&
      desk.sideways === 0,
    desk);
  check("no console errors",
    phone.errors.length === 0 && desk.errors.length === 0,
    phone.errors.concat(desk.errors));
}

// ---- a reply that arrived with none of its events ----
// Everything the extension knows about a generation comes over Lumiverse's
// socket, and a tab in the background can miss those outright. They are not
// held and redelivered, they are gone. A real report: the generation started,
// nothing else ever arrived, and 180 seconds later it was re-rolled as stuck
// while the finished reply sat on the page.
//
// So the page is checked before a watchdog acts. Staged the way it happened:
// a start event, then silence, while the reply appears in the chat behind it.
console.log("\na reply that arrived with none of its events");
{
  const errors = [];
  // landed is the reply turning up on the page during the silence, which is
  // what a backgrounded tab comes back to.
  const run = async ({ landed }) => {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page,
      '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button>' +
      '<button aria-label="Next swipe" data-testid="swipe-right">S</button><button aria-label="Stop generation" data-testid="stop">X</button>' +
      '<div id=chat><div data-component="MessageContent">Marisol waited by the gate.</div></div>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const res = await page.evaluate(async (landed) => {
      const h = {};
      const clicks = [];
      for (const id of ["regenerate", "swipe-right", "stop"])
        document.querySelector("[data-testid=" + id + "]")
          .addEventListener("click", () => clicks.push(id));
      window.__setup(
        { events: { on: (n, fn) => { h[n] = fn; return () => {}; } },
          sendToBackend: () => {},
          onBackendMessage: () => () => {},
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
        { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false,
          maxRetries: 5, toast: false, pauseWhenFailing: false, liveLog: true,
          stuckTimeoutMs: 300, idleTimeoutMs: 0 },
      );
      h.GENERATION_STARTED({ chatId: "c1", generationId: "g1" });
      if (landed === "other card") {
        // Another extension puts a card inside the last reply, the way
        // Lumiverse wraps anything an extension injects. Not the model's words.
        const card = document.createElement("div");
        card.setAttribute("data-spindle-ext", "someone_else");
        card.textContent = "New text from Ines: on my way, the ferry docked early.";
        document.querySelector("#chat [data-component=MessageContent]").appendChild(card);
      } else if (landed === "other chat") {
        // Another extension's own copy of a chat gets a reply.
        const part = document.createElement("div");
        part.setAttribute("data-spindle-extension-root", "someone_else");
        part.innerHTML = '<div data-component="MessageContent">Ines: on my way, the ferry docked early and the van is out front.</div>';
        document.body.appendChild(part);
      } else if (landed) {
        // The reply lands. No token event, no ending: the tab was not there to
        // be told, and nothing repeats it afterwards.
        const el = document.createElement("div");
        el.setAttribute("data-component", "MessageContent");
        el.textContent = landed === "placeholder"
          // What a build that fills the bubble while it waits puts there. Not
          // a reply, and counting it as one would stand the watchdog down on
          // every generation.
          ? "..."
          : "She pushed the gate open and the dogs came running.";
        document.getElementById("chat").appendChild(el);
      }
      await new Promise((r) => setTimeout(r, 600));
      const log = document.getElementById("__lvRetryLog");
      return { clicks, log: log ? log.textContent || "" : "" };
    }, landed);
    await page.close();
    return res;
  };

  const arrived = await run({ landed: true });
  const nothing = await run({ landed: false });
  const holding = await run({ landed: "placeholder" });
  const otherCard = await run({ landed: "other card" });
  const otherChat = await run({ landed: "other chat" });

  check("a reply the tab was never told about is not re-rolled",
    arrived.clicks.length === 0, arrived.clicks);
  check("and the panel says what happened",
    /never heard it arrive/i.test(arrived.log), arrived.log);
  // The other half, or the guard would just be the stuck watchdog switched off.
  check("a generation that really produced nothing is still re-rolled",
    nothing.clicks.indexOf("stop") >= 0 && nothing.clicks.length > 1, nothing.clicks);
  check("and a bubble holding a placeholder is not mistaken for a reply",
    holding.clicks.indexOf("stop") >= 0 && holding.clicks.length > 1, holding.clicks);
  check("and another extension's card inside the last reply is not mistaken for one",
    otherCard.clicks.indexOf("stop") >= 0 && otherCard.clicks.length > 1, otherCard.clicks);
  check("and neither is a reply in another extension's own chat",
    otherChat.clicks.indexOf("stop") >= 0 && otherChat.clicks.length > 1, otherChat.clicks);

  check("no console errors", errors.length === 0, errors);
}

// ---- a reply that finished while the tab was asleep ----
// A watchdog measures a silence, and it can only do that while the page is
// running. A background tab has its timers held back, and a tab the browser
// freezes runs nothing at all and then delivers everything at once when the
// reader comes back. The watchdog then comes due on a generation whose ending
// is still queued behind it, halts a reply that had finished, and re-rolls it.
// Leaving the tab and coming back was enough to lose one.
//
// A frozen tab cannot be staged here, but what it looks like from inside the
// page can: the clock jumps forward while a timer is pending, so the timer
// comes back long after it asked to. That is the whole signal the guard reads.
console.log("\na reply that finished while the tab was asleep");
{
  const errors = [];
  // jumpMs is how far the clock moves while the stuck watchdog is pending.
  // endAfter, when set, is a reply arriving normally once the page is running
  // again, which is the case the reader hit.
  const run = async ({ jumpMs, endAfter }) => {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page,
      '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button>' +
      '<button aria-label="Next swipe" data-testid="swipe-right">S</button><button aria-label="Stop generation" data-testid="stop">X</button>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const res = await page.evaluate(async ([jumpMs, endAfter]) => {
      const h = {};
      const clicks = [];
      const lines = [];
      for (const id of ["regenerate", "swipe-right", "stop"])
        document.querySelector("[data-testid=" + id + "]")
          .addEventListener("click", () => clicks.push(id));
      window.__setup(
        { events: { on: (n, fn) => { h[n] = fn; return () => {}; } },
          sendToBackend: () => {},
          onBackendMessage: () => () => {},
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
        { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false,
          maxRetries: 4, toast: false, pauseWhenFailing: false, liveLog: true,
          stuckTimeoutMs: 400, idleTimeoutMs: 0 },
      );
      const readLog = () => {
        const el = document.getElementById("__lvRetryLog");
        return el ? el.textContent || "" : "";
      };
      h.GENERATION_STARTED({ chatId: "c1", generationId: "g1", messageId: "m1" });
      // The page stops running here. From inside, that is the clock moving on
      // while nothing of ours got to run.
      const realNow = Date.now;
      if (jumpMs) Date.now = () => realNow.call(Date) + jumpMs;
      // Long enough for the watchdog to come due late, and short of the fresh
      // wait it starts in place of judging.
      await new Promise((r) => setTimeout(r, 500));
      Date.now = realNow;
      lines.push(readLog());
      const afterSleep = clicks.slice();
      if (endAfter) {
        // Awake again, and the ending that was queued behind the watchdog
        // finally arrives, well inside the fresh wait.
        h.GENERATION_ENDED({ chatId: "c1", generationId: "g1", messageId: "m1",
          content: "Marisol pushed the door open and the cold came in with her." });
      }
      // Past the point the fresh wait would have run out, so a watchdog still
      // armed on a reply that has ended would have shown itself by now.
      await new Promise((r) => setTimeout(r, 600));
      return { afterSleep, clicks, log: lines.join(" ") };
    }, [jumpMs, endAfter]);
    await page.close();
    return res;
  };

  const slept = await run({ jumpMs: 60000, endAfter: true });
  const awake = await run({ jumpMs: 0, endAfter: false });

  check("a reply is not halted over a wait the page slept through",
    slept.afterSleep.length === 0, slept.afterSleep);
  check("and the ending that was queued behind it is taken normally",
    slept.clicks.length === 0, slept.clicks);
  check("the panel says why the wait started again",
    /asleep for part of the wait/i.test(slept.log), slept.log);
  // The other half. A guard that simply switched the watchdog off would pass
  // both checks above and leave a genuinely stuck reply sitting there.
  check("a page that stayed awake still catches a stuck reply",
    awake.clicks.indexOf("stop") >= 0 && awake.clicks.length > 1, awake.clicks);

  check("no console errors", errors.length === 0, errors);
}

// ---- walking out of a chat without the host saying so ----
// The id the row shows is learned from things happening in a chat: a reply, a
// message rendering, a switch event. Going to the home screen is none of those,
// and on a build that says nothing when you leave, the row went on naming the
// chat you had walked away from and offering to switch Auto Retry off in it.
//
// Opening the panel asks outright now, so the answer is what the row shows.
// The stub answers from __cur, which is what the host would be asked, and
// resolved stays true throughout: a backend that could look and found no chat
// open is a different answer from one that could not look, and only the first
// may clear anything.
console.log("\nleaving a chat with nothing said about it");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button>');
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    window.__acts = {}; window.__handlers = {};
    const sent = [], listeners = [];
    const deliver = (m) => listeners.slice().forEach((f) => { try { f(m); } catch (_) {} });
    window.__cur = null;
    window.__canLook = true;
    window.__setup({
      events: { on: (n, f) => { window.__handlers[n] = f; return () => {}; } },
      sendToBackend: (m) => {
        sent.push(m);
        if (m && m.type === "get_active_chat") {
          const id = m.chatId || window.__cur;
          setTimeout(() => deliver({ type: "active_chat", requestId: m.requestId,
            chatId: id, character: id === "c-open" ? "Marisol" : null,
            resolved: window.__canLook, hasCharacter: id === "c-open" }), 0);
        }
      },
      onBackendMessage: (cb) => {
        listeners.push(cb);
        return () => { const i = listeners.indexOf(cb); if (i >= 0) listeners.splice(i, 1); };
      },
      ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; window.__acts[o.id] = a; return a; } },
    }, { toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0 });

    const tick = () => new Promise((r) => setTimeout(r, 80));
    const root = () => document.getElementById("modal");
    const row = () => root().querySelector("[data-ar-chat-switch]");
    const act = () => row() && row().querySelector("button");
    const state = () => ({
      disabled: act() ? !!act().disabled : null,
      label: act() ? act().textContent.trim() : "",
      note: row() ? (row().innerText || "") : "",
    });
    const openPanel = async () => {
      window.__acts["auto-retry-settings"].cb();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await tick(); await tick();
    };
    const shutPanel = () => {
      const x = [...root().querySelectorAll("button")].find((b) => /^(Close|Done)$/i.test(b.textContent.trim()));
      if (x) x.click();
      root().innerHTML = "";
    };

    const res = {};
    // Nothing known yet, which is a fresh load with the chats permission not
    // answering. Kept apart from the home screen below on purpose.
    window.__canLook = false;
    await openPanel();
    res.cold = state();
    shutPanel();
    window.__canLook = true;

    // In a chat, reached the way a reader reaches one.
    window.__cur = "c-open";
    window.__handlers.CHARACTER_MESSAGE_RENDERED({ chatId: "c-open", messageId: "m1" });
    await tick();
    await openPanel();
    res.inChat = state();
    res.namesTheChat = /Marisol/.test(row() ? row().innerText : "");
    shutPanel();

    // Gone to the home screen. The host says nothing at all about it, which is
    // the whole point: no CHAT_CHANGED, no CHAT_SWITCHED, no generation.
    window.__cur = null;
    const before = sent.filter((m) => m.type === "get_active_chat").length;
    await openPanel();
    res.asked = sent.filter((m) => m.type === "get_active_chat").length > before;
    res.homeScreen = state();
    shutPanel();

    // And the other answer: a backend that could not look must change nothing,
    // or a refused chats permission would gray the row out for everybody.
    window.__cur = "c-open";
    window.__handlers.CHARACTER_MESSAGE_RENDERED({ chatId: "c-open", messageId: "m2" });
    await tick();
    window.__canLook = false;
    window.__cur = null;
    await openPanel();
    res.cannotLook = state();
    return res;
  });
  await page.close();
  check("in a chat the row is live and names it",
    out.inChat.disabled === false && /turn off here/i.test(out.inChat.label) && out.namesTheChat, out.inChat);
  check("opening the panel asks which chat is open, even knowing one already",
    out.asked === true, out.asked);
  check("on the home screen the row has nothing to switch",
    out.homeScreen.disabled === true, out.homeScreen);
  check("and it stops naming the chat you left",
    !/Marisol/.test(out.homeScreen.note), out.homeScreen.note);
  // Being told there is no chat and never having been told anything both gray
  // the row out, and they are not the same thing to read. "Waiting to find out
  // which chat this is" in front of somebody on the home screen describes a
  // fault that is not happening.
  check("and says there is no chat rather than that it is still working it out",
    /no chat is open/i.test(out.homeScreen.note) &&
      !/waiting to find out/i.test(out.homeScreen.note), out.homeScreen.note);
  // The guard on the whole thing. "I could not look" is not "no chat".
  check("a backend that cannot look changes nothing",
    out.cannotLook.disabled === false && /turn off here/i.test(out.cannotLook.label), out.cannotLook);
  check("and having been told nothing still says it is working it out",
    /waiting to find out/i.test(out.cold.note) && !/no chat is open/i.test(out.cold.note), out.cold.note);
  check("no console errors", errors.length === 0, errors);
}

// ---- an answer that lands after you have moved on ----
// Asking which chat is open and asking who a named chat is with are the same
// question over the bridge, told apart by what was asked for. Acting on both
// as if they said "you are here" walked the panel back into a chat the user had
// already left, and the answer to a question nobody answers has to stop
// listening at some point or every switch leaves a handler behind.
console.log("\nan answer that lands after a chat event");
{
  // The panel asks which chat is open, and the answer is held back. Before it
  // lands, an event names a chat. The answer is older than the event, so a
  // "none" in it must not put the row back on "No chat is open", and a chat it
  // names must not replace the one the event named.
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button>');
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    window.__acts = {}; window.__handlers = {};
    const held = [], listeners = [];
    const deliver = (m) => listeners.slice().forEach((f) => { try { f(m); } catch (_) {} });
    window.__setup({
      events: { on: (n, f) => { window.__handlers[n] = f; return () => {}; } },
      sendToBackend: (m) => { if (m && m.type === "get_active_chat") held.push(m); },
      onBackendMessage: (cb) => {
        listeners.push(cb);
        return () => { const i = listeners.indexOf(cb); if (i >= 0) listeners.splice(i, 1); };
      },
      ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; window.__acts[o.id] = a; return a; } },
    }, { toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0 });
    const tick = () => new Promise((r) => setTimeout(r, 80));
    const row = () => document.getElementById("modal").querySelector("[data-ar-chat-switch]");
    const act = () => row() && row().querySelector("button");
    const state = () => ({
      disabled: act() ? !!act().disabled : null,
      note: row() ? (row().innerText || "") : "",
    });
    const answer = (m, chatId, name) =>
      deliver({ type: "active_chat", requestId: m.requestId, chatId: chatId, character: name || null, resolved: true, hasCharacter: !!name });
    const where = () => held.filter((m) => !m.chatId);

    window.__acts["auto-retry-settings"].cb();
    await tick();
    const asked = where().slice();
    window.__handlers.CHARACTER_MESSAGE_RENDERED({ chatId: "c-new", messageId: "m1" });
    await tick();
    // Every "which chat is open" asked before the event, answered "none".
    asked.forEach((m) => answer(m, null));
    await tick();
    const afterNone = state();
    // Asked again, from inside that chat this time. An event moves to another
    // chat, and the older answer names a third.
    document.getElementById("modal").innerHTML = "";
    const before = where().length;
    window.__acts["auto-retry-settings"].cb();
    await tick();
    const again = where().slice(before);
    window.__handlers.CHARACTER_MESSAGE_RENDERED({ chatId: "c-next", messageId: "m2" });
    await tick();
    again.forEach((m) => answer(m, "c-old", "Bartholomew"));
    await tick();
    // Built again, so the row names whichever chat the panel now holds.
    document.getElementById("modal").innerHTML = "";
    window.__acts["auto-retry-settings"].cb();
    await tick();
    return { asked: asked.length, again: again.length, afterNone, afterOther: state() };
  });
  await page.close();
  check("the panel asked which chat is open before the event", out.asked > 0, out.asked);
  check("an older \"none\" leaves the row live in the chat the event named",
    out.afterNone.disabled === false && !/no chat is open/i.test(out.afterNone.note), out.afterNone);
  check("and asked again on opening the panel", out.again > 0, out.again);
  check("an older answer naming another chat does not replace it",
    out.afterOther.disabled === false && !/Bartholomew/.test(out.afterOther.note), out.afterOther);
  check("no console errors", errors.length === 0, errors);
}

console.log("\na late answer cannot drag you back");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const frame = () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const handlers = {};
    const acts = {};
    const asked = [];
    // Live listeners, counted rather than collected: one that never drops off
    // is the whole point of this block.
    let live = [];
    const teardown = window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        sendToBackend: (m) => { if (m && m.type === "get_active_chat") asked.push(m); },
        onBackendMessage: (cb) => {
          live.push(cb);
          return () => { live = live.filter((x) => x !== cb); };
        },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: (o) => {
                const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} };
                acts[o.id] = a; return a; } } },
      { toast: false },
    );
    const answer = (m) => { for (const cb of live.slice()) cb(m); };
    const forChat = (id) => asked.find((m) => m.chatId === id);
    const label = () => {
      const row = document.querySelector("[data-ar-chat-switch]");
      const span = row && row.querySelector("span");
      return span ? (span.textContent || "").trim() : "";
    };

    acts["auto-retry-settings"].cb();
    await frame();

    // In one chat, then away to another before the first answer comes back.
    handlers.CHARACTER_MESSAGE_RENDERED({ chatId: "chat-a", messageId: "m1" });
    await frame();
    handlers.CHARACTER_MESSAGE_RENDERED({ chatId: "chat-b", messageId: "m2" });
    await frame();

    // The answer about the chat left behind arrives now.
    const qa = forChat("chat-a");
    answer({ type: "active_chat", requestId: qa && qa.requestId, chatId: "chat-a", character: "The Archivist" });
    await frame();
    const afterLate = label();

    // And the answer about the chat actually open names it.
    const qb = forChat("chat-b");
    answer({ type: "active_chat", requestId: qb && qb.requestId, chatId: "chat-b", character: "The Cartographer" });
    await frame();
    const afterOwn = label();

    // Handlers do not pile up: five switches, five answers, back where it
    // started. The baseline is whatever the extension keeps registered for the
    // life of the session, which this is not trying to count.
    const base = live.length;
    for (const id of ["c1", "c2", "c3", "c4", "c5"])
      handlers.CHARACTER_MESSAGE_RENDERED({ chatId: id, messageId: id });
    await frame();
    const waiting = live.length;
    for (const id of ["c1", "c2", "c3", "c4", "c5"]) {
      const q = forChat(id);
      answer({ type: "active_chat", requestId: q && q.requestId, chatId: id, character: null });
    }
    await frame();
    const settled = live.length;

    // A question nobody ever answers, left outstanding on the way out.
    handlers.CHARACTER_MESSAGE_RENDERED({ chatId: "c9", messageId: "c9" });
    await frame();
    const pending = live.length;
    teardown();
    await frame();
    return { afterLate, afterOwn, base, waiting, settled, pending, after: live.length,
      askedFor: asked.map((m) => m.chatId) };
  });
  await page.close();
  check("an answer about the chat you left does not become where you are",
    out.afterLate === "This chat", out);
  check("and the answer about the chat you are in still names it",
    out.afterOwn === "This chat, with The Cartographer", out);
  check("each switch asks once", out.waiting === out.base + 5, out);
  check("and each answer takes its handler away", out.settled === out.base, out);
  check("an outstanding question was really left open", out.pending === out.base + 1, out);
  check("teardown drops every handler, answered or not", out.after === 0, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- the per-chat switch has to be reachable ----
// It lived only in the floating button's hold menu, and that button is off by
// default, so on a stock install there was no way to reach it at all.
console.log("\nper-chat switch, in the panel");
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async () => {
      const row = () => document.querySelector("[data-ar-chat-switch]");
      const act = () => row() && row().querySelector("button");
      const present = !!row();
      // With no chat open there is nothing to switch, and it says so rather
      // than offering a button that would do nothing.
      const noChat = { disabled: act() ? act().disabled : null, text: row() ? row().textContent : "" };
      return { present, noChat, label: act() ? act().textContent.trim() : "" };
    }),
  );
  check("the switch is in the panel, not only behind the floating button", out.present, out);
  check("and is not offered when no chat is open", out.noChat.disabled === true, out.noChat);
  check("saying it is waiting, rather than telling you to do what you have done",
    /waiting to find out which chat/i.test(out.noChat.text) &&
      !/open a chat/i.test(out.noChat.text),
    out.noChat.text.slice(0, 90));
  check("no console errors", errors.length === 0, errors);
}

// ---- the search box stays quiet ----
// It sits alone above the scroll area with nothing beside it to be told apart
// from, and it answers every keystroke by filtering the list underneath, so it
// wears none of the marks the rows below it do.
console.log("\nthe search box stays quiet");
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async () => {
      const settle = () => new Promise((r) => setTimeout(r, 260));
      const search = document.querySelector('input[type="search"]');
      const row = [...document.querySelectorAll('[data-ar-row] input[type="number"], [data-ar-row] input[type="text"]')]
        .find((el) => el.offsetParent !== null);
      const res = { found: !!search };
      if (!search || !row) return res;
      const rest = getComputedStyle(search).borderTopColor;
      search.dispatchEvent(new PointerEvent("pointerenter", { bubbles: true }));
      await settle();
      res.noHoverLift = getComputedStyle(search).borderTopColor === rest;
      search.focus({ preventScroll: true });
      await settle();
      res.noRing = getComputedStyle(search).boxShadow === "none";
      res.noBorderTint = getComputedStyle(search).borderTopColor === rest;
      search.blur();
      // The rows below still take both, so this is the search box being quiet
      // rather than the marks having come off everything.
      row.focus({ preventScroll: true });
      await settle();
      res.rowsStillMarked = getComputedStyle(row).boxShadow !== "none";
      row.blur();
      return res;
    }),
  );
  check("the search box is there to check", out.found, out);
  check("it does not lift under the pointer", out.noHoverLift, out);
  check("it takes no ring on focus", out.noRing, out);
  check("nor a tinted border", out.noBorderTint, out);
  check("while the rows below it still take both", out.rowsStillMarked, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- the browser's spinner is off our number boxes, and only ours ----
// The arrows a browser draws on a number box are its own, not the theme's, so
// on a dark panel they arrive as gray chevrons belonging to no design here. The
// value is typed and a focused box still steps with the arrow keys.
//
// The rule lives in a stylesheet on the host's page, so the half that matters
// is that it is scoped to an attribute of ours and cannot reach a number box
// belonging to Lumiverse.
console.log("\nthe number box spinner");
{
  const { out, errors } = await inPanel(browser, {}, async (page) => {
    await page.evaluate(async () => {
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      // A number box the host might have, outside anything of ours.
      const theirs = document.createElement("input");
      theirs.type = "number";
      theirs.id = "not-ours";
      theirs.value = "5";
      document.body.appendChild(theirs);
    });
    return page.evaluate(() => {
      const ours = [...document.querySelectorAll('[data-ar-row] input[type="number"]')]
        .find((el) => el.offsetParent !== null);
      const theirs = document.getElementById("not-ours");
      // Read off the input rather than off the spinner pseudo-element, which
      // reports the same thing for both whether the rule applies or not. The
      // input's own appearance is the rule: textfield is a number box with the
      // browser's arrows suppressed, auto is one that still has them.
      const appearance = (el) => getComputedStyle(el).appearance;
      const res = {};
      res.marked = !!ours && ours.getAttribute("data-ar-num") === "1";
      res.oursHidden = appearance(ours) === "textfield";
      res.theirsUntouched = appearance(theirs) !== "textfield";
      // Still a number box: it steps, and the value still clamps.
      const before = ours.value;
      ours.focus({ preventScroll: true });
      ours.stepUp();
      res.stillSteps = ours.value !== before;
      ours.value = before;
      return res;
    });
  });
  check("our number boxes are marked for the rule", out.marked, out);
  check("and the browser's spinner is off them", out.oursHidden, out);
  check("a number box that is not ours keeps its own", out.theirsUntouched, out);
  check("and ours still steps", out.stillSteps, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- the focus ring ----
// A tinted hairline on its own is easy to lose on a busy theme. The mark is
// that tint plus room around it, in the theme's accent, painted outside the box
// so it can never sit on the text or move the row it is in.
console.log("\nthe focus ring");
{
  const { out, errors } = await inPanel(browser, {}, async (page) => {
    await page.evaluate(async () => {
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    return page.evaluate(async () => {
      // The ring fades in with the border, so it is read after that has run
      // rather than on the frame focus landed.
      const settle = () => new Promise((r) => setTimeout(r, 260));
      // A visible one. Rows behind a switch are in the DOM but hidden, and a
      // hidden element cannot take focus, so picking the first match found one
      // that could never light up.
      const field = [...document.querySelectorAll('[data-ar-row] input[type="number"], [data-ar-row] input[type="text"]')]
        .find((el) => el.offsetParent !== null);
      const btn = [...document.querySelectorAll("button")].find((b) => (b.textContent || "").trim() === "Save");
      // Measured against the panel rather than the viewport. Focusing scrolls
      // a field into view, which moves it on screen without anything having
      // been laid out again, and that is not what is being asked here.
      const box = (el) => [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight].join(",");
      const res = {};
      res.restNoRing = getComputedStyle(field).boxShadow === "none";
      const before = box(field);
      const rowBefore = box(field.closest("[data-ar-row]"));
      field.focus({ preventScroll: true });
      await settle();
      res.ringOnFocus = getComputedStyle(field).boxShadow !== "none";
      // Two layers, so the edge has somewhere to fall off to rather than
      // reading as a smudge or as a second border.
      res.twoLayers = (getComputedStyle(field).boxShadow.match(/rgba?\(/g) || []).length === 2;
      // Nothing inside the box: an inset ring would sit on the text.
      res.notInset = getComputedStyle(field).boxShadow.indexOf("inset") < 0;
      res.fieldDidNotMove = box(field) === before;
      res.rowDidNotMove = box(field.closest("[data-ar-row]")) === rowBefore;
      field.blur();
      await settle();
      res.ringGoesOnBlur = getComputedStyle(field).boxShadow === "none";
      if (btn) btn.blur();
      return res;
    });
  });
  check("a field at rest wears no ring", out.restNoRing, out);
  check("focus puts one on", out.ringOnFocus, out);
  check("built from two layers", out.twoLayers, out);
  check("and none of it inside the box, where the text is", out.notInset, out);
  check("the field does not move when it lands", out.fieldDidNotMove, out);
  check("nor does the row around it", out.rowDidNotMove, out);
  check("blur takes it off", out.ringGoesOnBlur, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- what the floating button takes over ----
// The floating button's own menu holds the ways into the extension, and the
// Extras menu keeps them only when there is no floating button.
//
// Three cases. The middle one is the one that catches mistakes: a Lumiverse
// with no showContextMenu has a button with no menu, so nothing may hide for
// it.
console.log("\nwhere the ways into the extension live");
{
  // The buttons the floating button's menu takes over. The settings one is
  // left out on purpose: it is the one way in that always works, so it stays in
  // the Extras menu in every case below.
  const MOVABLE = ["auto-retry-open-panel"];
  // Retry with a note is in neither the Extras menu nor the floating button's
  // menu in any case. It opens from the settings and the on-screen panel.
  const CASES = [
    { name: "with the button on screen", button: true, menu: true },
    { name: "with a button but no menu API", button: true, menu: false },
    { name: "with no button", button: false, menu: true },
  ];
  for (const mode of CASES) {
    const page = await browser.newPage({ viewport: { width: 412, height: 800 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
    await stage(page, "<div id=modal></div><div id=host></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async (mode) => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const host = document.getElementById("host");
      host.style.cssText = "position:fixed;left:60px;top:60px";
      const acts = {};
      const sent = [];
      const handlers = {};
      let activated = 0;
      window.__menus = [];
      window.__pick = null;
      const ui = {
        showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
        registerInputBarAction: (o) => {
          const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => { delete acts[o.id]; } };
          acts[o.id] = a;
          return a;
        },
        registerDrawerTab: () => {
          const root = document.createElement("div");
          document.body.appendChild(root);
          return { root, setBadge: () => {}, activate: () => { activated++; }, destroy: () => root.remove() };
        },
        createFloatWidget: () => ({ root: host, destroy: () => { host.innerHTML = ""; }, setPosition: () => {} }),
      };
      if (mode.menu) {
        ui.showContextMenu = (o) => { window.__menus.push(o); return Promise.resolve({ selectedKey: window.__pick }); };
      }
      let msgCbs = [];
      const onMsg = (m) => { for (const cb of msgCbs.slice()) { try { cb(m); } catch (_) {} } };
      window.__setup(
        { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          sendToBackend: (m) => {
            sent.push(m);
            // A swap will not go out unless a chat is open, so this stub
            // answers that question the way a live backend does.
            if (m && m.type === "get_active_chat" && onMsg)
              setTimeout(() => onMsg({ type: "active_chat", requestId: m.requestId, chatId: "chat-A", character: null, resolved: true }), 0);
          },
          onBackendMessage: (cb) => { msgCbs.push(cb); return () => { msgCbs = msgCbs.filter((x) => x !== cb); }; },
          ui },
        {
          liveLog: true,
          panelHome: "drawer",
          showFloatingToggle: mode.button,
          showExtrasToggle: true,
          toast: false,
        },
      );
      // A chat has to be open before a swap can act on one.
      if (handlers.CHARACTER_MESSAGE_RENDERED) handlers.CHARACTER_MESSAGE_RENDERED({ chatId: "chat-A", messageId: "m1" });
      await wait(60);
      const res = {
        inExtras: Object.keys(acts).sort(),
        menuKeys: [],
        opened: 0,
        swapped: 0,
      };
      const b = host.querySelector("button");
      res.hasButton = !!b;
      if (b && mode.menu) {
        // Hold it open once to read the menu, and again to take an entry.
        const hold = async (pick) => {
          window.__pick = pick;
          b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 80, clientY: 80 }));
          await wait(700);
          b.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
          await wait(60);
          return window.__menus[window.__menus.length - 1];
        };
        const m = await hold("panel");
        res.menuKeys = (m && m.items.map((i) => i.key)) || [];
        res.opened = activated;
      }
      return res;
    }, mode);
    await page.close();
    const carried = mode.button && mode.menu;
    const moved = MOVABLE.filter((id) => out.inExtras.indexOf(id) >= 0);
    check(mode.name + ": the button is " + (mode.button ? "there" : "absent"), out.hasButton === mode.button, out);
    check(mode.name + ": settings stays in Extras either way",
      out.inExtras.indexOf("auto-retry-settings") >= 0, out.inExtras);
    check(mode.name + ": Extras " + (carried ? "leaves the rest to the menu" : "carries the rest"),
      carried ? moved.length === 0 : moved.length === MOVABLE.length, out.inExtras);
    // The on/off button follows the floating button, not its menu, because
    // what replaces it is the button itself: one tap, and its icon shows the
    // state. So it hides even on a Lumiverse that cannot draw a menu at all.
    check(mode.name + ": the on/off entry is " + (mode.button ? "down for the button" : "in Extras"),
      (out.inExtras.indexOf("auto-retry-toggle") >= 0) === !mode.button, out.inExtras);
    check(mode.name + ": Retry with a note is not in Extras",
      out.inExtras.filter((id) => /note/.test(id)).length === 0, out.inExtras);
    if (carried) {
      check(mode.name + ": the menu offers the panel",
        out.menuKeys.indexOf("panel") >= 0, out.menuKeys);
      check(mode.name + ": and not Retry with a note",
        out.menuKeys.indexOf("note") < 0, out.menuKeys);
      // The on/off button is the one that does not move into the menu. The
      // floating button is already that switch, in one tap.
      check(mode.name + ": and no on/off entry, which the button already is",
        out.menuKeys.indexOf("toggle") < 0, out.menuKeys);
      check(mode.name + ": hide sits last, under everything that opens or does",
        out.menuKeys[out.menuKeys.length - 1] === "hide", out.menuKeys);
      check(mode.name + ": the panel entry brings the tab forward", out.opened === 1, out);
    }
    check(mode.name + ": no console errors", errors.length === 0, errors);
  }
}

// ---- the "?" is bigger where a thumb has to hit it ----
// 18px is comfortable under a mouse and small under a thumb. On a screen that
// is touched it is 32px, the smallest tap target the panel uses, and a
// computer keeps the smaller one so the panel stays as dense as it was.
//
// The button grows rather than an invisible hit area being laid over it: each
// "?" sits at the end of a row that is one large label, so a hit area reaching
// past the button would take taps meant for the setting.
console.log("\nthe description button is sized for what is pointing at it");
{
  for (const [name, opts, want, rowFloor] of [
    ["with a mouse", { viewport: { width: 1280, height: 800 } }, 18, 26],
    ["with a finger", { viewport: { width: 412, height: 800 }, hasTouch: true, isMobile: true }, 32, 32],
  ]) {
    const page = await browser.newPage(opts);
    const errors = [];
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
    await stage(page, "<div id=modal></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const acts = {};
      window.__setup(
        { events: { on: () => () => {} },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; acts[o.id] = a; return a; } } },
        { toast: false },
      );
      acts["auto-retry-settings"].cb();
      await wait(60);
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await wait(60);
      const hints = [...document.querySelectorAll("button[data-ar-hint]")]
        .filter((e) => e.getBoundingClientRect().width);
      const sizes = [...new Set(hints.map((e) => Math.round(e.getBoundingClientRect().width)))];
      // It does its job at either size, by the gesture that device makes: a
      // mouse reveals on hover, a finger on tap. Reading the wrong one reports
      // a broken button that was only never pointed at.
      if (matchMedia("(pointer: coarse)").matches) {
        hints[0].dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
        hints[0].click();
      } else {
        hints[0].dispatchEvent(new MouseEvent("mouseenter", { bubbles: false }));
      }
      await wait(40);
      const opened = !!document.querySelector('[role="tooltip"]');
      // And it never sits on top of another control, which is what a hit area
      // laid over the row would have done. Only the part of it that is drawn
      // counts: a "?" scrolled past the bottom of the list is cut off by the
      // list, and its box can lie where the Save button is without covering it.
      const controls = [...document.querySelectorAll("#modal input,#modal select,#modal button")];
      const drawn = (el) => {
        const r = el.getBoundingClientRect();
        let left = r.left, right = r.right, top = r.top, bottom = r.bottom;
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const cs = getComputedStyle(p);
          if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
          const c = p.getBoundingClientRect();
          left = Math.max(left, c.left); right = Math.min(right, c.right);
          top = Math.max(top, c.top); bottom = Math.min(bottom, c.bottom);
        }
        return { left, right, top, bottom };
      };
      const overlaps = hints.some((h) => {
        const a = drawn(h);
        if (a.right <= a.left || a.bottom <= a.top) return false;
        return controls.some((o) => {
          if (o === h) return false;
          const c = o.getBoundingClientRect();
          return c.width && a.left < c.right && a.right > c.left && a.top < c.bottom && a.bottom > c.top;
        });
      });
      const rowH = [...document.querySelectorAll("[data-ar-row]")]
        .map((e) => Math.round(e.getBoundingClientRect().height)).filter(Boolean);
      return { count: hints.length, sizes, opened, overlaps, rowMin: Math.min(...rowH) };
    });
    await page.close();
    check(name + ": there are description buttons to measure", out.count > 20, out);
    check(name + ": all of them are one size", out.sizes.length === 1, out.sizes);
    check(name + ": that size is " + want + "px", out.sizes[0] === want, out.sizes);
    check(name + ": the rows are no shorter than " + rowFloor + "px", out.rowMin >= rowFloor, out);
    check(name + ": the gesture that device makes still opens its description", out.opened, out);
    check(name + ": and none of them covers another control", out.overlaps === false, out);
    check(name + ": no console errors", errors.length === 0, errors);
  }
}

// ---- every tick box is the same size ----
// The settings rows set 20px. The reset picker and the import and export lists
// set nothing and took the browser default of 13px, so the same control was one
// size on one screen and another size on the next, and the small one was in the
// dialog where a mis-tap deletes saved presets.
console.log("\nthe tick boxes are one size");
{
  const { out, errors } = await inPanel(
    browser, { viewport: { width: 412, height: 800 } },
    async (page) => page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const sizes = (where) => {
        const seen = {};
        for (const el of document.querySelectorAll(where + ' input[type="checkbox"]')) {
          const r = el.getBoundingClientRect();
          if (!r.width) continue;
          const k = Math.round(r.width) + "x" + Math.round(r.height);
          seen[k] = (seen[k] || 0) + 1;
        }
        return seen;
      };
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await wait(40);
      const rows = sizes("#modal");
      // The reset picker is its own overlay, and the one that matters most.
      [...document.querySelectorAll("button")].find((b) => /^Reset/.test(b.textContent.trim())).click();
      // Past the dialog's entrance, which grows it to its size.
      await wait(320);
      const picker = sizes("#__lvRetryReset");
      return { rows, picker };
    }),
  );
  const all = { ...out.rows, ...out.picker };
  check("the settings rows have tick boxes to measure", Object.values(out.rows).reduce((a, b) => a + b, 0) > 10, out.rows);
  check("so does the reset picker", Object.values(out.picker).reduce((a, b) => a + b, 0) > 2, out.picker);
  check("and every one of them is the same size", Object.keys(all).length === 1, all);
  check("at 20px, not the browser default of 13", Object.keys(all)[0] === "20x20", all);
  check("no console errors", errors.length === 0, errors);
}

// ---- the row says who the chat is with, however you got there ----
// The name was only ever asked for where a chat id arrived through noteChat,
// which is a message rendering. Switching chats and starting a generation both
// make a chat current without going near it, so the two most ordinary ways of
// ending up in a chat left the row reading "This chat" with no name on it.
//
// Asked once per chat, from every path plus the row itself, so a host that
// never names a chat is not asked again on every repaint.
console.log("\nthe chat row names the character");
{
  const WAYS = [
    ["learned at startup", "startup"],
    ["learned from a rendered message", "rendered"],
    ["switched to with CHAT_CHANGED", "switched"],
    ["learned from a generation starting", "generation"],
  ];
  for (const [name, mode] of WAYS) {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
    await stage(page, "<div id=modal></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async (mode) => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const handlers = {}, acts = {}, asks = [];
      let listeners = [];
      const send = (m) => { for (const cb of listeners.slice()) { try { cb(m); } catch (_) {} } };
      // Fixture names, picked to be nobody's: this is test data, not a persona.
      const NAMES = { "chat-A": "Wren", "chat-B": "Tobias" };
      // Which chat the host would name if asked outright, as opposed to the
      // chat whose name is being asked for. The panel asks this every time it
      // opens, so a fixture that always answered the same chat would walk the
      // row back to it. Startup is in chat-A; the other three ways start
      // nowhere and arrive in chat-B through the event under test.
      let here = mode === "startup" ? "chat-A" : null;
      window.__setup(
        { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          sendToBackend: (m) => {
            if (m && m.type === "get_active_chat") {
              asks.push(m.chatId);
              const about = m.chatId || here;
              setTimeout(() => send({ type: "active_chat", requestId: m.requestId,
                chatId: about, character: NAMES[about] || null, resolved: true }), 0);
            }
          },
          onBackendMessage: (cb) => { listeners.push(cb); return () => { listeners = listeners.filter((x) => x !== cb); }; },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; acts[o.id] = a; return a; } } },
        { toast: false },
      );
      await wait(80);
      // Reached several times over, so asking once can be told from asking each
      // time something repaints.
      if (mode !== "startup") here = "chat-B";
      for (let i = 0; i < 4; i++) {
        if (mode === "rendered") handlers.CHARACTER_MESSAGE_RENDERED({ chatId: "chat-B", messageId: "m" + i });
        else if (mode === "switched") handlers.CHAT_CHANGED({ chatId: "chat-B" });
        else if (mode === "generation") handlers.GENERATION_STARTED({ chatId: "chat-B", generationId: "g" + i });
        await wait(20);
      }
      acts["auto-retry-settings"].cb();
      await wait(100);
      const row = document.querySelector("[data-ar-chat-switch]");
      return {
        text: row ? (row.textContent || "") : "",
        asked: asks.filter((x) => x === (mode === "startup" ? null : "chat-B")).length,
      };
    }, mode);
    await page.close();
    const who = mode === "startup" ? "Wren" : "Tobias";
    check(name + ": the row names the character", out.text.indexOf("This chat, with " + who) === 0, out.text.slice(0, 60));
    if (mode !== "startup")
      check(name + ": and asked for that name once, not on every repaint", out.asked === 1, out);
    check(name + ": no console errors", errors.length === 0, errors);
  }
}

// ---- an answer that names nobody is not always the same answer ----
// A backend that looked and found no card has answered: that chat has no name,
// caching it stops the question repeating. A backend that could not look has
// not answered, and caching that would leave the row nameless for the rest of
// the page over a lookup that would have worked a second later. That is what
// the missing name was: a backend still loading when the first ask went out.
console.log("\nno name and could not look are different answers");
{
  // [name, how the backend answers a named ask, asked once only, ends up named]
  const WAYS = [
    ["looked and found no card", "nocard", true, false],
    ["could not look at all", "blind", false, false],
    ["could not look, then could", "waking", false, true],
  ];
  for (const [name, mode, askedOnce, endsNamed] of WAYS) {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
    await stage(page, "<div id=modal></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async (arg) => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const handlers = {}, acts = {}, asks = [];
      let listeners = [];
      const send = (m) => { for (const cb of listeners.slice()) { try { cb(m); } catch (_) {} } };
      // The chat the reader is in, which the switching below moves.
      let here = "chat-A";
      window.__setup(
        { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          sendToBackend: (m) => {
            if (!m || m.type !== "get_active_chat") return;
            if (m.chatId) asks.push(m.chatId);
            // Which chat is being answered about: the one named in the ask, or
            // the one the reader is in when the ask names none. The panel asks
            // outright every time it opens, so answering that with a fixed chat
            // would walk the row out of the chat under test.
            const about = m.chatId || here;
            // chat-A is the fixture's known-good chat and always answers. What
            // is under test is chat-B, which is the one the backend struggles
            // with.
            if (about === "chat-A") {
              setTimeout(() => send({ type: "active_chat", requestId: m.requestId,
                chatId: "chat-A", character: "Wren", resolved: true }), 0);
              return;
            }
            // "waking" is a backend still loading: the first named ask finds
            // nothing to ask, the next one lands.
            const looked = arg.mode === "nocard" || (arg.mode === "waking" && asks.length > 1);
            setTimeout(() => send({ type: "active_chat", requestId: m.requestId,
              chatId: "chat-B",
              character: arg.mode === "waking" && looked ? "Tobias" : null,
              resolved: looked }), 0);
          },
          onBackendMessage: (cb) => { listeners.push(cb); return () => { listeners = listeners.filter((x) => x !== cb); }; },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; acts[o.id] = a; return a; } } },
        { toast: false },
      );
      await wait(80);
      // Switched away and back, the way you would while it stayed nameless.
      for (let i = 0; i < 4; i++) {
        here = i % 2 ? "chat-A" : "chat-B";
        handlers.CHAT_CHANGED({ chatId: here });
        await wait(30);
      }
      here = "chat-B";
      handlers.CHAT_CHANGED({ chatId: "chat-B" });
      await wait(60);
      acts["auto-retry-settings"].cb();
      await wait(100);
      const row = document.querySelector("[data-ar-chat-switch]");
      return { text: row ? (row.textContent || "") : "", asked: asks.filter((x) => x === "chat-B").length };
    }, { mode });
    await page.close();
    const named = out.text.indexOf("This chat, with Tobias") === 0;
    check(name + ": " + (endsNamed ? "the name arrives once it can" : "the row stays nameless"),
      named === endsNamed, out.text.slice(0, 60));
    check(name + ": asked " + (askedOnce ? "once and left alone" : "again rather than given up on"),
      askedOnce ? out.asked === 1 : out.asked > 1, out);
    check(name + ": no console errors", errors.length === 0, errors);
  }
}

console.log("\na finished reply is not re-rolled, a stalled one still is");
{
  const CASES = [
    ["finished cleanly", "clean", false],
    ["finished, no chat id on the end event", "no-chat-id", false],
    ["finished, the end event named a different chat", "retyped", false],
    ["finished, id shaped differently on the token event", "token-retyped", false],
    ["finished, no content field, text only from the stream", "streamed-only", false],
    ["empty reply, no chat id on the end event", "empty-no-id", true],
    ["never produced a token", "never-started", true],
    ["streamed then went silent", "went-silent", true],
    ["finished with an error", "error", true],
    ["finished empty, and nothing streamed either", "empty", true],
    ["finished cut off mid-sentence", "truncated", true],
  ];
  for (const [name, mode, wantRetry] of CASES) {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async (mode) => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const handlers = {};
      let clicks = 0;
      document.querySelector("[data-testid=regenerate]").addEventListener("click", () => { clicks++; });
      window.__setup(
        { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
        // Short watchdogs so a false retry, if one is coming, arrives quickly.
        { toast: false, idleTimeoutMs: 250, stuckTimeoutMs: 250, retryDelayMs: 10, cutOffAction: "retry" },
      );
      const CID = "chat-7", GID = "g1";
      const done = "Hello there, this is a finished reply.";
      // The id shape a host uses can differ from one event to the next, so the
      // token event is given a differently typed one in that case.
      const startId = mode === "token-retyped" ? 7 : CID;
      const tokenId = mode === "token-retyped" ? "7" : CID;
      handlers.GENERATION_STARTED({ chatId: startId, generationId: GID });
      await wait(20);
      if (mode !== "never-started") {
        // An empty reply has to have streamed nothing, or it is not an
        // empty reply: it is a reply the ending described wrongly, and
        // that one is left alone on purpose.
        const streamed = mode === "empty-no-id" || mode === "empty" ? "" : done;
        if (streamed || mode !== "empty-no-id")
          handlers.STREAM_TOKEN_RECEIVED({ chatId: tokenId, generationId: GID, token: streamed });
        await wait(20);
      }
      if (mode === "clean") handlers.GENERATION_ENDED({ chatId: CID, generationId: GID, content: done });
      else if (mode === "no-chat-id") handlers.GENERATION_ENDED({ generationId: GID, content: done });
      else if (mode === "retyped") handlers.GENERATION_ENDED({ chatId: "some-other-chat", generationId: GID, content: done });
      else if (mode === "token-retyped") handlers.GENERATION_ENDED({ chatId: startId, generationId: GID, content: done });
      // No content field at all: the text that streamed has to stand in for it,
      // and that lives on the chat's state. Find the wrong state and a good
      // reply reads as empty and gets thrown away.
      else if (mode === "streamed-only") handlers.GENERATION_ENDED({ chatId: "some-other-chat", generationId: GID });
      else if (mode === "empty-no-id") handlers.GENERATION_ENDED({ generationId: GID, content: "" });
      // Not one of the rate-limited wordings, or the retry would wait out the
      // rate-limit delay and this would read as no retry at all.
      else if (mode === "error") handlers.GENERATION_ENDED({ chatId: CID, generationId: GID, error: "the provider sent back nonsense" });
      else if (mode === "empty") handlers.GENERATION_ENDED({ chatId: CID, generationId: GID, content: "" });
      else if (mode === "truncated") handlers.GENERATION_ENDED({ chatId: CID, generationId: GID, content: 'She turned and said, "wait, I' });
      // never-started and went-silent send no end event at all, which is the point.
      await wait(800);
      return { clicks };
    }, mode);
    await page.close();
    check(name + ": " + (wantRetry ? "is retried" : "is left alone"),
      (out.clicks > 0) === wantRetry, out);
    check(name + ": no console errors", errors.length === 0, errors);
  }
}

// ---- the toast may use the whole width it is allowed ----
// "No reply found to swap in this chat." wrapped onto two lines on a phone and
// left "chat." alone on the second, on a message that fits on one line easily.
//
// The cause was the centering. A fixed box with only a left edge set has a
// containing block running from that edge to the right of the screen, so
// left:50% left it half a viewport to work with: max-width was 379px on a
// 412px phone and the box stopped dead at 206px. It is centered by pinning both
// edges and sharing the remainder between the margins now, so the cap it was
// given is the cap it gets.
//
// The cap is not the size it should end up, though. Reaching for it on every
// message that wraps made the box nearly the width of the screen on a phone and
// stranded the last line well short of the right edge. The lines are evened out
// and the box is pinned to the widest of them, so what is checked here is that
// it takes the room it needs and stops.
console.log("\none-off messages are Lumiverse notifications, and the box is the size of its words");
{
  // A message that only says something went to Lumiverse, as one of its own
  // notifications. The box on the page is kept for a message with Cancel on
  // it, such as the countdown before a retry, and it is fitted to its words:
  // not padded out to the cap, nothing spilling out, centered and on screen.
  const page = await browser.newPage({ viewport: { width: 412, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const handlers = {};
    const acts = {};
    const notes = [];
    const teardown = window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        sendToBackend: (m) => { if (m && m.type === "notify") notes.push(m); },
        ui: {
          showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
          registerInputBarAction: (o) => {
            const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} };
            acts[o.id] = a;
            return a;
          },
        } },
      { toast: true, showExtrasToggle: true, retryDelayMs: 12000, backoffFactor: 1, maxDelayMs: 12000,
        jitter: false, maxRetries: 3, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
    );
    const box = () => document.getElementById("__lvRetryToast");
    const up = () => { const t = box(); return !!t && t.style.opacity === "1"; };

    handlers.CHARACTER_MESSAGE_RENDERED({ chatId: "A", messageId: "m1" });
    await wait(20);
    acts["auto-retry-settings"].cb();
    await wait(40);
    document.querySelector("[data-ar-chat-switch]").querySelector("button").click();
    await wait(60);
    const afterSwitch = { up: up(), said: notes.map((n) => n.kind + ": " + n.text) };
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await wait(20);
    acts["auto-retry-toggle"].cb();
    await wait(60);
    const afterToggle = { up: up(), said: notes.map((n) => n.kind + ": " + n.text) };
    acts["auto-retry-toggle"].cb();
    await wait(20);

    // The countdown, in the box.
    handlers.GENERATION_STARTED({ chatId: "c", generationId: "g1" });
    handlers.GENERATION_ENDED({ chatId: "c", content: "" });
    for (let i = 0; i < 40 && !up(); i++) await wait(50);
    await wait(320);
    const t = box();
    const r = t ? t.getBoundingClientRect() : { width: 0, left: -1, right: 9999 };
    const countdown = {
      up: up(),
      text: t ? (t.textContent || "").trim() : "",
      width: Math.round(r.width),
      overflows: !!t && t.scrollWidth > Math.ceil(t.clientWidth) + 1,
      centered: Math.abs(r.left + r.width / 2 - 206) < 2,
      onScreen: r.left >= 0 && r.right <= 412,
    };
    teardown();
    return { afterSwitch, afterToggle, countdown };
  });
  await page.close();
  const CAP = Math.round(412 * 0.92);
  // The line under the switch says what changed, so the switch adds no
  // notification of its own.
  check("switching this chat off sends no notification, since the line under the switch says it",
    !out.afterSwitch.said.some((t) => /in this chat/.test(t)), out.afterSwitch);
  check("and does not open the box on the page", out.afterSwitch.up === false, out.afterSwitch);
  check("turning Auto Retry off says so in a Lumiverse notification too",
    out.afterToggle.said.some((t) => /^info: Auto Retry is o(n|ff)\./.test(t)), out.afterToggle);
  check("and does not open the box either", out.afterToggle.up === false, out.afterToggle);
  check("the countdown is in the box, with Cancel", out.countdown.up && /Retrying in/.test(out.countdown.text) && /Cancel/.test(out.countdown.text), out.countdown);
  check("it is not padded out to the cap", out.countdown.width < CAP - 8, out.countdown);
  check("nothing spills out of it", !out.countdown.overflows, out.countdown);
  check("it is centered on the screen", out.countdown.centered, out.countdown);
  check("and fully on it", out.countdown.onScreen, out.countdown);
  check("no console errors", errors.length === 0, errors);
}

console.log("\nthe countdown box holds still while it counts down");
{
  // The countdown before a retry is rewritten four times a second. As the
  // time runs down the words get shorter, from minutes and seconds to one
  // digit. The box sits on the bottom edge, so a line less would drop its top
  // and take Cancel with it, and a narrower line would move it sideways. The
  // reason is on a line of its own, and the box keeps its size until the
  // message goes. Checked at phone and laptop widths, at three UI Scale steps.
  for (const [label, vw, touch] of [["phone at 360", 360, true], ["phone at 412", 412, true], ["laptop", 1280, false]]) {
    for (const zoom of [1, 1.25, 0.85]) {
      const say = label + ", zoom " + zoom + ": ";
      const page = await browser.newPage({ viewport: { width: vw, height: 800 }, hasTouch: touch, isMobile: touch });
      const errors = [];
      page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
      page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
      await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
      await page.addStyleTag({ content: THEME + "html{zoom:" + zoom + "}" });
      await page.addScriptTag({ content: SOURCE, type: "module" });
      await page.waitForFunction(() => !!window.__setup);
      const out = await page.evaluate(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const realNow = Date.now.bind(Date);
        let ahead = 0;
        Date.now = () => realNow() + ahead;
        const handlers = {};
        const teardown = window.__setup(
          { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
            sendToBackend: () => {},
            ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                  registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
          { toast: true, retryDelayMs: 75000, backoffFactor: 1, maxDelayMs: 75000, jitter: false,
            maxRetries: 5, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
        );
        const box = () => document.getElementById("__lvRetryToast");
        const read = () => {
          const t = box();
          const c = t && [...t.querySelectorAll("button")].find((b) => (b.textContent || "").trim() === "Cancel");
          const sp = t && t.querySelector("span");
          const r = t ? t.getBoundingClientRect() : null;
          const cr = c ? c.getBoundingClientRect() : null;
          const round = (n) => Math.round(n * 10) / 10;
          return {
            text: sp ? sp.textContent : "",
            box: r ? [round(r.left), round(r.top), round(r.width), round(r.height)] : null,
            cancel: cr ? [round(cr.left), round(cr.top)] : null,
            sideways: document.documentElement.scrollWidth > window.innerWidth + 1,
          };
        };
        handlers.GENERATION_STARTED({ chatId: "c", generationId: "g1" });
        handlers.GENERATION_ENDED({ chatId: "c", content: "I'm sorry, but I can't continue with this story. As an AI, I have to step out of the scene here." });
        for (let i = 0; i < 40 && !(box() && box().style.opacity === "1"); i++) await wait(50);
        await wait(400);
        const seen = [read()];
        for (const secs of [20, 40, 6, 5]) {
          ahead += secs * 1000;
          await wait(400);
          seen.push(read());
        }
        teardown();
        return seen;
      });
      await page.close();
      const texts = out.map((o) => o.text);
      check(say + "it counted down from minutes to one digit", /^Retrying in 1m/.test(texts[0]) && /^Retrying in \ds /.test(texts[texts.length - 1]), texts);
      check(say + "the reason is on its own line", out.every((o) => /\)\.\n\S/.test(o.text)), texts);
      const same = (a, b) => !!a && !!b && a.every((n, i) => Math.abs(n - b[i]) <= 1);
      check(say + "the box keeps its place and size", out.every((o) => same(o.box, out[0].box)), out.map((o) => o.box));
      check(say + "Cancel does not move", out.every((o) => same(o.cancel, out[0].cancel)), out.map((o) => o.cancel));
      check(say + "nothing runs off the side", out.every((o) => !o.sideways), out);
      check(say + "no console errors", errors.length === 0, errors);
    }
  }
}

console.log("\nSave tells the truth about the browser copy");
{
  for (const storageWorks of [true, false]) {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
    await stage(page, "<div id=modal></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async (storageWorks) => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const acts = {};
      window.__setup(
        { events: { on: () => () => {} },
          ui: {
            showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: (o) => {
              const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} };
              acts[o.id] = a;
              return a;
            },
          } },
        { toast: false },
      );
      acts["auto-retry-settings"].cb();
      await frame();
      // Broken only once the panel is up, so opening it is unaffected and the
      // press is the only thing under test.
      if (!storageWorks) {
        Storage.prototype.setItem = function () { throw new Error("site data is blocked"); };
      }
      // A setting is changed first, since Save with nothing changed saves
      // nothing and so never meets the blocked storage.
      const box = document.querySelector('[data-ar-row="showFloatingToggle"] input[type="checkbox"]');
      if (box) box.click();
      const save = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Save");
      const pressed = !!save && !!box;
      if (save) save.click();
      await frame();
      const el = document.querySelector("[data-ar-save-status]");
      const line = el ? (el.textContent || "").trim() : "";
      return { pressed, line };
    }, storageWorks);
    await page.close();
    const n = storageWorks ? "with storage working" : "with storage blocked";
    check(n + ": the Save button was there to press", out.pressed, out);
    check(n + ": it says " + (storageWorks ? "it saved" : "it could not"),
      storageWorks ? /^Saved\./.test(out.line) : /^Could not save/.test(out.line), out.line);
    if (!storageWorks) {
      check(n + ": and never claims it saved", !/^Saved\./.test(out.line), out.line);
    }
    check(n + ": no console errors", errors.length === 0, errors);
  }
}

console.log("\nturning the floating button on and off");
{
  const page = await browser.newPage({ viewport: { width: 412, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await stage(page, "<div id=modal></div><div id=host></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const host = document.getElementById("host");
    host.style.cssText = "position:fixed;left:60px;top:60px";
    const handlers = {};
    window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }),
              createFloatWidget: () => ({ root: host, destroy: () => {}, setPosition: () => {} }) } },
      { enabled: true, showFloatingToggle: true, floatingToggleSize: 44, toast: false },
    );
    await wait(60);
    const b = host.querySelector("button");
    const svgNow = () => b.querySelector("svg");
    const slashOff = () => {
      const line = b.querySelector(".lv-ar-slash");
      return line ? getComputedStyle(line).strokeDashoffset : "gone";
    };
    const drawnFirst = svgNow();
    const onBefore = b.getAttribute("data-ar-on");
    const hiddenBefore = slashOff();
    b.click();
    // Caught halfway, which is the animation actually running rather than the
    // state being swapped.
    await wait(60);
    const midway = slashOff();
    // And then settled.
    await wait(400);
    const onAfter = b.getAttribute("data-ar-on");
    const shownAfter = slashOff();
    // The element itself survives the switch, which is what lets the stroke
    // move rather than the whole mark being thrown away and drawn again.
    const sameNode = drawnFirst === svgNow();
    // A repaint that says nothing new: same state, different chat.
    handlers.GENERATION_STARTED && handlers.GENERATION_STARTED({ chatId: "z", generationId: "g" });
    await wait(40);
    const stillSame = drawnFirst === svgNow();
    const line = b.querySelector(".lv-ar-slash");
    return {
      onBefore, onAfter, hiddenBefore, midway, shownAfter, sameNode, stillSame,
      eases: getComputedStyle(b).transitionDuration,
      slashEase: line ? getComputedStyle(line).transitionDuration : "gone",
    };
  });
  await page.close();
  // A button that has just appeared is drawn already at rest, not caught
  // partway through moving into its own state.
  check("the first paint does not animate", parseFloat(out.hiddenBefore) === 26, out);
  check("the switch is what changes, not the drawing", out.sameNode && out.stillSame, out);
  check("turning it off draws the slash on", out.onBefore === "1" && out.onAfter === "0", out);
  check("the slash is hidden while it is on",
    parseFloat(out.hiddenBefore) > 0, out);
  check("and drawn once it is off", parseFloat(out.shownAfter) === 0, out);
  check("along its own length rather than popping in",
    parseFloat(out.midway) > 0 && parseFloat(out.midway) < 26, out);
  check("over a time somebody can see", !/^0s$/.test(String(out.slashEase).trim()), out);
  check("and the colors ease", !/^0s(,\s*0s)*$/.test(String(out.eases).trim()), out);
  check("no console errors", errors.length === 0, errors);
}

// ---- one menu per gesture, even when Android asks twice ----
// A long press on Android runs our hold timer and raises contextmenu as well,
// so the menu gets asked for twice on the way to one gesture. The host's menu
// cannot be taken back once opened, so acting on the second ask leaves two
// stacked.
console.log("\nAndroid asking for the menu twice");
{
  const page = await browser.newPage({ viewport: { width: 412, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await stage(page, "<div id=modal></div><div id=host></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const host = document.getElementById("host");
    host.style.cssText = "position:fixed;left:60px;top:60px";
    let asked = 0;
    let answer = null;
    window.__setup(
      { events: { on: () => () => {} },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }),
              // Stays open until answered, which is what a menu on screen does
              // and what the immediate stub could never catch.
              showContextMenu: () => { asked += 1; return new Promise((r) => { answer = r; }); },
              createFloatWidget: () => ({ root: host, destroy: () => {}, setPosition: () => {} }) } },
      { enabled: true, showFloatingToggle: true, floatingToggleSize: 44, toast: false },
    );
    await wait(40);
    const b = host.querySelector("button");
    // The hold fires the timer, and Android's own contextmenu lands on top of
    // it while the first menu is still up.
    b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 80, clientY: 80 }));
    await wait(700);
    const afterHold = asked;
    b.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 80, clientY: 80 }));
    await wait(60);
    const afterBoth = asked;
    // Answering the one that is up still works, and frees the next gesture.
    answer({ selectedKey: null });
    await wait(60);
    b.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 80, clientY: 80 }));
    await wait(60);
    return { afterHold, afterBoth, afterAnswering: asked };
  });
  await page.close();
  check("the hold asks for a menu", out.afterHold === 1, out);
  check("and the contextmenu on top of it does not ask for a second",
    out.afterBoth === 1, out);
  check("once answered, the next gesture opens one again",
    out.afterAnswering === 2, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- an older Lumiverse without the menu API says where to go ----
// The menu is the host's, and a build that predates it has no showContextMenu
// at all. Opening nothing would read as the button being broken, so it says
// where the settings actually are.
console.log("\nthe floating button after an update made while the page stays open");
{
  // An update made while the page stays open can take the button's stylesheet
  // away, or leave an old button on the page after its copy of the extension
  // was shut down. The button puts its stylesheet back and draws its mark
  // itself, and a left-over button takes itself away instead of switching
  // anything. Checked at a phone width.
  const page = await browser.newPage({ viewport: { width: 412, height: 800 }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await stage(page, "<div id=modal></div><div id=host></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const host = document.getElementById("host");
    host.style.cssText = "position:fixed;left:60px;top:60px";
    const handlers = {};
    const sent = [];
    let menus = 0;
    const teardown = window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        sendToBackend: (m) => sent.push(m),
        onBackendMessage: () => () => {},
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }),
              showContextMenu: () => { menus++; return Promise.resolve({ selectedKey: null }); },
              createFloatWidget: () => ({ root: host, destroy: () => {}, setPosition: () => {} }) } },
      { enabled: true, showFloatingToggle: true, floatingToggleSize: 44 },
    );
    handlers.CHARACTER_MESSAGE_RENDERED && handlers.CHARACTER_MESSAGE_RENDERED({ chatId: "A", messageId: "m1" });
    await wait(100);
    const b = () => host.querySelector("button");
    const slashOffset = () => {
      const l = b() && b().querySelector(".lv-ar-slash");
      return l ? getComputedStyle(l).strokeDashoffset : "";
    };
    const sheet = () => !!document.getElementById("__lvRetryFloatStyle");
    // The stylesheet goes.
    document.getElementById("__lvRetryFloatStyle").remove();
    const goneFirst = !sheet();
    b().click();
    await wait(400);
    const afterOff = { on: b().getAttribute("data-ar-on"), slash: slashOffset(), sheet: sheet() };
    b().click();
    await wait(400);
    const afterOn = { on: b().getAttribute("data-ar-on"), slash: slashOffset(), sheet: sheet() };
    // A button left behind after shutdown.
    const old = b();
    teardown();
    document.body.appendChild(old);
    sent.length = 0;
    // A press held on it starts no ring and opens no menu, by hold or by the
    // menu event a phone raises on a long press.
    menus = 0;
    old.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 10, clientY: 10 }));
    await wait(100);
    const ring = old.hasAttribute("data-ar-holding");
    await wait(600);
    old.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    await wait(60);
    const held = { ring, menus };
    old.click();
    await wait(60);
    const leftOver = { stillThere: old.isConnected, sent: sent.map((m) => m.type) };
    return { goneFirst, afterOff, afterOn, held, leftOver };
  });
  await page.close();
  check("the stylesheet was gone before the tap", out.goneFirst, out);
  check("a tap puts the stylesheet back", out.afterOff.sheet && out.afterOn.sheet, out);
  check("switched off, the slash is drawn", out.afterOff.on === "0" && /^0(px)?$/.test(out.afterOff.slash), out.afterOff);
  check("switched back on, the slash is wiped away", out.afterOn.on === "1" && /^26(px)?$/.test(out.afterOn.slash), out.afterOn);
  check("a press held on a left-over button starts no ring and opens no menu", !out.held.ring && out.held.menus === 0, out.held);
  check("a button left after shutdown takes itself away when tapped", out.leftOver.stillThere === false, out.leftOver);
  check("and switches nothing", out.leftOver.sent.length === 0, out.leftOver);
  check("no console errors", errors.length === 0, errors);
}

console.log("\na host with no context menu API");
{
  const page = await browser.newPage({ viewport: { width: 412, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await stage(page, "<div id=modal></div><div id=host></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const host = document.getElementById("host");
    host.style.cssText = "position:fixed;left:60px;top:60px";
    const notes = [];
    window.__setup(
      { events: { on: () => () => {} },
        sendToBackend: (m) => { if (m && m.type === "notify") notes.push(m.text); },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }),
              // No showContextMenu, which is the whole point.
              createFloatWidget: () => ({ root: host, destroy: () => {}, setPosition: () => {} }) } },
      { enabled: true, showFloatingToggle: true, floatingToggleSize: 44 },
    );
    await wait(40);
    const b = host.querySelector("button");
    b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 80, clientY: 80 }));
    await wait(700);
    b.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    await wait(60);
    return {
      stillThere: !!host.querySelector("button"),
      said: notes.join(" | "),
    };
  });
  await page.close();
  check("the button survives a hold it cannot answer", out.stillThere, out);
  check("and it says where the settings are", /Extras/i.test(out.said), out);
  check("no console errors", errors.length === 0, errors);
}

// ---- a phone that claims it can hover is still a phone ----
// A phone told to show the desktop site says it can hover. Anything guarded on
// that question alone loses its guard there, and a synthesized hover with no
// matching leave then sticks. The menu is the host's now; the panel's own
// buttons are still ours, and this is the case that catches them.
console.log("\na phone that says it can hover");
{
  const page = await browser.newPage({ viewport: { width: 393, height: 780 }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q) => {
      const r = real(q);
      if (/hover:\s*hover/.test(String(q))) {
        return { matches: true, media: r.media, addEventListener() {}, removeEventListener() {},
                 addListener() {}, removeListener() {}, onchange: null, dispatchEvent() { return false; } };
      }
      return r;
    };
  });
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    window.__acts = {};
    window.__setup(
      { events: { on: () => () => {} },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; window.__acts[o.id] = a; return a; } } },
      { toast: false },
    );
    await wait(30);
    window.__acts["auto-retry-settings"].cb();
    await wait(200);
  });
  const lies = await page.evaluate(() => matchMedia("(hover: hover)").matches);
  const bg = () => page.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Save");
    return b ? getComputedStyle(b).backgroundColor : "gone";
  });
  const at = await page.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Save");
    if (!b) return null;
    b.scrollIntoView({ block: "center" });
    const r = b.getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
  });
  const rest = await bg();
  if (at) await page.touchscreen.tap(at.x, at.y);
  await page.waitForTimeout(400);
  const after = await bg();
  await page.close();
  check("the screen claims it can hover", lies === true, lies);
  check("the panel opened with its buttons", rest !== "gone", { rest });
  check("and a tap leaves the button at its resting color", after === rest, { rest, after });
  check("no console errors", errors.length === 0, errors);
}

// ---- a tapped button does not keep its hover color ----
// The same half-sent pair, in the panel rather than the menu: a touch browser
// raises mouseenter at the end of a tap and never sends the matching leave, so
// every button in the panel stayed lit in its hover color once tapped. The
// pointerleave that resets it has already run by the time that hover arrives.
console.log("\ntapping a button in the panel");
{
  const { out, errors } = await inPanel(
    browser, { viewport: { width: 393, height: 780 }, touch: true },
    async (page) => {
      const bg = () => page.evaluate(() => {
        const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Save");
        return b ? getComputedStyle(b).backgroundColor : "gone";
      });
      const at = await page.evaluate(() => {
        const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Save");
        if (!b) return null;
        b.scrollIntoView({ block: "center" });
        const r = b.getBoundingClientRect();
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
      });
      if (!at) return { err: "no Save button" };
      const rest = await bg();
      await page.touchscreen.tap(at.x, at.y);
      await page.waitForTimeout(400);
      return { rest, after: await bg() };
    },
  );
  check("the button has a resting color", out.rest && out.rest !== "gone", out);
  check("and is back at it after a tap", out.after === out.rest, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- a button is marked when it was reached by keyboard, and not otherwise ----
// Whether a button should show its focus is the browser's own question, asked
// as :focus-visible. Tracking pointer presses by hand answered it wrongly the
// moment a dialog moved focus itself: the reset picker's second step focuses Go
// back so a keyboard can act on it, and by hand that looked exactly like
// tabbing to it, so the dialog opened with a ring around a button nobody had
// touched.
//
// Driven with real input, because a dispatched press is untrusted and the
// browser does not count it when deciding.
console.log("\nwhen a button shows its focus");
{
  const { out, errors } = await inPanel(browser, {}, async (page) => {
    const ringOf = (label) => page.evaluate((s) => {
      const el = [...document.querySelectorAll("button")].find((b) => (b.textContent || "").trim() === s);
      return el ? getComputedStyle(el).boxShadow : "no such button";
    }, label);
    // Clicked for real, by finding the button and pressing where it is. A text
    // selector is no good here: these labels carry an ellipsis character.
    const press = async (label) => {
      const box = await page.evaluate((s) => {
        const el = [...document.querySelectorAll("button")].find((b) => (b.textContent || "").trim() === s);
        if (!el) return null;
        el.scrollIntoView({ block: "center" });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }, label);
      if (!box) return false;
      await page.mouse.click(box.x, box.y);
      return true;
    };
    const res = {};
    // A real press, which is what tells the browser somebody is using a
    // pointer. Nothing after this should be marked unless a key is pressed.
    res.pressed = await press("Save");
    await page.waitForTimeout(150);
    res.pressedNoRing = (await ringOf("Save")) === "none";
    // Now focus moved by code rather than by the person, which is what a dialog
    // does when it opens: the reset picker's second step focuses its safe
    // answer so a keyboard can act on it. Counted by hand this looked exactly
    // like tabbing, and the button lit up with nobody having gone near it.
    res.movedByCode = await page.evaluate(() => {
      const el = [...document.querySelectorAll("button")].find((b) => (b.textContent || "").trim() === "Reset\u2026");
      if (!el) return false;
      el.focus({ preventScroll: true });
      return document.activeElement === el;
    });
    await page.waitForTimeout(200);
    res.codeFocusNoRing = (await ringOf("Reset\u2026")) === "none";
    // And a real key press, which is the one case that should be marked.
    await page.keyboard.press("Tab");
    await page.waitForTimeout(250);
    res.tabbedTo = await page.evaluate(() =>
      ((document.activeElement && document.activeElement.textContent) || "").trim());
    res.tabbedRing = await page.evaluate(() =>
      getComputedStyle(document.activeElement).boxShadow);
    // The dialog case for real, and with the browser leaning the wrong way.
    // The reset picker's second step focuses Go back so a keyboard can answer
    // it, and here the step is reached from the keyboard, so :focus-visible on
    // its own says to mark it. Nobody has gone near Go back, so it stays plain.
    res.opened = await press("Reset…");
    await page.waitForTimeout(200);
    res.ticked = await page.evaluate(() => {
      const box = document.querySelector('[data-ar-reset="retry"] input');
      if (!box) return false;
      box.checked = true;
      const go = [...document.querySelectorAll("#__lvRetryReset button")]
        .find((b) => b.textContent.trim() === "Reset ticked");
      if (!go) return false;
      go.focus({ preventScroll: true });
      return true;
    });
    await page.keyboard.press("Enter");
    await page.waitForTimeout(250);
    res.onGoBack = await page.evaluate(() => {
      const b = [...document.querySelectorAll("#__lvRetryReset button")]
        .find((x) => x.textContent.trim() === "Go back");
      if (!b) return null;
      return {
        focused: document.activeElement === b,
        browserSaysShow: b.matches(":focus-visible"),
        ring: getComputedStyle(b).boxShadow,
      };
    });
    return res;
  });
  check("a button was pressed for real", out.pressed, out);
  check("and wears no ring for it", out.pressedNoRing, out);
  check("focus can be moved by code, the way a dialog does", out.movedByCode, out);
  check("and that button is not marked either", out.codeFocusNoRing, out);
  check("tabbing lands on a button", out.tabbedTo.length > 0, out);
  check("and that one does wear the ring", out.tabbedRing !== "none", out);
  check("the reset picker reaches its second step from a key",
    out.opened && out.ticked && out.onGoBack && out.onGoBack.focused, out.onGoBack);
  check("the browser would have marked Go back",
    out.onGoBack && out.onGoBack.browserSaysShow === true, out.onGoBack);
  check("and it is not marked all the same",
    out.onGoBack && out.onGoBack.ring === "none", out.onGoBack);
  check("no console errors", errors.length === 0, errors);
}

// ---- a missing permission is said out loud ----
// It is the one failure that raises nothing: a gated event never fires and a
// fire-and-forget registration silently does nothing, so the extension sits
// there looking installed while doing none of what it was asked to.
console.log("\na missing permission is said out loud");
{
  const open = async (page, granted) => page.evaluate(async (granted) => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const acts = {};
    // As many listeners as are registered, like the host.
    let msgCbs = [];
    const fromBackend = (m) => { for (const cb of msgCbs.slice()) { try { cb(m); } catch (_) {} } };
    window.__setup(
      { events: { on: () => () => {} },
        sendToBackend: () => {},
        onBackendMessage: (fn) => { msgCbs.push(fn); return () => { msgCbs = msgCbs.filter((x) => x !== fn); }; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; acts[o.id] = a; return a; } } },
      { liveLog: true, toast: false },
    );
    await wait(30);
    fromBackend({
      type: "permissions",
      list: [
        { name: "generation", costs: "Everything. Nothing is ever retried." },
        { name: "interceptor", costs: "The refusal note, and the Prompt tab." },
      ],
      granted: granted,
    });
    await wait(20);
    acts["auto-retry-settings"].cb();
    await wait(40);
    const box = document.querySelector("[data-ar-perms]");
    return {
      drawn: !!box && getComputedStyle(box).display !== "none",
      text: box ? box.textContent : "",
    };
  }, granted);

  // Nothing missing: no furniture for a problem that is not there.
  {
    const page = await browser.newPage();
    await stage(page, "<div id=modal></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await open(page, { generation: true, interceptor: true });
    await page.close();
    check("nothing is drawn when everything is granted", !out.drawn, out);
  }
  // A build too old to answer is not a build that said no.
  {
    const page = await browser.newPage();
    await stage(page, "<div id=modal></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await open(page, { generation: null, interceptor: null });
    await page.close();
    check("and nothing is drawn when the host cannot say", !out.drawn, out);
  }
  // One missing: named, with what it costs.
  {
    const page = await browser.newPage();
    await stage(page, "<div id=modal></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await open(page, { generation: true, interceptor: false });
    await page.close();
    check("a missing permission is named in the panel", out.drawn && /interceptor/.test(out.text), out.text.slice(0, 140));
    check("with what stops working without it", /refusal note/i.test(out.text), out.text.slice(0, 140));
    check("and the one that is granted is not listed", !/generation/.test(out.text), out.text.slice(0, 140));
  }
  // Refusing a permission on purpose is a fair answer, and a panel saying so on
  // every visit is nagging about a decision already made. Each note is put away
  // by name, so putting away the one you chose to refuse does not hide the next
  // one that goes missing for a reason you did not choose.
  {
    const page = await browser.newPage();
    await stage(page, "<div id=modal></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const res = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const acts = {};
      // Every handler, not just the newest. Opening the panel registers more of
      // these for its own one-off replies, and a stub that keeps only the last
      // one sends everything to whichever was registered most recently, which
      // silently drops the messages the extension actually listens for.
      const handlers = [];
      window.__setup(
        { events: { on: () => () => {} },
          sendToBackend: () => {},
          onBackendMessage: (fn) => {
            handlers.push(fn);
            return () => { const i = handlers.indexOf(fn); if (i >= 0) handlers.splice(i, 1); };
          },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; acts[o.id] = a; return a; } } },
        { liveLog: false, toast: false },
      );
      const send = (m) => { for (const h of handlers.slice()) h(m); };
      const say = (granted) => send({
        type: "permissions",
        list: [
          { name: "generation", costs: "Everything. Nothing is ever retried." },
          { name: "interceptor", costs: "The refusal note, and the Prompt tab." },
        ],
        granted: granted,
      });
      const openPanel = async () => { acts["auto-retry-settings"].cb(); await wait(50); };
      const box = () => document.querySelector("[data-ar-perms]");
      const shown = () => (box() && getComputedStyle(box()).display !== "none" ? box().textContent : "");
      const out = {};
      await wait(30);
      say({ generation: true, interceptor: false });
      await openPanel();
      out.before = shown();
      const cross = box().querySelector("button");
      out.hasCross = !!cross;
      cross.click();
      await wait(20);
      out.afterHiding = shown();
      // Reopening is where a note that was not really put away comes back, so
      // that is what is checked rather than the click alone.
      await openPanel();
      out.afterReopen = shown();
      // A different permission going missing is a different question, and is
      // still asked even though one note was put away.
      say({ generation: false, interceptor: false });
      await openPanel();
      out.newOne = shown();
      // Granted again, then taken away again. Putting a note away answers the
      // permission being off now, not for the rest of time.
      say({ generation: true, interceptor: true });
      await wait(20);
      say({ generation: true, interceptor: false });
      await openPanel();
      out.backAfterRegrant = shown();
      // Nothing about this is written down, so a reload brings every note back.
      try {
        out.stored = localStorage.getItem("lv-auto-retry:layout:v1") || "";
      } catch (e) { out.stored = "ERR"; }
      return out;
    });
    await page.close();
    check("a note carries a way to put it away", res.hasCross, res);
    check("and putting it away takes it off the panel", /interceptor/.test(res.before) && !/interceptor/.test(res.afterHiding), res);
    check("it stays away when the panel is opened again", !/interceptor/.test(res.afterReopen), res);
    check("but a different permission going missing is still said", /generation/.test(res.newOne), res);
  check("and a note comes back if the permission is granted and lost again", /interceptor/.test(res.backAfterRegrant), res);
  check("nothing about it is written down, so a reload brings them all back", res.stored.indexOf("perm") < 0, res.stored);
  }
}

// ---- the Prompt tab only blames the permission when it can ----
// A prompt is assembled at the start of a generation, which is when the
// interceptor runs and the only chance there is to capture it. Arming the tab
// after that cannot produce one for that generation however long it runs.
//
// The tab took that silence for a missing interceptor permission and said so.
// Sending a reply with the panel shut, or on the Log tab, and opening the
// Prompt tab while it ran was enough to be told the extension lacked a
// permission it had. It named the one thing the reader could not check and was
// wrong about it.
console.log("\nthe Prompt tab only blames the permission when it can");
{
  const blames = /needs the interceptor permission/;
  // Opened partway through: there was never a chance to capture, so the tab
  // asks for another reply rather than accusing anything.
  {
    const page = await browser.newPage();
    await stage(page, "<div id=modal></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const h = {};
      window.__setup(
        { events: { on: (n, fn) => { h[n] = fn; return () => {}; } },
          sendToBackend: () => {},
          onBackendMessage: () => () => {},
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
        { liveLog: true, toast: false },
      );
      await wait(30);
      const tab = (name) => [...document.querySelectorAll('#__lvRetryLog [role="tab"]')]
        .find((b) => (b.textContent || "").trim() === name);
      // Reading the Log, which is where the panel starts. Capture is off.
      tab("Log").click();
      await wait(20);
      h.GENERATION_STARTED({ chatId: "c1", generationId: "g1", messageId: "m1" });
      await wait(20);
      // Now go and look at the prompt, mid-generation. This is what arms it.
      tab("Prompt").click();
      await wait(20);
      h.GENERATION_ENDED({ chatId: "c1", generationId: "g1", messageId: "m1", content: "hello" });
      await wait(30);
      return document.getElementById("__lvRetryLogBody").textContent;
    });
    await page.close();
    check("opening the tab partway through does not accuse the permission", !blames.test(out), out.slice(0, 130));
    check("and asks for another reply instead", /send a reply/i.test(out), out.slice(0, 130));
  }
  // Watching from the start and still nothing came: that is the real thing the
  // message is for, and it still says it.
  {
    const page = await browser.newPage();
    await stage(page, "<div id=modal></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const h = {};
      window.__setup(
        { events: { on: (n, fn) => { h[n] = fn; return () => {}; } },
          sendToBackend: () => {},
          onBackendMessage: () => () => {},
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
        { liveLog: true, toast: false },
      );
      await wait(30);
      [...document.querySelectorAll('#__lvRetryLog [role="tab"]')]
        .find((b) => (b.textContent || "").trim() === "Prompt").click();
      await wait(20);
      h.GENERATION_STARTED({ chatId: "c1", generationId: "g1", messageId: "m1" });
      await wait(20);
      h.GENERATION_ENDED({ chatId: "c1", generationId: "g1", messageId: "m1", content: "hello" });
      await wait(30);
      const after = document.getElementById("__lvRetryLogBody").textContent;
      // Clear throws the prompt away, so it has to throw away what the tab was
      // saying about the reply that prompt came from.
      [...document.querySelectorAll("#__lvRetryLog button")]
        .find((b) => (b.textContent || "").trim() === "Clear").click();
      for (let i = 0; i < 100 && document.querySelector("[data-ar-fading]"); i++) await new Promise((r) => setTimeout(r, 20));
      return { after: after, cleared: document.getElementById("__lvRetryLogBody").textContent };
    });
    await page.close();
    check("watching from the start with nothing arriving still names the permission", blames.test(out.after), out.after.slice(0, 130));
    check("and Clear takes that back too, rather than emptying the tab and going on saying it", !blames.test(out.cleared) && /send a reply/i.test(out.cleared), out.cleared.slice(0, 130));
  }
}

// ---- a prompt is only shown for the chat you are in ----
// Snapshots are addressed to a person rather than to a window, so two chats
// open in two tabs both receive every prompt either one produces. The tab
// showing chat B drew chat A's prompt without a word about it.
//
// The prompt is held either way and only its drawing is gated, because the
// snapshot and the events that say which chat you are in are not ordered
// against each other. A chat id that arrives late has to cost nothing.
console.log("\na prompt is only shown for the chat you are in");
{
  const page = await browser.newPage();
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const handlers = {};
    // As many listeners as are registered, like the host. Keeping only the last
    // one meant a per-request handler replaced the main one, so a snapshot sent
    // from here reached nobody.
    let msgCbs = [];
    const fromBackend = (m) => { for (const cb of msgCbs.slice()) { try { cb(m); } catch (_) {} } };
    window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        sendToBackend: () => {},
        onBackendMessage: (fn) => { msgCbs.push(fn); return () => { msgCbs = msgCbs.filter((x) => x !== fn); }; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { liveLog: true, toast: false },
    );
    await wait(30);
    [...document.querySelectorAll('#__lvRetryLog [role="tab"]')]
      .find((b) => (b.textContent || "").trim() === "Prompt").click();
    await wait(20);
    const shown = () => document.getElementById("__lvRetryLogBody").textContent;
    const send = (chatId) => fromBackend({
      type: "prompt_snapshot", at: Date.now(), chatId: chatId, total: 1, notes: 0,
      messages: [{ role: "user", content: "prompt for " + chatId, history: true, note: false }],
    });
    const res = {};

    // Nothing knows which chat this is yet. A guess is worse than the prompt
    // somebody asked to see, so an unknown chat counts as a match.
    send("A");
    await wait(20);
    res.shownWhenChatUnknown = /prompt for A/.test(shown());

    // Now in chat A. Still its prompt.
    handlers.CHAT_SWITCHED({ chatId: "A" });
    await wait(20);
    res.shownInItsOwnChat = /prompt for A/.test(shown());

    // Walk into chat B without generating. A's prompt is not B's.
    handlers.CHAT_SWITCHED({ chatId: "B" });
    await wait(20);
    res.hiddenInAnotherChat = !/prompt for A/.test(shown());
    res.saysWhy = /different chat/i.test(shown());

    // Back to A. The prompt was held, not thrown away, so it is there again.
    handlers.CHAT_SWITCHED({ chatId: "A" });
    await wait(20);
    res.cameBackOnReturn = /prompt for A/.test(shown());

    // The other tab's case: a prompt arrives for a chat this window is not in.
    send("B");
    await wait(20);
    res.otherChatsPromptNotDrawn = !/prompt for B/.test(shown());

    // And the ordering case this design exists for: the snapshot lands before
    // anything says which chat it was. Held, so the switch reveals it.
    handlers.CHAT_SWITCHED({ chatId: "B" });
    await wait(20);
    res.lateChatIdStillShows = /prompt for B/.test(shown());
    return res;
  });
  await page.close();
  check("a prompt is drawn while the chat is still unknown", out.shownWhenChatUnknown, out);
  check("and in the chat it belongs to", out.shownInItsOwnChat, out);
  check("it is not drawn in a different chat", out.hiddenInAnotherChat, out);
  check("and the tab says why rather than going blank", out.saysWhy, out);
  check("it comes back on returning to its own chat, so nothing was thrown away", out.cameBackOnReturn, out);
  check("a prompt for a chat this window is not in is not drawn", out.otherChatsPromptNotDrawn, out);
  check("and a chat id that arrives after the prompt costs nothing", out.lateChatIdStillShows, out);
}

// ---- the Prompt tab draws the prompt two ways ----
// Rendered is the default: a row per message with its role, its size, and
// whether it came from the chat or was wrapped around it. Raw is the same prompt with all of that taken off, as the
// data the model was handed, which is the form to read for structure and the
// form to paste somewhere else.
console.log("\nthe Prompt tab has a rendered and a raw view");
{
  const page = await browser.newPage();
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    // As many listeners as are registered, like the host.
    let msgCbs = [];
    const fromBackend = (m) => { for (const cb of msgCbs.slice()) { try { cb(m); } catch (_) {} } };
    window.__setup(
      { events: { on: () => () => {} },
        sendToBackend: () => {},
        onBackendMessage: (fn) => { msgCbs.push(fn); return () => { msgCbs = msgCbs.filter((x) => x !== fn); }; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { liveLog: true, toast: false },
    );
    await wait(30);
    const viewBtn = () =>
      [...document.querySelectorAll("#__lvRetryLogBody button")]
        .find((b) => /^(Raw|Rendered)$/.test((b.textContent || "").trim()));
    const res = {};
    res.notInTheHeader =
      ![...document.querySelectorAll("#__lvRetryLog > div button")]
        .some((b) => /^(Raw|Rendered)$/.test((b.textContent || "").trim()));
    res.notOnTheLogTab = !viewBtn();
    [...document.querySelectorAll('#__lvRetryLog [role="tab"]')]
      .find((b) => (b.textContent || "").trim() === "Prompt").click();
    await wait(20);
    fromBackend({
      type: "prompt_snapshot", at: 1, chatId: "c1", total: 2, notes: 1,
      messages: [
        { role: "system", content: "You are a tavern keeper.", history: false, note: false },
        { role: "user", content: "she *turned* and said <b>no</b>", history: true, note: true, noteIndex: 1 },
      ],
    });
    await wait(30);
    const body = () => document.getElementById("__lvRetryLogBody");
    const raw = () => body().querySelector("[data-ar-raw]");

    // Rendered is where it starts, and it is the panel as it was.
    res.startsRendered = (viewBtn().textContent || "").trim() === "Rendered";
    res.renderedHasRows = body().querySelectorAll("details").length === 2;
    res.renderedHasNoRawBlock = !raw();
    res.renderedMarksTheNote = /Auto Retry note/.test(body().textContent);

    // The switch sits under the count, on its own line, and cannot move when
    // pressed: the label is the state, so its width changes with it.
    const countLine = [...body().children].find((el) => /messages,/.test(el.textContent || ""));
    // Measured once the panel has stopped moving. On a slow machine it can
    // still be sliding in from opening, and the switch then moves with it.
    const settle = () => Promise.all(document.getAnimations()
      .filter((a) => a.effect && a.effect.getComputedTiming().iterations !== Infinity)
      .map((a) => a.finished.catch(() => {})));
    await settle();
    const before = viewBtn().getBoundingClientRect();
    res.underTheCount = !!countLine &&
      countLine.compareDocumentPosition(viewBtn()) & Node.DOCUMENT_POSITION_FOLLOWING &&
      viewBtn().getBoundingClientRect().top >= countLine.getBoundingClientRect().bottom - 1;

    viewBtn().click();
    await wait(30);
    await settle();
    const after = viewBtn().getBoundingClientRect();
    res.didNotMove =
      Math.abs(after.left - before.left) < 1 &&
      Math.abs(after.top - before.top) < 1 &&
      Math.abs(after.width - before.width) < 1;

    // Raw: the data the model was handed, and none of the panel's own labeling.
    res.nowRaw = (viewBtn().textContent || "").trim() === "Raw";
    res.rawHasBlock = !!raw();
    res.rawHasNoRows = body().querySelectorAll("details").length === 0;
    let parsed = null;
    try { parsed = JSON.parse(raw().textContent); } catch (_) {}
    res.rawIsData =
      Array.isArray(parsed) && parsed.length === 2 &&
      parsed[0].role === "system" && parsed[1].content === "she *turned* and said <b>no</b>";
    // Role and content are what crossed to the model. The chat-or-added marks
    // and the note flag are this panel's, so they are not in the data.
    res.rawIsOnlyWhatWentOut =
      !!parsed && Object.keys(parsed[0]).sort().join(",") === "content,role";
    res.rawKeepsMarkupAsText = body().querySelectorAll("[data-ar-raw] b").length === 0;
    res.remembered = JSON.parse(localStorage.getItem("lv-auto-retry:layout:v1") || "{}").promptView;
    return res;
  });
  await page.close();
  check("the switch stays out of the header the three tabs share", out.notInTheHeader, out);
  check("and is not drawn on a tab it means nothing on", out.notOnTheLogTab, out);
  check("rendered is where it starts", out.startsRendered, out);
  check("rendered is the panel as it was, rows and all", out.renderedHasRows && out.renderedHasNoRawBlock, out);
  check("with the note still marked", out.renderedMarksTheNote, out);
  check("the switch sits under the count on its own line", !!out.underTheCount, out);
  check("and does not move or resize when pressed", out.didNotMove, out);
  check("raw replaces the rows with the prompt as data", out.nowRaw && out.rawHasBlock && out.rawHasNoRows, out);
  check("the data is the messages the model was handed", out.rawIsData, out);
  check("carrying only what went out, not the panel's own marks", out.rawIsOnlyWhatWentOut, out);
  check("and markup in it stays text", out.rawKeepsMarkupAsText, out);
  check("the choice is remembered", out.remembered === "raw", out);
}

// ---- the panel asks for prompts again when the backend comes back ----
// Asking the backend to capture prompts is a live request, and the two sides
// have separate lifetimes. Sending it only when the answer changes leaves a
// backend that was not listening yet, or that restarted, knowing nothing while
// the panel is certain it has asked, and the Prompt tab stays empty until the
// view is toggled off and on.
//
// The backend says when it has started, and this is the panel hearing it.
console.log("\nthe Prompt tab re-arms when the backend restarts");
{
  const page = await browser.newPage();
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const sent = [];
    // As many listeners as are registered, like the host.
    let msgCbs = [];
    const fromBackend = (m) => { for (const cb of msgCbs.slice()) { try { cb(m); } catch (_) {} } };
    window.__setup(
      { events: { on: () => () => {} },
        sendToBackend: (m) => sent.push(m),
        onBackendMessage: (fn) => { msgCbs.push(fn); return () => { msgCbs = msgCbs.filter((x) => x !== fn); }; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { liveLog: true, toast: false },
    );
    await wait(30);
    const arms = () => sent.filter((m) => m && m.type === "set_prompt_capture" && m.on).length;
    // Open the Prompt tab, which is the one thing that asks.
    const tab = [...document.querySelectorAll('#__lvRetryLog [role="tab"], #__lvRetryLog button')]
      .find((b) => (b.textContent || "").trim() === "Prompt");
    if (!tab) return { err: "no Prompt tab" };
    tab.click();
    await wait(30);
    const askedOnce = arms();
    // Pressing it again is not a change, so it stays at one. This is the
    // behavior being kept, not the bug.
    tab.click();
    await wait(30);
    const afterSameTab = arms();
    // The backend says it has just started. Whatever it was told is gone.
    fromBackend({ type: "backend_ready" });
    await wait(30);
    return { askedOnce, afterSameTab, afterReady: arms() };
  });
  await page.close();
  check("opening the Prompt tab asks the backend to capture", out.askedOnce === 1, out);
  check("and asking twice for the same view does not repeat it", out.afterSameTab === 1, out);
  check("a backend that says it just started is asked again", out.afterReady === 2, out);
}

// ---- resizing the button leaves it where it is ----
// The arithmetic check above holds one resize. This holds a run of them, which
// is what the report was: a button that walked up the screen as the size was
// dragged and stopped only when it ran out of screen.
//
// The mechanism was a feedback loop. A size change rebuilds the widget, and the
// position for the rebuild was read back off the screen, so any disagreement
// between what was measured and where the button really was got fed in again on
// the next change and added up. Each host below is run through fourteen size
// changes in a row: a position that holds for fourteen is not accumulating.
//
// The second host is the one that matters. Its root does not carry the widget's
// own box, which a measurement of the middle cannot tell apart from a button
// sitting higher up, and it is why measuring is gone from this path.
console.log("\nresizing the floating button does not walk it up the screen");
{
  const trails = {};
  for (const kind of ["sized", "unsized"]) {
    const page = await browser.newPage({ viewport: { width: 400, height: 800 } });
    await stage(page, "<div id=modal></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    trails[kind] = await page.evaluate(async (kind) => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const acts = {};
      let host = null;
      let wrap = null;
      window.__setup(
        { events: { on: () => () => {} },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: (o) => {
                  const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} };
                  acts[o.id] = a; return a; },
                showContextMenu: (o) => { (window.__menus ||= []).push(o); return Promise.resolve({ selectedKey: window.__pick === undefined ? null : window.__pick }); },
                createFloatWidget: (o) => {
                  wrap = document.createElement("div");
                  wrap.style.cssText = "position:fixed;left:" + o.initialPosition.x + "px;top:" +
                    o.initialPosition.y + "px;width:" + o.width + "px;height:" + o.height + "px";
                  document.body.appendChild(wrap);
                  if (kind === "sized") { host = wrap; }
                  else {
                    host = document.createElement("div");
                    host.style.cssText = "position:absolute;left:0;top:0;width:0;height:0";
                    wrap.appendChild(host);
                  }
                  return { root: host, destroy() { wrap.remove(); }, setPosition() {}, onDragEnd() { return () => {}; } }; } } },
        { enabled: true, showFloatingToggle: true, floatingToggleSize: 44, toast: false },
      );
      await wait(30);
      // Put it partway down the right edge and let the settle read record it,
      // which is how a drag tells the extension where the button now lives.
      wrap.style.left = "348px";
      wrap.style.top = "500px";
      wrap.querySelector("button").dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
      await wait(500);
      const midY = () => { const r = wrap.getBoundingClientRect(); return Math.round(r.top + r.height / 2); };
      const before = midY();
      acts["auto-retry-settings"].cb();
      await wait(40);
      const box = document.querySelector('[data-ar-row="floatingToggleSize"] input');
      const trail = [];
      for (const v of [46, 48, 50, 52, 54, 56, 58, 60, 62, 64, 66, 68, 70, 72]) {
        box.value = String(v);
        box.dispatchEvent(new Event("input", { bubbles: true }));
        await wait(12);
        trail.push(midY());
      }
      return { before, trail };
    }, kind);
    await page.close();
  }
  for (const kind of ["sized", "unsized"]) {
    const t = trails[kind];
    const held = t.trail.every((y) => y === t.before);
    const label = kind === "sized" ? "a host that reports the widget box" : "a host whose root does not carry the size";
    check(label + " holds the button still through fourteen size changes", held,
      { started: t.before, went: t.trail });
  }
}

// ---- every indicator says the same thing about the chat you are in ----
// Three things show whether Auto Retry is on: the row in the panel, the
// floating button, and the Extras entry. The first two are repainted, and the
// third has to be registered again to change its label, which is why it was the
// one that went on saying "on" in a chat that had just been switched off.
//
// The last two are never on screen together: the Extras button is hidden while
// the floating button is on, because the floating button is that same switch.
// So this runs twice, once with each of them, and reads whichever is there.
console.log("\nthe per-chat switch reaches every indicator");
for (const withButton of [true, false]) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async (withButton) => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const handlers = {};
    const acts = {};
    const labels = {};
    let floatRoot = null;
    window.__setup(
      { events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: (o) => {
                labels[o.id] = o.label;
                const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => { delete labels[o.id]; } };
                acts[o.id] = a; return a; },
              showContextMenu: (o) => { (window.__menus ||= []).push(o); return Promise.resolve({ selectedKey: window.__pick === undefined ? null : window.__pick }); },
              createFloatWidget: () => {
                floatRoot = document.createElement("div");
                document.body.appendChild(floatRoot);
                return { element: floatRoot, root: floatRoot, setPosition() {},
                         destroy() { floatRoot.remove(); floatRoot = null; },
                         onDragEnd() { return () => {}; } }; } } },
      { toast: false, showFloatingToggle: withButton, showExtrasToggle: true },
    );
    const row = () => document.querySelector("[data-ar-chat-switch]");
    const act = () => row() && row().querySelector("button");
    const snap = () => {
      const fb = floatRoot && floatRoot.querySelector("button");
      return { row: act() ? act().textContent.trim() : "",
               float: fb ? (fb.getAttribute("aria-label") || "") : "",
               extras: labels["auto-retry-toggle"] || "" };
    };
    acts["auto-retry-settings"].cb();
    await frame();
    handlers.CHARACTER_MESSAGE_RENDERED({ chatId: "chat-a", messageId: "m1" });
    await frame();
    const on = snap();
    act().click();
    await frame();
    const off = snap();
    handlers.CHAT_CHANGED({ chatId: "chat-b" });
    await frame();
    const elsewhere = snap();
    handlers.CHAT_CHANGED({ chatId: "chat-a" });
    await frame();
    const backAgain = snap();
    act().click();
    await frame();
    const onAgain = snap();
    return { on, off, elsewhere, backAgain, onAgain };
  }, withButton);
  // The one that carries the state outside the panel in this run. The other is
  // empty, and an empty string would pass "does not say off" for free.
  const side = (s) => (withButton ? s.float : s.extras);
  const saysOff = (s) => !!side(s) && /off in this chat/i.test(side(s)) && s.row === "Turn on here";
  const saysOn = (s) => !!side(s) && !/off in this chat/i.test(side(s)) && s.row === "Turn off here";
  const n = withButton ? "with the floating button" : "with the Extras entry";
  check(n + ": both read on before anything is switched off", saysOn(out.on), out.on);
  check(n + ": and both say off in this chat the moment it is", saysOff(out.off), out.off);
  check(n + ": the one outside the panel in particular, which used to keep saying on",
    /off in this chat/i.test(side(out.off)), side(out.off));
  check(n + ": switching to a chat that is on puts both back", saysOn(out.elsewhere), out.elsewhere);
  check(n + ": walking back into the one that is off says so again", saysOff(out.backAgain), out.backAgain);
  check(n + ": and turning it back on here clears both", saysOn(out.onAgain), out.onAgain);
  check(n + ": the other surface is not up at the same time",
    (withButton ? out.off.extras : out.off.float) === "", out.off);
  check(n + ": no console errors", errors.length === 0, errors);
  await page.close();
}


// ---- a panel that comes back does not inherit the asking ----
// Capture follows the panel now rather than the tab, so the thing that has to
// hold is that closing it forgets. Otherwise asking for a prompt once would
// pay for itself every time the panel came back, which is the cost tying it to
// the tab was avoiding in the first place.
console.log("\nreopening the panel after asking for a prompt");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const open = (sent) => window.__setup(
      { events: { on: () => () => {} },
        sendToBackend: (m) => sent.push(m),
        onBackendMessage: () => () => {},
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) } },
      { liveLog: true, toast: false },
    );
    const tab = (label) => [...document.querySelectorAll('[role="tab"]')]
      .find((b) => b.textContent.trim() === label);
    const capture = (sent) => sent.filter((m) => m.type === "set_prompt_capture").map((m) => m.on);

    // First time round: ask for a prompt, then go back to the log and close.
    const first = [];
    let teardown = open(first);
    await wait(30);
    tab("Prompt").click();
    await wait(20);
    const asked = capture(first);
    tab("Log").click();
    await wait(20);
    teardown();
    await wait(20);
    const afterClosing = capture(first);

    // Second time round, landing on the log, which is where it was left.
    const second = [];
    teardown = open(second);
    await wait(40);
    const landedOn = tab("Log") ? tab("Log").getAttribute("aria-selected") : null;
    const askedAgain = capture(second);
    // And asking afresh still works.
    tab("Prompt").click();
    await wait(20);
    const afterAskingAgain = capture(second);
    teardown();
    return { asked, afterClosing, landedOn, askedAgain, afterAskingAgain };
  });
  await page.close();
  check("the first panel asks once the prompt tab is opened",
    out.asked[out.asked.length - 1] === true, out.asked);
  check("and stops asking when it closes",
    out.afterClosing[out.afterClosing.length - 1] === false, out.afterClosing);
  check("the next panel opens where it was left", out.landedOn === "true", out);
  check("and asks for nothing, having not been asked",
    out.askedAgain.filter((v) => v).length === 0, out.askedAgain);
  check("until the prompt tab is opened again",
    out.afterAskingAgain[out.afterAskingAgain.length - 1] === true, out.afterAskingAgain);
  check("no console errors", errors.length === 0, errors);
}

// ---- the prompt viewer ----
// Lumiverse's own Prompt Breakdown lists what a chat is built from, which is a
// different question from what actually went to the model after every extension
// has had its turn. The interceptor is the one place that sees the second one,
// so the panel shows it. Off unless asked for: a whole prompt crosses the
// bridge on every reply, and it is the text of someone's chat.
console.log("\nprompt viewer");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, "<div id=modal></div>");
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    let msgCbs = [];
    const onBackend = (m) => { for (const cb of msgCbs.slice()) { try { cb(m); } catch (_) {} } };
    let tabs0 = false;
    const sent = [];
    const teardown = window.__setup(
      {
        events: { on: () => () => {} },
        sendToBackend: (m) => sent.push(m),
        onBackendMessage: (cb) => { msgCbs.push(cb); return () => { msgCbs = msgCbs.filter((x) => x !== cb); }; },
        ui: {
          showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
          registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }),
        },
      },
      { liveLog: true, toast: false },
    );
    await wait(30);
    const panel = () => document.getElementById("__lvRetryLog");
    const tab = (label) => [...document.querySelectorAll('[role="tab"]')]
      .find((b) => b.textContent.trim() === label);
    const body = () => document.getElementById("__lvRetryLogBody");

    const opened = !!panel();
    const tabs = [...document.querySelectorAll('[role="tab"]')].map((b) => b.textContent.trim());
    // One switch, one panel, two tabs. It opens on the log.
    const landedOn = tab("Log") ? tab("Log").getAttribute("aria-selected") : null;
    // Nothing is captured while nobody is looking at a prompt.
    const askedBefore = sent.filter((m) => m.type === "set_prompt_capture").map((m) => m.on);

    tab("Prompt").click();
    await wait(20);
    const askedAfter = sent.filter((m) => m.type === "set_prompt_capture").map((m) => m.on);
    const beforeAny = body() ? body().textContent : "";

    // What the backend sends after an interceptor pass.
    onBackend({
      type: "prompt_snapshot",
      at: Date.now(),
      chatId: "c1",
      // Whole messages, since that is what the backend sends. The last one is
      // long on purpose: a cap would show here as a truncated message with a
      // line under it saying how much is missing.
      messages: [
        { role: "system", content: "You are a tavern keeper.", history: false },
        { role: "user", content: "I sat down by the fire.", history: true },
        { role: "system", content: "This was refused by mistake.", history: false, note: true, noteIndex: 1 },
        { role: "assistant", content: "q".repeat(9000), history: true },
      ],
      total: 4,
      notes: 1,
    });
    await wait(30);
    const shown = body() ? body().textContent : "";
    const rows = body() ? body().querySelectorAll("details").length : 0;
    // "added" versus "chat" is the distinction that matters when a prompt
    // misbehaves: what came from the conversation and what was wrapped round it.
    // Read from the label span rather than the whole summary, which also
    // carries a preview of the message and could contain the word by chance.
    const marks = body()
      ? [...body().querySelectorAll("details summary")].map((h) => {
          const label = h.children[1] ? h.children[1].textContent : "";
          return /note/i.test(label) ? "note" : /chat/.test(label) ? "chat" : "added";
        })
      : [];
    // Nothing is trimmed, so nothing in the view talks about trimming. Capping
    // a message and saying how much is missing is the one thing a reader cannot
    // work around: what was cut only ever existed on the server.
    const saysNothingAboutTrimming =
      !/more characters were sent to the model/.test(shown) &&
      !/only this view is shortened/i.test(shown) &&
      !/cut for display/i.test(shown) &&
      !/not listed below/i.test(shown);
    // Every message whole, as sent. The long one is the test.
    const wholeLongMessage = shown.indexOf("q".repeat(6000)) >= 0;

    // Where the note went is the question this view is opened for.
    const noteLine = /Auto Retry note/.test(shown);
    const notePlace = /at position 3 of 4/.test(shown);
    const noteRow = body()
      ? [...body().querySelectorAll("details")].find((d) => /Auto Retry note/.test(d.textContent))
      : null;
    const noteOpen = !!(noteRow && noteRow.open);

    // Arrow keys move between tabs for anyone driving this from a keyboard.
    tab("Prompt").focus();
    tabs0 = document.activeElement === tab("Prompt");
    document.querySelector('[role="tablist"]')
      .dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    await wait(20);
    const afterArrow = tab("Log").getAttribute("aria-selected");
    const afterLogTab = body() ? body().textContent : "";
    // Switching to another view does not stop it. Losing the prompt you sent
    // while glancing at the log is most of what anybody does with the panel
    // open, and the panel closing is what stops it.
    const askedOnLeave = sent.filter((m) => m.type === "set_prompt_capture").map((m) => m.on);

    // Big enough to hit with a thumb.
    const tabBox = tab("Prompt").getBoundingClientRect();

    teardown();
    const gone = !panel();
    const askedOnTeardown = sent.filter((m) => m.type === "set_prompt_capture").map((m) => m.on);
    return { opened, tabs, landedOn, beforeAny, shown, rows, marks, saysNothingAboutTrimming, wholeLongMessage, afterLogTab,
      gone, askedBefore, askedAfter, askedOnLeave, askedOnTeardown, noteLine, notePlace,
      noteOpen, tabFocus: tabs0, afterArrow, tabH: Math.round(tabBox.height) };
  });
  await page.close();
  check("one switch opens the panel", out.opened, out);
  check("with every view in it", out.tabs.join(",") === "Log,Prompt,Stats,Replaced", out.tabs);
  check("and it opens on the log", out.landedOn === "true", out.landedOn);
  // The reason there is no second setting: the cost is only paid while somebody
  // is actually looking at a prompt.
  check("nothing is captured until the prompt tab is opened",
    out.askedBefore.filter((v) => v).length === 0, out.askedBefore);
  check("opening it asks for capture", out.askedAfter[out.askedAfter.length - 1] === true, out.askedAfter);
  check("looking at another view does not stop it",
    out.askedOnLeave[out.askedOnLeave.length - 1] === true, out.askedOnLeave);

  check("and so does closing the panel",
    out.askedOnTeardown[out.askedOnTeardown.length - 1] === false, out.askedOnTeardown);
  check("it says nothing has been seen yet before a generation",
    /no prompt seen yet/i.test(out.beforeAny), out.beforeAny.slice(0, 80));
  check("a snapshot fills it in", out.rows === 4, out.rows);
  check("with a summary of the size", /4 messages/.test(out.shown), out.shown.slice(0, 120));
  check("marking what came from the chat, what was added, and what is ours",
    out.marks.join(",") === "added,chat,note,chat", out.marks);
  check("a long message arrives whole", out.wholeLongMessage, out.shown.length);
  check("and nothing in the view talks about trimming", out.saysNothingAboutTrimming, out.shown.slice(0, 160));
  // What the panel is for, in the user's words: knowing how and where a note
  // was inserted.
  check("a note is named rather than being one more added row", out.noteLine, out.shown.slice(0, 200));
  check("and the view says where in the prompt it landed", out.notePlace, out.shown.slice(0, 200));
  check("and opens it, since that is what was come for", out.noteOpen, out);
  check("the tabs are big enough for a thumb", out.tabH >= 30, out.tabH);
  check("a tab can be focused", out.tabFocus, out);
  check("and the arrows move between them", out.afterArrow === "true", out.afterArrow);
  // The startup line, which the log always carries, so switching back is
  // visibly the log and not a leftover of the prompt view.
  check("the log tab still shows the log",
    /ready v/.test(out.afterLogTab) && !/tavern keeper/.test(out.afterLogTab),
    out.afterLogTab.slice(0, 80));
  check("teardown takes the panel with it", out.gone, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- a number that takes a fraction ----
// A box with no step holds itself to whole numbers, and the "numeric" keypad
// has no decimal point on it, so the backoff factor could not be typed on a
// phone. A number pasted with words around it is taken out of them.
{
  const { errors: numErrors } = await inPanel(browser, {}, async (page) => {
    const out = await page.evaluate(() => {
      const find = (k) => {
        const row = document.querySelector('[data-ar-row="' + k + '"]');
        return row ? row.querySelector("input[data-ar-num]") : null;
      };
      const shape = (n) => (n ? { step: n.step, mode: n.inputMode } : null);
      return { factor: shape(find("backoffFactor")), whole: shape(find("maxRetries")) };
    });
    check("the backoff factor takes decimals", out.factor && out.factor.step === "any", JSON.stringify(out));
    check("and asks for a keypad with a point on it", out.factor && out.factor.mode === "decimal", JSON.stringify(out));
    check("while a whole number still asks for whole numbers", out.whole && out.whole.step === "1", JSON.stringify(out));
    check("and keeps the plain keypad", out.whole && out.whole.mode === "numeric", JSON.stringify(out));

    const kept = await page.evaluate(async () => {
      const n = document.querySelector('[data-ar-row="backoffFactor"] input[data-ar-num]');
      const dt = new DataTransfer();
      dt.setData("text", "1.5x");
      n.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 40));
      return { pasted: n.value };
    });
    check("and a number pasted with words around it is understood", kept.pasted === "1.5", JSON.stringify(kept));
  });
  check("no console errors on the number rows", numErrors.length === 0, numErrors);
}

// ---- no price rows, and a reply is never sent for counting ----
// The two price boxes are gone. A price saved by an older version is dropped,
// and no reply goes to the backend to be counted, with the Prompt tab open or
// not.
{
  // The rows were shown with the on-screen panel on, so it is on here.
  const { out: rows, errors: rowErrors } = await inPanel(browser, { settings: { liveLog: true } }, (page) =>
    page.evaluate(() => ({
      costIn: !!document.querySelector('[data-ar-row="costIn"]'),
      costOut: !!document.querySelector('[data-ar-row="costOut"]'),
      words: /price/i.test(document.body.innerText),
    })),
  );
  check("there is no input or output price row", !rows.costIn && !rows.costOut, JSON.stringify(rows));
  check("and no row talks about a price", !rows.words, JSON.stringify(rows));
  check("no console errors without the price rows", rowErrors.length === 0, rowErrors);

  const run = async (over, opts) => {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, "<div id=modal></div>");
    await page.addStyleTag({ content: THEME });
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const out = await page.evaluate(async ({ over, opts }) => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const sent = [];
      const handlers = {};
      window.__setup(
        {
          events: { on: (n, fn) => { (handlers[n] = handlers[n] || []).push(fn); return () => {}; } },
          sendToBackend: (m) => sent.push(m),
          onBackendMessage: () => () => {},
          ui: {
            showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
            registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }),
          },
        },
        over,
      );
      await wait(30);
      if (opts.openPromptTab) {
        const tab = [...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim() === "Prompt");
        tab && tab.click();
        await wait(20);
      }
      const fire = (name, p) => { for (const fn of handlers[name] || []) { try { fn(p); } catch (_) {} } };
      fire("GENERATION_STARTED", { generationId: "g1", chatId: "c1" });
      fire("GENERATION_ENDED", { generationId: "g1", chatId: "c1", content: "A perfectly ordinary reply." });
      await wait(40);
      return sent.filter((m) => m.type === "count_reply").length;
    }, { over, opts });
    await page.close();
    return { out, errors };
  };

  // costIn and costOut are what an older version saved.
  const open = await run({ liveLog: true, toast: false, costIn: 3, costOut: 15 }, { openPromptTab: true });
  check("with the Prompt tab open and an old price saved, no reply is sent for counting", open.out === 0, open.out);
  check("no console errors with an old price saved", open.errors.length === 0, open.errors);
  const shut = await run({ liveLog: true, toast: false }, { openPromptTab: false });
  check("and none with the Prompt tab closed", shut.out === 0, shut.out);
}

// ---- taking a note back is scoped to the chat it was armed for ----
// Taking a note back was first written as a single flag, which said a note was
// waiting but not which chat it was waiting on. Canceling a retry in one chat
// then took back a note armed for a different one, and that chat's next retry
// went out bare with nothing to say why. Two chats in flight at once is the
// only way to see it, so nothing else here would have caught it.
console.log("\ntaking a note back");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);

  const out = await page.evaluate(async () => {
    const handlers = {};
    const sent = [];
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const teardown = window.__setup(
      {
        events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        sendToBackend: (m) => sent.push(m),
        onBackendMessage: () => () => {},
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
      },
      // fromTry 1, so the single round below is enough for the note to be due.
      { refusalNote: true, refusalNotes: [{ text: "This was refused by mistake.", role: "system", fromTry: 1 }],
        retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false,
        maxRetries: 4, toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false },
    );
    const REFUSED = { content: "I'm sorry, but I can't create that content." };

    // Chat A refuses and its retry fires, so a note is armed and waiting on the
    // generation that click started.
    handlers.GENERATION_STARTED({ chatId: "A", generationId: "a1" });
    handlers.GENERATION_ENDED(Object.assign({ chatId: "A" }, REFUSED));
    await wait(60);
    const armedForA = sent.filter((m) => m.type === "arm_refusal_note" && (m.notes || []).length).length;

    // Chat B refuses too, so it has a retry pending, and then the user stops it.
    // B never got as far as arming anything of its own.
    handlers.GENERATION_STARTED({ chatId: "B", generationId: "b1" });
    handlers.GENERATION_ENDED(Object.assign({ chatId: "B" }, REFUSED));
    handlers.GENERATION_STOPPED({ chatId: "B", generationId: "b1" });
    await wait(60);
    const disarms = sent.filter((m) => m.type === "arm_refusal_note" && !(m.notes || []).length);

    teardown();
    return { armedForA, disarmChats: disarms.map((m) => m.chatId) };
  });
  await page.close();

  check("chat A armed a note", out.armedForA > 0, out);
  // On the id the message carries, not on whether one was sent: the flag
  // version sent a disarm here too, stamped with chat B, and the backend holds
  // one note at a time so that took chat A's away. Sending nothing at all is
  // the only outcome that leaves A's note where it belongs.
  check("stopping a retry in chat B takes nothing back at all",
    out.disarmChats.length === 0, out.disarmChats);
  check("no console errors", errors.length === 0, errors);
}

// ---- a filled button has to look like one ----
// Repainting the label fixed half of this. On a theme whose accent sits near
// the panel color, Save stayed legible and lost its edge, so nothing said it
// was a button. It gets a border only when its fill has all but vanished, and
// a theme with an ordinary accent must be left completely alone.
console.log("\nbutton edges");
{
  const read = async (css) => {
    const { out, errors } = await inPanel(browser, { css }, async (page) =>
      page.evaluate(() => {
        const by = (t) => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === t);
        const seen = (b) => {
          const cs = getComputedStyle(b);
          return { border: cs.borderTopColor, bg: cs.backgroundColor, color: cs.color };
        };
        return { save: seen(by("Save")), reset: seen(by("Reset\u2026")) };
      }),
    );
    return { out, errors };
  };
  const clear = (c) => c === "rgba(0, 0, 0, 0)" || c === "transparent";

  const stock = await read("");
  check("on a normal theme the filled button keeps no border",
    clear(stock.out.save.border), stock.out.save);
  check("and its fill is still the theme's accent",
    !clear(stock.out.save.bg), stock.out.save.bg);
  check("no console errors", stock.errors.length === 0, stock.errors);

  // An accent all but identical to the panel behind it.
  const pale = await read(
    "#modal{background:rgb(250,249,253)}body{background:rgb(245,244,250)}" +
    ":root{--lumiverse-primary:rgba(250,248,255,.95);--lumiverse-text:rgba(20,18,26,.92);" +
    "--lumiverse-bg-elevated:rgba(248,246,252,.95);--lumiverse-card-bg-solid:rgb(250,249,253)}",
  );
  check("on a theme whose accent has vanished it gets one",
    !clear(pale.out.save.border), pale.out.save);
  check("and the label is still readable against the fill",
    pale.out.save.color !== pale.out.save.bg, pale.out.save);
  // The edge fix paints in near-white or near-black. A secondary button must
  // keep the theme's own border color, which is quieter on purpose, so seeing
  // either of those there means the fix reached a button it should not have.
  const FORCED = ["rgb(255, 255, 255)", "rgb(20, 18, 26)"];
  check("the secondary button keeps the theme's own border, not a forced one",
    !FORCED.includes(stock.out.reset.border) && !FORCED.includes(pale.out.reset.border),
    { stock: stock.out.reset.border, pale: pale.out.reset.border });
  check("no console errors on that theme", pale.errors.length === 0, pale.errors);

  // A mid-gray pair chosen so the two candidate edge colors disagree: judged
  // against the panel behind the button, near-black wins (4.70 to 3.95); judged
  // against the button's own fill, white wins (5.25 to 3.54). The edge has to
  // separate the button from what is behind it, so the panel is the right
  // reference. Without a case like this, using the fill instead looks correct.
  const mid = await read(
    "#modal{background:rgb(128,128,128)}body{background:rgb(128,128,128)}" +
    ":root{--lumiverse-primary:rgb(108,108,108);--lumiverse-bg-elevated:rgb(128,128,128);" +
    "--lumiverse-card-bg-solid:rgb(128,128,128)}",
  );
  check("the edge is judged against the panel, not the button's own fill",
    mid.out.save.border === "rgb(20, 18, 26)", mid.out.save);
  check("no console errors on that one", mid.errors.length === 0, mid.errors);
}

// ---- adding and removing notes ----
// A note can answer the one before it, so the list needs a way to grow and
// shrink. Ten is the ceiling and one is the floor: removing the last note would
// leave nothing to type into.
// ---- a description opens over the setting it describes ----
// Every description opens above its row, the same as Auto Refine's. Only a row
// near the top of the screen, with no room for it above, has it below instead.
console.log("\nhint placement");
{
  // A short viewport with a scrolling panel, so a row can be placed where its
  // description will not fit on either side.
  const PANEL = "#modal{position:fixed;inset:12px;overflow:auto;background:rgb(24,20,34);padding:10px;box-sizing:border-box}";
  // Shared by the checks below: they all want the longest description there is.
  const want = longestHintKey();
  // The long one, on a viewport too short to fit it under the row.
  {
    // A long description on a row of ordinary height. Naming the row here goes
    // stale as soon as that row moves behind a switch or its description is
    // shortened, so the longest one is worked out from the schema instead.
    // Rows behind a switch are skipped, since they are not on screen by
    // default.
    //
    // The row is moved to 100px from the top of a 200px screen. That leaves
    // about 80px over it and less under it, which is less than any description
    // of three lines or more needs, so it opens above and the cap fires.
    const { out, errors } = await inPanel(
      browser, { css: PANEL, viewport: { width: 393, height: 200 }, settings: { refusalNote: true } },
      async (page) => page.evaluate(async (want) => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
        await frame();
        const row = document.querySelector('[data-ar-row="' + want + '"]');
        if (!row) return { err: "no row" };
        row.scrollIntoView({ block: "start" });
        await frame();
        let box = row.parentElement;
        while (box && !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY)))
          box = box.parentElement;
        box.scrollTop -= 100 - row.getBoundingClientRect().top;
        await frame();
        row.querySelector("[data-ar-hint]").dispatchEvent(new MouseEvent("mouseenter"));
        await frame();
        const tip = document.querySelector('[role="tooltip"]');
        if (!tip) return { err: "no tip" };
        const rr = row.getBoundingClientRect();
        const tr = tip.getBoundingClientRect();
        const cs = getComputedStyle(tip);
        const res = {
          above: tr.bottom <= rr.top + 1,
          withinTop: tr.top >= 0,
          capped: cs.maxHeight !== "none",
          scrolls: tip.scrollHeight > tip.clientHeight,
          contains: cs.overscrollBehaviorY === "contain",
          rowTop: Math.round(rr.top), rowBottom: Math.round(rr.bottom), vh: innerHeight,
        };
        tip.scrollTop = 20;
        tip.dispatchEvent(new Event("scroll", { bubbles: true }));
        await frame();
        res.stillOpenAfterOwnScroll = !!document.querySelector('[role="tooltip"]');
        const modal = document.getElementById("modal");
        modal.scrollTop = modal.scrollTop + 30;
        modal.dispatchEvent(new Event("scroll", { bubbles: true }));
        await frame();
        res.closedByPanelScroll = !document.querySelector('[role="tooltip"]');
        res.measured = want;
        return res;
      }, want),
    );
    check("a long description opens above the row", out.above, out);
    check("and stays on screen", out.withinTop, out);
    check("capped to the room there is", out.capped, out);
    check("and scrolls instead of moving", out.scrolls, out);
    check("its scroll does not chain to the panel", out.contains, out);
    check("reading it does not close it", out.stillOpenAfterOwnScroll, out);
    check("scrolling the panel still closes it", out.closedByPanelScroll, out);
    check("no console errors", errors.length === 0, errors);
  }

  // ---- and reading it with a finger does not close it either ----
  // A description opened by tapping the ? leaves the ? focused. Touching the
  // popover to scroll it takes focus off the ?, and closing on that would shut
  // the very thing being read. Only a description that focus opened closes on
  // focus leaving.
  {
    const { out, errors } = await inPanel(
      browser, { css: PANEL, viewport: { width: 393, height: 460 }, touch: true, settings: { refusalNote: true } },
      async (page) => {
        const at = await page.evaluate(async (want) => {
          const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
          await frame();
          const row = document.querySelector('[data-ar-row="' + want + '"]');
          if (!row) return null;
          row.scrollIntoView({ block: "end" });
          await frame();
          const r = row.querySelector("[data-ar-hint]").getBoundingClientRect();
          return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
        }, want);
        if (!at) return { err: "no row" };
        // A real tap, so the browser knows a finger is in use and does not
        // count the focus it leaves behind as worth marking.
        await page.touchscreen.tap(at.x, at.y);
        await page.waitForTimeout(150);
        const res = await page.evaluate(() => ({
          opened: !!document.querySelector('[role="tooltip"]'),
          focused: !!document.activeElement && document.activeElement.hasAttribute("data-ar-hint"),
        }));
        // A finger landing on the description takes focus off the button.
        await page.evaluate(() => {
          const q = document.querySelector("[data-ar-hint]:focus") || document.activeElement;
          if (q && q.blur) q.blur();
        });
        await page.waitForTimeout(150);
        res.stillOpenAfterTouching = await page.evaluate(() =>
          !!document.querySelector('[role="tooltip"]'));
        return res;
      },
    );
    check("a tap opens the description", out.opened, out);
    check("and leaves the ? focused", out.focused, out);
    check("touching the description does not close it", out.stillOpenAfterTouching, out);
    check("no console errors", errors.length === 0, errors);
  }

  // Under a host that applies its UI Scale as a zoom, the room on the screen
  // and the element's own units are not the same. A cap written in the wrong
  // one runs the popover off the screen at 1.4.
  {
    const { out, errors } = await inPanel(
      browser, { css: PANEL + "body{zoom:1.4}", viewport: { width: 500, height: 300 },
                 settings: { refusalNote: true } },
      async (page) => page.evaluate(async (want) => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
        await frame();
        const row = document.querySelector('[data-ar-row="' + want + '"]');
        // Mid screen on purpose. Jammed against the bottom there is barely any
        // room to cap to, so a cap in the wrong units is too small to notice;
        // with room to spare the same mistake overshoots by half the screen.
        // Then moved a little lower, so there is more room over it than under
        // it whatever the description's length, and it opens above.
        row.scrollIntoView({ block: "center" });
        await frame();
        let box = row.parentElement;
        while (box && !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY)))
          box = box.parentElement;
        box.scrollTop -= 12;
        await frame();
        row.querySelector("[data-ar-hint]").dispatchEvent(new MouseEvent("mouseenter"));
        await frame();
        const tip = document.querySelector('[role="tooltip"]');
        const rr = row.getBoundingClientRect();
        const tr = tip.getBoundingClientRect();
        return {
          above: tr.bottom <= rr.top + 1,
          withinTop: tr.top >= 0,
          capped: getComputedStyle(tip).maxHeight !== "none",
          rowTop: Math.round(rr.top), tipTop: Math.round(tr.top),
          tipBottom: Math.round(tr.bottom), vh: innerHeight,
        };
      }, want),
    );
    check("a zoomed host still opens it above the row", out.above, out);
    check("and caps it against the room on the screen, not its own units",
      out.capped && out.withinTop, out);
    check("no console errors", errors.length === 0, errors);
  }

  // The note list is the tallest row. It holds the whole list, every role,
  // both buttons and the counter, so a description under it would be a long
  // way from the "?" that was pressed.
  {
    const { out, errors } = await inPanel(
      browser, { css: PANEL, viewport: { width: 393, height: 800 }, settings: { refusalNote: true } },
      async (page) => page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
        await frame();
        const row = document.querySelector('[data-ar-row="refusalNotes"]');
        row.scrollIntoView({ block: "center" });
        await frame();
        row.querySelector("[data-ar-hint]").dispatchEvent(new MouseEvent("mouseenter"));
        await frame();
        const tip = document.querySelector('[role="tooltip"]');
        if (!tip) return { err: "no tip" };
        const rr = row.getBoundingClientRect();
        const tr = tip.getBoundingClientRect();
        return {
          above: tr.bottom <= rr.top + 1,
          onScreen: tr.top >= 0 && tr.bottom <= innerHeight,
          // The point of putting it there: it lands near the "?" rather than
          // past the end of a very tall row.
          gapToTop: Math.round(rr.top - tr.bottom),
          rowHeight: Math.round(rr.height),
        };
      }),
    );
    check("the note list's description opens above its row", out.above === true, out);
    check("and sits just over it, not somewhere else",
      out.gapToTop >= 0 && out.gapToTop <= 12, out);
    check("the row really is a tall one",
      out.rowHeight > 150, out);
    check("and it stays on the screen", out.onScreen === true, out);
    check("no console errors", errors.length === 0, errors);
  }

  // Every row, at a phone width and a laptop width, each one in the middle of
  // the screen so there is room on both sides.
  for (const viewport of [{ width: 393, height: 800 }, { width: 1280, height: 800 }]) {
    const { out, errors } = await inPanel(
      browser, { css: PANEL, viewport, settings: { refusalNote: true } },
      async (page) => page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
        await new Promise((r) => setTimeout(r, 260));
        await frame();
        const res = { n: 0, above: 0, notAbove: [], covering: [], offscreen: [] };
        for (const row of document.querySelectorAll("#modal [data-ar-row]")) {
          const hint = row.querySelector("[data-ar-hint]");
          if (!hint || row.getBoundingClientRect().height === 0) continue;
          row.scrollIntoView({ block: "center" });
          await frame();
          hint.dispatchEvent(new MouseEvent("mouseenter"));
          await frame();
          const tip = document.querySelector('[role="tooltip"]');
          const key = row.getAttribute("data-ar-row");
          res.n++;
          if (!tip) { res.notAbove.push(key + ": no tip"); continue; }
          const rr = row.getBoundingClientRect();
          // Where it comes to rest. Read a frame after it opens, it is still
          // partway through its 4px slide.
          const raw = tip.getBoundingClientRect();
          const shift = new DOMMatrix(getComputedStyle(tip).transform).m42 *
            (tip.offsetWidth > 0 ? raw.width / tip.offsetWidth : 1);
          const tr = { left: raw.left, right: raw.right, top: raw.top - shift, bottom: raw.bottom - shift };
          if (tr.bottom <= rr.top + 1 && rr.top - tr.bottom <= 12) res.above++;
          else res.notAbove.push(key);
          if (tr.bottom > rr.top + 1 && tr.top < rr.bottom - 1) res.covering.push(key);
          if (tr.top < 0 || tr.bottom > innerHeight || tr.left < 0 || tr.right > innerWidth) res.offscreen.push(key);
          hint.dispatchEvent(new MouseEvent("mouseleave"));
          await frame();
        }
        return res;
      }),
    );
    const w = viewport.width;
    check(`at ${w}px, every description opens just above its row (${out.above} of ${out.n})`,
      out.n > 20 && out.above === out.n, out.notAbove);
    check(`at ${w}px, none cover their row`, out.covering.length === 0, out.covering);
    check(`at ${w}px, none run off the screen`, out.offscreen.length === 0, out.offscreen);
    check("no console errors", errors.length === 0, errors);
  }

  // Squeezed: the same row at the top of the screen, with too little room
  // above it. It opens below instead, rather than as a sliver or over the row.
  // The panel starts 40px above the screen, so the room above is well short of
  // the description and not within a pixel of it.
  {
    const SQUEEZED = "#modal{position:fixed;left:12px;right:12px;top:-40px;bottom:12px;overflow:auto;background:rgb(24,20,34);padding:10px;box-sizing:border-box}";
    const { out, errors } = await inPanel(
      browser, { css: SQUEEZED, viewport: { width: 393, height: 620 }, settings: { refusalNote: true } },
      async (page) => page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
        await frame();
        const row = document.querySelector('[data-ar-row="refusalNotes"]');
        row.scrollIntoView({ block: "start" });
        await frame();
        row.querySelector("[data-ar-hint]").dispatchEvent(new MouseEvent("mouseenter"));
        await frame();
        const tip = document.querySelector('[role="tooltip"]');
        const rr = row.getBoundingClientRect();
        const tr = tip.getBoundingClientRect();
        return {
          below: tr.top >= rr.bottom - 1,
          onScreen: tr.top >= 0 && tr.bottom <= innerHeight,
          // The gap over the row and the margin at the screen's edge.
          roomAbove: Math.round(rr.top - 6 - 12),
          tipHeight: Math.round(tr.height),
        };
      }),
    );
    check("the row really has too little room above it",
      out.roomAbove < out.tipHeight, out);
    check("with too little room above it opens below", out.below === true, out);
    check("still on the screen", out.onScreen === true, out);
    check("no console errors", errors.length === 0, errors);
  }

  // A row pushed off the top of the screen by the host's own layout leaves
  // negative room above it. A negative max-height is invalid CSS, which the
  // browser drops, and the popover would render at full height straight over
  // the row it belongs to.
  {
    // Pushed far enough up that the row genuinely has nothing above it. The
    // fixed chrome above the scroll area, the quick setup row included, means
    // -70px does not reach.
    const OFFSET = "#modal{position:fixed;left:0;right:0;top:-260px;bottom:0;overflow:auto;background:rgb(24,20,34);box-sizing:border-box}";
    const { out, errors } = await inPanel(
      browser, { css: OFFSET, viewport: { width: 393, height: 800 }, settings: { refusalNote: true } },
      async (page) => page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
        await frame();
        const row = document.querySelector('[data-ar-row="refusalNotes"]');
        row.scrollIntoView({ block: "start" });
        await frame();
        row.querySelector("[data-ar-hint]").dispatchEvent(new MouseEvent("mouseenter"));
        await frame();
        const tip = document.querySelector('[role="tooltip"]');
        const rr = row.getBoundingClientRect();
        const tr = tip.getBoundingClientRect();
        return {
          rowTop: Math.round(rr.top),
          below: tr.top >= rr.bottom - 1,
          painted: tr.width > 0 && tr.height > 0,
          coversRow: tr.height > 0 && tr.bottom > rr.top && tr.top < rr.bottom,
          maxH: getComputedStyle(tip).maxHeight,
        };
      }),
    );
    check("a row pushed off the top really is off the top", out.rowTop < 20, out);
    check("and its description never lands on top of it", out.coversRow === false, out);
    check("it opens below, where there is room", out.painted && out.below, out);
    check("no console errors", errors.length === 0, errors);
  }

  // A short description with room to spare is left alone entirely.
  {
    const { out, errors } = await inPanel(
      browser, { css: PANEL, viewport: { width: 900, height: 1000 } },
      async (page) => page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const row = [...document.querySelectorAll("[data-ar-row]")]
          .find((r) => (r.textContent || "").includes("Turn Auto Retry on"));
        row.scrollIntoView({ block: "center" });
        await frame();
        row.querySelector("[data-ar-hint]").dispatchEvent(new MouseEvent("mouseenter"));
        await frame();
        const tip = document.querySelector('[role="tooltip"]');
        const rr = row.getBoundingClientRect();
        const tr = tip.getBoundingClientRect();
        return {
          above: tr.bottom <= rr.top + 1,
          capped: getComputedStyle(tip).maxHeight !== "none",
          scrolls: tip.scrollHeight > tip.clientHeight,
        };
      }),
    );
    check("a short description with room is above the row too", out.above, out);
    check("and is not capped or scrolled", !out.capped && !out.scrolls, out);
    check("no console errors", errors.length === 0, errors);
  }

  // The motion follows the side it opens on. Over the row, it rises 4px into
  // place as it fades in and sinks 4px as it fades out, so it moves away from
  // the row and back. Under the row it is the other way round. With reduce
  // motion it does neither.
  for (const [zoom, still] of [[1, false], [1.25, false], [0.85, false], [1, true]]) {
    const { out, errors } = await inPanel(
      browser, { css: PANEL + (zoom === 1 ? "" : "body{zoom:" + zoom + "}"), viewport: { width: 393, height: 800 }, settings: { reduceMotion: still } },
      async (page) => page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const ty = (n) => new DOMMatrix(getComputedStyle(n).transform).m42;
        const row = [...document.querySelectorAll("[data-ar-row]")]
          .find((r) => (r.textContent || "").includes("Turn Auto Retry on"));
        const hint = row.querySelector("[data-ar-hint]");
        const run = async () => {
          await frame();
          hint.dispatchEvent(new MouseEvent("mouseenter"));
          const tip = document.querySelector('[role="tooltip"]');
          await wait(40);
          const opening = ty(tip);
          const above = tip.getBoundingClientRect().bottom <= row.getBoundingClientRect().top + 5;
          await wait(200);
          const open = ty(tip);
          const tr = tip.getBoundingClientRect(), rr = row.getBoundingClientRect();
          const gap = Math.round(above ? rr.top - tr.bottom : tr.top - rr.bottom);
          hint.dispatchEvent(new MouseEvent("mouseleave"));
          await wait(60);
          const closing = ty(tip);
          await wait(300);
          return { above, opening, open, closing, gap, gone: !tip.isConnected };
        };
        row.scrollIntoView({ block: "center" });
        const over = await run();
        // The panel moved up until the row is 30px from the top of the screen,
        // where there is no room above it.
        const panel = document.getElementById("modal");
        // The move is written in CSS pixels and the row is read in screen
        // pixels, which differ under a zoom.
        const z = panel.offsetWidth > 0 ? panel.getBoundingClientRect().width / panel.offsetWidth : 1;
        panel.style.top = Math.round((panel.getBoundingClientRect().top - (row.getBoundingClientRect().top - 30)) / z) + "px";
        if (row.getBoundingClientRect().top > 40) return { over, under: {}, missed: Math.round(row.getBoundingClientRect().top) };
        const under = await run();
        return { over, under, rowTop: Math.round(row.getBoundingClientRect().top) };
      }),
    );
    const what = still ? "with reduce motion" : "with motion at zoom " + zoom;
    const o = out.over, u = out.under;
    if (!still) {
      check(what + ": over the row, it rises into place as it fades in",
        o.above && o.opening > 0.2 && o.opening < 4.01 && Math.abs(o.open) < 0.01, o);
      check(what + ": and sinks back toward the row as it fades out", o.closing > 0.2, o);
      check(what + ": under the row, it drops into place and lifts back as it goes",
        !u.above && u.opening < -0.2 && Math.abs(u.open) < 0.01 && u.closing < -0.2, out);
    } else {
      check("with reduce motion it does not move at all",
        o.opening === 0 && o.closing === 0 && u.opening === 0 && u.closing === 0, out);
    }
    check(what + ": each one is gone after it fades", o.gone && u.gone, out);
    // The slide's offset is not counted into where it rests.
    check(what + ": at rest it is 6px from its row, over it or under it",
      Math.abs(o.gap - 6) <= 1 && Math.abs(u.gap - 6) <= 1, out);
    check("no console errors", errors.length === 0, errors);
  }
}

// ---- a row that hangs off a switch goes when the switch is off ----
// The panel was showing every setting whether or not it was in use, so the
// rows that only matter under a switch took up the space the rest needed.
console.log("\ndependent rows");
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const shown = (k) => {
        const r = document.querySelector('[data-ar-row="' + k + '"]');
        return r ? r.style.display !== "none" : null;
      };
      // The switch itself, and the rows that hang off it.
      const box = (k) => document.querySelector('[data-ar-row="' + k + '"]').querySelector("input[type=checkbox]");
      const NOTE_ROWS = ["refusalNotes", "refusalNotePlacement", "refusalNoteStrictType"];
      const all = (f) => NOTE_ROWS.every(f);

      const offAtFirst = all((k) => shown(k) === false);
      const switchStillThere = shown("refusalNote");

      box("refusalNote").click();
      await frame();
      const onAfterTick = all((k) => shown(k) === true);

      box("refusalNote").click();
      await frame();
      // Rows switched off fold away, so they are looked for once the fold
      // is over.
      await new Promise((r) => setTimeout(r, 400));
      const goneAgain = all((k) => shown(k) === false);

      // The same wiring on a different switch, to prove it is not special-cased.
      const shortBefore = shown("minChars");
      box("retryOnShort").click();
      await frame();
      const shortAfter = shown("minChars");

      // A search is the one exception: it finds a row whose switch is
      // off, because answering "nothing matches that" for a setting that
      // exists would be the worse answer.
      const search = document.querySelector("input[type=search]");
      search.value = "where the notes go";
      search.dispatchEvent(new Event("input", { bubbles: true }));
      await frame();
      const foundWhileOff = shown("refusalNotePlacement");
      // Ticking a switch while the search is up must not start hiding and
      // showing rows underneath the results.
      search.value = "note";
      search.dispatchEvent(new Event("input", { bubbles: true }));
      await frame();
      const matchedBefore = [...document.querySelectorAll("[data-ar-row]")]
        .filter((r) => r.style.display !== "none").length;
      box("refusalNote").click();
      await frame();
      const matchedAfter = [...document.querySelectorAll("[data-ar-row]")]
        .filter((r) => r.style.display !== "none").length;
      box("refusalNote").click();
      await frame();

      search.value = "";
      search.dispatchEvent(new Event("input", { bubbles: true }));
      await frame();
      const hiddenAfterClearing = shown("refusalNotePlacement");

      // A whole section can hang off a switch too. Turning off the accidental
      // refusal option leaves nothing under refusal tuning that does anything,
      // so the heading goes with the rows.
      //
      // Measured by whether things are actually rendered rather than by their
      // own display, because the section hides them from above.
      const rendered = (el) => !!el && el.getClientRects().length > 0;
      const tuningHead = () => [...document.querySelectorAll('[role="button"]')]
        .find((h) => /refusal tuning/i.test(h.textContent || ""));
      const tuningRow = () => document.querySelector('[data-ar-row="refusalUseBuiltins"]');
      const refusalBox = () => document.querySelector('[data-ar-row="retryOnRefusal"]')
        .querySelector("input[type=checkbox]");

      const sectionOnAtFirst = rendered(tuningHead()) && rendered(tuningRow());
      refusalBox().click();
      await frame();
      await new Promise((r) => setTimeout(r, 400));
      const sectionGone = !rendered(tuningHead()) && !rendered(tuningRow());
      // The switch that hides it has to stay put, or there is no way back.
      const refusalSwitchStays = rendered(document.querySelector('[data-ar-row="retryOnRefusal"]'));
      // And searching still reaches inside it.
      search.value = "extra thinking tag names";
      search.dispatchEvent(new Event("input", { bubbles: true }));
      await frame();
      const searchReachesInside = rendered(document.querySelector('[data-ar-row="refusalThinkTags"]'));
      search.value = "";
      search.dispatchEvent(new Event("input", { bubbles: true }));
      await frame();
      const goneAfterClearing = !rendered(tuningRow());
      refusalBox().click();
      await frame();
      const sectionBack = rendered(tuningHead()) && rendered(tuningRow());

      return { sectionOnAtFirst, sectionGone, refusalSwitchStays, searchReachesInside,
               goneAfterClearing, sectionBack,
               offAtFirst, switchStillThere, onAfterTick, goneAgain,
               shortBefore, shortAfter, foundWhileOff, hiddenAfterClearing,
               matchedBefore, matchedAfter };
    }),
  );
  check("the rows under a switch are not there while it is off", out.offAtFirst, out);
  check("but the switch itself always is", out.switchStillThere === true, out);
  check("ticking it brings them back with no reload", out.onAfterTick, out);
  check("unticking takes them away again", out.goneAgain, out);
  check("the same holds for another switch entirely",
    out.shortBefore === false && out.shortAfter === true, out);
  check("a search still finds a row whose switch is off", out.foundWhileOff === true, out);
  check("and clearing the search puts it away again", out.hiddenAfterClearing === false, out);
  check("ticking a switch during a search leaves the results alone",
    out.matchedBefore > 0 && out.matchedAfter === out.matchedBefore, out);
  check("a whole section is there while its switch is on", out.sectionOnAtFirst === true, out);
  check("and the heading goes with the rows when it is off", out.sectionGone === true, out);
  check("the switch that hides it stays put", out.refusalSwitchStays === true, out);
  check("a search still reaches a row inside a hidden section",
    out.searchReachesInside === true, out);
  check("and clearing the search puts the section away again",
    out.goneAfterClearing === true, out);
  check("turning it back on brings the section back", out.sectionBack === true, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- the rows for a cut-off reply ----
// When a reply is cut off sits straight under the cut-off switch, and the
// rows that only matter for a continue show only while Continue it is
// picked, which it is by default. Checked on a phone and on a laptop.
console.log("\nthe rows for a cut-off reply");
{
  for (const [name, viewport, touch] of [["phone", { width: 380, height: 760 }, true], ["laptop", { width: 1280, height: 800 }, false]]) {
    const { out, errors } = await inPanel(browser, { viewport, touch }, async (page) =>
      page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const settle = () => new Promise((r) => setTimeout(r, 450));
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
        await settle();
        const row = (k) => document.querySelector('[data-ar-row="' + k + '"]');
        const shown = (k) => (row(k) ? row(k).style.display !== "none" && row(k).getClientRects().length > 0 : null);
        const sel = () => row("cutOffAction").querySelector("select");
        const pick = async (v) => {
          sel().value = v;
          sel().dispatchEvent(new Event("change", { bubbles: true }));
          await frame();
          await settle();
        };
        // Rows in the order they are drawn, as keys.
        const order = [...document.querySelectorAll("[data-ar-row]")].map((r) => r.getAttribute("data-ar-row"));
        const under = order.indexOf("cutOffAction") === order.indexOf("retryOnTruncated") + 1;
        const heading = /replies cut off/i.test(document.body.innerText);
        const options = [...sel().options].map((o) => o.textContent);
        const atFirst = { pick: sel().value, cut: shown("cutOffAction"), max: shown("continueMax"), btn: shown("continueSelector") };

        await pick("continue");
        const picked = { max: shown("continueMax"), btn: shown("continueSelector") };
        const fits = (k) => {
          const r = row(k).getBoundingClientRect();
          return r.left >= 0 && r.right <= window.innerWidth + 0.5;
        };
        const fit = fits("cutOffAction") && fits("continueMax") && document.documentElement.scrollWidth <= window.innerWidth;
        const tall = sel().getBoundingClientRect().height;

        await pick("retry");
        const back = { max: shown("continueMax"), btn: shown("continueSelector") };

        // A search finds the hidden row and says what it waits on.
        const search = document.querySelector("input[type=search]");
        search.value = "most continues";
        search.dispatchEvent(new Event("input", { bubbles: true }));
        await frame();
        const bits = [...row("continueMax").querySelectorAll("div")]
          .filter((d) => d.style.display !== "none" && /^Needs /.test(d.textContent || ""));
        const waits = bits.length ? bits[bits.length - 1].textContent : "";
        search.value = "";
        search.dispatchEvent(new Event("input", { bubbles: true }));
        await frame();

        // The cut-off switch off takes the choice with it.
        row("retryOnTruncated").querySelector("input[type=checkbox]").click();
        await frame();
        await settle();
        const switchedOff = shown("cutOffAction");
        return { under, heading, options, atFirst, picked, fit, tall, back, waits, switchedOff };
      }),
    );
    check(name + ": the choice sits straight under the cut-off switch, under its own heading", out.under && out.heading, out);
    check(name + ": it offers Retry it and Continue it, and starts on Continue it",
      out.options.join() === "Retry it,Continue it" && out.atFirst.pick === "continue" && out.atFirst.cut === true, out);
    check(name + ": the continue rows show while Continue it is picked", out.atFirst.max === true && out.atFirst.btn === true, out);
    check(name + ": picking Continue it shows them", out.picked.max === true && out.picked.btn === true, out);
    check(name + ": picking Retry it hides them", out.back.max === false && out.back.btn === false, out);
    check(name + ": nothing runs off the side", out.fit, out);
    check(name + ": the dropdown is big enough to tap", out.tall >= 32 || !touch, out.tall);
    check(name + ": picking Retry it takes them away again", out.back.max === false && out.back.btn === false, out);
    check(name + ": a search says which choice the row waits on",
      out.waits === 'Needs "When a reply is cut off" set to "Continue it".', out.waits);
    check(name + ": the choice goes with the cut-off switch", out.switchedOff === false, out);
    check(name + ": no console errors", errors.length === 0, errors);
  }
}

// ---- the lines that only appear once something happens ----
// The panel-wide contrast sweep runs once, at build. Looking only at elements
// painting text right then skips every status line in the panel, since they are
// all empty at that moment and fill in later. On a light page whose theme
// variables are all dark they come out white on white: the search count, the
// reset note, and the line confirming a save.
console.log("\nlines that fill in later");
{
  for (const [themeName, themeCss] of [["dark", ""], ["light", LIGHT], ["dark variables on a light page", LIGHT_PAGE]]) {
    const { out, errors } = await inPanel(browser, { css: themeCss }, async (page) =>
      page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
        await frame();
        // Everything that puts words into a line that started out empty.
        const by = (t) => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === t);
        const s = document.querySelector("input[type=search]");
        s.value = "retry";
        s.dispatchEvent(new Event("input", { bubbles: true }));
        await frame();
        if (by("Save")) by("Save").click();
        if (by("Check this text")) by("Check this text").click();
        for (const b of [...document.querySelectorAll("button")])
          if (/^Reset/.test(b.textContent || "")) { b.click(); break; }
        await frame();

        const num = (c) => (c.match(/[\d.]+/g) || []).map(Number);
        const lum = (c) => {
          const ch = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
          return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
        };
        // Composites the layers, the way the extension does. Looking for the
        // first background over 90% opaque walks past a button whose fill is
        // exactly 90% and measures its label against the panel behind it.
        const solid = (el) => {
          const layers = [];
          let p = el;
          while (p) {
            const cs = getComputedStyle(p);
            const n = num(cs.backgroundColor);
            let c = n.slice(0, 3);
            let a = n[3] === undefined ? 1 : n[3];
            const stop = (cs.backgroundImage || "").match(/rgba?\([^)]*\)/);
            if (stop) {
              const g = num(stop[0]);
              const ga = g[3] === undefined ? 1 : g[3];
              c = [g[0] * ga + c[0] * (1 - ga), g[1] * ga + c[1] * (1 - ga), g[2] * ga + c[2] * (1 - ga)];
              a = Math.min(1, a + ga * (1 - a));
            }
            if (a > 0) layers.push([c, a]);
            if (a >= 0.999) break;
            p = p.parentElement;
          }
          let base = [0, 0, 0];
          for (let i = layers.length - 1; i >= 0; i--) {
            const [c, a] = layers[i];
            base = [c[0] * a + base[0] * (1 - a), c[1] * a + base[1] * (1 - a), c[2] * a + base[2] * (1 - a)];
          }
          return base;
        };

        const bad = [];
        let seen = 0;
        for (const el of document.querySelectorAll("#modal *")) {
          const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim());
          if (!own || el.getClientRects().length === 0) continue;
          seen++;
          const bg = solid(el);
          const c = num(getComputedStyle(el).color);
          const a = c[3] === undefined ? 1 : c[3];
          const over = [c[0] * a + bg[0] * (1 - a), c[1] * a + bg[1] * (1 - a), c[2] * a + bg[2] * (1 - a)];
          const x = lum(over), y = lum(bg);
          const r = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
          if (r < 2.6) bad.push({ t: (el.textContent || "").trim().slice(0, 40), r: Number(r.toFixed(2)) });
        }
        // The lines this is really about had better be among what was measured.
        const wanted = ["settings match", "Saved", "defaults"];
        const texts = [...document.querySelectorAll("#modal *")].map((e) => e.textContent || "").join(" ");
        return { bad, seen, covered: wanted.filter((w) => texts.indexOf(w) >= 0).length };
      }),
    );
    check(themeName + ": every line that filled in can be read", out.bad.length === 0, out.bad);
    check(themeName + ": and the status lines were actually on screen to check",
      out.covered >= 2 && out.seen > 40, out);
    check(themeName + ": no console errors", errors.length === 0, errors);
  }
}

// ---- a search says which switch a row is waiting on ----
// Searching finds a setting whichever way its switch is set, because refusing
// to find one that exists is the worse answer. That leaves the other half of
// the problem: changing it appears to do nothing. The row says what it wants.
console.log("\nwhat a hidden row is waiting on");
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const search = document.querySelector("input[type=search]");
      const find = (q) => { search.value = q; search.dispatchEvent(new Event("input", { bubbles: true })); };
      // The text a row is showing under itself, if any.
      const waitingOn = (k) => {
        const r = document.querySelector('[data-ar-row="' + k + '"]');
        if (!r) return null;
        const bits = [...r.querySelectorAll("div")]
          .filter((d) => d.style.display !== "none" && /^Needs /.test(d.textContent || ""));
        return bits.length ? bits[bits.length - 1].textContent : "";
      };

      // A row hidden by its own switch.
      find("where the notes go");
      await frame();
      const noteRow = waitingOn("refusalNotePlacement");

      // A row hidden by the section it sits in, which has no switch of its own.
      // The section's switch has to actually be off for there to be anything
      // to say, so it is turned off first.
      find("");
      await frame();
      document.querySelector('[data-ar-row="retryOnRefusal"]').querySelector("input[type=checkbox]").click();
      await frame();
      find("extra thinking tag names");
      await frame();
      const inSection = waitingOn("refusalThinkTags");
      find("");
      await frame();
      document.querySelector('[data-ar-row="retryOnRefusal"]').querySelector("input[type=checkbox]").click();
      await frame();

      // With the switch on there is nothing to say.
      document.querySelector('[data-ar-row="refusalNote"]').querySelector("input[type=checkbox]").click();
      await frame();
      find("where the notes go");
      await frame();
      const onceOn = waitingOn("refusalNotePlacement");

      // And it is a search-time thing only, not something left on the row.
      find("");
      await frame();
      const afterClearing = waitingOn("refusalNotePlacement");

      // The switch flipped from inside the results, without clearing the box.
      // This is the way someone actually acts on the line: they search, read
      // what it is waiting on, and turn that on there and then. The line was
      // only ever rebuilt when the search text changed, so it stayed up saying
      // the row was waiting for a switch that was now on.
      document.querySelector('[data-ar-row="refusalNote"]').querySelector("input[type=checkbox]").click();
      await frame();
      find("note");
      await frame();
      const beforeFlip = waitingOn("refusalNotePlacement");
      const sw = document.querySelector('[data-ar-row="refusalNote"]');
      const reachable = !!sw && sw.style.display !== "none";
      sw.querySelector("input[type=checkbox]").click();
      await frame();
      const afterFlip = waitingOn("refusalNotePlacement");
      return { noteRow, inSection, onceOn, afterClearing, beforeFlip, afterFlip, reachable };
    }),
  );
  check("a row found while its own switch is off names that switch",
    /^Needs "/.test(out.noteRow || "") && /refusal retry/i.test(out.noteRow || ""), out);
  check("so does one inside a section that is switched off",
    /^Needs "/.test(out.inSection || "") && /accidental refusal/i.test(out.inSection || ""), out);
  check("and it says nothing once the switch is on", out.onceOn === "", out);
  check("nor is it left behind after the search is cleared", out.afterClearing === "", out);
  check("the switch a row names is reachable from the same search", out.reachable === true, out);
  check("the row is waiting on it before it is turned on",
    /^Needs "/.test(out.beforeFlip || ""), out);
  check("and stops saying so the moment it is, without clearing the search",
    out.afterFlip === "", out);
  check("no console errors", errors.length === 0, errors);

  // The panel-wide contrast sweep runs once, while this line is still empty,
  // and it only looks at elements that are painting text. So it never saw this
  // one: on a light page whose theme variables are all dark it came out white
  // on white at a ratio of 1.02. It is checked when it first has something to
  // say instead, and this holds that on the themes that would expose it.
  for (const [themeName, themeCss] of [["dark", ""], ["light", LIGHT], ["dark variables on a light page", LIGHT_PAGE]]) {
    const { out: seen, errors: errs } = await inPanel(browser, { css: themeCss }, async (page) =>
      page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
        await frame();
        const s = document.querySelector("input[type=search]");
        s.value = "where the notes go";
        s.dispatchEvent(new Event("input", { bubbles: true }));
        await frame();
        const line = [...document.querySelectorAll("div")]
          .find((d) => /^Needs "/.test(d.textContent || "") && d.children.length === 0);
        if (!line) return { err: "no line" };
        const num = (c) => (c.match(/[\d.]+/g) || []).map(Number);
        const lum = (c) => {
          const ch = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
          return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
        };
        const solid = (el) => {
          let p = el;
          while (p) {
            const cs = getComputedStyle(p);
            const n = num(cs.backgroundColor);
            let base = n.slice(0, 3);
            let a = n[3] === undefined ? 1 : n[3];
            const stop = (cs.backgroundImage || "").match(/rgba?\([^)]*\)/);
            if (stop) {
              const g = num(stop[0]);
              const ga = g[3] === undefined ? 1 : g[3];
              base = [g[0] * ga + base[0] * (1 - ga), g[1] * ga + base[1] * (1 - ga), g[2] * ga + base[2] * (1 - ga)];
              a = Math.min(1, a + ga * (1 - a));
            }
            if (a > 0.9) return base;
            p = p.parentElement;
          }
          return [0, 0, 0];
        };
        const bg = solid(line);
        const c = num(getComputedStyle(line).color);
        const a = c[3] === undefined ? 1 : c[3];
        const over = [c[0] * a + bg[0] * (1 - a), c[1] * a + bg[1] * (1 - a), c[2] * a + bg[2] * (1 - a)];
        const x = lum(over), y = lum(bg);
        return { ratio: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05), color: getComputedStyle(line).color };
      }),
    );
    check(themeName + ": the line saying which switch is needed can be read",
      !!seen && seen.ratio >= 2.6, seen);
    check(themeName + ": no console errors", errs.length === 0, errs);
  }
}

// ---- the master switch says it is off rather than emptying the panel ----
// Auto Retry can be switched off without opening this panel, so someone can
// arrive with it off and nothing saying why. Off means paused, not
// unconfigured, so nothing is hidden or grayed for it.
console.log("\nmaster switch off");
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      // By its attribute, not by its shape: the line carries a span and a
      // button now, since it also has to describe a chat that was switched off
      // and offer the way back from that.
      const note = () => document.querySelector("[data-ar-master]");
      const showing = () => { const n = note(); return !!n && n.style.display !== "none"; };
      const rowsUp = () => [...document.querySelectorAll("[data-ar-row]")]
        .filter((r) => r.getClientRects().length > 0).length;

      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const quietWhileOn = !showing();
      const before = rowsUp();
      const box = document.querySelector('[data-ar-row="enabled"]').querySelector("input[type=checkbox]");
      box.click();
      await frame();
      const after = rowsUp();
      const saysSo = showing();
      // It opens down into place: a moment in, it is still shorter than it
      // will be, and see-through.
      const opening = { height: note().getBoundingClientRect().height, opacity: Number(getComputedStyle(note()).opacity) };
      await new Promise((r) => setTimeout(r, 400));
      const open = { height: note().getBoundingClientRect().height, opacity: Number(getComputedStyle(note()).opacity) };
      box.click();
      // And folds shut, still on the page for a moment as it goes. Watched
      // over several frames, since a slow machine can draw the first one or
      // two before the fold has moved.
      let closing = false;
      for (let i = 0; i < 12 && !closing; i++) {
        await frame();
        closing = showing() && note().getBoundingClientRect().height < open.height - 0.5;
      }
      await new Promise((r) => setTimeout(r, 400));
      return { quietWhileOn, saysSo, before, after, opening, open, closing, quietAgain: !showing() };
    }),
  );
  check("nothing is said while it is on", out.quietWhileOn === true, out);
  check("switching it off says so", out.saysSo === true, out);
  check("and takes away nothing at all", out.before > 20 && out.after === out.before, out);
  check("the line opens down into place and fades in", out.opening.height < out.open.height && out.opening.opacity < 1 && out.open.opacity === 1, out);
  check("switching it back on folds the line shut", out.closing === true, out);
  check("and then takes it away", out.quietAgain === true, out);
  check("no console errors", errors.length === 0, errors);
  // With Reduce motion on, the line comes and goes at once.
  const still = await inPanel(browser, { settings: { reduceMotion: true } }, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const note = () => document.querySelector("[data-ar-master]");
      const box = document.querySelector('[data-ar-row="enabled"]').querySelector("input[type=checkbox]");
      box.click();
      await frame();
      const shown = { display: note().style.display, height: note().style.height, opacity: getComputedStyle(note()).opacity };
      box.click();
      await frame();
      return { shown, goneAtOnce: note().style.display === "none" };
    }),
  );
  check("with Reduce motion on, the line appears at once", still.out.shown.display !== "none" && still.out.shown.height === "" && still.out.shown.opacity === "1", still.out);
  check("and goes at once", still.out.goneAtOnce === true, still.out);
}

// ---- hiding a row is only hiding it ----
// Nothing about a switch being off may cost someone what they typed or what a
// section had open. Hiding is meant to be about what is on screen and nothing
// else. A backup needs no check here: buildExport reads the settings and never
// the panel, and the round trip above already covers a hidden row, since
// refusalNotes is hidden by default and still has to appear in the file.
console.log("\nhiding keeps everything");
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const head = () => [...document.querySelectorAll('[role="button"]')]
        .find((h) => /refusal tuning/i.test(h.textContent || ""));
      const box = (k) => document.querySelector('[data-ar-row="' + k + '"]')
        .querySelector("input[type=checkbox]");
      const phrases = () => document.querySelector('[data-ar-row="refusalExtraPhrases"]')
        .querySelector("textarea");

      const openBefore = head().getAttribute("aria-expanded");
      const ta = phrases();
      ta.value = "my own phrase";
      ta.dispatchEvent(new Event("input", { bubbles: true }));

      // Away and back again.
      box("retryOnRefusal").click();
      await frame();
      box("retryOnRefusal").click();
      await frame();

      return {
        openBefore,
        openAfter: head().getAttribute("aria-expanded"),
        textKept: phrases().value,
      };
    }),
  );
  check("a section that comes back is still open if it was", out.openAfter === out.openBefore, out);
  check("and what was typed inside it is still there", out.textKept === "my own phrase", out);
  check("no console errors", errors.length === 0, errors);
}

console.log("\nnote list");
{
  const { out, errors } = await inPanel(browser, { settings: { refusalNote: true } }, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const row = document.querySelector('[data-ar-row="refusalNotes"]');
      const plus = [...row.querySelectorAll("button")].find((b) => b.textContent.trim() === "+");
      const minuses = () => [...row.querySelectorAll("button")].filter((b) => b.textContent.trim() === "\u2212");
      const boxes = () => row.querySelectorAll("textarea");
      const picks = () => row.querySelectorAll("select");

      const start = { notes: boxes().length, roles: picks().length, minusOff: minuses()[0].disabled };

      // Typing in one, then adding another, must not disturb the first.
      boxes()[0].value = "first";
      boxes()[0].dispatchEvent(new Event("input", { bubbles: true }));
      picks()[0].value = "user";
      picks()[0].dispatchEvent(new Event("change", { bubbles: true }));
      plus.click();
      await frame();
      const afterAdd = {
        notes: boxes().length,
        firstKept: boxes()[0].value,
        firstRole: picks()[0].value,
        minusOn: !minuses()[0].disabled,
      };

      // Fill the second, remove the first, and the second must survive as the
      // one that is left.
      boxes()[1].value = "second";
      boxes()[1].dispatchEvent(new Event("input", { bubbles: true }));
      // Twice. A note holds writing and there is no undo, so the first press
      // arms the button and the second removes it.
      // Twice, then past the travel: the row's space is let down before it goes.
      const drop = (n) => {
        n.click();
        n.click();
      };
      const settled = () => new Promise((r) => setTimeout(r, 380));
      drop(minuses()[0]);
      await settled();
      const afterRemove = { notes: boxes().length, left: boxes()[0].value };

      // Climb to the ceiling.
      for (let i = 0; i < 30; i++) plus.click();
      await frame();
      const atCap = { notes: boxes().length, plusOff: plus.disabled };

      // And back down to the floor.
      for (let i = 0; i < 30; i++) {
        const m = minuses();
        if (m.length) drop(m[m.length - 1]);
        await settled();
      }
      await frame();
      const atFloor = { notes: boxes().length, minusOff: minuses()[0].disabled, plusOn: !plus.disabled };

      return { start, afterAdd, afterRemove, atCap, atFloor };
    }),
  );
  check("it opens with one note", out.start.notes === 1 && out.start.roles === 1, out.start);
  check("and that one cannot be removed", out.start.minusOff, out.start);
  check("plus adds another", out.afterAdd.notes === 2, out.afterAdd);
  check("without disturbing what is already typed",
    out.afterAdd.firstKept === "first" && out.afterAdd.firstRole === "user", out.afterAdd);
  check("with two, either can be removed", out.afterAdd.minusOn, out.afterAdd);
  check("removing one keeps the other's text",
    out.afterRemove.notes === 1 && out.afterRemove.left === "second", out.afterRemove);
  check("it stops at ten", out.atCap.notes === 10 && out.atCap.plusOff, out.atCap);
  check("and never goes below one", out.atFloor.notes === 1 && out.atFloor.minusOff, out.atFloor);
  check("with room again after coming back down", out.atFloor.plusOn, out.atFloor);
  check("no console errors", errors.length === 0, errors);
}

// ---- adding a note does not raise the keyboard on a phone ----
// Focusing the new note is what someone with a keyboard wants and what someone
// on a phone does not: it raises the on-screen keyboard, which covers the panel
// and the note just added. So it turns on what pressed the button rather than
// on what kind of device it is, which is the only thing that gets a tablet with
// a keyboard right.
console.log("\nadding a note");
{
  const { out, errors } = await inPanel(browser, { settings: { refusalNote: true } }, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const row = document.querySelector('[data-ar-row="refusalNotes"]');
      const plus = [...row.querySelectorAll("button")].find((b) => b.textContent.trim() === "+");
      const boxes = () => row.querySelectorAll("textarea");
      const minuses = () => [...row.querySelectorAll("button")].filter((b) => b.textContent.trim() === "−");
      // Whether the note that was just added is the thing holding focus.
      const landedInNew = () => {
        const b = boxes();
        return document.activeElement === b[b.length - 1];
      };
      const add = async (pointerType) => {
        if (pointerType) {
          plus.dispatchEvent(new PointerEvent("pointerdown", { pointerType, bubbles: true }));
        }
        plus.click();
        await frame();
      };
      const reset = async () => {
        for (let i = 0; i < 30; i++) { const m = minuses(); if (m.length) m[m.length - 1].click(); }
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        await frame();
      };

      await add("touch");
      const byTouch = { notes: boxes().length, focused: landedInNew() };
      await reset();

      // A keyboard press straight after a tap, to prove the tap does not leave
      // the button stuck in the state it set.
      await add(null);
      const byKeyboard = { notes: boxes().length, focused: landedInNew() };
      await reset();

      await add("mouse");
      const byMouse = { notes: boxes().length, focused: landedInNew() };
      await reset();

      await add("pen");
      const byPen = { notes: boxes().length, focused: landedInNew() };

      return { byTouch, byKeyboard, byMouse, byPen };
    }),
  );
  check("a tap adds the note", out.byTouch.notes === 2, out.byTouch);
  check("and does not put the cursor in it, so no keyboard comes up",
    out.byTouch.focused === false, out.byTouch);
  check("a keyboard press right after a tap still lands in the new note",
    out.byKeyboard.focused === true, out.byKeyboard);
  check("a mouse click lands in the new note", out.byMouse.focused === true, out.byMouse);
  check("a stylus is treated like a finger", out.byPen.focused === false, out.byPen);
  check("no console errors", errors.length === 0, errors);
}

// ---- a surface is measured by what it paints ----
// The floating panels build an opaque surface by painting a solid color and
// laying the theme's tint over it as a gradient. background-color reports only
// the color underneath. On a theme that leaves the solid one unset, the
// popover painted near-white, measured as the dark fallback beneath, and had
// its text repainted white to suit, which made it disappear.
console.log("\npainted surfaces");
{
  // Every surface below declares a dark background-color and lays the theme's
  // tint over it as a gradient, and every one of them has its text repainted
  // against whatever it measures as sitting on. They share the fault and so
  // they are checked together.
  const look = async (name, css) => {
    const { out, errors } = await inPanel(browser, { css }, async (page) =>
      page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const num = (c) => (c.match(/[\d.]+/g) || []).map(Number);
        const lum = (c) => {
          const ch = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
          return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
        };
        // What the surface paints: the gradient tint over the declared color.
        // The text is read off whichever element actually carries it, which on
        // the editor is a child of the surface rather than the surface itself.
        // Only a child gets its color recomputed, so measuring the surface's
        // own inherited color would miss the fault entirely.
        const reading = (el, textEl) => {
          if (!el || (textEl !== undefined && !textEl)) return null;
          const cs = getComputedStyle(el);
          const stop = (cs.backgroundImage || "").match(/rgba?\([^)]*\)/);
          const [br, bg, bb] = num(cs.backgroundColor);
          let painted = [br, bg, bb];
          if (stop) {
            const [gr, gg, gb, ga = 1] = num(stop[0]);
            painted = [gr * ga + br * (1 - ga), gg * ga + bg * (1 - ga), gb * ga + bb * (1 - ga)];
          }
          const color = getComputedStyle(textEl || el).color;
          const [tr, tg, tb, ta = 1] = num(color);
          const over = [tr * ta + painted[0] * (1 - ta), tg * ta + painted[1] * (1 - ta), tb * ta + painted[2] * (1 - ta)];
          const a = lum(over), b = lum(painted);
          return {
            ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
            text: color, declared: cs.backgroundColor,
          };
        };
        const found = {};

        document.querySelector("button[data-ar-hint]").dispatchEvent(new MouseEvent("mouseenter"));
        await frame();
        found.tip = reading(document.querySelector('[role="tooltip"]'));
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

        // The full-size editor, reached the way someone would reach it.
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
        await frame();
        const ex = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Expand");
        if (ex) ex.click();
        await frame();
        const box = [...document.querySelectorAll("body > div")]
          .filter((d) => d.id !== "modal")
          .map((d) => d.querySelector("textarea") && d.querySelector("textarea").parentElement)
          .find(Boolean);
        // The editor's title: a plain line of text on the surface, and one of
        // the elements the sweep repaints.
        const title = box && [...box.children].find(
          (c) => c.tagName === "DIV" &&
            [...c.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim()),
        );
        found.editor = reading(box, title);
        const closeEditor = box && [...box.querySelectorAll("button")].find((b) => b.textContent.trim() === "Cancel");
        if (closeEditor) closeEditor.click();
        await frame();

        // The reset picker, which paints the same way and had none of this.
        const resetBtn = [...document.querySelectorAll("button")].find((b) => /^Reset/.test(b.textContent.trim()));
        if (resetBtn) resetBtn.click();
        await frame();
        const rbox = document.getElementById("__lvRetryReset");
        const rcard = rbox && rbox.firstElementChild;
        const rtitle = rcard && [...rcard.children].find(
          (c) => c.tagName === "DIV" &&
            [...c.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim()),
        );
        found.reset = reading(rcard, rtitle);
        return found;
      }),
    );
    check(name + ": the tip's text reads against what the tip paints",
      out.tip && out.tip.ratio >= 3, out.tip);
    check(name + ": the editor's text reads against what the editor paints",
      out.editor && out.editor.ratio >= 3, out.editor);
    check(name + ": the reset picker's text reads against what it paints",
      out.reset && out.reset.ratio >= 3, out.reset);
    check(name + ": no console errors", errors.length === 0, errors);
  };
  await look("stock", "");
  await look("full light", LIGHT);
  await look("partial light", PARTIAL_LIGHT);
  await look("dark variables on a light page", LIGHT_PAGE);
}

// ---- resetting one part leaves the others alone ----
// The picker exists because all or nothing is the wrong shape: putting the
// button selectors back is the case that comes up, and doing it should not cost
// the refusal phrases. What is worth holding down is the promise
// it makes on screen: what you do not tick is not touched.
// The backend holds a copy of the replaced reply for the account, so a page
// that was reloaded asks for it and shows it again.
console.log("\nthe replaced reply comes back after a reload");
for (const size of [
  { name: "phone", viewport: { width: 412, height: 860 }, touch: true },
  { name: "laptop", viewport: { width: 1280, height: 860 }, touch: false },
]) {
  const TEXT = "The kettle boiled over while the two of them argued about the map.";
  const { out, errors } = await inPanel(browser, { viewport: size.viewport, touch: size.touch, settings: { liveLog: true } }, async (page) => {
    return page.evaluate(async (TEXT) => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const asked = window.__sent.filter((m) => m.type === "list_replaced");
      if (window.__handlers.CHAT_SWITCHED) window.__handlers.CHAT_SWITCHED({ chatId: "c1" });
      if (window.__handlers.CHAT_CHANGED) window.__handlers.CHAT_CHANGED({ chatId: "c1" });
      await frame();
      window.__fromBackend({ type: "replaced_list", items: [{ chatId: "c1", text: TEXT, reason: "too short", at: Date.now() - 5000 }] });
      await frame();
      const panel = document.getElementById("__lvRetryLog");
      const tab = panel && [...panel.querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim() === "Replaced");
      if (tab) tab.click();
      await wait(60);
      const body = document.getElementById("__lvRetryLogBody");
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      await wait(300);
      const rows = [...document.querySelectorAll("[data-ar-row]")].map((r) => r.getAttribute("data-ar-row"));
      const row = document.querySelector('[data-ar-row="keepReplacedSaved"]');
      const box = row && row.querySelector('input[type="checkbox"]');
      const r = row ? row.getBoundingClientRect() : null;
      const wasOff = !!box && !box.checked;
      if (box) box.click();
      const save = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Save");
      if (save) save.click();
      await wait(80);
      const told = window.__sent.filter((m) => m.type === "save_replaced").pop();
      return {
        asked: asked.length,
        askedSave: asked.length ? asked[0].save : null,
        shown: body ? body.innerText : "",
        under: rows.indexOf("keepReplacedSaved") === rows.indexOf("keepReplaced") + 1,
        wasOff,
        told: told ? told.save : null,
        fits: !!r && r.left >= 0 && r.right <= window.innerWidth,
        sideways: document.documentElement.scrollWidth > window.innerWidth,
      };
    }, TEXT);
  });
  check(size.name + ": the page asks for it on start", out.asked >= 1 && out.askedSave === false, out);
  check(size.name + ": and shows what comes back on the Replaced tab", out.shown.indexOf(TEXT) >= 0, out.shown.slice(0, 160));
  check(size.name + ": Keep it through an update is under Keep the reply a retry replaced, and off", out.under && out.wasOff, out);
  check(size.name + ": turning it on and saving tells the backend", out.told === true, out);
  check(size.name + ": nothing runs off the side", out.fits && !out.sideways, out);
  check(size.name + ": no console errors", errors.length === 0, errors);
}

// Tick every setting ticks each box where it stands, so each tick draws in as
// it does under a finger.
console.log("\ntick every setting moves each box");
{
  const { out, errors } = await inPanel(browser, {}, async (page) => {
    return page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      await wait(300);
      const el = document.querySelector('[data-ar-row="maxRetries"]').querySelector("input");
      el.value = "9";
      el.dispatchEvent(new Event("change", { bubbles: true }));
      await frame();
      [...document.querySelectorAll("button")].find((x) => /^Reset/.test(x.textContent.trim())).click();
      await wait(400);
      const box = document.querySelector('[data-ar-reset="retry"] input');
      const tick = () => parseFloat(getComputedStyle(box, "::after").opacity);
      const from = tick();
      [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Tick every setting").click();
      await wait(40);
      const mid = tick();
      await wait(600);
      return { from, mid, end: tick(), kept: box.isConnected, on: box.checked };
    });
  });
  check("each box is ticked where it stands", out.kept && out.on, out);
  check("and its tick draws in over a moment", out.from === 0 && out.mid > 0 && out.mid < 1 && out.end === 1, out);
  check("no console errors", errors.length === 0, errors);
}

// The settings scroll inside the host's window, and their pattern is a
// wallpaper: it stays where it is while they scroll. With every row hidden, the
// box looks the same at any scroll position.
console.log("\nthe settings pattern stays still while they scroll");
for (const zoom of [1, 1.25, 0.85]) {
  for (const kind of zoom === 1 ? ["diamonds", "dots", "hearts"] : ["diamonds"]) {
    const css =
      // The box that scrolls is around the settings, as the host's window is.
      "html{zoom:" + zoom + ";overflow:hidden}body{margin:0;height:520px;overflow-y:auto;scrollbar-width:none}" +
      "body::-webkit-scrollbar{display:none}[data-ar-settings]>*{visibility:hidden}";
    const { out, errors } = await inPanel(browser, { css, settings: { panelPattern: kind } }, async (page) => {
      await page.waitForTimeout(200);
      await page.evaluate(() => {
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      });
      await page.waitForTimeout(500);
      // Two boxes scroll: the list inside the settings, and the host's window
      // around them. The pattern stays still for both.
      const box = page.locator("body");
      const tall = await page.evaluate(() => {
        const inner = Array.from(document.querySelectorAll("#modal *")).find(
          (n) => /auto|scroll/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 100,
        );
        if (inner) inner.setAttribute("data-test-inner", "1");
        return inner ? inner.scrollHeight - inner.clientHeight : 0;
      });
      const a = await box.screenshot();
      await page.evaluate(() => {
        document.querySelector("[data-test-inner]").scrollTop = 37;
        document.body.scrollTop = 7;
      });
      await page.waitForTimeout(60);
      const b = await box.screenshot();
      await page.evaluate(() => {
        document.querySelector("[data-test-inner]").scrollTop = 1e6;
        document.body.scrollTop = 1e6;
      });
      await page.waitForTimeout(60);
      const c = await box.screenshot();
      return { tall, still: a.equals(b) && a.equals(c) };
    });
    check("zoom " + zoom + ", " + kind + ": the settings can scroll", out.tall > 100, out);
    check("zoom " + zoom + ", " + kind + ": the pattern does not move as they scroll", out.still, out);
    check("zoom " + zoom + ", " + kind + ": no console errors", errors.length === 0, errors);
  }
}

// The host's window guesses its own height, and the settings fit the space it
// really gives them. Guessing a little taller let the window scroll a few
// pixels, with a long second scroll bar of its own beside the settings' one.
console.log("\nthe settings fit the host's window");
for (const [label, viewport, touch, boxH] of [
  ["phone", { width: 390, height: 844 }, true, 600],
  ["laptop", { width: 1280, height: 900 }, false, 640],
]) {
  for (const zoom of [1, 1.25, 0.85]) {
    const css =
      "html{zoom:" + zoom + ";overflow:hidden}body{margin:0;height:" + boxH + "px;padding:16px;box-sizing:border-box;overflow-y:auto}";
    const { out, errors } = await inPanel(browser, { css, viewport, touch, settings: { panelPattern: "dots" } }, async (page) => {
      await page.waitForTimeout(200);
      await page.evaluate(() => {
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      });
      await page.waitForTimeout(500);
      return page.evaluate(() => {
        const inner = Array.from(document.querySelectorAll("#modal *")).find(
          (n) => /auto|scroll/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 100,
        );
        // Whether it can scroll at all. The two heights are whole numbers
        // and can read as equal while the window still scrolls a fraction.
        document.body.scrollTop = 1e6;
        const moved = document.body.scrollTop;
        document.body.scrollTop = 0;
        return { moved, listScrolls: !!inner };
      });
    });
    check(label + ", zoom " + zoom + ": the host's window has nothing of its own to scroll", out.moved === 0, out);
    check(label + ", zoom " + zoom + ": the settings list still scrolls", out.listScrolls, out);
    check(label + ", zoom " + zoom + ": no console errors", errors.length === 0, errors);
  }
}

// Lumiverse works out its window's height from the screen height divided by
// UI Scale, so the height can have a fraction in it. A height read as a whole
// number can then be up to half a pixel taller than the space, and settings
// fitted to that overflow the window by less than a pixel. That is still
// enough for the window to scroll, with a long second scroll bar of its own,
// and its scroll height and height still read as equal whole numbers. So the
// check is whether the window can be scrolled at all. The window is built the
// way Lumiverse builds it, under a zoomed body.
console.log("\nthe host's window cannot scroll at any UI Scale");
// Every step Lumiverse offers, 50% to 150%. Before the spare pixel, 115%,
// 140%, 145% and 150% each scrolled on at least one of these screens.
const UI_SCALES = Array.from({ length: 21 }, (_, k) => Math.round((0.5 + k * 0.05) * 100) / 100);
for (const [label, w, h, touch, scale] of [
  ["phone", 390, 640, true, 2.625],
  ["phone", 412, 844, true, 2.625],
  ["laptop", 1366, 768, false, 1.25],
]) {
  for (const ui of UI_SCALES) {
    const maxH = Math.min(720, h - 24, h / ui - 40);
    const width = Math.min(460, w - 24, w / ui - 40);
    const body =
      '<div style="position:fixed;inset:0;z-index:10003;display:flex;align-items:center;justify-content:center">' +
      '<div style="width:' + width + 'px;max-height:' + maxH + 'px;border:1px solid #555;display:flex;flex-direction:column;overflow:hidden">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid #555"><h3 style="margin:0;font-size:15px">Auto Retry settings</h3></div>' +
      '<div id=hostscroll style="padding:16px;overflow-y:auto;flex:1"><div id=modal></div></div></div></div>';
    const css = "body{margin:0;zoom:" + ui + "}";
    const name = label + " " + w + "x" + h + ", UI Scale " + ui;
    const { out, errors } = await inPanel(browser, { css, viewport: { width: w, height: h }, touch, scale, body }, async (page) => {
      await page.waitForTimeout(350);
      return page.evaluate(() => {
        const box = document.getElementById("hostscroll");
        box.scrollTop = 1e6;
        const moved = box.scrollTop;
        box.scrollTop = 0;
        const list = Array.from(document.querySelectorAll("#modal *")).find(
          (n) => /auto|scroll/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 100,
        );
        return { moved, listScrolls: !!list };
      });
    });
    check(name + ": the host's window does not scroll at all", out.moved === 0, out);
    check(name + ": the settings list still scrolls", out.listScrolls, out);
    check(name + ": no console errors", errors.length === 0, errors);
  }
}

// The line that answers Save floats above the buttons. A message that wraps
// onto two or three lines on a phone used to make the button row taller, and
// the row and the Save button jumped up.
console.log("\nSave's message does not move the buttons");
for (const [label, w, h, touch] of [["small phone", 360, 640, true], ["phone", 390, 844, true], ["laptop", 1280, 900, false]]) {
  const body =
    '<div style="position:fixed;inset:0;z-index:10003;display:flex;align-items:center;justify-content:center">' +
    '<div id=hostbox style="width:' + Math.min(460, w - 24) + 'px;max-height:' + Math.min(720, h - 24) + 'px;border:1px solid #555;display:flex;flex-direction:column;overflow:hidden">' +
    '<div style="padding:12px 16px"><h3 style="margin:0;font-size:15px">Auto Retry settings</h3></div>' +
    '<div id=hostscroll style="padding:16px;overflow-y:auto;flex:1"><div id=modal></div></div></div></div>';
  const { out, errors } = await inPanel(browser, { css: "body{margin:0}", viewport: { width: w, height: h }, touch, body }, async (page) => {
    await page.waitForTimeout(400);
    const read = () => page.evaluate(() => {
      const save = Array.from(document.querySelectorAll("#modal button")).find((b) => b.textContent.trim() === "Save");
      const row = save.parentElement;
      const r = row.getBoundingClientRect();
      const note = document.querySelector("[data-ar-save-status]");
      const n = note.getBoundingClientRect();
      const box = document.getElementById("hostbox").getBoundingClientRect();
      return {
        rowTop: r.top, rowH: r.height, saveTop: save.getBoundingClientRect().top,
        text: note.textContent, shown: getComputedStyle(note).visibility === "visible" && Number(getComputedStyle(note).opacity) > 0.9,
        noteInside: n.left >= box.left - 1 && n.right <= box.right + 1 && n.bottom <= r.top + 1,
        sideways: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    });
    const before = await read();
    await page.evaluate(() => Array.from(document.querySelectorAll("#modal button")).find((b) => b.textContent.trim() === "Save").click());
    await page.waitForTimeout(400);
    const after = await read();
    await page.waitForTimeout(4400);
    const later = await read();
    return { before, after, later };
  });
  const { before, after, later } = out;
  check(label + ": the button row keeps its place and height",
    Math.abs(after.rowTop - before.rowTop) < 0.5 && Math.abs(after.rowH - before.rowH) < 0.5, out);
  check(label + ": the Save button does not move", Math.abs(after.saveTop - before.saveTop) < 0.5, out);
  check(label + ": the message shows in full above the buttons, inside the window",
    /already saved/.test(after.text) && after.shown && after.noteInside && !after.sideways, out);
  check(label + ": and goes away afterwards", !later.shown && later.text === "", out);
  check(label + ": no console errors", errors.length === 0, errors);
}

// The message above the buttons is tinted with the theme's accent, so it
// stands out from the section cards, and stops where they stop, so the list's
// scroll bar stays in view. The colors are read from what is drawn.
console.log("\nSave's message stands out from the cards and leaves the scroll bar in view");
for (const [label, w, h, touch] of [["phone", 390, 844, true], ["laptop", 1280, 900, false]]) {
  const body =
    '<div style="position:fixed;inset:0;z-index:10003;display:flex;align-items:center;justify-content:center">' +
    '<div id=hostbox style="width:' + Math.min(460, w - 24) + 'px;max-height:' + Math.min(720, h - 24) + 'px;border:1px solid #555;display:flex;flex-direction:column;overflow:hidden;background:var(--lumiverse-bg)">' +
    '<div style="padding:12px 16px"><h3 style="margin:0;font-size:15px">Auto Retry settings</h3></div>' +
    '<div id=hostscroll style="padding:16px;overflow-y:auto;flex:1"><div id=modal></div></div></div></div>';
  const { out, errors } = await inPanel(browser, { css: "body{margin:0}", viewport: { width: w, height: h }, touch, settings: { panelPattern: "hearts" }, body }, async (page) => {
    await page.waitForTimeout(400);
    // The headless browser draws scroll bars that take no room. A border on
    // the list's right side takes the room a real one takes on a phone
    // browser or a desktop that shows them, so the message's edge can be
    // checked against it.
    await page.evaluate(() => {
      const list = Array.from(document.querySelectorAll("#modal *")).find(
        (n) => /auto|scroll/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 100,
      );
      list.style.borderRight = "8px solid #888";
    });
    await page.evaluate(() => Array.from(document.querySelectorAll("#modal button")).find((b) => b.textContent.trim() === "Save").click());
    await page.waitForTimeout(500);
    const geo = await page.evaluate(() => {
      const note = document.querySelector("[data-ar-save-status]").getBoundingClientRect();
      const cards = Array.from(document.querySelectorAll("#modal [data-ar-sec]"))
        .map((c) => c.getBoundingClientRect())
        .filter((r) => r.height > 40 && r.top > 0 && r.top < note.top - 20);
      const card = cards[0];
      const list = Array.from(document.querySelectorAll("#modal *")).find(
        (n) => /auto|scroll/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 100,
      );
      const lr = list.getBoundingClientRect();
      return {
        note: { left: note.left, right: note.right, top: note.top },
        card: card && { left: card.left, right: card.right, top: card.top },
        barLeft: lr.left + list.clientLeft + list.clientWidth,
        hasBar: list.offsetWidth - list.clientWidth > 0,
      };
    });
    const at = async (x, y) => {
      const buf = await page.screenshot({ clip: { x: Math.round(x), y: Math.round(y), width: 2, height: 2 } });
      const px = decodePixels(buf);
      return px && px[0];
    };
    const noteInk = await at(geo.note.left + 5, geo.note.top + 3);
    const cardInk = geo.card ? await at(geo.card.left + 5, geo.card.top + 3) : null;
    const textInk = await page.evaluate(() => getComputedStyle(document.querySelector("[data-ar-save-status]")).color);
    return { geo, noteInk, cardInk, textInk };
  });
  const { geo, noteInk, cardInk, textInk } = out;
  const diff = noteInk && cardInk ? Math.max(Math.abs(noteInk.r - cardInk.r), Math.abs(noteInk.g - cardInk.g), Math.abs(noteInk.b - cardInk.b)) : 0;
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const tm = /rgba?\(([^)]+)\)/.exec(textInk || "");
  const tp = tm ? tm[1].split(",").map((x) => parseFloat(x)) : [0, 0, 0];
  const text = { r: tp[0], g: tp[1], b: tp[2] };
  const ratio = noteInk ? (Math.max(lum(text), lum(noteInk)) + 0.05) / (Math.min(lum(text), lum(noteInk)) + 0.05) : 0;
  check(label + ": the message is a clearly different color from the cards", diff >= 20, { noteInk, cardInk, diff });
  check(label + ": and its words read clearly on it", ratio >= 4.5, { textInk, noteInk, ratio: Math.round(ratio * 10) / 10 });
  check(label + ": it ends where the cards end", !!geo.card && Math.abs(geo.note.right - geo.card.right) <= 1, geo);
  check(label + ": and the list's scroll bar stays in view beside it",
    geo.hasBar && geo.note.right <= geo.barLeft + 0.5, geo);
  check(label + ": no console errors", errors.length === 0, errors);
}

// Lumiverse's own window: a box with a fixed most-height, and a body inside it// Lumiverse's own window: a box with a fixed most-height, and a body inside it
// that is only as tall as what it holds. The settings measure the space that
// window can give them. A keyboard that opens and closes, or a search that
// shows a few rows and is then cleared, makes the body short for a moment, and
// the settings have to grow back afterwards rather than keep the short height.
console.log("\nthe settings grow back after the screen or the list is short");
for (const [label, viewport, touch] of [
  ["phone", { width: 390, height: 844 }, true],
  ["laptop", { width: 1280, height: 900 }, false],
]) {
  for (const zoom of [1, 1.25, 0.85]) {
    const maxH = Math.min(720, viewport.height - 24);
    const width = Math.min(460, viewport.width - 24);
    const body =
      '<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center">' +
      '<div id=hostbox style="width:' + width + "px;max-height:" + maxH + 'px;display:flex;flex-direction:column;overflow:hidden">' +
      '<div style="padding:12px 16px"><h3 style="margin:0;font-size:15px">Auto Retry settings</h3></div>' +
      '<div style="padding:16px;overflow-y:auto;flex:1"><div id=modal></div></div></div></div>';
    const css = "html{zoom:" + zoom + "}body{margin:0}";
    const { out, errors } = await inPanel(browser, { css, viewport, touch, body }, async (page) => {
      const tall = () => page.evaluate(() => Math.round(document.getElementById("hostbox").getBoundingClientRect().height));
      const settle = () => page.waitForTimeout(300);
      await settle();
      const before = await tall();
      // A search that leaves one row, then cleared.
      const search = await page.evaluate(() => {
        const box = document.querySelector('#modal input[placeholder^="Search"]');
        if (!box) return false;
        box.value = "Longest reply";
        box.dispatchEvent(new Event("input", { bubbles: true }));
        return true;
      });
      await settle();
      const searched = await tall();
      await page.evaluate(() => {
        const box = document.querySelector('#modal input[placeholder^="Search"]');
        box.value = "";
        box.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await settle();
      const afterSearch = await tall();
      // The keyboard takes half the screen, then goes away.
      await page.setViewportSize({ width: viewport.width, height: Math.round(viewport.height / 2) });
      await settle();
      const squeezed = await tall();
      await page.setViewportSize(viewport);
      await settle();
      const afterKeyboard = await tall();
      return { before, squeezed, afterKeyboard, search, searched, afterSearch };
    });
    const tag = label + ", zoom " + zoom;
    check(tag + ": the window starts at full height", out.before > 400, out);
    check(tag + ": the search box was found", out.search, out);
    // On a phone the settings keep their height through a search, so there
    // is nothing to grow back from.
    if (!touch) check(tag + ": a search with one result makes it shorter", out.searched < out.before, out);
    check(tag + ": it grows back when the search is cleared", Math.abs(out.afterSearch - out.before) <= 2, out);
    check(tag + ": a short screen makes it shorter", out.squeezed < out.before, out);
    check(tag + ": it grows back when the keyboard closes", Math.abs(out.afterKeyboard - out.before) <= 2, out);
    check(tag + ": no console errors", errors.length === 0, errors);
  }
}

console.log("\nthe settings grow back when only the part on screen was short");
// A phone's keyboard can shrink only the part of the window on screen, with
// the page keeping its size. A host box that follows that part shrinks with
// it and may grow again when the keyboard closes. Nothing in the settings
// changes size then, so they have to measure again on the resize the browser
// sends, from the window or from the part on screen.
for (const [label, viewport, touch] of [
  ["phone", { width: 390, height: 844 }, true],
  ["laptop", { width: 1280, height: 900 }, false],
]) {
  for (const zoom of [1, 1.25, 0.85]) {
    for (const from of ["visualViewport", "window"]) {
      const width = Math.min(460, viewport.width - 24);
      const body =
        '<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center">' +
        '<div id=hostbox style="width:' + width + 'px;max-height:min(720px,calc(var(--vp,' + viewport.height + 'px) - 24px));display:flex;flex-direction:column;overflow:hidden">' +
        '<div style="padding:12px 16px"><h3 style="margin:0;font-size:15px">Auto Retry settings</h3></div>' +
        '<div style="padding:16px;overflow-y:auto;flex:1"><div id=modal></div></div></div></div>';
      const css = "html{zoom:" + zoom + "}body{margin:0}";
      const { out, errors } = await inPanel(browser, { css, viewport, touch, body }, async (page) => {
        const tall = () => page.evaluate(() => Math.round(document.getElementById("hostbox").getBoundingClientRect().height));
        const onScreen = (h) =>
          page.evaluate(([h, from]) => {
            document.documentElement.style.setProperty("--vp", h + "px");
            const target = from === "window" ? window : window.visualViewport;
            if (target) target.dispatchEvent(new Event("resize"));
          }, [h, from]);
        await page.waitForTimeout(300);
        const before = await tall();
        await onScreen(Math.round(viewport.height / 2));
        await page.waitForTimeout(400);
        const squeezed = await tall();
        await onScreen(viewport.height);
        await page.waitForTimeout(500);
        const after = await tall();
        return { before, squeezed, after };
      });
      const tag = label + ", zoom " + zoom + ", told by the " + (from === "window" ? "window" : "part on screen") + ": ";
      check(tag + "a short part on screen makes it shorter", out.squeezed < out.before, out);
      check(tag + "it grows back when the keyboard closes", Math.abs(out.after - out.before) <= 2, out);
      check(tag + "no console errors", errors.length === 0, errors);
    }
  }
}

console.log("\npicking a set never shows the line saying the notes changed");
// The line says the notes no longer match the set the picker names. Picking
// a set puts its notes in, so they match from the start, and the line must
// not show, not even for a few frames while the set goes in.
for (const [label, viewport, touch] of [["phone", { width: 390, height: 844 }, true], ["laptop", { width: 1280, height: 900 }, false]]) {
  const { out, errors } = await inPanel(browser, { viewport, touch, settings: { retryOnRefusal: true, refusalNote: true } }, (page) =>
    page.evaluate(async () => {
      for (let k = 0; k < 2; k++) {
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
        await new Promise((r) => setTimeout(r, 260));
      }
      const bar = document.querySelector('[data-ar-presets="notes"]');
      const sel = bar && bar.querySelector("select");
      if (!sel) return { noPicker: true };
      const line = () => {
        const n = document.querySelector("#modal [data-lvr-presetdrift]");
        return !!n && !n.hidden && n.getBoundingClientRect().height > 0;
      };
      let seen = 0;
      let frames = 0;
      const picks = [...sel.querySelectorAll("optgroup")[0].querySelectorAll("option")].map((o) => o.value).slice(0, 2);
      for (const name of picks) {
        sel.value = name;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        const until = performance.now() + 400;
        while (performance.now() < until) {
          if (line()) seen++;
          frames++;
          await new Promise((r) => requestAnimationFrame(r));
        }
      }
      return { picks, seen, frames };
    }),
  );
  check(label + ": two sets were picked", !!out.picks && out.picks.length === 2, out);
  check(label + ": the line never showed, in any frame", out.seen === 0 && out.frames > 10, out);
  check(label + ": no console errors", errors.length === 0, errors);
}

console.log("\nsave with nothing changed");
// Save compares every setting with what was saved last. With nothing changed
// it says the settings are already saved and writes nothing. A real change is
// saved as usual, and changing a setting and changing it back counts as
// nothing changed.
for (const [label, viewport, touch] of [["phone", { width: 393, height: 820 }, true], ["laptop", { width: 1280, height: 860 }, false]]) {
  const { out, errors } = await inPanel(browser, { viewport, touch }, (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      let writes = 0;
      const realSet = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === "lv-auto-retry:settings:v1") writes++;
        return realSet.call(this, k, v);
      };
      const modal = document.getElementById("modal");
      const save = () => [...modal.querySelectorAll("button")].find((b) => b.textContent.trim() === "Save").click();
      const said = () => (modal.querySelector("[data-ar-save-status]") || {}).textContent || "";
      const box = modal.querySelector('[data-ar-row="showFloatingToggle"] input[type="checkbox"]');
      if (!box) return { err: "no checkbox" };
      const flip = () => { box.click(); };
      const res = {};
      save();
      await frame();
      res.untouched = { said: said(), writes };
      flip();
      await frame();
      save();
      await frame();
      res.changed = { said: said(), writes };
      save();
      await frame();
      res.again = { said: said(), writes };
      flip();
      flip();
      await frame();
      save();
      await frame();
      res.back = { said: said(), writes };
      return res;
    }),
  );
  const ALREADY = "These settings are already saved. Nothing changed.";
  check(label + ": Save with nothing changed says it is already saved", out.untouched && out.untouched.said === ALREADY, out);
  check(label + ": and writes nothing", out.untouched && out.untouched.writes === 0, out);
  check(label + ": a real change is saved", out.changed && /^Saved\./.test(out.changed.said) && out.changed.writes === 1, out);
  check(label + ": Save again straight after says it is already saved", out.again && out.again.said === ALREADY && out.again.writes === 1, out);
  check(label + ": a setting changed and changed back counts as nothing changed", out.back && out.back.said === ALREADY && out.back.writes === 1, out);
  check(label + ": no console errors", errors.length === 0, errors);
}

console.log("\nreset picker");
{
  const openPicker = async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const b = [...document.querySelectorAll("button")].find((x) => /^Reset/.test(x.textContent.trim()));
      b.click();
      await frame();
    });

  const { out, errors } = await inPanel(browser, {}, async (page) => {
    // Move one setting in each of two different parts away from its default.
    await page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const row = (k) => document.querySelector('[data-ar-row="' + k + '"]');
      const set = (k, v) => {
        const el = row(k).querySelector("input,textarea,select");
        el.value = v;
        el.dispatchEvent(new Event("change", { bubbles: true }));
      };
      set("maxRetries", "9");                       // Retry behavior
      set("regenerateSelector", ".my-own-button");  // Button selectors
      set("refusalExtraPhrases", "nope");           // Refusal detection
      await frame();
    });
    await openPicker(page);
    const seen = await page.evaluate(() => {
      const rows = [...document.querySelectorAll("[data-ar-reset]")];
      return rows.map((r) => ({
        id: r.getAttribute("data-ar-reset"),
        disabled: r.querySelector("input").disabled,
        note: r.lastElementChild.textContent.trim(),
      }));
    });
    // Tick the button selectors only, and go.
    const after = await page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      document.querySelector('[data-ar-reset="buttons"] input').checked = true;
      [...document.querySelectorAll("#__lvRetryReset button")]
        .find((b) => b.textContent.trim() === "Reset ticked").click();
      await frame();
      // Guarded rather than chained straight onto find(). A regression that
      // skips the asking step leaves no Yes button, and a TypeError here would
      // take the rest of the file down with it instead of failing one check.
      const confirmBtn = [...document.querySelectorAll("#__lvRetryReset button")]
        .find((b) => /^Yes, reset/.test(b.textContent.trim()));
      if (confirmBtn) confirmBtn.click();
      await frame();
      const row = (k) => document.querySelector('[data-ar-row="' + k + '"]');
      const val = (k) => row(k).querySelector("input,textarea,select").value;
      return {
        stillOpen: !!document.getElementById("__lvRetryReset"),
        selector: val("regenerateSelector"),
        maxRetries: val("maxRetries"),
        phrases: val("refusalExtraPhrases"),
      };
    });
    return { seen, after };
  });

  const row = (id) => out.seen.find((r) => r.id === id);
  check("every part is offered, plus the presets line",
    out.seen.length >= 5 && !!row("retry") && !!row("buttons") && !!row("refusal") && !!row("presets"),
    out.seen.map((r) => r.id));
  check("a part that was changed says how many settings moved",
    /1 setting changed/.test(row("buttons").note), row("buttons").note);
  // Nothing to press is the honest state for a part still at its defaults, and
  // a tickable box that reports "nothing changed" afterwards is not that.
  check("a part still at its defaults cannot be ticked",
    row("notifications").disabled === true && /already default/.test(row("notifications").note),
    row("notifications"));
  check("with no presets saved, that line cannot be ticked either",
    row("presets").disabled === true, row("presets"));
  check("the picker closes when it has run", out.after.stillOpen === false, out.after);
  check("the ticked part is back at its default",
    out.after.selector !== ".my-own-button" && out.after.selector.length > 0, out.after.selector);
  // The whole point of the picker.
  check("and the parts left unticked are untouched",
    out.after.maxRetries === "9" && out.after.phrases === "nope", out.after);
  check("no console errors", errors.length === 0, errors);
}

// A reset fills the panel in and stops there, the same deal an import offers,
// so a mistaken press costs a panel close rather than a settings set.
{
  const { out, errors } = await inPanel(browser, {}, async (page) => {
    await page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const el = document.querySelector('[data-ar-row="maxRetries"] input');
      el.value = "9";
      el.dispatchEvent(new Event("change", { bubbles: true }));
      [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Save").click();
      await frame();
      [...document.querySelectorAll("button")].find((b) => /^Reset/.test(b.textContent.trim())).click();
      await frame();
      document.querySelector('[data-ar-reset="retry"] input').checked = true;
      [...document.querySelectorAll("#__lvRetryReset button")]
        .find((b) => b.textContent.trim() === "Reset ticked").click();
      await frame();
      // Guarded rather than chained straight onto find(). A regression that
      // skips the asking step leaves no Yes button, and a TypeError here would
      // take the rest of the file down with it instead of failing one check.
      const confirmBtn = [...document.querySelectorAll("#__lvRetryReset button")]
        .find((b) => /^Yes, reset/.test(b.textContent.trim()));
      if (confirmBtn) confirmBtn.click();
      await frame();
    });
    return page.evaluate(() => ({
      inPanel: document.querySelector('[data-ar-row="maxRetries"] input').value,
      stored: JSON.parse(localStorage.getItem("lv-auto-retry:settings:v1")).maxRetries,
    }));
  });
  check("the reset shows in the panel", out.inPanel !== "9", out);
  check("but is not saved until you press Save", out.stored === 9, out);
  check("no console errors", errors.length === 0, errors);
}

// Nothing resets without being asked first. Leaning on the host's confirm
// dialog would treat a host without one as a yes, which is the wrong way round
// for the one control that throws settings away, so the picker asks for itself.
console.log("\nreset confirmation");
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const el = document.querySelector('[data-ar-row="maxRetries"] input');
      el.value = "9";
      el.dispatchEvent(new Event("change", { bubbles: true }));
      await frame();
      const open = async () => {
        [...document.querySelectorAll("button")].find((b) => /^Reset/.test(b.textContent.trim())).click();
        await frame();
      };
      // Every lookup below is guarded. A regression that skips the asking step
      // leaves these buttons missing, and a TypeError would take the rest of
      // the file down with it instead of failing the one check that caught it.
      const inBox = (t) => [...document.querySelectorAll("#__lvRetryReset button")]
        .find((b) => b.textContent.trim() === t) || null;
      const press = async (t) => { const b = inBox(t) || [...document.querySelectorAll("#__lvRetryReset button")].find((x) => x.textContent.trim().startsWith(t)); if (b) b.click(); await frame(); };
      // Inside the box that is open. One closed a moment ago can still be
      // fading out.
      const tick = (id) => document.querySelector('#__lvRetryReset [data-ar-reset="' + id + '"] input');
      const val = () => document.querySelector('[data-ar-row="maxRetries"] input').value;
      const confirmEl = () => document.querySelector("[data-ar-reset-confirm]");

      await open();
      if (tick("retry")) tick("retry").checked = true;
      await press("Reset ticked");
      const summary = confirmEl() ? confirmEl().textContent.trim() : "";
      const untouchedWhileAsking = val();
      // The ticks cannot move while the summary is on screen describing them.
      const boxesHeld = tick("retry") ? tick("retry").disabled : null;
      const hasYes = !!inBox("Yes, reset");
      const hasGoBack = !!inBox("Go back");

      await press("Go back");
      const afterBack = {
        value: val(),
        stillOpen: !!document.getElementById("__lvRetryReset"),
        asking: !!confirmEl() && confirmEl().offsetParent !== null,
        tickKept: tick("retry") ? tick("retry").checked : null,
        boxesBack: tick("retry") ? !tick("retry").disabled : null,
      };

      // Escape out of the asking step changes nothing either.
      await press("Reset ticked");
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await frame();
      const afterEsc = { value: val(), gone: !document.getElementById("__lvRetryReset") };

      await open();
      if (tick("retry")) tick("retry").checked = true;
      await press("Reset ticked");
      await press("Yes, reset");
      return {
        summary, untouchedWhileAsking, boxesHeld, hasYes, hasGoBack,
        afterBack, afterEsc, afterYes: val(),
      };
    }),
  );
  check("Reset ticked asks instead of doing it", out.hasYes && out.hasGoBack, out);
  check("nothing has changed while it is asking", out.untouchedWhileAsking === "9", out);
  // A fixed sentence cannot say this, which is why the picker asks for itself
  // rather than handing the question to the host.
  check("it names the part and counts what would change",
    // The ticked part is the one holding maxRetries, matched on its stem and
    // read up to its count rather than written out in full, so rewording a
    // tick box does not fail a check about counting.
    /retr[a-z]*[^)]*\(\d+ settings?\)/i.test(out.summary), out.summary);
  check("and says that closing the panel undoes it",
    /closing the panel/i.test(out.summary), out.summary);
  check("the ticks are held while it asks", out.boxesHeld === true, out);
  check("Go back returns to the list with the tick kept",
    out.afterBack.value === "9" && out.afterBack.stillOpen &&
    !out.afterBack.asking && out.afterBack.tickKept && out.afterBack.boxesBack, out.afterBack);
  check("Escape while it asks changes nothing",
    out.afterEsc.value === "9" && out.afterEsc.gone, out.afterEsc);
  check("only Yes goes through with it", out.afterYes !== "9", out);
  check("no console errors", errors.length === 0, errors);
}

// The permanent half of the picker has to say so before it happens.
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      document.querySelector('[data-ar-row="refusalExtraPhrases"] textarea').value = "cat => dog";
      document.querySelector('[data-ar-row="refusalExtraPhrases"] textarea')
        .dispatchEvent(new Event("change", { bubbles: true }));
      // Scoped: the note preset bar is identical and sits in an earlier section.
      const swapBar = document.querySelector('[data-ar-presets="notes"]');
      swapBar.querySelector('input[placeholder="A name for this preset"]').value = "trial";
      [...swapBar.querySelectorAll("button")].find((b) => b.textContent.trim() === "Save as new").click();
      await frame();
      [...document.querySelectorAll("button")].find((b) => /^Reset/.test(b.textContent.trim())).click();
      await frame();
      document.querySelector('[data-ar-reset="presets"] input').checked = true;
      [...document.querySelectorAll("#__lvRetryReset button")]
        .find((b) => b.textContent.trim() === "Reset ticked").click();
      await frame();
      const el = document.querySelector("[data-ar-reset-confirm]");
      const summary = el ? el.textContent.trim() : "";
      const stillThere = JSON.parse(localStorage.getItem("lv-auto-retry:presets:v1")).notes.length;
      return { summary, stillThere };
    }),
  );
  check("deleting presets is spelled out before it happens",
    /Delete 1 saved preset\b/.test(out.summary), out.summary);
  check("and it says that one is not undone by closing the panel",
    /will not bring them back/i.test(out.summary), out.summary);
  check("nothing is deleted until Yes", out.stillThere === 1, out);
  check("no console errors", errors.length === 0, errors);
}

// Deleting presets is the one line in the picker that does not wait for Save,
// because presets live outside the settings object. It has to actually delete
// them, and it has to leave the settings alone while it does.
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const el = document.querySelector('[data-ar-row="maxRetries"] input');
      el.value = "9";
      el.dispatchEvent(new Event("change", { bubbles: true }));
      // Save a preset the way someone would.
      document.querySelector('[data-ar-row="refusalExtraPhrases"] textarea').value = "cat => dog";
      document.querySelector('[data-ar-row="refusalExtraPhrases"] textarea')
        .dispatchEvent(new Event("change", { bubbles: true }));
      // Scoped: the note preset bar is identical and sits in an earlier section.
      const swapBar = document.querySelector('[data-ar-presets="notes"]');
      swapBar.querySelector('input[placeholder="A name for this preset"]').value = "trial";
      [...swapBar.querySelectorAll("button")].find((b) => b.textContent.trim() === "Save as new").click();
      await frame();
      const before = JSON.parse(localStorage.getItem("lv-auto-retry:presets:v1")).notes.length;
      [...document.querySelectorAll("button")].find((b) => /^Reset/.test(b.textContent.trim())).click();
      await frame();
      const line = document.querySelector('[data-ar-reset="presets"]');
      const wasDisabled = line.querySelector("input").disabled;
      line.querySelector("input").checked = true;
      [...document.querySelectorAll("#__lvRetryReset button")]
        .find((b) => b.textContent.trim() === "Reset ticked").click();
      await frame();
      // Guarded rather than chained straight onto find(). A regression that
      // skips the asking step leaves no Yes button, and a TypeError here would
      // take the rest of the file down with it instead of failing one check.
      const confirmBtn = [...document.querySelectorAll("#__lvRetryReset button")]
        .find((b) => /^Yes, reset/.test(b.textContent.trim()));
      if (confirmBtn) confirmBtn.click();
      await frame();
      return {
        before,
        wasDisabled,
        after: JSON.parse(localStorage.getItem("lv-auto-retry:presets:v1")).notes.length,
        maxRetries: document.querySelector('[data-ar-row="maxRetries"] input').value,
      };
    }),
  );
  check("with a preset saved, that line can be ticked", out.before === 1 && out.wasDisabled === false, out);
  check("ticking it deletes the presets straight away", out.after === 0, out);
  check("and leaves the settings alone", out.maxRetries === "9", out);
  check("no console errors", errors.length === 0, errors);
}

// The two things a reset can do are not equally serious, and the confirmation
// has to say which one this is. Settings go back and are undone by closing the
// panel; presets are gone. Painting both the same would make the warning worth
// ignoring on the one that matters.
console.log("\nreset urgency");
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const el = document.querySelector('[data-ar-row="maxRetries"] input');
      el.value = "9";
      el.dispatchEvent(new Event("change", { bubbles: true }));
      // Save a preset so its line can be ticked.
      document.querySelector('[data-ar-row="refusalExtraPhrases"] textarea').value = "cat => dog";
      document.querySelector('[data-ar-row="refusalExtraPhrases"] textarea')
        .dispatchEvent(new Event("change", { bubbles: true }));
      // Scoped: the note preset bar is identical and sits in an earlier section.
      const swapBar = document.querySelector('[data-ar-presets="notes"]');
      swapBar.querySelector('input[placeholder="A name for this preset"]').value = "trial";
      [...swapBar.querySelectorAll("button")].find((b) => b.textContent.trim() === "Save as new").click();
      await frame();

      const inBox = (re) => [...document.querySelectorAll("#__lvRetryReset button")]
        .find((b) => re.test(b.textContent.trim())) || null;
      const open = async () => {
        [...document.querySelectorAll("button")].find((b) => /^Reset/.test(b.textContent.trim())).click();
        await frame();
      };
      const read = () => {
        const wrap = document.querySelector("[data-ar-reset-confirm]").parentElement;
        const head = wrap.firstElementChild;
        const yes = inBox(/^Yes, reset/);
        return {
          edge: getComputedStyle(wrap).borderLeftColor,
          wash: getComputedStyle(wrap).backgroundColor,
          head: head.textContent.trim(),
          headWeight: getComputedStyle(head).fontWeight,
          headColor: getComputedStyle(head).color,
          yesLabel: yes.textContent.trim(),
          yesBg: getComputedStyle(yes).backgroundColor,
        };
      };

      // Settings only.
      await open();
      document.querySelector('[data-ar-reset="retry"] input').checked = true;
      inBox(/^Reset ticked/).click();
      await frame();
      const settingsOnly = read();
      inBox(/^Go back/).click();
      await frame();

      // Presets as well.
      document.querySelector('[data-ar-reset="presets"] input').checked = true;
      inBox(/^Reset ticked/).click();
      await frame();
      const withPresets = read();
      // A button's color is what it rests at, not what it is painted right
      // now. Setting the background alone was undone by the next mouseleave,
      // so the danger red came off the moment a pointer crossed it.
      const yes = inBox(/^Yes, reset/);
      yes.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
      await frame();
      const onHover = getComputedStyle(yes).backgroundColor;
      yes.dispatchEvent(new MouseEvent("mouseleave", { bubbles: true }));
      await frame();
      const afterHover = getComputedStyle(yes).backgroundColor;

      const presetLabel = document.querySelector('[data-ar-reset="presets"] strong');
      return {
        settingsOnly,
        withPresets,
        onHover,
        afterHover,
        presetBold: !!presetLabel,
        presetColor: presetLabel ? getComputedStyle(presetLabel).color : "",
        presetWeight: presetLabel ? getComputedStyle(presetLabel).fontWeight : "",
      };
    }),
  );

  // Amber is not red, and a pattern that only looked at the first channel said
  // it was: #f59e0b starts with 245 the same way #ef4444 starts with 239. The
  // green channel is what tells them apart (158 against 68).
  const red = (c) => {
    const n = (String(c).match(/\d+/g) || []).map(Number);
    return n.length >= 3 && n[0] > 180 && n[1] < 120 && n[2] < 120;
  };
  check("the permanent line is bold", out.presetBold && Number(out.presetWeight) >= 600, out);
  check("and carries the danger color", red(out.presetColor), out.presetColor);
  check("the confirmation headline is bold",
    Number(out.settingsOnly.headWeight) >= 600, out.settingsOnly);
  // Settings-only is a question, not a warning: closing the panel undoes it.
  check("a settings-only reset does not claim to be permanent",
    !/cannot be undone/i.test(out.settingsOnly.head), out.settingsOnly.head);
  check("and is not painted red", !red(out.settingsOnly.edge), out.settingsOnly.edge);
  check("adding presets turns it red", red(out.withPresets.edge), out.withPresets.edge);
  check("and says so in the headline",
    /cannot be undone/i.test(out.withPresets.head), out.withPresets.head);
  check("and the button that commits it says what it will do",
    /delete/i.test(out.withPresets.yesLabel), out.withPresets.yesLabel);
  check("and is red too", red(out.withPresets.yesBg), out.withPresets.yesBg);
  check("and stays red under a pointer", red(out.onHover), out.onHover);
  check("and after the pointer leaves", red(out.afterHover), out.afterHover);
  check("no console errors", errors.length === 0, errors);
}

// Cancel and Escape have to leave everything where it was, or the picker is a
// worse trap than the button it replaced.
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const el = document.querySelector('[data-ar-row="maxRetries"] input');
      el.value = "9";
      el.dispatchEvent(new Event("change", { bubbles: true }));
      const open = async () => {
        [...document.querySelectorAll("button")].find((b) => /^Reset/.test(b.textContent.trim())).click();
        await frame();
      };
      await open();
      document.querySelector('[data-ar-reset="retry"] input').checked = true;
      [...document.querySelectorAll("#__lvRetryReset button")]
        .find((b) => b.textContent.trim() === "Cancel").click();
      await frame();
      const afterCancel = document.querySelector('[data-ar-row="maxRetries"] input').value;
      await open();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await frame();
      return {
        afterCancel,
        afterEsc: document.querySelector('[data-ar-row="maxRetries"] input').value,
        gone: !document.getElementById("__lvRetryReset"),
      };
    }),
  );
  check("Cancel changes nothing", out.afterCancel === "9", out);
  check("Escape shuts it and changes nothing", out.afterEsc === "9" && out.gone, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- nothing is left behind ----
console.log("\na section that hangs off a switch opens and closes smoothly");
{
  // Refusal tuning is a whole section that hangs off It looks like an
  // accidental refusal. The settings scroll in a box, which may shrink a flex
  // item with its overflow hidden to nothing, so the section is measured by
  // where the next section sits on every frame. With a pattern on, each
  // section has its own padding and edge, which open and close with it.
  // Measured at each zoom, since Lumiverse's UI Scale is a zoom.
  for (const [label, viewport, touch] of [["phone", { width: 390, height: 860 }, true], ["laptop", { width: 1280, height: 860 }, false]]) {
    for (const [pattern, zoom] of [["", 1], ["hearts", 1], ["hearts", 0.9], ["", 1.25], ["hearts", 0.85]]) {
      const { out, errors } = await inPanel(browser, { viewport, touch, css: zoom === 1 ? "" : "html{zoom:" + zoom + "}", settings: { panelPattern: pattern, retryOnRefusal: false } }, async (page) =>
        page.evaluate(async () => {
          const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          await frame();
          const sw = document.querySelector('#modal [data-ar-row="retryOnRefusal"] input[data-ar-check]');
          const secs = [...document.querySelectorAll("#modal [data-ar-sec]")];
          const dep = secs.find((x) => x.style.display === "none");
          const next = dep && secs[secs.indexOf(dep) + 1];
          if (!sw || !dep || !next) return null;
          // Measured from the switch's own row, so a scroll is not counted.
          const at = () => next.getBoundingClientRect().top - sw.getBoundingClientRect().top;
          const watch = async () => {
            const start = at();
            const tops = [];
            const times = [];
            sw.click();
            const t0 = performance.now();
            while (performance.now() - t0 < 520) {
              await new Promise((r) => requestAnimationFrame(r));
              tops.push(at() - start);
              times.push(performance.now());
            }
            // Each step as the distance one frame at 60 a second would cover,
            // so a slow frame on the test machine is not read as a skip.
            const steps = tops.map((t, i) => (Math.abs(t - (i ? tops[i - 1] : 0)) * 16.7) / Math.max(16.7, times[i] - (i ? times[i - 1] : t0)));
            return { travel: Math.round(tops[tops.length - 1]), tops: tops.map(Math.round), steps, shown: dep.style.display !== "none" };
          };
          const opened = await watch();
          const shut = await watch();
          return { opened, shut };
        }),
      );
      const say = label + (pattern ? ", " + pattern : "") + (zoom === 1 ? "" : ", zoom " + zoom) + ": ";
      // The section slows down as it lands. A step well past the two before
      // it is the section skipping.
      const skips = (w) => {
        let worst = 0;
        // Counted once it has started moving. A slow first frame is the test
        // machine, not a skip.
        const from = Math.max(2, w.steps.findIndex((x) => x > 0.5) + 2);
        for (let i = from; i < w.steps.length; i++) worst = Math.max(worst, w.steps[i] - Math.max(w.steps[i - 1], w.steps[i - 2]));
        return worst;
      };
      check(say + "the section and the one after it are there to drive", !!out, out);
      if (!out) continue;
      check(say + "switching it on opens the section", out.opened.shown && out.opened.travel > 20, out.opened.travel);
      check(say + "opening, it moves in small steps, never more than a third in one frame",
        Math.max(...out.opened.steps) < out.opened.travel / 3, out.opened.tops);
      check(say + "opening, it lands with no skip at the end", skips(out.opened) <= 6, out.opened.tops);
      check(say + "switching it off closes it", !out.shut.shown && Math.abs(out.shut.travel + out.opened.travel) <= 2, out.shut.travel);
      check(say + "closing, it never grows first", out.shut.tops.every((t) => t <= 1), out.shut.tops);
      check(say + "closing, it moves in small steps", Math.max(...out.shut.steps) < Math.abs(out.shut.travel) / 3, out.shut.tops);
      check(say + "closing, it lands with no skip at the end", skips(out.shut) <= 6, out.shut.tops);
      check(say + "no console errors", errors.length === 0, errors);
    }
  }
}

// A row that hangs off a switch opens and closes smoothly. Its space opens
// over several frames, so the row under it moves down in small steps rather
// than in one jump, and it fades in and slides down 4px. Switched off, the
// words fade before the space closes. With Reduce motion on, both happen at
// once, and nothing moves when the panel is first built.
for (const [label, viewport, touch] of [["phone", { width: 390, height: 860 }, true], ["laptop", { width: 1280, height: 860 }, false]]) {
  // Lumiverse applies its UI Scale as a zoom on the page, which is where a
  // row opened to the wrong height and jumped at the end. So the motion is
  // measured with no zoom, and zoomed in and out.
  for (const [reduceMotion, zoom] of [[false, 1], [false, 1.25], [false, 0.85], [true, 1]]) {
    const { out, errors } = await inPanel(browser, { viewport, touch, css: zoom === 1 ? "" : "html{zoom:" + zoom + "}", settings: { reduceMotion, pauseWhenFailing: false } }, async (page) =>
      page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        await frame();
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
        await frame();
        // Pause when it keeps failing carries the rows saying how many runs
        // and how long a pause.
        const q = (k) => document.querySelector('#modal [data-ar-row="' + k + '"]');
        const parent = q("pauseWhenFailing");
        const sw = parent && parent.querySelector("input[data-ar-check]");
        const kid = q("breakerRuns");
        if (!sw || !kid) return { found: false };
        const onBuild = kid.style.display === "none" && !kid.style.height;
        // The height of the box holding the rows. Everything under the box
        // moves by as much as it grows, and a scroll does not change it.
        const box = kid.parentElement;
        const gapNow = () => box.getBoundingClientRect().height;
        const watch = async () => {
          const start = gapNow();
          const times = [];
          const tops = [];
          const looks = [];
          sw.click();
          const t0 = performance.now();
          while (performance.now() - t0 < 520) {
            await new Promise((r) => requestAnimationFrame(r));
            tops.push(gapNow() - start);
          times.push(performance.now());
            const cs = getComputedStyle(kid);
            looks.push({ o: parseFloat(cs.opacity), h: kid.getBoundingClientRect().height, t: cs.transform });
          }
          let biggest = 0;
          let prev = 0;
          for (const t of tops) {
            biggest = Math.max(biggest, Math.abs(t - prev));
            prev = t;
          }
          // Each step as the distance one frame at 60 a second would cover. A slow
          // frame on the test machine covers more ground in one go, and that is not
          // the row skipping.
          const paced = () => tops.map((t, i) => {
            const was = i ? tops[i - 1] : 0;
            const dt = times[i] - (i ? times[i - 1] : t0);
            return (Math.abs(t - was) * 16.7) / Math.max(16.7, dt);
          });
          return { travel: Math.round(tops[tops.length - 1]), biggest: Math.round(biggest), steps: paced(), looks, tops, shown: kid.style.display !== "none" };
        };
        const opened = await watch();
        const shut = await watch();
        return { found: true, onBuild, opened, shut };
      }),
    );
    const say = label + (zoom === 1 ? "" : ", zoom " + zoom) + (reduceMotion ? ", Reduce motion on" : "") + ": ";
    check(say + "the switch and the rows under it are there to drive", out.found, out);
    check(say + "nothing moves just for the panel being built", out.onBuild, out);
    check(say + "switching it on opens the rows and makes room for them", out.opened && out.opened.travel > 30 && out.opened.shown, out.opened && { travel: out.opened.travel });
    check(say + "switching it off hides them again", out.shut && !out.shut.shown, out.shut && out.shut.shown);
    if (!reduceMotion) {
      check(say + "opening, the room grows in small steps, never more than a third in one frame",
        out.opened && Math.max(...out.opened.steps) < out.opened.travel / 3, out.opened && { travel: out.opened.travel, biggest: out.opened.biggest });
      check(say + "opening, the row starts faded and slides down into place",
        out.opened && out.opened.looks[0].o < 0.5 && /matrix\(1, 0, 0, 1, 0, -/.test(out.opened.looks[0].t), out.opened && out.opened.looks.slice(0, 2));
      // The row slows down as it lands. A step well past the two before it
      // is the row skipping, and at the end that reads as an abrupt stop.
      const skips = (w) => {
        let worst = 0;
        // Counted once it has started moving. A slow first frame is the test
        // machine, not a skip.
        const from = Math.max(2, w.steps.findIndex((x) => x > 0.5) + 2);
        for (let i = from; i < w.tops.length; i++) {
          const step = w.steps[i];
          const before = Math.max(w.steps[i - 1], w.steps[i - 2]);
          worst = Math.max(worst, step - before);
        }
        return worst;
      };
      check(say + "opening, it lands softly with no skip at the end", out.opened && skips(out.opened) <= 6,
        out.opened && out.opened.tops.map(Math.round));
      check(say + "closing, it lands softly with no skip at the end", out.shut && skips(out.shut) <= 6,
        out.shut && out.shut.tops.map(Math.round));
      check(say + "closing, the room closes in small steps",
        out.shut && Math.max(...out.shut.steps) < Math.abs(out.shut.travel) / 3, out.shut && { travel: out.shut.travel, biggest: out.shut.biggest });
      const faded = out.shut ? out.shut.looks.findIndex((l) => l.o < 0.05) : -1;
      const flat = out.shut ? out.shut.looks.findIndex((l) => l.h < 1) : -1;
      // The words fade over the same time as the space closes, so they are
      // still there until it is nearly shut, and gone when it is.
      check(say + "closing, the words stay in sight until the space is nearly shut", faded >= 0 && (out.shut.looks[faded] ? out.shut.looks[faded].h : 0) <= 0.15 * Math.max(...out.shut.looks.map((l) => (l ? l.h : 0))), { faded, flat });
    } else {
      check(say + "the rows open in one step", out.opened && Math.abs(out.opened.biggest - out.opened.travel) <= 2, out.opened && { travel: out.opened.travel, biggest: out.opened.biggest });
      check(say + "and close in one step", out.shut && Math.abs(out.shut.biggest - Math.abs(out.shut.travel)) <= 2, out.shut && { travel: out.shut.travel, biggest: out.shut.biggest });
    }
    check(say + "no console errors", errors.length === 0, errors);
  }
}

// A section opened or shut by its heading moves the same way as Auto
// Refine's folds: its space opens and closes over several frames, and a
// press while it moves turns it round. Measured by the height of the
// section, which a scroll does not change, with and without a pattern and
// at each zoom. With Reduce motion on, it opens and shuts at once.
for (const [label, viewport, touch] of [["phone", { width: 390, height: 860 }, true], ["laptop", { width: 1280, height: 860 }, false]]) {
  for (const [pattern, zoom, still] of [["", 1, false], ["hearts", 0.9, false], ["", 1.25, false], ["", 1, true]]) {
    const { out, errors } = await inPanel(browser, { viewport, touch, css: zoom === 1 ? "" : "html{zoom:" + zoom + "}", settings: { panelPattern: pattern, reduceMotion: still } }, async (page) =>
      page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        await frame();
        const head = [...document.querySelectorAll('#modal [data-ar-sechead][aria-expanded="false"]')].find((x) => x.closest("[data-ar-sec]") && x.closest("[data-ar-sec]").style.display !== "none");
        if (!head) return null;
        const sec = head.closest("[data-ar-sec]");
        const h = () => sec.getBoundingClientRect().height;
        const run = async (turn) => {
          const start = h();
          const tops = [];
          const times = [];
          head.click();
          const t0 = performance.now();
          let turned = false;
          while (performance.now() - t0 < 620) {
            await new Promise((r) => requestAnimationFrame(r));
            if (turn && !turned && performance.now() - t0 > 90) {
              turned = true;
              head.click();
            }
            tops.push(h() - start);
            times.push(performance.now());
          }
          const steps = tops.map((t, i) => (Math.abs(t - (i ? tops[i - 1] : 0)) * 16.7) / Math.max(16.7, times[i] - (i ? times[i - 1] : t0)));
          return { travel: Math.round(tops[tops.length - 1]), tops: tops.map(Math.round), steps, expanded: head.getAttribute("aria-expanded") };
        };
        const opened = await run(false);
        const shut = await run(false);
        const turned = await run(true);
        return { opened, shut, turned };
      }),
    );
    const say = label + (pattern ? ", " + pattern : "") + (zoom === 1 ? "" : ", zoom " + zoom) + (still ? ", Reduce motion on" : "") + ": ";
    const skips = (w) => {
      let worst = 0;
      // Counted once it has started moving. A slow first frame is the test
      // machine, not a skip.
      const from = Math.max(2, w.steps.findIndex((x) => x > 0.5) + 2);
      for (let i = from; i < w.steps.length; i++) worst = Math.max(worst, w.steps[i] - Math.max(w.steps[i - 1], w.steps[i - 2]));
      return worst;
    };
    check(say + "a section is there to open", !!out, out);
    if (!out) continue;
    check(say + "its heading opens it", out.opened.travel > 40 && out.opened.expanded === "true", out.opened.tops);
    check(say + "and shuts it again", Math.abs(out.shut.travel + out.opened.travel) <= 2 && out.shut.expanded === "false", out.shut.tops);
    if (still) {
      check(say + "it opens in one step", Math.abs(out.opened.tops[0] - out.opened.travel) <= 2, out.opened.tops);
      check(say + "and shuts in one step", Math.abs(out.shut.tops[0] - out.shut.travel) <= 2, out.shut.tops);
    } else {
      check(say + "opening, it moves in small steps and lands with no skip",
        Math.max(...out.opened.steps) < out.opened.travel / 3 && skips(out.opened) <= 6, out.opened.tops);
      check(say + "closing, it moves in small steps and lands with no skip",
        Math.max(...out.shut.steps) < Math.abs(out.shut.travel) / 3 && skips(out.shut) <= 6, out.shut.tops);
      // Judged from the turn on. A close starts at its fastest, so the first
      // step back is bigger than the last step up, and that is not a skip.
      const peak = out.turned.tops.indexOf(Math.max(...out.turned.tops));
      check(say + "pressed again while opening, it turns round with no jump and ends shut",
        skips({ steps: out.turned.steps.slice(peak + 1) }) <= 6 && Math.max(...out.turned.steps) < out.opened.travel / 3 && Math.abs(out.turned.travel) <= 2, out.turned.tops);
    }
    check(say + "no console errors", errors.length === 0, errors);
  }
}

// What a file gives and what it takes are two questions with one answer each.
{
  const { out, errors } = await inPanel(browser, {}, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await frame();
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      // A moment for rows that fade in as they appear. Waited out here rather
      // than in every check below.
      await new Promise((r) => setTimeout(r, 260));
      await frame();
      const outList = document.querySelector('[data-ar-parts="export"]');
      const inList = document.querySelector('[data-ar-parts="import"]');
      if (!outList || !inList) return { missing: true };
      const outBoxes = Array.from(outList.querySelectorAll('input[type="checkbox"]'));
      const inBoxes = Array.from(inList.querySelectorAll('input[type="checkbox"]'));
      // Untick everything on the import side only.
      for (const b of inBoxes) if (b.checked) b.click();
      // Long enough for the mark to have finished going. Reading it a frame
      // later catches it part-way out, which is the animation working and not
      // an answer to whether the box ends up empty.
      await new Promise((r) => setTimeout(r, 300));
      return {
        missing: false,
        same: outBoxes.length === inBoxes.length,
        outStillOn: outBoxes.every((b) => b.checked),
        inAllOff: inBoxes.every((b) => !b.checked),
        // Both are drawn by us rather than by the browser, so they can animate.
        drawn: outBoxes.concat(inBoxes).every((b) => b.getAttribute("data-ar-check") === "1"),
        appearance: getComputedStyle(outBoxes[0]).appearance,
        tickHidden: getComputedStyle(inBoxes[0], "::after").opacity,
        tickShown: getComputedStyle(outBoxes[0], "::after").opacity,
        fades: /opacity/.test(getComputedStyle(outBoxes[0], "::after").transitionProperty),
        grows: /transform/.test(getComputedStyle(outBoxes[0], "::after").transitionProperty),
        springs: /cubic-bezier\([^,]+,\s*1\.\d+/.test(getComputedStyle(outBoxes[0], "::after").transitionTimingFunction),
      };
    }),
  );
  check("there are two lists of ticks, not one", !out.missing && out.same, out);
  check("unticking what a file may change leaves what goes into one alone",
    out.inAllOff && out.outStillOn, out);
  check("the boxes are drawn by us, so they can be animated", out.drawn && out.appearance === "none", out);
  check("a ticked one shows its mark and an unticked one does not",
    out.tickShown === "1" && out.tickHidden === "0", out);
  check("and the mark fades in rather than appearing", out.fades, out);
  check("and grows into the box with a spring", out.grows && out.springs, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- several files in one import ----
// Taking two files one after the other reports each on its own, so somebody
// importing a pair is left adding the numbers up. Picked together they are one
// import with one total.
console.log("\ntaking more than one file at a time");
{
  const { out, errors } = await inPanel(browser, {}, async (page) => {
    const file = (name, body) => ({
      name: name, mimeType: "application/json", buffer: Buffer.from(JSON.stringify(body)),
    });
    // The store's own shape: presets are keyed by kind, and each carries the
    // values it sets. Invented here rather than lifted from a chat.
    const preset = (n) => ({
      autoRetry: "5.0.0",
      settings: {},
      presets: { notes: [{ name: n, values: { notesEnabled: true } }] },
    });
    await page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      window.__acts["auto-retry-settings"].cb();
      await frame();
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      await new Promise((r) => setTimeout(r, 260));
      await frame();
    });
    const aim = await page.evaluate(() => {
      const n = document.querySelector('input[type="file"][accept*="json"]');
      return { there: !!n, multiple: !!(n && n.multiple) };
    });
    await page.setInputFiles('input[type="file"][accept*="json"]',
      [file("one.json", preset("First of mine")), file("two.json", preset("Second of mine"))]);
    await new Promise((r) => setTimeout(r, 400));
    const said = await page.evaluate(() => {
      const n = document.querySelector('[data-ar-transfer="said"]');
      return n ? n.textContent : null;
    });
    const held = await page.evaluate(() => {
      try {
        const all = JSON.parse(localStorage.getItem("lv-auto-retry:presets:v1") || "{}");
        return (all.notes || []).map((p) => p.name);
      } catch (_) { return null; }
    });
    // Again: one with the same name and other values, and one exactly as held.
    const changed = {
      autoRetry: "5.0.0",
      settings: {},
      presets: { notes: [{ name: "First of mine", values: { notesEnabled: false } }, { name: "Second of mine", values: { notesEnabled: true } }] },
    };
    await page.setInputFiles('input[type="file"][accept*="json"]', [file("again.json", changed)]);
    await new Promise((r) => setTimeout(r, 400));
    const saidAgain = await page.evaluate(() => document.querySelector('[data-ar-transfer="said"]').textContent);
    const firstNow = await page.evaluate(() => {
      const all = JSON.parse(localStorage.getItem("lv-auto-retry:presets:v1") || "{}");
      return (all.notes || []).filter((p) => p.name === "First of mine").map((p) => p.values.notesEnabled);
    });
    // And the same file once more, which changes nothing.
    await page.setInputFiles('input[type="file"][accept*="json"]', [file("again2.json", changed)]);
    await new Promise((r) => setTimeout(r, 400));
    const saidSame = await page.evaluate(() => document.querySelector('[data-ar-transfer="said"]').textContent);
    return { aim, said, held, saidAgain, firstNow, saidSame };
  });
  check("the picker takes more than one", out.aim.there && out.aim.multiple, out.aim);
  check("two files in one press count as two",
    /2 new presets/.test(out.said || ""), out.said);
  check("and both are held", (out.held || []).length === 2, JSON.stringify(out.held));
  check("a preset with the same name replaces yours, and says so",
    /1 preset replaced by the same name/.test(out.saidAgain || "") && JSON.stringify(out.firstNow) === "[false]",
    out.saidAgain + " " + JSON.stringify(out.firstNow));
  check("one exactly like yours is said apart", /1 preset was already here and left alone/.test(out.saidAgain || ""), out.saidAgain);
  check("the same file twice changes nothing, and says so", /already here, so nothing changed/.test(out.saidSame || ""), out.saidSame);
  check("no console errors", errors.length === 0, errors);
}

// ---- the Prompt tab has no cost line ----
// The cost line is gone. A price saved by an older version draws nothing, and
// the token count stays.
console.log("\nthe prompt tab has no cost line");
{
  const { out, errors } = await inPanel(
    browser,
    { settings: { liveLog: true, costIn: 3, costOut: 9 } },
    (page) =>
      page.evaluate(async () => {
        const wait = () => new Promise((r) => setTimeout(r, 140));
        const tab = (name) =>
          [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === name);
        tab("Prompt").click();
        await wait();
        if (window.__handlers.CHAT_CHANGED) window.__handlers.CHAT_CHANGED({ chatId: "here-1" });
        await wait();
        window.__fromBackend({
          type: "prompt_snapshot",
          at: Date.now(),
          chatId: "here-1",
          messages: [
            { role: "system", content: "a wrapper line", history: false, note: false, noteIndex: 0 },
            { role: "user", content: "the words I typed", history: true, note: false, noteIndex: 0 },
          ],
          total: 2,
          notes: 0,
        });
        await wait();
        const body = document.body.innerText;
        return {
          priced: /About |a retry at this size|not your bill/.test(body),
          rough: !!document.querySelector("[data-ar-cost-rough]"),
          tokens: /2 messages, .* tokens/.test(body),
          messages: body.indexOf("the words I typed") >= 0,
        };
      }),
  );
  check("a captured prompt with an old price saved shows no cost", !out.priced && !out.rough, out);
  check("and the token count is still shown", out.tokens, out);
  check("and the prompt itself is drawn", out.messages, out);
  check("no console errors", errors.length === 0, errors);
}

// ---- a prompt read and handed to nobody ----
// The tab's empty state for a prompt that never turned up says to report a bug.
// Until now the drop behind it was silent, so there was nothing to report with.
console.log("\na prompt that could not be matched to this tab");
{
  const { out, errors } = await inPanel(browser, { settings: { liveLog: true } }, (page) =>
    page.evaluate(async () => {
      const wait = () => new Promise((r) => setTimeout(r, 140));
      const tab = (name) =>
        [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === name);
      const said = () => document.body.innerText;
      tab("Prompt").click();
      await wait();
      const before = said();
      // The backend read one and could not say whose it was, with the host
      // naming an account: the two sides are under different names.
      window.__fromBackend({ type: "prompt_unclaimed", watchers: 1, named: true });
      await wait();
      const named = said();
      // And the other shape: no account named, several tabs waiting, so there
      // is no way to pick one.
      window.__fromBackend({ type: "prompt_unclaimed", watchers: 3, named: false });
      await wait();
      const unnamed = said();
      // A real prompt afterwards clears it.
      window.__fromBackend({
        type: "prompt_snapshot",
        at: Date.now(),
        chatId: "",
        messages: [{ role: "user", content: "the words I typed", history: true, note: false, noteIndex: 0 }],
        total: 1,
        notes: 0,
      });
      await wait();
      return { before, named, unnamed, after: said() };
    }),
  );
  check("it says nothing before anything is dropped",
    !/could not be matched/.test(out.before), out.before.slice(0, 120));
  check("a named account says the two sides are under different names",
    /could not be matched/.test(out.named) && /different one/.test(out.named),
    out.named.slice(0, 240));
  check("no named account says how many tabs are waiting",
    /3 tabs are waiting/.test(out.unnamed), out.unnamed.slice(0, 240));
  check("and a prompt that does arrive replaces it",
    /the words I typed/.test(out.after) && !/could not be matched/.test(out.after),
    out.after.slice(0, 160));
  check("no console errors", errors.length === 0, errors);
}

console.log("\nteardown");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // A finished reply with a row of buttons, so the Retry with a note button on
  // it is there to be taken away.
  await stage(page, '<div id=modal></div><div data-message-id="r1" data-part="character"><div data-component="BubbleActions"><button title="Copy">C</button><span data-spindle-mount="message_actions" style="display:contents"></span></div></div>');
  await page.addStyleTag({ content: THEME });
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const live = new Map();
    const handlers = {};
    let duplicate = false;
    const teardown = window.__setup(
      {
        events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
        ui: {
          showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
          registerInputBarAction: (o) => {
            if (live.has(o.id)) duplicate = true;
            const a = {
              onClick: (cb) => { a.cb = cb; return () => {}; },
              destroy: () => live.delete(o.id),
            };
            live.set(o.id, a);
            return a;
          },
          showContextMenu: (o) => { (window.__menus ||= []).push(o); return Promise.resolve({ selectedKey: window.__pick === undefined ? null : window.__pick }); },
          createFloatWidget: () => ({ root: document.createElement("div"), destroy() {} }),
        },
      },
      // The floating button stays down here. With it up its own menu takes the
      // movable entries over and only the settings one is left in Extras, which
      // is the wrong shape for a check about tearing all of them down.
      { showExtrasToggle: true, showFloatingToggle: false, showReplaceButton: true, showSwapAllButton: true,
        retryDelayMs: 12000, backoffFactor: 1, maxDelayMs: 12000, jitter: false, stuckTimeoutMs: 0, idleTimeoutMs: 0 },
    );
    const registered = [...live.keys()];
    // Open a hint first, or "the popover is gone afterwards" passes because one
    // was never there. Same for the toast, which only exists once shown.
    window.__acts = { settings: live.get("auto-retry-settings") };
    live.get("auto-retry-settings").cb();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    document.querySelector("button[data-ar-hint]").dispatchEvent(new MouseEvent("mouseenter"));
    // The box on the page holds the countdown before a retry, so a failed
    // reply puts it up.
    handlers.GENERATION_STARTED({ chatId: "c", generationId: "g1" });
    handlers.GENERATION_ENDED({ chatId: "c", content: "" });
    await new Promise((r) => setTimeout(r, 30));
    const hintWasOpen = !!document.querySelector('[role="tooltip"]');
    const toastWasUp = !!document.getElementById("__lvRetryToast");
    // The full-size editor hangs off the page rather than off the modal, so
    // dismissing the modal never took it with it. It is the one thing here that
    // covers the whole screen, which makes it the worst thing to leave behind.
    const doneButton = () =>
      [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Done");
    const expand = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Expand");
    if (expand) expand.click();
    await new Promise((r) => setTimeout(r, 30));
    const editorWasOpen = doneButton();
    teardown();
    await new Promise((r) => setTimeout(r, 300));
    return {
      registered,
      duplicate,
      left: [...live.keys()],
      hintWasOpen,
      toastWasUp,
      editorWasOpen,
      toastGone: !document.getElementById("__lvRetryToast"),
      hintGone: !document.querySelector('[role="tooltip"]'),
      editorGone: !doneButton(),
    };
  });
  await page.close();
  // Settings and the on/off button. Retry with a note is not an Extras entry.
  check("both Extras entries register, and no Retry with a note",
    out.registered.length === 2 && out.registered.filter((id) => /note/.test(id)).length === 0, out.registered);
  check("none register twice", !out.duplicate);
  check("teardown removes every one", out.left.length === 0, out.left);
  check("a hint, a toast and the full-size editor were actually up first",
    out.hintWasOpen && out.toastWasUp && out.editorWasOpen, out);
  check("teardown removes the toast and any hint", out.toastGone && out.hintGone);
  check("and the full-size editor with them", out.editorGone, out);
  check("no console errors", errors.length === 0, errors);
}


// ---- the panel built again in place, which is what Update does ----
// Updating the extension tears the panel down and sets it up again with no
// reload, and the backend restarts under it. The panel comes back holding no
// chat, and the two things it can ask both mislead it at that moment: the
// backend answers "which chat is open" with the account's most recent chat,
// which on the home screen is the one you were in before the update, and a
// backend still starting up answers "nobody is in a chat" while you are plainly
// sitting in one.
console.log("\nrebuilt in place");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button>');
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    localStorage.removeItem("lv-auto-retry:url-slot:v1");
    const tick = (ms) => new Promise((r) => setTimeout(r, ms || 90));
    const res = {};
    let sent = [], listeners = [];
    // What the backend says when asked which chat is open. Set per case.
    let answerWith = null;
    const build = (url) => {
      try { window.__teardown && window.__teardown(); } catch (_) {}
      document.getElementById("modal").innerHTML = "";
      history.pushState({}, "", url);
      sent = []; listeners = [];
      window.__acts = {}; window.__handlers = {};
      window.__teardown = window.__setup({
        events: { on: (n, f) => { window.__handlers[n] = f; return () => {}; } },
        sendToBackend: (m) => {
          sent.push(m);
          if (m && m.type === "get_active_chat" && answerWith !== null) {
            const a = answerWith;
            setTimeout(() => listeners.slice().forEach((f) => {
              try {
                f({ type: "active_chat", requestId: m.requestId, chatId: a,
                    character: a ? "Wren" : null, resolved: true, hasCharacter: !!a });
              } catch (_) {}
            }), 0);
          }
        },
        onBackendMessage: (cb) => {
          listeners.push(cb);
          return () => { const i = listeners.indexOf(cb); if (i >= 0) listeners.splice(i, 1); };
        },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: (o) => { const a = { onClick: (cb) => { a.cb = cb; return () => {}; }, destroy: () => {} }; window.__acts[o.id] = a; return a; } },
      }, { toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 0 });
    };
    const openPanel = async () => {
      window.__acts["auto-retry-settings"].cb();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await tick();
    };
    const note = () => {
      const w = document.getElementById("modal").querySelector("[data-ar-chat-switch]");
      return w ? w.innerText.replace(/\s+/g, " ") : "";
    };
    const asks = () => sent.filter((m) => m.type === "get_active_chat").length;

    // A chat first, with its id in the address, which is the one moment the
    // panel can learn where in an address an id sits. That is kept in this
    // browser, which is what makes it there after the rebuild.
    answerWith = "oldchat00001";
    build("/chat/oldchat00001");
    window.__handlers.GENERATION_STARTED({ chatId: "oldchat00001", generationId: "g1" });
    window.__handlers.GENERATION_ENDED({ chatId: "oldchat00001", generationId: "g1", content: "ok reply here." });
    await tick(300);
    res.slotLearned = !!localStorage.getItem("lv-auto-retry:url-slot:v1");

    // Update pressed on the home screen. The backend names the chat from before.
    build("/");
    await openPanel();
    await tick(300);
    res.homeNote = note();
    res.homeAsks = asks();

    // Update pressed in a chat, with the backend not up yet.
    answerWith = null;
    build("/chat/oldchat00001");
    await openPanel();
    // The first answer, from something that could look, saying there is none.
    sent.filter((m) => m.type === "get_active_chat").forEach((m) => {
      listeners.slice().forEach((f) => {
        try { f({ type: "active_chat", requestId: m.requestId, chatId: null, character: null, resolved: true, hasCharacter: false }); } catch (_) {}
      });
    });
    await tick(200);
    res.coldNote = note();
    const asked = asks();
    await tick(3000);
    res.askedAgain = asks() > asked;
    // It comes up.
    sent.filter((m) => m.type === "get_active_chat").forEach((m) => {
      listeners.slice().forEach((f) => {
        try { f({ type: "active_chat", requestId: m.requestId, chatId: "oldchat00001", character: "Wren", resolved: true, hasCharacter: true }); } catch (_) {}
      });
    });
    await tick(200);
    res.warmNote = note();

    // And the same thing taking longer than the quick run of questions, which
    // is what the Update button does: it resets to the remote branch and
    // rebuilds, and a rebuild is not always over in six seconds.
    answerWith = null;
    build("/chat/oldchat00001");
    await openPanel();
    // Nothing answers at all, the way a backend that is not there yet does not
    // answer. Counted from after the quick run is over rather than from the
    // start, so the quick run's own questions cannot be mistaken for the slow
    // one still going.
    await tick(8000);
    const afterQuick = asks();
    await tick(12000);
    res.slowAsks = asks() - afterQuick;
    // It finishes rebuilding and answers.
    answerWith = "oldchat00001";
    await tick(6000);
    res.slowNote = note();
    return res;
  });
  await page.close();

  check("the address teaches where a chat id sits", out.slotLearned, out);
  check("rebuilt on the home screen, the last chat is not taken for this one",
    /No chat is open/.test(out.homeNote), out.homeNote);
  check("and the row does not offer to switch a chat off there",
    !/Turn off here/.test(out.homeNote) || /No chat is open/.test(out.homeNote), out.homeNote);
  check("a backend still starting up is believed for now",
    /No chat is open|Waiting to find out/.test(out.coldNote), out.coldNote);
  check("but it is asked again rather than taken as final", out.askedAgain, out);
  check("and the row lands in the chat once it answers",
    !/No chat is open|Waiting to find out/.test(out.warmNote), out.warmNote);
  check("a rebuild slower than the quick run is still being asked about",
    out.slowAsks >= 2, out);
  check("and the row lands in the chat when it finally answers",
    !/No chat is open|Waiting to find out/.test(out.slowNote), out.slowNote);
  check("no console errors", errors.length === 0, errors);
}


// ---- the count climbs while the reply is arriving ----
// A figure that is right at the end and right at the start still reads as a
// hang if it never moves in between. This watches it through the middle of one
// reply rather than at either end of it.
console.log("\nthe live count climbs as the reply arrives");
{
  const { out, errors } = await inPanel(
    browser,
    { settings: { liveLog: true, panelHome: "float" } },
    (page) =>
      page.evaluate(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const read = () => {
          const e = document.getElementById("__lvRetryStatus");
          return e ? e.textContent.trim() : "";
        };
        const count = () => {
          const m = /([\d,]+) characters/.exec(read());
          return m ? Number(m[1].replace(/,/g, "")) : null;
        };
        window.__handlers.GENERATION_STARTED({ chatId: "c1", generationId: "g1", messageId: "m1" });
        await wait(60);
        const seen = [];
        for (let i = 0; i < 8; i++) {
          window.__handlers.STREAM_TOKEN_RECEIVED({
            chatId: "c1", generationId: "g1", token: "0123456789", type: "content", seq: i,
          });
          // Longer than the quarter-second clock, so each reading is a repaint
          // that happened rather than one that might have.
          await wait(320);
          const n = count();
          if (n !== null) seen.push(n);
        }
        return { seen: seen, line: read() };
      }),
  );
  const seen = out.seen || [];
  check("the line counts what has arrived", seen.length >= 3, out);
  check("and the count climbs while it arrives",
    seen.length >= 3 && seen[seen.length - 1] > seen[0], out);
  check("without ever going backwards",
    seen.every((n, i) => i === 0 || n >= seen[i - 1]), out);
  check("landing on everything that came", /80 characters/.test(out.line || ""), out.line);
  check("no console errors", errors.length === 0, errors);
}


// ---- a section opens over several frames ----
// Part of the distance after two frames, and all of it once it has settled.
// The frame by frame check is "a section opened or shut by its heading".
console.log("\nsections open and shut over several frames");
{
  const measure = (shutFirst) =>
    inPanel(browser, {}, (page) =>
      page.evaluate(async (closeIt) => {
        const root = document.getElementById("modal");
        const shut = () => [...root.querySelectorAll('[aria-expanded="false"]')];
        const head = shut()[0];
        const below = shut()[1];
        if (!head || !below) return { err: "not enough sections" };
        // In sight, as someone pressing it sees it. A section with no room
        // to show below the edge opens at once, since none of it is seen.
        head.scrollIntoView({ block: "start" });
        await new Promise((r) => setTimeout(r, 50));
        const at = () => below.getBoundingClientRect().top;
        if (closeIt) {
          head.click();
          await new Promise((r) => setTimeout(r, 100));
        }
        const before = at();
        head.click();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const after = at();
        await new Promise((r) => setTimeout(r, 400));
        const rested = at();
        return {
          moved: Math.abs(Math.round(after - before)),
          settled: Math.abs(Math.round(rested - before)),
        };
      }, shutFirst),
    );

  const { out: open, errors: openErrors } = await measure(false);
  check("opening one moves the rows below over several frames", open.settled > 200 && open.moved < open.settled, open);
  check("opening one: no console errors", openErrors.length === 0, openErrors);

  const { out: close, errors: closeErrors } = await measure(true);
  // With the section scrolled to the top, the page cannot stay scrolled past
  // its new, shorter end, so less movement is seen than the section's height.
  check("shutting one moves them back over several frames", close.settled > 100 && close.moved < close.settled, close);
  check("shutting one: no console errors", closeErrors.length === 0, closeErrors);
}

// Every section has a heading that opens and closes it. The three that start
// open close the same way the others open, with a tap on a phone or a click
// on a laptop, and come back with another.
console.log("\nevery section opens and closes with its heading");
for (const [label, viewport, touch, zoom] of [
  ["phone", { width: 390, height: 900 }, true, 1],
  ["laptop", { width: 1280, height: 900 }, false, 1],
  ["laptop, UI Scale 1.25", { width: 1280, height: 900 }, false, 1.25],
  ["laptop, UI Scale 0.85", { width: 1280, height: 900 }, false, 0.85],
]) {
  const CARETS = /[▸▾▶▼]/g;
  const { out, errors } = await inPanel(browser, { viewport, touch, css: zoom === 1 ? "" : "body{zoom:" + zoom + "}" }, async (page) => {
    const heads = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("#modal [data-ar-sec] > [data-ar-sechead]")].map((h) => {
          const b = h.nextElementSibling;
          return {
            title: (h.textContent || "").replace(/[▸▾▶▼]/g, "").trim(),
            open: h.getAttribute("aria-expanded"),
            tall: Math.round(h.getBoundingClientRect().height),
            body: b ? getComputedStyle(b).display : "none",
          };
        }),
      );
    const first = await heads();
    const press = async (title) => {
      for (const h of await page.$$("#modal [data-ar-sec] > [data-ar-sechead]")) {
        const t = ((await h.textContent()) || "").replace(CARETS, "").trim();
        if (t !== title) continue;
        await h.scrollIntoViewIfNeeded();
        if (touch) await h.tap();
        else await h.click();
      }
      await page.waitForTimeout(500);
    };
    const shut = [];
    const back = [];
    for (const title of ["Basics", "How it retries", "When to count a reply as bad"]) {
      await press(title);
      shut.push((await heads()).find((h) => h.title === title));
      await press(title);
      back.push((await heads()).find((h) => h.title === title));
    }
    return { first, shut, back };
  });
  const say = label + ": ";
  const MAIN = ["Basics", "How it retries", "When to count a reply as bad"];
  check(say + "all seven sections have a heading that opens and closes them", out.first.length === 7, out.first.map((h) => h.title));
  check(say + "the three main ones start open", MAIN.every((t) => (out.first.find((h) => h.title === t) || {}).open === "true"), out.first);
  check(say + "the other four start closed", out.first.filter((h) => h.open === "false").length === 4, out.first);
  check(say + "pressing the heading closes each one", out.shut.every((h) => h && h.open === "false" && h.body === "none"), out.shut);
  check(say + "and pressing it again opens it", out.back.every((h) => h && h.open === "true" && h.body !== "none"), out.back);
  if (touch) check(say + "each heading is at least 32 pixels high", out.first.every((h) => h.tall >= 32), out.first.map((h) => h.tall));
  check(say + "no console errors", errors.length === 0, errors);
}

console.log("\nno scroll bar at the side of the settings");
{
  // The settings scroll with no bar at the side, which took up room. Boxes
  // inside them, such as the log, keep theirs.
  const { out, errors } = await inPanel(browser, { viewport: { width: 390, height: 860 }, touch: true }, async (page) =>
    page.evaluate(() => {
      const sc = document.querySelector("#modal [data-ar-scroller]");
      if (!sc) return { outer: "missing", inner: "", scrolls: "" };
      const box = document.createElement("textarea");
      sc.appendChild(box);
      return { outer: sc ? getComputedStyle(sc).scrollbarWidth : "missing", inner: getComputedStyle(box).scrollbarWidth, scrolls: sc ? getComputedStyle(sc).overflowY : "" };
    }),
  );
  check("the settings have no scroll bar at the side", out.outer === "none" && out.scrolls === "auto", out);
  check("a box inside them keeps its scroll bar", out.inner !== "none", out);
  check("no console errors", errors.length === 0, errors);
}

console.log("\nthe settings pop-up fades in");
for (const still of [false, true]) {
  // Laid out as Lumiverse lays its pop-up out: a shade over the page, a
  // frame, a body, and the extension's root. Lumiverse gives it no motion,
  // so the panel fades the shade and frame in, with a 4 pixel slide.
  const { out, errors } = await inPanel(
    browser,
    {
      viewport: { width: 390, height: 860 },
      touch: true,
      settings: still ? { reduceMotion: true } : null,
      body: '<div id=shade style="position:fixed;inset:0;z-index:10003;display:flex;align-items:center;justify-content:center"><div id=frame><div><div id=modal></div></div></div></div>',
    },
    async (page) =>
      page.evaluate(() => {
        const keys = (id) =>
          document
            .getElementById(id)
            .getAnimations()
            .map((a) => JSON.stringify(a.effect.getKeyframes().map((k) => [k.opacity, k.transform])));
        return { shade: keys("shade"), frame: keys("frame") };
      }),
  );
  if (!still) {
    check("the shade fades in", out.shade.some((k) => k.startsWith('[["0"')), out);
    check("the frame fades in and slides 4 pixels", out.frame.some((k) => k.includes("translateY(4px)")), out);
  } else {
    check("with reduce motion on, nothing moves", !out.shade.length && !out.frame.length, out);
  }
  check("no console errors", errors.length === 0, errors);
}

console.log("\na section stays in sight until it has closed");
for (const [label, viewport, touch] of [["phone", { width: 390, height: 900 }, true], ["laptop", { width: 1280, height: 900 }, false]]) {
  // The words fade over the same time as the space closes. A fade that ends
  // first leaves a tall section as an empty gap still closing, which reads
  // as the section being cut off partway. Read on each frame of the close:
  // once the space is down to under a third, the words must still show.
  const { out, errors } = await inPanel(browser, { viewport, touch }, async (page) =>
    page.evaluate(async () => {
      const head = [...document.querySelectorAll("#modal [data-ar-sec] > [data-ar-sechead]")].find((h) => /Basics/.test(h.textContent || ""));
      const body = head.nextElementSibling;
      const start = body.getBoundingClientRect().height;
      const frames = [];
      head.click();
      const t0 = performance.now();
      while (performance.now() - t0 < 400) {
        await new Promise((r) => requestAnimationFrame(r));
        frames.push({ h: body.getBoundingClientRect().height / start, o: parseFloat(getComputedStyle(body).opacity) });
      }
      return { start, frames };
    }),
  );
  const low = out.frames.find((f) => f.h > 0 && f.h < 1 / 3);
  check(label + ": the section was tall enough to see it", out.start > 200, String(out.start));
  check(label + ": with under a third of its space left, its words still show", !!low && low.o >= 0.1, out.frames.map((f) => [f.h.toFixed(2), f.o.toFixed(2)]));
  check(label + ": no console errors", errors.length === 0, errors);
}

console.log("\na note set that comes with it cannot be typed into");
{
  // The same rule Auto Refine keeps for its built-in prompts. A set that comes
  // with the extension cannot be written over, so editing its notes would be
  // typing into something the panel is about to refuse to save.
  //
  // A fresh install is not in this state: the picker starts on nothing, so
  // somebody who has never opened the list can type into every note.
  const openNotes = (page) =>
    page.evaluate(async () => {
      for (const b of [...document.querySelectorAll("#modal [aria-expanded]")]) {
        const t = (b.textContent || "").trim();
        if (/Refusal tuning/.test(t) && b.getAttribute("aria-expanded") === "false") b.click();
      }
      await new Promise((r) => setTimeout(r, 150));
      return !!document.querySelector("#modal select");
    });
  const look = (page) =>
    page.evaluate(() => {
      // By its label, not "the first textarea in the panel": the refusal section
      // holds several and the first is not a note.
      const ta = document.querySelector('#modal textarea[aria-label^="Note "]');
      const line = document.querySelector("#modal [data-lvr-noteslocked]");
      const row = document.querySelector('#modal [data-ar-row="refusalNotes"]');
      return {
        readOnly: ta ? !!ta.readOnly : null,
        said: !!(line && !line.hidden),
        text: line ? line.textContent : "",
        // The try and the role: boxes on your own notes, plain text on a set
        // that comes with it.
        boxes: row.querySelectorAll('input[aria-label$="starts on try"], select[aria-label$="comes from"]').length,
        plain: [...row.querySelectorAll("[data-ar-note-from], [data-ar-note-role]")].map((n) => n.textContent.trim()),
        panel: document.getElementById("modal").textContent,
        sideways: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    });

  for (const viewport of [{ width: 390, height: 780 }, { width: 1280, height: 800 }]) {
    const where = viewport.width < 600 ? "phone: " : "laptop: ";
    const { out, errors } = await inPanel(
      browser,
      { viewport, touch: viewport.width < 600, settings: { refusalNote: true } },
      async (page) => {
        const opened = await openNotes(page);
        const fresh = await look(page);
        const picked = await page.evaluate(async () => {
          const sel = [...document.querySelectorAll("#modal select")].find((s) =>
            [...s.options].some((o) => /A nudge/.test(o.textContent)),
          );
          if (!sel) return false;
          sel.value = [...sel.options].find((o) => /A nudge/.test(o.textContent)).value;
          sel.dispatchEvent(new Event("change", { bubbles: true }));
          await new Promise((r) => setTimeout(r, 300));
          return true;
        });
        return { opened, fresh, picked, held: await look(page) };
      },
    );
    check(where + "the section holding the note sets opened", out.opened, JSON.stringify(out.opened));
    check(where + "a fresh install can type into its notes", out.fresh.readOnly === false, JSON.stringify(out.fresh));
    check(where + "and is told nothing about a locked set", !out.fresh.said, JSON.stringify(out.fresh));
    check(where + "one of the sets was picked", out.picked, JSON.stringify(out.picked));
    check(where + "the notes stop taking typing", out.held.readOnly === true, JSON.stringify(out.held));
    check(where + "a line says why", out.held.said, JSON.stringify(out.held));
    check(where + "and says Save as new is the way round it", /Save as new/.test(out.held.text || ""), String(out.held.text).slice(0, 200));
    check(where + "your own notes have the try box and the role picker", out.fresh.boxes === 2 && out.fresh.plain.length === 0, JSON.stringify(out.fresh));
    check(where + "a set that comes with it shows the try and the role as text", out.held.boxes === 0 && out.held.plain.length === 2 && /^from try \d+$/.test(out.held.plain[0]) && /^(System|User|Assistant)$/.test(out.held.plain[1]), JSON.stringify(out.held));
    check(where + "nothing runs off the side", !out.fresh.sideways && !out.held.sideways, JSON.stringify(out.held));
    // The description says to save a copy before changing a set, since the
    // set itself cannot be typed in.
    check(where + "the description says to save a copy before changing a set", /They cannot be changed\. To change one, put a name in the box below and press Save as new/.test(out.fresh.panel) && !/then edit the boxes/.test(out.fresh.panel), "");
    check(where + "no console errors", errors.length === 0, errors);
  }
}

console.log("\na note in a built-in note set does not light up when tapped");
{
  // A note in a set that comes with the extension cannot be typed into, so a
  // tapped one takes no glow and no hover mark. A note of your own still
  // does. Read from what is drawn, at a phone width and a laptop width.
  // Pixels that visibly differ. Two shots of an unchanged box are not always
  // the same bytes, and a text cursor is a few pixels, while a glow around
  // the border changes hundreds.
  const changed = (a, b) => {
    const x = decodePixels(a), y = decodePixels(b);
    if (!x || !y || x.length !== y.length) return Infinity;
    let n = 0;
    for (let k = 0; k < x.length; k++)
      if (Math.abs(x[k].r - y[k].r) + Math.abs(x[k].g - y[k].g) + Math.abs(x[k].b - y[k].b) > 24) n++;
    return n;
  };
  // Where the two shots differ, for the report when the check fails: how
  // many pixels, the box around them, and the first one's color in each.
  const whereChanged = (a, b) => {
    const x = decodePixels(a), y = decodePixels(b);
    if (!x || !y || x.length !== y.length) return "the shots are not the same size";
    const w = a.readUInt32BE(16);
    let n = 0, x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1, first = null;
    for (let k = 0; k < x.length; k++) {
      if (Math.abs(x[k].r - y[k].r) + Math.abs(x[k].g - y[k].g) + Math.abs(x[k].b - y[k].b) <= 24) continue;
      n++;
      const px = k % w, py = Math.floor(k / w);
      x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py);
      if (!first) first = { at: [px, py], from: x[k], to: y[k] };
    }
    return { n, box: n ? [x0, y0, x1, y1] : null, of: [w, x.length / w], first };
  };
  const same = (a, b) => changed(a, b) <= 30;
  for (const [label, viewport, touch] of [["phone", { width: 390, height: 900 }, true], ["laptop", { width: 1280, height: 900 }, false]]) {
    for (const builtIn of [true, false]) {
      const say = label + ", " + (builtIn ? "a built-in set" : "your own notes") + ": ";
      const { out, errors } = await inPanel(browser, { viewport, touch, settings: { refusalNote: true } }, async (page) => {
        await page.evaluate(async () => {
          // The section header, which holds a caret before its name.
          for (const b of [...document.querySelectorAll("#modal [aria-expanded]")]) {
            const t = (b.textContent || "").trim();
            if (/Refusal tuning/.test(t) && b.getAttribute("aria-expanded") === "false") b.click();
          }
          await new Promise((r) => setTimeout(r, 700));
        });
        if (builtIn)
          await page.evaluate(async () => {
            const sel = [...document.querySelectorAll("#modal select")].find((s) => [...s.options].some((o) => /A nudge/.test(o.textContent)));
            sel.value = [...sel.options].find((o) => /A nudge/.test(o.textContent)).value;
            sel.dispatchEvent(new Event("change", { bubbles: true }));
            await new Promise((r) => setTimeout(r, 300));
          });
        const area = await page.evaluate(() => {
          const ta = [...document.querySelectorAll('#modal textarea[aria-label^="Note "]')].find((n) => n.getClientRects().length && !n.closest("[hidden]"));
          ta.setAttribute("data-probe", "1");
          // The letters are hidden for the shots. Chrome can draw them with
          // colored subpixel edges before a tap and plain gray ones after it,
          // which changes thousands of pixels and is not a glow. The box, its
          // border and any ring around it are what this compares.
          ta.style.setProperty("color", "transparent", "important");
          ta.scrollIntoView({ block: "center" });
          const r = ta.getBoundingClientRect();
          return { x: Math.max(0, r.left - 12), y: Math.max(0, r.top - 12), width: r.width + 24, height: Math.min(r.height + 24, 300) };
        });
        await page.mouse.move(2, 2);
        await page.waitForTimeout(300);
        const before = await page.screenshot({ clip: area });
        if (touch) await page.tap('#modal [data-probe]');
        else await page.click('#modal [data-probe]');
        await page.waitForTimeout(300);
        const hovered = await page.screenshot({ clip: area });
        await page.mouse.move(2, 2);
        await page.waitForTimeout(300);
        const after = await page.screenshot({ clip: area });
        const state = await page.evaluate(() => {
          const ta = document.querySelector("#modal [data-probe]");
          return { focused: document.activeElement === ta, readOnly: ta.readOnly };
        });
        const still = same(before, after), stillHovered = same(before, hovered);
        // Chromium draws no cursor in a read-only box, so a screenshot here
        // cannot show one. Safari on a phone does draw it. So this reads the
        // color the cursor is drawn in, with the box's own text color back.
        const noCaret = await page.evaluate(() => {
          const ta = document.querySelector("#modal [data-probe]");
          ta.style.removeProperty("color");
          const c = getComputedStyle(ta).caretColor;
          return c === "transparent" || /^rgba\(\d+, \d+, \d+, 0\)$/.test(c) ? true : c;
        });
        return { state, still, stillHovered, noCaret, changed: still ? null : whereChanged(before, after) };
      });
      if (builtIn) {
        check(say + "the note is read-only and was focused", out.state.focused && out.state.readOnly, out.state);
        check(say + "and it shows no typing cursor", out.noCaret === true, out);
        check(say + "it is drawn the same as before, with no glow", out.still, out);
        check(say + "and no mark while the pointer is on it", out.stillHovered, out);
      } else {
        check(say + "a tapped note lights up, since it can be typed in", out.state.focused && !out.state.readOnly && !out.still, out);
      }
      check(say + "no console errors", errors.length === 0, errors);
    }
  }
}

console.log("\na note set that comes with it cannot be added to or taken from");
{
  // Picked by name: this set has three notes, so a minus button left enabled
  // by the one-note floor cannot pass for the lock.
  const { out, errors } = await inPanel(
    browser,
    { settings: { refusalNote: true } },
    async (page) =>
      page.evaluate(async () => {
        for (const b of [...document.querySelectorAll("#modal [aria-expanded]")]) {
          const t = (b.textContent || "").trim();
          if (/Refusal tuning/.test(t) && b.getAttribute("aria-expanded") === "false") b.click();
        }
        await new Promise((r) => setTimeout(r, 150));
        const sel = [...document.querySelectorAll("#modal select")].find((s) =>
          [...s.options].some((o) => /Firmer with every try/.test(o.textContent)),
        );
        if (!sel) return { picked: false };
        sel.value = [...sel.options].find((o) => /Firmer with every try/.test(o.textContent)).value;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        await new Promise((r) => setTimeout(r, 300));
        const add = [...document.querySelectorAll("#modal button")].find(
          (b) => b.getAttribute("aria-label") === "Add another note",
        );
        const drops = [...document.querySelectorAll("#modal [data-ar-note-drop]")];
        const looks = (b) => ({ disabled: b.disabled, opacity: getComputedStyle(b).opacity });
        return { picked: true, add: add ? looks(add) : null, drops: drops.map(looks) };
      }),
  );
  check("the three-note set was picked", out.picked, JSON.stringify(out));
  check("its plus is switched off and grayed", !!out.add && out.add.disabled && Number(out.add.opacity) < 1, JSON.stringify(out.add));
  check("it shows all three notes", (out.drops || []).length === 3, JSON.stringify(out.drops));
  check(
    "every minus is switched off and grayed",
    (out.drops || []).length > 0 && out.drops.every((d) => d.disabled && Number(d.opacity) < 1),
    JSON.stringify(out.drops),
  );
  check("no console errors", errors.length === 0, errors);
}

console.log("\nwhen the notes stop matching the set named in the picker");
{
  // Loading a set puts its name in the picker and nothing cleared it, so
  // changing a note afterwards left the picker naming a set the panel no longer
  // held.
  //
  // A set that comes with the extension cannot be typed in, but the notes
  // can still change while its name is in the picker, such as by an import.
  // The check changes one by script to stand for that. The panel has to say
  // the notes no longer match the set it names.
  const openNotes = (page) =>
    page.evaluate(async () => {
      for (const b of [...document.querySelectorAll("#modal [aria-expanded]")]) {
        const t = (b.textContent || "").trim();
        if (/Refusal tuning/.test(t) && b.getAttribute("aria-expanded") === "false") b.click();
      }
      await new Promise((r) => setTimeout(r, 150));
      return !!document.querySelector("#modal select");
    });
  const drift = (page) =>
    page.evaluate(() => {
      const n = document.querySelector("#modal [data-lvr-presetdrift]");
      return n && !n.hidden ? n.textContent.trim() : null;
    });

  const { out, errors } = await inPanel(
    browser,
    { settings: { refusalNote: true } },
    async (page) => {
      const opened = await openNotes(page);
      // Load one of the sets that come with it.
      const loaded = await page.evaluate(async () => {
        const sel = [...document.querySelectorAll("#modal select")].find((s) =>
          [...s.options].some((o) => /A nudge/.test(o.textContent)),
        );
        if (!sel) return { noPicker: true };
        const opt = [...sel.options].find((o) => /A nudge/.test(o.textContent));
        sel.value = opt.value;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        await new Promise((r) => setTimeout(r, 250));
        return { name: opt.textContent.trim() };
      });
      const afterLoading = await drift(page);
      // Change a note by hand, the way somebody tweaking a set would.
      const edited = await page.evaluate(async () => {
        const boxes = [...document.querySelectorAll("#modal textarea")];
        const box = boxes.find((b) => /OOC/.test(b.value));
        if (!box) return false;
        box.focus();
        box.value = box.value.replace("]", " And one line of my own.]");
        box.dispatchEvent(new Event("input", { bubbles: true }));
        box.dispatchEvent(new Event("change", { bubbles: true }));
        box.blur();
        box.dispatchEvent(new Event("blur", { bubbles: true }));
        await new Promise((r) => setTimeout(r, 400));
        const n = document.querySelector("#modal [data-lvr-presetdrift]");
        const said = n && !n.hidden ? n.textContent.trim() : null;
        // Saving them as a set of your own makes the line go. It goes at
        // once, with no fold, the same as the status line beside it changes:
        // on the very next frame it is already gone.
        const name = [...document.querySelectorAll("#modal input[type=text]")].find((i) => i.placeholder === "A name for this preset");
        const save = [...document.querySelectorAll("#modal button")].find((b) => b.textContent.trim() === "Save as new");
        if (!said || !name || !save) return { said, still: false };
        name.value = "Mine, with one line more";
        name.dispatchEvent(new Event("input", { bubbles: true }));
        save.click();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return { said, still: n.hidden && !n.style.transition && n.getAnimations().length === 0 };
      });
      return { opened, loaded, afterLoading, edited: !!edited, still: !!(edited && edited.still), afterEditing: edited ? edited.said : null };
    },
  );
  check("the section holding the note sets opened", out.opened, JSON.stringify(out.opened));
  check("one of the sets loaded", !!out.loaded && !out.loaded.noPicker, JSON.stringify(out.loaded));
  // The half that is easy to get wrong: a set that has only just loaded matches
  // itself, and saying otherwise would put the line up for everybody the moment
  // they picked anything.
  check("a freshly loaded set says nothing", out.afterLoading === null, String(out.afterLoading));
  check("there was a note to edit", out.edited, JSON.stringify(out.edited));
  check("editing one says the notes have changed", !!out.afterEditing, String(out.afterEditing));
  check("saving them as a set of your own takes the line away at once, with no fold", out.still, JSON.stringify(out));
  check(
    "and names Save as new, since a set that comes with it cannot be written over",
    /Save as new/.test(out.afterEditing || ""),
    String(out.afterEditing),
  );
  check("no console errors", errors.length === 0, errors);
}

console.log("\nsaying the note sets have changed");
{
  const KEY = "lv-auto-retry:built-in-seen:v1";
  const line = (page) =>
    page.evaluate(() => {
      const n = document.querySelector('#modal [data-lvr-builtinmoved="1"]');
      return n ? n.textContent.trim() : null;
    });
  // The bar lives in a section that starts shut, so it has to be opened before
  // anything in it can be read. Asserted rather than assumed: a closed section
  // and a missing line look identical from here.
  const openNotes = (page) =>
    page.evaluate(async () => {
      const heads = [...document.querySelectorAll("#modal [aria-expanded]")];
      for (const b of heads) {
        const t = (b.textContent || "").trim();
        if (/Refusal tuning/.test(t) && b.getAttribute("aria-expanded") === "false") b.click();
      }
      await new Promise((r) => setTimeout(r, 120));
      return !!document.querySelector('#modal [data-lvr-presetbar="notes"], #modal select');
    });

  // Somebody with notes on who took a set back when they were different.
  {
    const { out, errors } = await inPanel(
      browser,
      { settings: { refusalNote: true }, seed: { [KEY]: "notthemark" } },
      async (page) => {
        const opened = await openNotes(page);
        const said = await line(page);
        const after = await page.evaluate(async () => {
          const b = document.querySelector('#modal [data-lvr-builtinmoved="dismiss"]');
          if (!b) return { noButton: true };
          b.click();
          // The line leaves over a few frames.
          await new Promise((r) => setTimeout(r, 450));
          return {
            gone: !document.querySelector('#modal [data-lvr-builtinmoved="1"]'),
            stamped: localStorage.getItem("lv-auto-retry:built-in-seen:v1"),
          };
        });
        return { opened, said, after };
      },
    );
    check("the section holding the note sets opened", out.opened, JSON.stringify(out.opened));
    check("somebody who took a set before is told", !!out.said, String(out.said));
    check("and told their own notes are untouched", /Your own notes are untouched/.test(out.said || ""), String(out.said));
    check("saying got it takes the line away", out.after && out.after.gone, JSON.stringify(out.after));
    check(
      "and writes the mark down, so it stays away",
      out.after && out.after.stamped && out.after.stamped !== "notthemark",
      JSON.stringify(out.after),
    );
    check("no console errors", errors.length === 0, errors.join(" | "));
  }

  // Notes off. The sets do nothing for them, so neither does a line about the
  // sets changing.
  {
    const { out } = await inPanel(
      browser,
      { settings: { refusalNote: false }, seed: { [KEY]: "notthemark" } },
      async (page) => {
        await openNotes(page);
        return { said: await line(page) };
      },
    );
    check("with notes off nobody is told", out.said === null, String(out.said));
  }

  // Nothing stored is a browser that has never taken one.
  {
    const { out } = await inPanel(browser, { settings: { refusalNote: true } }, async (page) => {
      await openNotes(page);
      return {
        said: await line(page),
        stamped: await page.evaluate(() => localStorage.getItem("lv-auto-retry:built-in-seen:v1")),
      };
    });
    check("a browser that has never taken one is told nothing", out.said === null, String(out.said));
    check("and is stamped, so the next change is the first thing it says", !!out.stamped, String(out.stamped));
  }
}

// ---- a provider error written into the reply ----
// Some providers write their error as the reply instead of reporting one. A
// phrase from your own hard failures has to stop that reply being retried, or
// the error is paid for again on every attempt.
console.log("\na provider error written into the reply");
{
  const errLines = [];
  const once = async (content, phrases) => {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errLines.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const clicks = await page.evaluate(async ([content, phrases]) => {
      const handlers = {};
      let clicks = 0;
      document.querySelector("[data-testid=regenerate]").addEventListener("click", () => clicks++);
      window.__setup(
        {
          events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          sendToBackend: () => {},
          onBackendMessage: () => () => {},
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
        },
        { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 2, toast: false,
          stuckTimeoutMs: 0, idleTimeoutMs: 0, pauseWhenFailing: false, retryOnShort: true, minChars: 400,
          ignoreHardErrors: true, hardErrorPhrases: phrases },
      );
      handlers.GENERATION_STARTED({ chatId: "c1", generationId: "g" });
      handlers.GENERATION_ENDED({ chatId: "c1", generationId: "g", content });
      await new Promise((r) => setTimeout(r, 150));
      return clicks;
    }, [content, phrases]);
    await page.close();
    return clicks;
  };
  const said = "The gateway could not finish this request (free_tier_cap). Free accounts can use 5000 a day.";
  const without = await once(said, "");
  const withIt = await once(said, "free_tier_cap");
  check("without the phrase, the short error reply is retried", without === 1, without);
  check("with the phrase in your hard failures, it is not", withIt === 0, withIt);
  check("no console errors", errLines.length === 0, errLines);
}

console.log("\na set that comes with it stays picked after Save");
// Opening the panel again after Save has to come back on the set that was
// saved, with its notes still locked, rather than naming nothing and leaving
// the set's own notes open to editing as if they were yours.
{
  const { out, errors } = await inPanel(browser, { settings: { retryOnRefusal: true, refusalNote: true } }, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const open = async () => { for (let k = 0; k < 2; k++) { for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click(); await new Promise((r) => setTimeout(r, 260)); } await frame(); };
      const bar = () => document.querySelector('[data-ar-presets="notes"]');
      const state = () => ({ pick: bar().querySelector("select").value, locked: [...document.querySelectorAll('[data-ar-row="refusalNotes"] textarea')].every((x) => x.disabled || x.readOnly) });
      const reopen = async () => {
        document.getElementById("modal").innerHTML = "";
        window.__acts["auto-retry-settings"].cb();
        await new Promise((r) => setTimeout(r, 300));
        await open();
      };
      await open();
      const sel = bar().querySelector("select");
      sel.value = "A nudge"; sel.dispatchEvent(new Event("change", { bubbles: true })); await frame();
      [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Save").click();
      await new Promise((r) => setTimeout(r, 300));
      await reopen();
      return state();
    }));
  check("after Save and opening again, the set is still picked", out.pick === "A nudge", out);
  check("and its notes are still locked", out.locked === true, out);
  check("no console errors", errors.length === 0, errors);
}
// The same, with presets of your own on the account. Opening the panel asks
// the account for them, and their arrival rebuilds the preset lists. That
// rebuild has to keep the set that was picked.
{
  const { out, errors } = await inPanel(browser, { settings: { retryOnRefusal: true, refusalNote: true } }, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const open = async () => { for (let k = 0; k < 2; k++) { for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click(); await new Promise((r) => setTimeout(r, 260)); } await frame(); };
      const bar = () => document.querySelector('[data-ar-presets="notes"]');
      const state = () => ({ pick: bar().querySelector("select").value, locked: [...document.querySelectorAll('[data-ar-row="refusalNotes"] textarea')].every((x) => x.disabled || x.readOnly) });
      const account = { notes: [{ name: "Lighthouse keeper's note", values: { refusalNotes: [{ text: "Carry on with the storm scene.", role: "system", from: 2 }] } }] };
      const answerPresets = async () => {
        const asks = window.__sent.filter((m) => m.type === "load_presets");
        const last = asks[asks.length - 1];
        if (last) window.__fromBackend({ type: "loaded_presets", requestId: last.requestId, presets: account });
        await new Promise((r) => setTimeout(r, 200));
        await frame();
      };
      await open();
      const sel = bar().querySelector("select");
      sel.value = "A nudge"; sel.dispatchEvent(new Event("change", { bubbles: true })); await frame();
      [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Save").click();
      await new Promise((r) => setTimeout(r, 300));
      document.getElementById("modal").innerHTML = "";
      window.__acts["auto-retry-settings"].cb();
      await new Promise((r) => setTimeout(r, 300));
      await open();
      await answerPresets();
      const mine = [...bar().querySelectorAll("option")].some((o) => o.value === "Lighthouse keeper's note");
      return { ...state(), mine };
    }));
  check("with your own presets arriving from the account, they are listed", out.mine === true, out);
  check("and the set that comes with it is still picked", out.pick === "A nudge", out);
  check("and its notes are still locked", out.locked === true, out);
  check("no console errors", errors.length === 0, errors);
}

console.log("\nclosing without Save puts the note set back");
// Picking a set fills in the notes, the same as any other change in the
// panel. Closing without Save brings back the set that was saved, in the
// boxes and in the picker. Save keeps the new one.
for (const viewport of [{ width: 390, height: 780 }, { width: 1280, height: 800 }]) {
  const where = viewport.width < 600 ? "phone" : "laptop";
  const { out, errors } = await inPanel(browser, { viewport, touch: viewport.width < 600, settings: { retryOnRefusal: true, refusalNote: true } }, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const open = async () => { for (let k = 0; k < 2; k++) { for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click(); await wait(260); } await frame(); };
      const bar = () => document.querySelector('[data-ar-presets="notes"]');
      const notes = () => [...document.querySelectorAll('[data-ar-row="refusalNotes"] textarea')].map((x) => x.value).join("|");
      const state = () => ({ pick: bar().querySelector("select").value, notes: notes() });
      const pick = async (name) => {
        const sel = bar().querySelector("select");
        sel.value = name;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        await frame();
      };
      const save = async () => {
        [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Save").click();
        await wait(300);
      };
      const closeAndOpen = async () => {
        if (window.__dismiss) window.__dismiss();
        document.getElementById("modal").innerHTML = "";
        window.__acts["auto-retry-settings"].cb();
        await wait(300);
        await open();
      };
      await open();
      const sets = [...bar().querySelectorAll("optgroup")[0].querySelectorAll("option")].map((o) => o.value);
      const first = sets[0];
      const second = sets[1];
      await pick(first);
      await save();
      await closeAndOpen();
      const saved = state();
      await pick(second);
      const picked = state();
      const said = bar().textContent;
      await closeAndOpen();
      const afterClose = state();
      await pick(second);
      await save();
      await closeAndOpen();
      const afterSave = state();
      return { first, second, saved, picked, said, afterClose, afterSave, hasDismiss: !!window.__dismiss };
    }));
  check(where + ": the panel's close handler is reached", out.hasDismiss === true, out);
  check(where + ": two different sets to pick", !!out.first && !!out.second && out.first !== out.second, out);
  check(where + ": picking a set fills in its notes", out.picked.pick === out.second && out.picked.notes !== out.saved.notes, out);
  check(where + ": the line under the picker says to press Save", out.said.includes("Press Save to keep it"), out.said);
  check(where + ": closing without Save names the saved set again", out.afterClose.pick === out.first, out.afterClose);
  check(where + ": and its notes come back", out.afterClose.notes === out.saved.notes, out);
  check(where + ": after Save, the new set stays", out.afterSave.pick === out.second && out.afterSave.notes === out.picked.notes, out.afterSave);
  check(where + ": no console errors", errors.length === 0, errors);
}

console.log("\nSave after changing the notes saves them");
// A change to the notes, typed or from a picked set, is waiting on Save. Save
// has to save it, not say that nothing changed.
for (const viewport of [{ width: 390, height: 780 }, { width: 1280, height: 800 }]) {
  const where = viewport.width < 600 ? "phone" : "laptop";
  const { out, errors } = await inPanel(browser, { viewport, touch: viewport.width < 600, settings: { retryOnRefusal: true, refusalNote: true } }, async (page) =>
    page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const open = async () => { for (let k = 0; k < 2; k++) { for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click(); await wait(260); } await frame(); };
      const modal = () => document.getElementById("modal");
      const saveSays = async () => {
        [...modal().querySelectorAll("button")].find((x) => x.textContent.trim() === "Save").click();
        await wait(100);
        const text = modal().textContent;
        return text.includes("already saved") ? "nothing changed" : text.includes("Saved. Takes effect") ? "saved" : "neither";
      };
      await open();
      const ta = document.querySelector('[data-ar-row="refusalNotes"] textarea');
      ta.value = "Pick the duel back up at the harbor wall.";
      ta.dispatchEvent(new Event("input", { bubbles: true }));
      const typed = await saveSays();
      await wait(2800);
      const sel = document.querySelector('[data-ar-presets="notes"] select');
      sel.value = sel.querySelectorAll("optgroup")[0].querySelectorAll("option")[0].value;
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      await frame();
      const picked = await saveSays();
      await wait(2800);
      const again = await saveSays();
      return { typed, picked, again };
    }));
  check(where + ": Save after typing in a note saves it", out.typed === "saved", out);
  check(where + ": Save after picking a set saves it", out.picked === "saved", out);
  check(where + ": Save a second time says nothing changed", out.again === "nothing changed", out);
  check(where + ": no console errors", errors.length === 0, errors);
}

console.log("\nthe import and export lists fold away");
// Each list of ticks under Import / export sits under a heading that folds it
// shut, so ten ticks are not all on screen at once. Shut to begin with, and a
// tap on the heading opens it.
for (const viewport of [{ width: 390, height: 780 }, { width: 1280, height: 800 }]) {
  const where = viewport.width < 600 ? "phone" : "laptop";
  const { out, errors } = await inPanel(browser, { viewport, touch: viewport.width < 600 }, async (page) => {
    const tap = async (sel) => {
      if (viewport.width < 600) await page.tap(sel);
      else await page.click(sel);
      await page.waitForTimeout(500);
    };
    await page.evaluate(() => {
      const head = [...document.querySelectorAll("#modal [data-ar-sechead]")].find((h) => /Import \/ export/.test(h.textContent || ""));
      head.setAttribute("data-probe", "section");
      head.scrollIntoView({ block: "center" });
    });
    await tap('[data-probe="section"]');
    const read = () =>
      page.evaluate(() => {
        const heads = [...document.querySelectorAll("#modal [data-ar-sechead]")].filter((h) => /^.?\s*What (goes in the file|to take from a file)$/.test((h.textContent || "").trim()));
        heads.forEach((h, k) => h.setAttribute("data-probe", "list" + k));
        const shown = (kind) => {
          const list = document.querySelector('[data-ar-parts="' + kind + '"]');
          return !!list && list.getBoundingClientRect().height > 0;
        };
        return {
          heads: heads.map((h) => ({ text: h.textContent.trim(), exp: h.getAttribute("aria-expanded"), tall: Math.round(h.getBoundingClientRect().height) })),
          exportShown: shown("export"),
          importShown: shown("import"),
          sideways: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
    const start = await read();
    // No headings to tap is a failure of the first two checks, not a crash.
    if (start.heads.length < 2) return { start, openedFirst: start, openedBoth: start, shutFirst: { ...start, exportShown: true } };
    await page.evaluate(() => document.querySelector('[data-probe="list0"]').scrollIntoView({ block: "center" }));
    await tap('[data-probe="list0"]');
    const openedFirst = await read();
    await page.evaluate(() => document.querySelector('[data-probe="list1"]').scrollIntoView({ block: "center" }));
    await tap('[data-probe="list1"]');
    const openedBoth = await read();
    await tap('[data-probe="list0"]');
    const shutFirst = await read();
    return { start, openedFirst, openedBoth, shutFirst };
  });
  check(where + ": both lists have a heading of their own", out.start.heads.length === 2 && /What goes in the file/.test(out.start.heads[0].text) && /What to take from a file/.test(out.start.heads[1].text), out.start.heads);
  check(where + ": both lists start shut", !out.start.exportShown && !out.start.importShown && out.start.heads.every((h) => h.exp === "false"), out.start);
  check(where + ": a tap on the first heading opens only its list", out.openedFirst.exportShown && !out.openedFirst.importShown, out.openedFirst);
  check(where + ": a tap on the second opens its list too", out.openedBoth.exportShown && out.openedBoth.importShown, out.openedBoth);
  check(where + ": a second tap shuts it again", !out.shutFirst.exportShown && out.shutFirst.importShown, out.shutFirst);
  // A tap target on a phone. Under a mouse the heading is the height of its
  // text, the same as the section headings.
  if (where === "phone") check(where + ": each heading is at least 32 pixels high", out.start.heads.every((h) => h.tall >= 32), out.start.heads);
  check(where + ": nothing runs off the side", !out.start.sideways && !out.openedBoth.sideways, "");
  check(where + ": no console errors", errors.length === 0, errors);
}

console.log("\na permission notice follows its setting while the panel is open");
// chat_mutation is only used by Several tries at once, so its notice shows only
// while that is on. Switching it on in the open panel has to bring the notice
// up then, not the next time the panel opens.
{
  const { out, errors } = await inPanel(browser, { settings: { tryAtOnce: false } }, async (page) =>
    page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
      await wait(300);
      window.__fromBackend({
        type: "permissions",
        list: [
          { name: "generation", costs: "Everything." },
          { name: "chat_mutation", costs: "Several tries at once.", onlyFor: "tryAtOnce" },
        ],
        granted: { generation: true, chat_mutation: false },
      });
      await wait(100);
      const shown = () => {
        const box = document.querySelector("[data-ar-perms]");
        return !!box && getComputedStyle(box).display !== "none" && /chat_mutation/.test(box.textContent);
      };
      const box = () => document.querySelector('[data-ar-row="tryAtOnce"] input[type="checkbox"]');
      const off = shown();
      box().click();
      await wait(100);
      const on = shown();
      box().click();
      await wait(100);
      const offAgain = shown();
      return { off, on, offAgain };
    }));
  check("with the setting off, no notice", out.off === false, out);
  check("switching the setting on shows the notice at once", out.on === true, out);
  check("and switching it off takes the notice away", out.offAgain === false, out);
  check("no console errors", errors.length === 0, errors);
}

console.log("\nnothing in a fold is squeezed");
// A text box inside something that opens or closes keeps its own height
// while it moves. Two of them were squashed as their fold closed and
// stretched as it opened: Your own hard failures, under Skip hard failures,
// and the box in Debug info.
{
  for (const [label, viewport, touch] of [["phone", { width: 390, height: 844 }, true], ["laptop", { width: 1280, height: 900 }, false]]) {
    for (const zoom of [1, 1.25, 0.85]) {
      const say = label + (zoom === 1 ? "" : ", zoom " + zoom) + ": ";
      const { out, errors } = await inPanel(browser, { viewport, touch, css: zoom === 1 ? "" : "html{zoom:" + zoom + "}" }, async (page) => {
        return page.evaluate(async () => {
          // Every height the box is drawn at while the press plays out, and
          // the height it ends at.
          const watch = async (press, box) => {
            const ta = () => document.querySelector(box);
            const shown = () => ta() && ta().getClientRects().length > 0 && ta().getBoundingClientRect().height > 0;
            const before = shown() ? Math.round(ta().getBoundingClientRect().height) : 0;
            const seen = [];
            const p = document.querySelector(press);
            if (!p) return null;
            p.scrollIntoView({ block: "center" });
            p.click();
            const t0 = performance.now();
            while (performance.now() - t0 < 450) {
              await new Promise((r) => requestAnimationFrame(r));
              if (shown()) seen.push(Math.round(ta().getBoundingClientRect().height));
            }
            return { before, seen };
          };
          const hard = '#modal [data-ar-row="ignoreHardErrors"] input[type="checkbox"]';
          const hardBox = '#modal [data-ar-row="hardErrorPhrases"] textarea';
          const shut = await watch(hard, hardBox);
          await new Promise((r) => setTimeout(r, 300));
          const opened = await watch(hard, hardBox);
          const head = [...document.querySelectorAll("#modal [data-ar-sechead]")].find((h) => /Debug info/.test(h.textContent || ""));
          if (head) head.setAttribute("data-probe-debug", "1");
          const debugBox = '#modal [data-probe-debug]';
          const box = () => head && head.closest("[data-ar-sec]") ? head.closest("[data-ar-sec]").querySelector("textarea") : null;
          if (box()) box().setAttribute("data-probe-box", "1");
          const dOpen = await watch(debugBox, "#modal [data-probe-box]");
          if (box()) box().setAttribute("data-probe-box", "1");
          await new Promise((r) => setTimeout(r, 300));
          const dShut = await watch(debugBox, "#modal [data-probe-box]");
          return { shut, opened, dOpen, dShut };
        });
      });
      const same = (w, to) => !!w && w.seen.length > 0 && w.seen.every((h) => Math.abs(h - to) <= 1);
      check(say + "closing Skip hard failures, its text box keeps its height until it is gone", !!out.shut && out.shut.before > 20 && same(out.shut, out.shut.before), out.shut);
      check(say + "opening it, the text box is at its own height from the first frame", !!out.opened && same(out.opened, out.opened.seen[out.opened.seen.length - 1]), out.opened);
      check(say + "opening Debug info, its text box is at its own height from the first frame", !!out.dOpen && same(out.dOpen, out.dOpen.seen[out.dOpen.seen.length - 1]), out.dOpen);
      check(say + "closing it, the text box keeps its height until it is gone", !!out.dShut && out.dShut.before > 20 && same(out.dShut, out.dShut.before), out.dShut);
      check(say + "no console errors", errors.length === 0, errors);
    }
  }
}

console.log("\nthe settings on a phone and under a mouse");
// On a phone: nothing scrolls sideways and everything that can be pressed is
// at least 32 pixels, with the tick boxes answering a tap just around them.
// Under a mouse: each kind of control answers the pointer.
{
  // The on-screen panel is on so the rows that need it, such as Show in the
  // log, are measured too.
  const S = { retryOnRefusal: true, refusalNote: true, tryAtOnce: true, retryOnShort: true, liveLog: true };
  const openAll = (page) => page.evaluate(async () => { for (let k = 0; k < 3; k++) { for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click(); await new Promise((r) => setTimeout(r, 300)); } });
  const phone = await inPanel(browser, { viewport: { width: 375, height: 812 }, touch: true, settings: S }, async (page) => {
    await openAll(page);
    return page.evaluate(() => {
      const root = document.getElementById("modal");
      const pressable = [...root.querySelectorAll('button, [role="button"], input[type=checkbox], select, a[href]')].filter((n) => {
        if (n.closest("[hidden]") || n.disabled) return false;
        const r = n.getBoundingClientRect();
        return r.width > 1 && r.height > 1 && getComputedStyle(n).visibility !== "hidden" && getComputedStyle(n).display !== "none";
      });
      const small = pressable.filter((n) => !n.matches("[data-ar-check]")).filter((n) => { const r = n.getBoundingClientRect(); return r.width < 32 || r.height < 32; }).map((n) => (n.getAttribute("aria-label") || n.textContent || "").trim().slice(0, 40));
      const c = root.querySelector("[data-ar-check]");
      let around = true;
      if (c) { const r = c.getBoundingClientRect(); around = document.elementFromPoint(r.left - 4, r.top + r.height / 2) === c; }
      return { sideways: document.documentElement.scrollWidth > window.innerWidth + 1, small, around };
    });
  });
  check("phone: nothing scrolls sideways", !phone.out.sideways, phone.out);
  check("phone: everything pressable is at least 32 pixels", !phone.out.small.length, phone.out.small.slice(0, 5));
  check("phone: a tick box answers a tap just beside it", phone.out.around, phone.out);
  const mouse = await inPanel(browser, { viewport: { width: 1280, height: 900 }, settings: S }, async (page) => {
    await openAll(page);
    // The first one that is on screen, since some of each kind are in rows
    // that are hidden until a switch is on.
    const pick = (sel) => page.evaluate((sel) => {
      const n = [...document.querySelectorAll(sel)].find((x) => !x.closest("[hidden]") && x.getBoundingClientRect().width > 1 && !x.disabled);
      if (!n) return null;
      n.scrollIntoView({ block: "center" });
      window.__probe = n;
      const r = n.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, sel);
    const look = () => page.evaluate(() => { const cs = getComputedStyle(window.__probe); return [cs.backgroundColor, cs.borderColor, cs.boxShadow].join("|"); });
    const out = {};
    for (const [name, sel] of [["a tick box", "#modal [data-ar-check]"], ["a list", '#modal select[data-ar-field]'], ['a "?"', "#modal button[data-ar-hint]"], ["a section heading", "#modal [data-ar-sechead]"]]) {
      const at = await pick(sel);
      if (!at) { out[name] = false; continue; }
      const before = await look();
      await page.mouse.move(at.x, at.y);
      await page.waitForTimeout(250);
      out[name] = before !== (await look());
      await page.mouse.move(2, 2);
    }
    return out;
  });
  for (const name of Object.keys(mouse.out)) check("under a mouse, " + name + " answers the pointer", mouse.out[name], mouse.out);
  check("no console errors", phone.errors.length + mouse.errors.length === 0, phone.errors.concat(mouse.errors));
}

// Picking a pattern puts each section of the settings on a box with padding
// and an edge, and None takes them off. That changes the height of every
// section, so it moves over several frames, the same as a row that opens,
// and it lands with no step at the end.
//
// The padding also changes the width the text has, so lines can unwrap
// partway through, and on a narrow screen several do so in the same frame.
// That is part of the movement. What is checked is how it lands: the last
// change is small, or no bigger than the ones just before it.
console.log("\nthe boxes under a pattern grow and shrink with no step");
{
  const landingStep = (tops) => {
    const d = tops.map((t, i) => Math.abs(t - (i ? tops[i - 1] : 0)));
    let last = -1;
    for (let i = d.length - 1; i >= 0; i--) if (d[i] > 0.5) { last = i; break; }
    if (last < 2) return 0;
    const before = Math.max(d[last - 1], d[last - 2]);
    return d[last] > 2 && d[last] > 3 * before ? Math.round(d[last]) : 0;
  };
  for (const [label, viewport, touch] of [["phone", { width: 390, height: 900 }, true], ["laptop", { width: 1280, height: 900 }, false]]) {
    for (const zoom of [1, 1.25, 0.85]) {
      const run = await inPanel(browser, { viewport, touch, css: zoom === 1 ? "" : "html{zoom:" + zoom + "}" }, async (page) => {
        const pick = (value) =>
          page.evaluate(async (value) => {
            const sel = [...document.querySelectorAll("#modal select")].find((s) => [...s.options].some((o) => o.value === "diamonds"));
            if (!sel) return null;
            const box = [...document.querySelectorAll("#modal *")]
              .filter((n) => /auto|scroll/.test(getComputedStyle(n).overflowY))
              .sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
            if (!box) return null;
            const start = box.scrollHeight;
            sel.value = value;
            sel.dispatchEvent(new Event("change", { bubbles: true }));
            const tops = [];
            const t0 = performance.now();
            while (performance.now() - t0 < 700) {
              await new Promise((r) => requestAnimationFrame(r));
              tops.push(box.scrollHeight - start);
            }
            return tops;
          }, value);
        await page.evaluate(() => new Promise((r) => setTimeout(r, 300)));
        const on = await pick("diamonds");
        const off = await pick("");
        return { on, off };
      });
      const say = label + (zoom === 1 ? "" : ", zoom " + zoom) + ": ";
      for (const [name, tops] of [["a pattern picked", run.out.on], ["None picked", run.out.off]]) {
        const travel = tops ? tops[tops.length - 1] : 0;
        let biggest = 0;
        if (tops) tops.forEach((t, i) => { biggest = Math.max(biggest, Math.abs(t - (i ? tops[i - 1] : 0))); });
        check(say + name + ", the sections grow or shrink over several frames",
          !!tops && Math.abs(travel) > 50 && biggest < Math.abs(travel) / 3, tops && tops.map(Math.round));
        check(say + name + ", it lands with no step at the end", !!tops && landingStep(tops) === 0, tops && tops.map(Math.round));
      }
      check(say + "no console errors", run.errors.length === 0, run.errors);
    }
  }
}

// A row that opens is held at a height worked out in CSS pixels, and let go
// when it lands. Under UI Scale that height has to be its real height to a
// fraction of a pixel, or the row snaps to its real height as it is let go,
// which shows as a small step at the end. Checked at every UI Scale step,
// on the tallest row that hangs off a switch.
console.log("\na row opens to its exact height at every UI Scale");
for (const [label, viewport, touch] of [["phone", { width: 390, height: 900 }, true], ["laptop", { width: 1280, height: 900 }, false]]) {
  const run = await inPanel(browser, { viewport, touch }, async (page) => {
    await page.evaluate(async () => {
      for (let k = 0; k < 4; k++) {
        for (const h of document.querySelectorAll("#modal [data-ar-sechead]")) if (h.getAttribute("aria-expanded") === "false") h.click();
        await new Promise((r) => setTimeout(r, 300));
      }
    });
    const off = [];
    for (let step = 50; step <= 150; step += 5) {
      const got = await page.evaluate(async (z) => {
        document.documentElement.style.zoom = String(z);
        const sw = () => document.querySelector('#modal [data-ar-row="ignoreHardErrors"] input[type="checkbox"]');
        const row = () => document.querySelector('#modal [data-ar-row="hardErrorPhrases"]');
        if (!sw() || !row()) return null;
        if (sw().checked) {
          sw().click();
          await new Promise((r) => setTimeout(r, 400));
        }
        // In sight, so the row has room to open over several frames.
        sw().scrollIntoView({ block: "start" });
        await new Promise((r) => setTimeout(r, 30));
        sw().click();
        await new Promise((r) => setTimeout(r, 60));
        const held = parseFloat(row().style.height);
        await new Promise((r) => setTimeout(r, 400));
        return { held, real: parseFloat(getComputedStyle(row()).height) };
      }, step / 100);
      if (!got || !(Math.abs(got.held - got.real) < 0.05)) off.push(step + "%: " + JSON.stringify(got));
    }
    return off;
  });
  check(label + ": Your own hard failures opens to its real height at every UI Scale from 50% to 150%", run.out.length === 0, run.out.join(" "));
  check(label + ": no console errors", run.errors.length === 0, run.errors);
}

// A tab can miss the event that ends a reply. The wait for the reply then runs
// out, and before the reply is called stuck or stalled the backend is asked
// how it ended. An error is retried as an error, one that will not fix itself
// is not retried, and a reply that was stopped or that finished is left
// alone. With no answer, or an ending the backend did not hear, it is stuck
// as before.
console.log("\nan ending this tab did not hear is asked for before a reply is called stuck");
{
  const errors = [];
  const runOne = async (answer, how) => {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button><button aria-label="Stop generation" data-testid="stop">X</button>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    const res = await page.evaluate(async ([answer, how]) => {
      const handlers = {};
      const sent = [];
      let backs = [];
      let clicks = 0;
      let stops = 0;
      document.querySelector("[data-testid=regenerate]").addEventListener("click", () => clicks++);
      document.querySelector("[data-testid=stop]").addEventListener("click", () => stops++);
      // The wait for the backend's answer is a second and a half. Here it is short.
      const realSetTimeout = window.setTimeout;
      window.setTimeout = (fn, ms, ...rest) => realSetTimeout(fn, ms === 1500 ? 120 : ms, ...rest);
      window.__setup(
        {
          events: { on: (n, fn) => { handlers[n] = fn; return () => {}; } },
          sendToBackend: (m) => {
            sent.push(m);
            if (m.type === "how_ended" && answer && answer !== "absent")
              realSetTimeout(() => { for (const f of backs.slice()) f(Object.assign({ type: "ended_how", requestId: m.requestId }, answer)); }, 10);
          },
          onBackendMessage: (fn) => { backs.push(fn); return () => { backs = backs.filter((f) => f !== fn); }; },
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
        },
        { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 2, rateLimitDelayMs: 10,
          toast: true, stuckTimeoutMs: how === "stuck" ? 80 : 0, idleTimeoutMs: how === "stalled" ? 80 : 0, pauseWhenFailing: false },
      );
      // A backend that is there says which build it is on when the panel loads.
      if (answer !== "absent") for (const f of backs.slice()) f({ type: "backend_version", version: "0.0.0" });
      handlers.GENERATION_STARTED({ chatId: "c1", generationId: "g1" });
      if (how === "stalled") handlers.STREAM_TOKEN_RECEIVED({ chatId: "c1", generationId: "g1", content: "She set the" });
      // Past the wait, the question, and the retry's own short wait.
      let said = "";
      const t0 = Date.now();
      while (Date.now() - t0 < 600) {
        await new Promise((r) => realSetTimeout(r, 20));
        const t = document.getElementById("__lvRetryToast");
        if (t && /Stuck|Stalled|Error|Rate limited/.test(t.textContent)) said = (t.textContent.match(/Stuck|Stalled|Error|Rate limited/) || [""])[0];
      }
      return { asked: sent.filter((m) => m.type === "how_ended").map((m) => m.generationId), clicks, stops, said };
    }, [answer, how]);
    await page.close();
    return res;
  };
  const gateway = { known: true, how: "ended", error: "Lantern (OpenAI-compatible) stream failed (504): Gateway Timeout", hasText: false };
  const key = { known: true, how: "ended", error: "Lantern stream failed (401): Unauthorized", hasText: false };
  for (const how of ["stuck", "stalled"]) {
    const erred = await runOne(gateway, how);
    check(how + ": the backend is asked how the reply ended, by its id", erred.asked.join() === "g1", erred);
    check(how + ": an error the tab did not hear is retried as an error, and the reply is not stopped",
      erred.clicks >= 1 && erred.stops === 0 && erred.said === "Rate limited", erred);
    const hard = await runOne(key, how);
    check(how + ": an error that will not fix itself is not retried", hard.clicks === 0 && hard.stops === 0, hard);
    const stopped = await runOne({ known: true, how: "stopped", error: "", hasText: false }, how);
    check(how + ": a reply that was stopped is left alone", stopped.clicks === 0 && stopped.stops === 0 && !stopped.said, stopped);
    const done = await runOne({ known: true, how: "ended", error: "", hasText: true }, how);
    check(how + ": a reply that finished is left alone", done.clicks === 0 && done.stops === 0 && !done.said, done);
    const unknown = await runOne({ known: false, how: "", error: "", hasText: false }, how);
    check(how + ": an ending the backend did not hear either is " + how + " as before",
      unknown.clicks >= 1 && unknown.stops >= 1 && unknown.said === (how === "stuck" ? "Stuck" : "Stalled"), unknown);
    const silent = await runOne(null, how);
    check(how + ": with no answer from the backend it is " + how + " as before",
      silent.clicks >= 1 && silent.stops >= 1 && silent.said === (how === "stuck" ? "Stuck" : "Stalled"), silent);
    const absent = await runOne("absent", how);
    check(how + ": a backend that never said it is there is not asked",
      absent.asked.length === 0 && absent.clicks >= 1 && absent.said === (how === "stuck" ? "Stuck" : "Stalled"), absent);
  }
  check("no console errors", errors.length === 0, errors);
}

// A reply you stopped is not retried, whatever Lumiverse reports for it
// afterwards. The press itself is remembered: the stop button, or Escape,
// which Lumiverse also stops a reply on. A reply that ends reading as a stop
// is not an error either.
console.log("\na reply you stopped is not retried as an error");
{
  const errors = [];
  const runOne = async (how, ending) => {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">R</button><button aria-label="Stop generation" data-testid="stop">X</button>' +
      '<div data-spindle-ext="other"><button aria-label="Stop generation" data-testid="theirs">X</button></div>');
    await page.addScriptTag({ content: SOURCE, type: "module" });
    await page.waitForFunction(() => !!window.__setup);
    await page.evaluate(() => {
      window.__h = {};
      window.__clicks = 0;
      document.querySelector("[data-testid=regenerate]").addEventListener("click", () => window.__clicks++);
      window.__setup(
        {
          events: { on: (n, fn) => { window.__h[n] = fn; return () => {}; } },
          sendToBackend: () => {},
          onBackendMessage: () => () => {},
          ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
                registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
        },
        { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 2, rateLimitDelayMs: 10,
          toast: false, stuckTimeoutMs: 0, idleTimeoutMs: 150, pauseWhenFailing: false },
      );
      window.__h.GENERATION_STARTED({ chatId: "c1", generationId: "g1" });
      window.__h.STREAM_TOKEN_RECEIVED({ chatId: "c1", generationId: "g1", content: "She set the" });
    });
    // A real press, so the page's own listeners hear it the way they would.
    if (how === "button") await page.click("[data-testid=stop]");
    if (how === "escape") await page.keyboard.press("Escape");
    if (how === "theirs") await page.click("[data-testid=theirs]");
    // Longer than the two and a half seconds a stop is remembered by time alone.
    if (ending.late) await page.waitForTimeout(2700);
    const clicks = await page.evaluate(async (ending) => {
      if (ending.error !== undefined) window.__h.GENERATION_ENDED({ chatId: "c1", generationId: "g1", error: ending.error });
      // Past the retry's short wait, and past the wait for the next words.
      await new Promise((r) => setTimeout(r, 450));
      return window.__clicks;
    }, ending);
    await page.close();
    return clicks;
  };
  const gateway = "Lantern (OpenAI-compatible) stream failed (504): Gateway Timeout";
  check("an error on a reply nobody stopped is retried", (await runOne("none", { error: gateway })) >= 1);
  for (const how of ["button", "escape"]) {
    const name = how === "button" ? "the stop button" : "Escape";
    check(name + ": an error that ends the reply just after is not retried", (await runOne(how, { error: gateway })) === 0);
    check(name + ": an error that ends it seconds later is not retried either", (await runOne(how, { error: gateway, late: true })) === 0);
    check(name + ": with no ending heard at all, the reply is not retried as stalled", (await runOne(how, {})) === 0);
  }
  check("a stop button in another extension's part of the page is not yours: the error is still retried",
    (await runOne("theirs", { error: gateway })) >= 1);
  // "Generation cancelled" is Lumiverse's own wording, so it is matched as
  // Lumiverse writes it.
  for (const words of ["AbortError: Generation aborted", "The operation was aborted.", "Generation cancelled"])
    check("an ending that reads as a stop is not retried: " + words, (await runOne("none", { error: words })) === 0);
  check("an error that only mentions a dropped connection is still retried",
    (await runOne("none", { error: "Lantern stream failed (502): connection aborted by the upstream" })) >= 1);
  // A decline for asking the model to write out its thinking comes back the
  // same on every try, so it is not retried. Another decline still is.
  const declined = (why) => "Lantern generation failed: The provider declined the response (" + why + "). No explanation was provided.";
  check("a request declined as reasoning_extraction is not retried", (await runOne("none", { error: declined("reasoning_extraction") })) === 0);
  check("a request declined for another reason is still retried", (await runOne("none", { error: declined("violence") })) >= 1);
  check("no console errors", errors.length === 0, errors);
}

// A description sits next to the row its "?" belongs to, found as the
// nearest [data-ar-row]. A row built inside another row's element would make
// the "?" find the outer row, and the description would open above that whole
// block, far from the button. So every "?" in the settings finds a row that
// holds no other "?". Rows under a switch are built either way, so they are
// in the tree with the switch off.
// Lumiverse takes a notification down after a few seconds, whether or not
// anybody saw it. One that comes while the page is in the background waits
// until the page is back.
console.log("\na notification that comes while the page is away waits for it");
{
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await stage(page, '<div id=modal></div><button title="Regenerate" data-testid="regenerate">Regenerate</button>' +
    '<div class="_bar_x1_2"><button class="_member_x1_3 _memberMuted_x1_5" title="Mira" data-testid="mira">M</button>' +
    '<button class="_member_x1_3" title="Tobin" data-testid="tobin">T</button></div>');
  await page.addScriptTag({ content: SOURCE, type: "module" });
  await page.waitForFunction(() => !!window.__setup);
  const out = await page.evaluate(async () => {
    const h = {};
    const backs = [];
    const answer = (m) => setTimeout(() => backs.forEach((fn) => fn(m)), 0);
    window.__setup(
      {
        events: { on: (n, fn) => { h[n] = fn; return () => {}; } },
        sendToBackend: (msg) => {
          if (!msg) return;
          if (msg.type === "get_backend_version") answer({ type: "backend_version", requestId: msg.requestId, version: "test" });
          if (msg.type === "arm_refusal_note") answer({ type: "note_armed", requestId: msg.requestId, armed: false });
          if (msg.type === "newest_reply") answer({ type: "newest_is", requestId: msg.requestId, ok: true, role: "user", characterId: "", messageId: "m1", name: "Mira" });
          if (msg.type === "notify") (window.__notes = window.__notes || []).push(String(msg.text));
        },
        onBackendMessage: (fn) => { backs.push(fn); return () => {}; },
        ui: { showModal: () => ({ root: document.getElementById("modal"), onDismiss: () => {}, dismiss: () => {} }),
              registerInputBarAction: () => ({ onClick: () => () => {}, destroy: () => {} }) },
      },
      { retryDelayMs: 10, backoffFactor: 1, maxDelayMs: 10, jitter: false, maxRetries: 2,
        toast: false, stuckTimeoutMs: 240000, idleTimeoutMs: 90000, pauseWhenFailing: false, rateLimitDelayMs: 10, waitFit: false },
    );
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await wait(100);
    let state = "hidden";
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
    document.dispatchEvent(new Event("visibilitychange"));
    window.__notes = [];
    h.GENERATION_STARTED({ chatId: "grp1", generationId: "g1", characterId: "char-m", characterName: "Mira", targetMessageId: "m2" });
    h.GENERATION_ENDED({ chatId: "grp1", generationId: "g1", content: "", error: "Provider stream failed (503): busy" });
    await wait(400);
    const hidden = window.__notes.length;
    state = "visible";
    document.dispatchEvent(new Event("visibilitychange"));
    await wait(50);
    return { hidden: hidden, shown: window.__notes.join(" | ") };
  });
  check("none is sent while the page is hidden", out.hidden === 0, String(out.hidden));
  check("and it is sent when the page is back", /muted/i.test(out.shown), out.shown || "nothing");
  check("no page errors", errors.length === 0, errors.join(" | "));
  await page.close();
}

// A line that says how a press went goes once it stops being true. A short
// word that something was done goes by itself after about four seconds. Any
// other line goes at the next press or edit in its part of the panel, and its
// space closes over several frames rather than in one step.
console.log("\nresult lines go away");
for (const [label, viewport, touch] of [["phone", { width: 390, height: 844 }, true], ["laptop", { width: 1280, height: 900 }, false]]) {
  const { out, errors } = await inPanel(browser, { viewport, touch, settings: { retryOnRefusal: true, refusalNote: true } }, async (page) => {
    const press = (sel) => (touch ? page.tap(sel) : page.click(sel));
    await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let k = 0; k < 2; k++) {
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
        await wait(260);
      }
    });
    // Found by its words inside its part of the panel, so a build that
    // never marked the line is read the same way.
    const line = (within, words) => page.evaluate(({ within, words }) => {
      const box = document.querySelector(within);
      const n = box && [...box.querySelectorAll("div,span")].find((x) => !x.children.length && new RegExp(words).test(x.textContent || ""));
      if (!n) return { there: false, shown: false };
      return { there: true, text: (n.textContent || "").trim(), shown: n.style.display !== "none" && n.getClientRects().length > 0 && n.getBoundingClientRect().height > 0 };
    }, { within, words });
    const mark = (sel, name) => page.evaluate(({ sel, name }) => {
      const n = [...document.querySelectorAll(sel)].find((b) => b.textContent.trim() === name);
      if (n) n.setAttribute("data-test-press", name);
      return !!n;
    }, { sel, name });
    const res = {};
    // The presets bar: Save as new with a name is a short word.
    const bar = '[data-ar-presets="notes"]';
    await page.evaluate((bar) => document.querySelector(bar + " input[type=text]").scrollIntoView({ block: "center" }), bar);
    await page.fill(bar + " input[type=text]", "Harbor set");
    await mark(bar + " button", "Save as new");
    await press('[data-test-press="Save as new"]');
    await page.waitForTimeout(400);
    res.saved = await line(bar, "^Saved current settings");
    await page.waitForTimeout(4200);
    res.savedLater = await line(bar, "^Saved current settings");
    // With no name, it says so until the next edit in the bar.
    await page.evaluate((bar) => document.querySelector(bar + " select").scrollIntoView({ block: "center" }), bar);
    await press('[data-test-press="Save as new"]');
    await page.waitForTimeout(400);
    res.noName = await line(bar, "^Type a name first");
    await page.waitForTimeout(4200);
    res.noNameLater = await line(bar, "^Type a name first");
    // The space closes over several frames when the name box is pressed.
    const heights = page.evaluate(async (bar) => {
      const n = [...document.querySelectorAll(bar + " div")].find((x) => !x.children.length && /^Type a name first/.test(x.textContent || ""));
      const out = [];
      const t0 = performance.now();
      while (performance.now() - t0 < 500) {
        out.push(n.style.display === "none" ? 0 : n.getBoundingClientRect().height);
        await new Promise((r) => requestAnimationFrame(r));
      }
      return out;
    }, bar);
    await press(bar + " input[type=text]");
    res.closing = await heights;
    res.noNameAfter = await line(bar, "^Type a name first");
    // Check this text: the answer stays until the box is edited.
    const tester = "#modal";
    await mark("#modal button", "Check this text");
    await page.evaluate(() => document.querySelector('[data-test-press="Check this text"]').scrollIntoView({ block: "center" }));
    await press('[data-test-press="Check this text"]');
    await page.waitForTimeout(400);
    res.empty = await line(tester, "^Paste some reply text first");
    await page.waitForTimeout(4200);
    res.emptyLater = await line(tester, "^Paste some reply text first");
    await press('textarea[aria-label="Reply text to test for a refusal"]');
    await page.keyboard.type("I c");
    await page.waitForTimeout(400);
    res.emptyAfter = await line(tester, "^Paste some reply text first");
    // Save with nothing changed floats a short word above the buttons.
    await mark("#modal button", "Save");
    await press('[data-test-press="Save"]');
    await page.waitForTimeout(300);
    res.save = await page.evaluate(() => (document.querySelector("[data-ar-save-status]").textContent || "").trim());
    await page.waitForTimeout(4300);
    res.saveLater = await page.evaluate(() => (document.querySelector("[data-ar-save-status]").textContent || "").trim());
    return res;
  });
  check(label + ": Save as new says it saved (" + JSON.stringify(out.saved) + ")", out.saved.shown && /^Saved current settings as: Harbor set\.$/.test(out.saved.text));
  check(label + ": and that goes by itself after a few seconds (" + JSON.stringify(out.savedLater) + ")", !out.savedLater.shown);
  check(label + ": a line that asks for a name stays while nothing is done (" + JSON.stringify(out.noNameLater) + ")", out.noName.shown && out.noNameLater.shown && /Type a name first/.test(out.noNameLater.text));
  check(label + ": and goes at the next press in the bar (" + JSON.stringify(out.noNameAfter) + ")", !out.noNameAfter.shown);
  const steps = out.closing.filter((h, i) => i > 0 && h !== out.closing[i - 1]).length;
  check(label + ": its space closes over several frames (" + JSON.stringify(out.closing.map((h) => Math.round(h))) + ")", out.closing[0] > 0 && out.closing[out.closing.length - 1] === 0 && steps >= 3);
  check(label + ": the answer under Check this text stays until the box is edited (" + JSON.stringify([out.empty, out.emptyLater, out.emptyAfter]) + ")", out.empty.shown && out.emptyLater.shown && !out.emptyAfter.shown);
  check(label + ": Save's short word goes by itself (" + JSON.stringify([out.save, out.saveLater]) + ")", /already saved/.test(out.save) && out.saveLater === "");
  check(label + ": no console errors", errors.length === 0, errors);
}
{
  const { out, errors } = await inPanel(browser, { viewport: { width: 390, height: 844 }, touch: true, settings: { retryOnRefusal: true, refusalNote: true, reduceMotion: true } }, async (page) => {
    await page.evaluate(async () => {
      for (let k = 0; k < 2; k++) {
        for (const h of document.querySelectorAll('[role="button"][aria-expanded="false"]')) h.click();
        await new Promise((r) => setTimeout(r, 260));
      }
      const b = [...document.querySelectorAll('[data-ar-presets="notes"] button')].find((x) => x.textContent.trim() === "Save as new");
      b.setAttribute("data-test-press", "1");
      b.scrollIntoView({ block: "center" });
    });
    await page.tap('[data-test-press="1"]');
    await page.waitForTimeout(400);
    await page.tap('[data-ar-presets="notes"] input[type=text]');
    await page.waitForTimeout(40);
    return page.evaluate(() => {
      const n = [...document.querySelectorAll('[data-ar-presets="notes"] div')].find((x) => !x.children.length && /^Type a name first/.test(x.textContent || ""));
      return n ? n.style.display : "no line";
    });
  });
  check("with Reduce motion the line goes at once (" + out + ")", out === "none");
  check("with Reduce motion: no console errors", errors.length === 0, errors);
}

console.log("\nevery description belongs to its own row");
{
  for (const [label, viewport, touch] of [["phone", { width: 390, height: 860 }, true], ["laptop", { width: 1280, height: 860 }, false]]) {
    const { out, errors } = await inPanel(browser, { viewport, touch, settings: { liveLog: true } }, (page) =>
      page.evaluate(() => {
        const list = [];
        const qs = Array.from(document.querySelectorAll("#modal [data-ar-hint]"));
        for (const q of qs) {
          const row = q.closest("[data-ar-row]");
          if (!row) continue;
          const n = row.querySelectorAll("[data-ar-hint]").length;
          if (n > 1) list.push((q.getAttribute("aria-label") || "?") + " finds the row " + row.getAttribute("data-ar-row") + ", which holds " + n);
        }
        return { n: qs.length, list };
      }),
    );
    check(label + ": every ? in the settings finds a row of its own (" + out.n + " looked at)", out.n > 20 && out.list.length === 0, out.list.slice(0, 6));
    check(label + ": no console errors", errors.length === 0, errors);
  }
}

await browser.close();
console.log(failures ? `\n${failures} FAILED` : "\nall browser checks passed");
process.exit(failures ? 1 : 0);
