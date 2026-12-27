// What the walks through the built site share: the site itself, a browser, and a stand-in for GitHub with made-up projects.
// They need Playwright with Chromium. Claude Code on the web has both; elsewhere: npm i -g playwright && npx playwright install chromium
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { preview, runnerImport } from "vite";
import { FakeGitHub } from "./github.mjs";

// the days here and the days in the browser are the same days
process.env.TZ = "Asia/Riyadh";

const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
let chromium, devices;
try {
  ({ chromium, devices } = createRequire(import.meta.url)("playwright"));
} catch {
  console.error("Playwright is not installed here.");
  process.exit(1);
}

const want = process.argv.slice(2),
  { WORLD } = (await runnerImport("./src/sample/world.ts")).module,
  server = await preview({ preview: { port: 0, strictPort: false, host: "127.0.0.1" }, logLevel: "error" });
export const shots = process.env.SHOTS,
  /** where the built site stands */ HOME = `http://127.0.0.1:${server.httpServer.address().port}/`;
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
export const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC",
  "base64",
);

/** Making the projects takes git a while, so they are made once and every walk gets a copy of its own. */
let first;
export const world = (only) => (first ??= made()).copy((full) => !only || only.some((o) => full.includes(o)));
/** The four made-up projects as real repositories: what each holds, and who changed it when. */
function made() {
  const g = new FakeGitHub(),
    day = (back, hour = 11) => {
      const d = new Date(Date.now() - back * 86_400_000);
      d.setHours(hour, 10, 0, 0);
      return d > new Date() ? new Date(Date.now() - 1_500_000) : d;
    };
  const dated = (t) =>
    `${t
      .replace(/\{(-?\d+)\}/g, (_, n) => {
        const d = day(+n);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      })
      .trim()}\n`;
  for (const m of WORLD) {
    g.add(m.full, { base: m.base, secret: m.secret, about: m.about });
    const log = [...m.log].sort((a, b) => b[0] - a[0]),
      docs = Object.entries(m.docs);
    const start = Object.fromEntries([
      ...docs.map(([p, t]) => [p, dated(t)]),
      ...Object.entries(m.pictures ?? {}),
      ...m.fill.flatMap(([dir, n, ext]) =>
        Array.from({ length: n }, (_, i) => [`${dir}/${String(i + 1).padStart(3, "0")}.${ext}`, `${dir} ${i}\n`]),
      ),
    ]);
    log.forEach(([back, hour, author, title, ...named], i) => {
      const at = { date: day(back, hour), author, ...(m.branch !== m.base && i > 1 ? { branch: m.branch } : {}) };
      g.commit(
        m.full,
        title,
        i
          ? Object.fromEntries(
              (named.length ? named : [docs[i % docs.length][0]]).map((p) => [p, `${dated(m.docs[p] ?? "ملف")}${"\n".repeat(i)}`]),
            )
          : start,
        at,
      );
    });
  }
  return g;
}

/** The central memory of the trial as a real repository with all of its past, and the two repositories it speaks of. */
export const MEMORY = "demo/memory";
let second;
export const central = async () => (await (second ??= madeCentral())).copy();
async function madeCentral() {
  const g = world(["yawmi", "raff"]),
    s = (await runnerImport("./src/sample/trial.ts")).module.trial(),
    log = (await s.commits(MEMORY, { ref: (await s.branches(MEMORY))[0].sha, size: 100 })).reverse(),
    // the owner of the invented memory is whoever signs in here
    mine = (t) => t.replace('"ضيف"', `"${g.who}"`);
  g.add(MEMORY, { about: "ذاكرة متخيَّلة" });
  let had = new Map();
  for (const [i, c] of log.entries()) {
    const { entries } = await s.tree(MEMORY, c.sha),
      now = new Map(entries.map((e) => [e.path, e.sha])),
      { files } = await s.change(MEMORY, c.sha),
      texts = await s.texts(MEMORY, entries),
      change = {};
    for (const e of entries)
      if (had.get(e.path) !== e.sha) change[e.path] = mine(texts.get(e.sha) ?? "");
      // an old document whose earlier words nobody wrote down changes by an empty line
      else if (files.some((f) => f.path === e.path)) change[e.path] = `${texts.get(e.sha)}${"\n".repeat(i)}`;
    for (const path of had.keys()) if (!now.has(path)) change[path] = null;
    g.commit(MEMORY, c.body ? `${c.title}\n\n${c.body}` : c.title, change, {
      date: new Date(c.date),
      author: c.author === "ضيف" ? g.who : c.author,
    });
    had = now;
  }
  return g;
}

let passed = 0;
const broken = [],
  walks = [];
export const walk = (name, run) => walks.push({ name, run });
export const ok = (x, say) => {
  if (!x) throw new Error(say);
};
export async function same(read, want, say, ms = 6000) {
  const until = Date.now() + ms;
  for (;;) {
    const got = await read();
    if (JSON.stringify(got) === JSON.stringify(want)) return;
    if (Date.now() > until) throw new Error(`${say}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`);
    await new Promise((r) => setTimeout(r, 60));
  }
}

/** Opens the site signed in, with everything read. `mine` holds what this walk opened. */
const opener = (mine) =>
  async function open(g, { phone, scene, width, height, out, still = true } = {}) {
    const c = await browser.newContext({
        ...(phone
          ? { ...devices["iPhone 13"], defaultBrowserType: undefined }
          : { viewport: { width: width ?? 1280, height: height ?? 860 } }),
        ...(still ? { reducedMotion: "reduce" } : {}),
        locale: "ar",
        timezoneId: "Asia/Riyadh",
      }),
      p = await c.newPage(),
      log = [];
    Object.assign(mine, { c, p, g, log });
    p.setDefaultTimeout(6000);
    if (!scene)
      await c.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (k, ...a) {
          return /webgl/.test(k) ? null : get.call(this, k, ...a);
        };
      });
    p.on("console", (m) => {
      if (["error", "warning"].includes(m.type()) && !/Failed to load resource|GPU stall|ReadPixels/.test(m.text()))
        log.push(m.text().slice(0, 300));
    });
    p.on("pageerror", (e) => log.push(String(e).slice(0, 400)));
    await g.serve(c);
    await p.goto(HOME);
    const named = (name) => ({ name, exact: typeof name === "string" }),
      t = {
        c,
        p,
        log,
        g,
        /** goes to an address as if it was typed */ go: async (hash) => {
          await p.evaluate((h) => {
            location.hash = h;
          }, hash);
          await p.waitForFunction((h) => (location.hash || "#/") === h, hash);
          await p.waitForTimeout(60);
        },
        at: () => p.evaluate(() => location.hash || "#/"),
        /** what a person would press: a button or a link with these words */ it: (name) =>
          p
            .getByRole("button", named(name))
            .or(p.getByRole("link", named(name)))
            .first(),
        tap: (name) => t.it(name).click(),
        row: (text) => p.locator("a.row, button.row").filter({ hasText: text }).first(),
        title: (text) => p.locator("#main h1").filter({ hasText: text }).waitFor(),
        says: (text) => p.getByText(text).first().waitFor(),
        area: () => p.locator("#main textarea").first(),
        /** the one way back, and where it says it leads */ back: async (to) => {
          if (to) await p.locator(".back").filter({ hasText: to }).waitFor();
          await p.locator(".back").click();
        },
        /** everything a person reads on the page */ words: () => p.locator("#main").innerText(),
        /** nothing was asked of GitHub for a moment: all that is there has been read */ settled: async () => {
          for (let had = -1, still = 0, i = 0; still < 4; i++) {
            if (i > 300) throw new Error("the reading never ends");
            await p.waitForTimeout(70);
            still = g.asked.length === had ? still + 1 : 0;
            had = g.asked.length;
          }
        },
        enter: async () => {
          await t.tap("ادخل بمفتاح GitHub");
          await t.tap("عندي مفتاح");
          await p.getByLabel("مفتاح GitHub").fill(g.key);
          await p.keyboard.press("Enter");
          if (g.repos.has(MEMORY)) await t.title("من أين تبدأ؟");
          else {
            await t.title("لم نجد ذاكرتك");
            await t.tap("افتح مستودعاتك كما هي");
            await t.title("اختر مشاريعك");
            await t.tap(/^افتح /);
            await t.title("اختر مشروعًا");
          }
          await t.settled();
        },
        /** a few words for Claude, from the page of a project */
        write: async (text, project = "marsa-2040") => {
          await t.go(`#/p/${project}/write`);
          await t.area().fill(text);
          await t.tap("أرسل");
        },
      };
    if (!out) await t.enter();
    return t;
  };
/** Two computers, a tablet, and two phones held upright. */
export const SIZES = [
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844, true],
  [360, 640, true],
];
/** What every page has to be at this size: as wide as the screen, with one heading, one main button at most, and one way back. */
export async function everyPage(open, g, pages, [width, height, phone]) {
  const t = await open(g, { width, height, ...(phone ? { phone } : {}) }),
    wrong = [];
  let place;
  if (phone) await t.p.setViewportSize({ width, height });
  for (const h of pages) {
    await t.go(h);
    await t.p.waitForTimeout(120);
    const x = await t.p.evaluate(() => {
      const w = document.documentElement.clientWidth,
        b = document.querySelector(".top .back")?.getBoundingClientRect(),
        small = [...document.querySelectorAll("#main a, #main button, .top a, .top button")].filter((e) => {
          const r = e.getBoundingClientRect();
          // a link inside a sentence is as high as its line
          return r.width && r.height < 24 && !e.closest("p, dd, li:not(.row li), blockquote");
        });
      return {
        wide: Math.max(0, document.documentElement.scrollWidth - w - 1),
        titles: document.querySelectorAll("h1").length,
        main: document.querySelectorAll("#main .main").length,
        words: document.querySelector("#main .col")?.textContent.trim().length ?? 0,
        back: b && [Math.round(w - b.right), Math.round(b.top)].join(),
        small: small.map((e) => e.textContent.trim().slice(0, 30)),
      };
    });
    if (x.wide) wrong.push(`${h} runs ${x.wide}px over the side`);
    if (x.titles !== 1) wrong.push(`${h} has ${x.titles} headings`);
    if (x.main > 1) wrong.push(`${h} has ${x.main} main buttons`);
    if (x.words < 8) wrong.push(`${h} is empty`);
    if (x.small.length) wrong.push(`${h} has small things to press: ${x.small.join(" | ")}`);
    if (h === "#/" ? x.back : !x.back) wrong.push(`${h} ${x.back ? "leads back from the first page" : "has no way back"}`);
    if (x.back) {
      place ??= x.back;
      if (x.back !== place) wrong.push(`${h} has its way back at ${x.back}, not ${place}`);
    }
    if (shots) await t.p.screenshot({ path: `${shots}/${width}-${pages.indexOf(h)}.png` });
  }
  return wrong;
}
/** What a screen reader or a keyboard would stumble over. */
export async function strict(t, where) {
  if (!(await t.p.evaluate(() => "axe" in window))) await t.p.evaluate(AXE);
  const bad = await t.p.evaluate(async () =>
    (
      await window.axe.run(document, {
        runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
        resultTypes: ["violations"],
      })
    ).violations.map(
      (v) =>
        `${v.id}: ${v.nodes
          .slice(0, 4)
          .map((n) => `${n.target.join(" ")} ${n.any[0]?.message ?? n.all[0]?.message ?? n.none[0]?.message ?? ""}`)
          .join(" ; ")}${v.nodes.length > 4 ? ` (+${v.nodes.length - 4})` : ""}`,
    ),
  );
  return bad.map((b) => `${where} ${b}`);
}
/** How much of the scene is lit. */
export const brightness = (t) =>
  t.p.evaluate(() => {
    const c = document.querySelector("canvas"),
      x = document.createElement("canvas");
    x.width = 64;
    x.height = 40;
    const y = x.getContext("2d", { willReadFrequently: true });
    // between two pictures the canvas is empty for a moment, so several moments are looked at and the brightest counts
    return new Promise((r) => {
      let best = 0,
        left = 12;
      const look = () => {
        y.clearRect(0, 0, 64, 40);
        y.drawImage(c, 0, 0, 64, 40);
        best = Math.max(
          best,
          y.getImageData(0, 0, 64, 40).data.reduce((a, v, i) => a + (i % 4 < 3 && v > 60 ? 1 : 0), 0),
        );
        if (--left && best <= 20) requestAnimationFrame(look);
        else r(best);
      };
      requestAnimationFrame(look);
    });
  });
/** Takes the walks that were asked for: three at a time, each with its own browser storage and its own GitHub. */
export async function run() {
  const line = walks.filter((x) => !want.length || want.some((n) => x.name.includes(n)));
  await Promise.all(
    [0, 1, 2].map(async () => {
      for (let w; (w = line.shift());) {
        const start = Date.now(),
          mine = {};
        try {
          await w.run(opener(mine));
          if (mine.log.length) throw new Error(`the console says: ${[...new Set(mine.log)].join(" | ")}`);
          passed++;
          console.log(`  ✓ ${w.name} (${Date.now() - start} ms)`);
        } catch (e) {
          broken.push(w.name);
          console.log(
            `  ✗ ${w.name}\n      ${String(e.message ?? e)
              .split("\n")
              .slice(0, 40)
              .join("\n      ")}`,
          );
          const line = /(?:central|browser)\.mjs:\d+/.exec(String(e.stack ?? ""))?.[0];
          if (line) console.log(`      in ${line}`);
          // where the reader stood then, which mostly says why
          const where = await mine.p
            ?.evaluate(() => `${decodeURI(location.hash)}  ${document.querySelector("#main")?.innerText ?? ""}`)
            .catch(() => undefined);
          if (where) console.log(`      at ${where.replace(/\s*\n\s*/g, " | ").slice(0, 500)}`);
          if (mine.log?.length) console.log(`      console: ${mine.log.join(" | ").slice(0, 500)}`);
          if (shots) await mine.p?.screenshot({ path: `${shots}/broken-${broken.length}.png` }).catch(() => undefined);
        }
        await mine.c?.close();
        mine.g?.close();
      }
    }),
  );
  first?.close();
  (await second)?.close();
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
  console.log(`\n  ${passed} passed${broken.length ? `, ${broken.length} failed` : ""}`);
  process.exit(broken.length ? 1 : 0);
}
