import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { FakeGitHub } from "./github.mjs";
import { openSite } from "./device";
import { readBoard, type Pick } from "../src/memory/board";

const MEMO = "tester/marsa",
  DESK = "notes-to-claude";
const pick = (id: string): Pick => ({
  id,
  title: id,
  rank: "hint",
  likes: [],
  say: "",
  url: `https://example.com/${id}`,
  added: "2026-01-10",
});
const page = Object.assign(new EventTarget(), { hidden: false }),
  wide = new EventTarget(),
  soon = setTimeout;

let gh: FakeGitHub, stop: () => void;
beforeEach(() => {
  vi.stubGlobal("document", page);
  vi.stubGlobal("scrollY", 0);
  vi.stubGlobal("addEventListener", wide.addEventListener.bind(wide));
  vi.stubGlobal("removeEventListener", wide.removeEventListener.bind(wide));
  page.hidden = false;
  gh = new FakeGitHub();
  gh.add(MEMO);
  gh.commit(
    MEMO,
    "بداية",
    {
      "README.md": "# مرسى\n",
      "OPEN_QUESTIONS.md":
        "# الأسئلة\n\n| ID | السؤال | القرار المؤقت | الحالة |\n|---|---|---|---|\n| Q-001 | كم طول الممشى؟ | 6 كم | مفتوح |\n| Q-002 | ما لون الخريطة؟ | أزرق | مفتوح |\n| Q-003 | من يراجع النص؟ | أنت | مفتوح |\n",
    },
    { date: new Date("2026-01-10T08:00:00Z") },
  );
});
afterEach(() => {
  stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  gh.close();
});
/** The site with its watch on. Its clock is ours from here on. */
async function open(o: Parameters<typeof openSite>[1] = {}) {
  const site = await openSite(gh, o),
    [auto, asks, route] = await Promise.all([import("../src/state/auto"), import("../src/state/asks"), import("../src/state/route")]);
  route.beQuiet();
  route.go("#/p/marsa/questions");
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  stop = auto.watchSaves();
  return { ...site, ...auto, ...asks, ...route, wait: (ms: number) => vi.advanceTimersByTimeAsync(ms) };
}
const saves = () => gh.log(MEMO).length - 1,
  /** lets what is on its way arrive, while hardly any time passes */ arrive = async (ok: () => unknown) => {
    for (let i = 0; !ok(); i++) {
      if (i > 3000) throw new Error(`waited too long for ${ok}`);
      await vi.advanceTimersByTimeAsync(1);
      await new Promise((r) => soon(r, 0));
    }
  };

describe("what the reader chooses", () => {
  test("is saved by itself, and what comes one after the other makes one commit", async () => {
    const s = await open();
    s.setAnswer("marsa", "Q-001", { accept: true, text: "" });
    await s.wait(6000);
    s.setAnswer("marsa", "Q-002", { text: "أخضر" });
    await s.wait(8500);
    expect(saves()).toBe(0);
    await s.wait(600);
    await arrive(() => saves() === 1 && !s.saving.value);
    expect(gh.read(MEMO, `${DESK}/N-001.md`)).toContain("Q-002");
    expect(gh.read(MEMO, `${DESK}/N-001.md`)).toContain("Q-001");
    expect(s.answers.value).toEqual({});
    expect(s.trouble.value).toBeNull();
  });
  test("never waits longer than a minute, however long the choosing goes on", async () => {
    const s = await open();
    for (let i = 0; i < 9; i++) {
      s.setAnswer("marsa", "Q-001", { text: `جواب ${i}` });
      await s.wait(6900);
    }
    await arrive(() => saves() === 1);
  });
  test("can be taken back before that, and then nothing is written", async () => {
    const s = await open();
    s.setAnswer("marsa", "Q-001", { accept: true, text: "" });
    await s.wait(3000);
    s.setAnswer("marsa", "Q-001", null);
    await s.wait(120_000);
    expect(saves()).toBe(0);
  });
  test("is saved as soon as the reader goes on to something else, but not between two questions", async () => {
    const s = await open();
    s.setAnswer("marsa", "Q-001", { accept: true, text: "" });
    s.setQuery({ id: "Q-002" });
    await s.wait(100);
    expect(s.saving.value).toBe(false);
    s.go("#/p/marsa");
    await s.wait(100);
    await arrive(() => saves() === 1);
  });
  test("is saved when the page is put away", async () => {
    const s = await open();
    s.setPicks("marsa", [pick("P-001")]);
    page.hidden = true;
    page.dispatchEvent(new Event("visibilitychange"));
    await arrive(() => saves() === 1);
    expect(readBoard(gh.read(MEMO, `${DESK}/references.md`)).map((p) => p.id)).toEqual(["P-001"]);
  });
  test("outlives a closed page", async () => {
    let s = await open();
    s.setPicks("marsa", [pick("P-001")]);
    stop();
    vi.useRealTimers();
    s = await open({ again: true });
    await s.wait(9100);
    await arrive(() => saves() === 1);
  });
  test("is saved also where the browser refuses its locks, as it does in a closed frame", async () => {
    vi.stubGlobal("navigator", { locks: { request: () => Promise.reject(new DOMException("denied", "SecurityError")) } });
    const s = await open();
    s.setAnswer("marsa", "Q-001", { accept: true, text: "" });
    await s.wait(9100);
    await arrive(() => saves() === 1 && !s.saving.value);
    expect(s.answers.value).toEqual({});
  });
  test("is left alone while another window saves, and looked at again after it", async () => {
    let taken = true;
    vi.stubGlobal("navigator", {
      locks: { request: (_: string, __: object, then: (l: object | null) => Promise<unknown>) => then(taken ? null : {}) },
    });
    const s = await open();
    s.setAnswer("marsa", "Q-001", { accept: true, text: "" });
    await s.wait(9100);
    expect(saves()).toBe(0);
    taken = false;
    await s.wait(5100);
    await arrive(() => saves() === 1);
  });
});

describe("a save that fails", () => {
  test("for want of a connection is quiet, and is made when the connection is back", async () => {
    const s = await open();
    gh.trouble = () => "offline";
    s.setPicks("marsa", [pick("P-001")]);
    s.setAnswer("marsa", "Q-001", { accept: true, text: "" });
    await s.wait(9100);
    await arrive(() => s.trouble.value?.kind === "offline" && !s.saving.value);
    expect(s.toasts.value).toEqual([]);
    expect(s.outbox.value).toHaveLength(1);
    gh.trouble = () => undefined;
    wide.dispatchEvent(new Event("online"));
    await arrive(() => !s.saving.value && !s.trouble.value);
    void s.emptyOutbox();
    await arrive(() => saves() === 2);
    expect(s.picking.value).toEqual({});
  });
  test("because the key may only read is told once, with what helps, and is not tried again and again", async () => {
    let tries = 0;
    gh.trouble = (method) =>
      method === "GET" ? undefined : (tries++, { status: 403, message: "Resource not accessible by personal access token" });
    const s = await open();
    s.setAnswer("marsa", "Q-001", { accept: true, text: "" });
    await s.wait(9100);
    await arrive(() => s.trouble.value && !s.saving.value);
    expect(s.toasts.value.at(-1)).toMatchObject({ tone: "bad", act: { label: "غيّر المفتاح" } });
    const once = tries;
    void s.saveNow();
    await s.wait(300_000);
    expect(tries).toBe(once);
    expect(Object.keys(s.answers.value.marsa!)).toEqual(["Q-001"]);
    s.setAnswer("marsa", "Q-002", { text: "أخضر" });
    void s.saveNow();
    await arrive(() => tries > once && !s.saving.value);
    gh.trouble = () => undefined;
    void s.saveNow(true);
    await arrive(() => saves() === 1 && !s.saving.value);
    expect(s.trouble.value).toBeNull();
  });
  test("because GitHub does not answer can be asked for again", async () => {
    const s = await open();
    gh.trouble = (method) => (method === "GET" ? undefined : { status: 502, message: "Bad gateway" });
    s.setAnswer("marsa", "Q-001", { accept: true, text: "" });
    await s.wait(9100);
    await arrive(() => s.trouble.value && !s.saving.value);
    gh.trouble = () => undefined;
    s.toasts.value.at(-1)!.act!.run();
    await arrive(() => saves() === 1);
  });
});

describe("the row of questions", () => {
  test("puts what was put off after the others, and knows what was said", async () => {
    const s = await open();
    expect(s.rowOf("marsa", false)).toEqual(["Q-001", "Q-002", "Q-003"]);
    s.putOff("marsa", "Q-001");
    s.setAnswer("marsa", "Q-002", { text: "أخضر" });
    expect(s.rowOf("marsa", false)).toEqual(["Q-003", "Q-001"]);
    expect(s.saidOf("marsa", s.d("marsa"), "Q-002")).toEqual({ text: "أخضر", at: "here" });
    expect(s.sorted("marsa", s.d("marsa")).said.map((q) => q.id)).toEqual(["Q-002"]);
    void s.saveNow();
    await arrive(() => s.saidOf("marsa", s.d("marsa"), "Q-002")?.at === "saved");
  });
});
