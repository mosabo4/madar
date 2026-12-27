import { describe, expect, test } from "vitest";
import { agentsNow } from "../src/core/agents";
import { clashesOf, twinsOf } from "../src/core/rules";
import { notesOn } from "../src/core/health";
import { all, buildMemory, type Memory } from "../src/core/memory";
import { faultsOf, readSchemas } from "../src/core/schema";
import type { Source } from "../src/github/types";
import { source } from "../src/state/base";
import { say, toasts } from "../src/state/toast";
import { memoryOf } from "../src/sample/memory";
import { trial } from "../src/sample/trial";
import { isoDay } from "../src/words";
import { starter } from "./core/fix";

const HOME = "demo/memory",
  day = (back: number) => isoDay(new Date(Date.now() - back * 86_400_000));
async function read(s: Source, sha?: string): Promise<Memory> {
  const at = sha ?? (await s.branches(HOME))[0]!.sha,
    { entries } = await s.tree(HOME, at),
    texts = await s.texts(
      HOME,
      entries.filter((e) => /\.(md|json)$/.test(e.path)),
    ),
    files = entries.flatMap((e) => (texts.has(e.sha) ? [{ path: e.path, sha: e.sha, text: texts.get(e.sha)! }] : []));
  return buildMemory(files, readSchemas(files.filter((f) => f.path.startsWith("system/schemas/"))));
}

describe("the invented memory of the trial", () => {
  test("names a record once for every version it had, or an earlier one would never be seen", () => {
    const { log, past = {} } = memoryOf(Object.fromEntries(starter().map((f) => [f.path, f.text])));
    for (const [path, was] of Object.entries(past))
      expect([path, log.filter((l) => l.includes(path)).length]).toEqual([path, was.length + 1]);
  });
  test("is the same story at any hour: nothing lies ahead, and the work of a day stays in its order", async () => {
    for (const hour of [0, 1, 5, 8, 10, 11, 23]) {
      const now = new Date();
      now.setHours(hour, 24, 0, 0);
      const s = trial(now),
        log = await s.commits(HOME, { ref: (await s.branches(HOME))[0]!.sha }),
        at = log.map((c) => Date.parse(c.date));
      expect(Math.max(...at), String(hour)).toBeLessThanOrEqual(now.getTime());
      expect(at, String(hour)).toEqual([...at].sort((a, b) => b - a));
      expect(new Set(at).size, String(hour)).toBe(at.length);
      expect(log[0]!.title).toContain("تجربة صفحة الأسبوع على الجوال");
      const m = await read(s),
        t = m.records.get("task-week-phone")!;
      expect(Date.parse(String(t.data.claimed_at)), String(hour)).toBeLessThanOrEqual(now.getTime());
      expect(Date.parse(String(t.data.claim_until)), String(hour)).toBeGreaterThan(now.getTime());
    }
  });
  test("is written as the schemas ask, and nothing in it points at what is not there", async () => {
    const m = await read(trial());
    expect(m.troubles).toEqual([]);
    expect([...m.records.values()].flatMap((r) => faultsOf(m.schemas.get(r.type)!, r.data).map((f) => `${r.path}: ${f.text}`))).toEqual([]);
    expect(m.lost).toEqual([]);
    expect(all(m, "project").map((p) => p.title)).toHaveLength(4);
    for (const t of [
      "rule",
      "identity",
      "pattern",
      "showcase",
      "lesson",
      "note",
      "resource",
      "task",
      "decision",
      "question",
      "idea",
      "issue",
      "session",
      "handoff",
      "review",
      "inbox",
      "exception",
      "agent",
      "profile",
      "domain",
    ])
      expect(all(m, t).length, t).toBeGreaterThan(0);
  });
  test("shows each thing the site can say about a memory at least once", async () => {
    const m = await read(trial()),
      today = day(0),
      kinds = new Set(notesOn(m, { today, now: new Date().toISOString(), staleDays: 30 }).map((n) => n.what));
    for (const k of ["approve", "answer", "review", "allow", "sort", "clash", "twin"]) expect([...kinds]).toContain(k);
    expect(clashesOf(m, today)).toHaveLength(1);
    expect(twinsOf(m).length).toBeGreaterThan(0);
    const s = trial(),
      acts = (await s.commits(HOME, { ref: (await s.branches(HOME))[0]!.sha })).map((c) => ({
        sha: c.sha,
        author: c.author,
        date: c.date,
        title: c.title,
        body: c.body,
      })),
      state = Object.fromEntries(agentsNow(m, acts as never, ["ضيف"], new Date()).map((a) => [a.rec.title, a.contact]));
    expect(state).toEqual({ Claude: "active", ChatGPT: "active", Codex: "proven", Gemini: "registered" });
  });
  test("has a past: a day before a change shows what stood there, and the change says what it did", async () => {
    const s = trial(),
      head = (await s.branches(HOME))[0]!.sha,
      log = await s.commits(HOME, { ref: head }),
      up = log.find((c) => c.title.includes("العنوان الواحد"))!,
      older = log[log.indexOf(up) + 1]!;
    const was = await read(s, older.sha),
      is = await read(s, up.sha);
    expect([was, is].map((m) => m.records.get("rule-one-headline")!.data.kind)).toEqual(["preference", "default"]);
    const { files } = await s.change(HOME, up.sha),
      f = files.find((x) => x.path.endsWith("one-headline.md"))!;
    expect(f.patch).toContain("-kind: preference");
    expect(f.patch).toContain("+kind: default");
    // a project that did not exist yet is not there
    const first = await read(s, log.at(-1)!.sha);
    expect(all(first, "project")).toEqual([]);
    expect(all(first, "domain")).toHaveLength(13);
    const made = log.find((c) => c.title.includes("حديقة السطح"))!,
      came = (await s.change(HOME, made.sha)).files.find((x) => x.path.includes("hadiqa/README"))!;
    expect([came.kind, came.minus]).toEqual(["added", 0]);
  });
  test("every line of the log changed something, and says so truly", async () => {
    const s = trial(),
      head = (await s.branches(HOME))[0]!.sha,
      m = await read(s);
    for (const c of await s.commits(HOME, { ref: head })) {
      const { files } = await s.change(HOME, c.sha);
      expect(files.length, c.title).toBeGreaterThan(0);
      for (const f of files) if (m.byPath.has(f.path)) expect(f.patch, `${c.title}: ${f.path}`).toBeTruthy();
    }
  });
  test("a save is a change like any other: read back, told apart, and taken back", async () => {
    const s = trial(),
      path = "knowledge/design/rules/soft-motion.md",
      get = async () => {
        const e = (await s.tree(HOME, (await s.branches(HOME))[0]!.sha)).entries.find((x) => x.path === path);
        return e && s.text(HOME, e.sha);
      },
      before = (await get())!;
    const { sha } = await s.save(HOME, "main", async (now) => ({
      message: "تعديل",
      files: [{ path, text: (await now.text(path))!.replace("status: approved", "status: paused") }],
    }));
    expect(await get()).toBe(before.replace("status: approved", "status: paused"));
    expect((await s.change(HOME, sha)).files[0]).toMatchObject({ kind: "changed", plus: 1, minus: 1 });
    // a file that is put somewhere else keeps what it said
    const entry = (await s.tree(HOME, sha)).entries.find((x) => x.path === path)!;
    await s.save(HOME, "main", () => ({
      message: "نقل",
      files: [{ path: "knowledge/design/rules/moved.md", sha: entry.sha }],
      remove: [path],
    }));
    expect(await get()).toBeUndefined();
    const there = (await s.tree(HOME, (await s.branches(HOME))[0]!.sha)).entries.find((x) => x.path.endsWith("moved.md"))!;
    expect(await s.text(HOME, there.sha)).toContain("status: paused");
  });
});

test("one message at a time, and beside it only what went wrong", () => {
  const undo = { label: "تراجع", run: () => undefined };
  toasts.value = [];
  say("اعتُمدت", "good", undo);
  say("رُفضت", "good", undo);
  expect(toasts.value.map((x) => x.text)).toEqual(["رُفضت"]);
  say("لم يُحفظ تعديلك", "bad");
  expect(toasts.value.map((x) => x.text)).toEqual(["رُفضت", "لم يُحفظ تعديلك"]);
  say("انقطع الاتصال", "bad");
  expect(toasts.value.map((x) => x.text)).toEqual(["رُفضت", "انقطع الاتصال"]);
  say("نُسخ", "good");
  expect(toasts.value.map((x) => x.text)).toEqual(["انقطع الاتصال", "نُسخ"]);
  toasts.value = [];
});

test("no message of the trial says that something reached GitHub", () => {
  source.value = trial();
  say("حُفظت في GitHub", "good");
  expect(toasts.value.map((x) => x.text)).toEqual(["حُفظت في نسخة التجربة"]);
  source.value = null;
  say("حُفظ التعديل في GitHub", "good");
  expect(toasts.value.at(-1)?.text).toBe("حُفظ التعديل في GitHub");
});
