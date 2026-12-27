import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { FakeGitHub } from "./github.mjs";
import { openSite, until } from "./device";
import { readBoard, writeBoard, type Pick } from "../src/memory/board";
import { writeNote, type Draft } from "../src/memory/notes";

const MEMO = "tester/marsa",
  DESK = "notes-to-claude";
const draft = (text: string, more: Partial<Draft> = {}): Draft => ({
  kind: "do",
  when: "normal",
  title: "",
  text,
  about: [],
  refs: [],
  answers: [],
  ...more,
});
const note = (id: string, text: string, stage: "new" | "done" = "new", reply = "") =>
  writeNote({
    id,
    kind: "do",
    when: "normal",
    stage,
    created: "2026-01-10 10:00",
    title: text,
    text,
    about: [],
    refs: [],
    answers: [],
    ...(reply ? { reply } : {}),
  });
const pick = (id: string, more: Partial<Pick> = {}): Pick => ({
  id,
  title: `مرجع ${id}`,
  rank: "hint",
  likes: [],
  say: "",
  url: `https://example.com/${id}`,
  added: "2026-01-10",
  ...more,
});

let gh: FakeGitHub;
beforeEach(() => {
  gh = new FakeGitHub();
  gh.add(MEMO);
  gh.commit(
    MEMO,
    "بداية",
    {
      "README.md": "# مرسى\n",
      "AGENTS.md": "# تعليمات\n\n- اكتب بالعربية.\n",
      "OPEN_QUESTIONS.md":
        "# الأسئلة\n\n| ID | السؤال | القرار المؤقت | الحالة |\n|---|---|---|---|\n| Q-001 | كم طول الممشى؟ | 6 كم | مفتوح |\n| Q-002 | ما لون الخريطة؟ | أزرق | مفتوح |\n| Q-003 | من يراجع النص؟ | أنت | مفتوح |\n",
    },
    { date: new Date("2026-01-10T08:00:00Z") },
  );
});
afterEach(() => gh.close());
/** Lets another device or an assistant act at the last moment, just before the branch is moved. */
const justBefore = (work: () => void) => {
  let once = false;
  gh.trouble = (method) => {
    if (method === "PATCH" && !once) {
      once = true;
      work();
    }
    return undefined;
  };
};

describe("a note", () => {
  test("is one commit that starts no build and touches nothing else", async () => {
    const site = await openSite(gh),
      before = gh.paths(MEMO);
    expect(
      await site.sendNote("marsa", draft("اجعل العناوين أقصر\nفي كل الصفحات"), [
        { name: "لقطة", ext: "webp", bytes: new Uint8Array([1, 2, 3]) },
      ]),
    ).toMatchObject({ state: "saved", note: { id: "N-001" } });
    expect(gh.log(MEMO)).toHaveLength(2);
    expect(gh.log(MEMO)[0]).toBe("ملاحظة N-001: اجعل العناوين أقصر [skip ci]");
    expect(gh.last(MEMO)).toMatch(/^Via: site$/m);
    expect(
      gh
        .paths(MEMO)
        .filter((p) => !before.includes(p))
        .sort(),
    ).toEqual([`${DESK}/N-001.md`, `${DESK}/README.md`, `${DESK}/pictures/N-001-1.webp`]);
    const text = gh.read(MEMO, `${DESK}/N-001.md`);
    expect(text).toContain("status: new");
    expect(text).toContain("# اجعل العناوين أقصر\n");
    expect(text).toContain("![لقطة](pictures/N-001-1.webp)");
    await site.settled();
    expect(site.d("marsa").notes.map((n) => n.id)).toEqual(["N-001"]);
  });
  test("takes the next free number when another device was faster", async () => {
    const site = await openSite(gh),
      other = note("N-001", "ملاحظة من جهاز آخر");
    justBefore(() => gh.commit(MEMO, "ملاحظة N-001", { [`${DESK}/N-001.md`]: other }));
    expect(await site.sendNote("marsa", draft("ملاحظتي"))).toMatchObject({ state: "saved" });
    expect(gh.read(MEMO, `${DESK}/N-001.md`)).toBe(other);
    expect(gh.read(MEMO, `${DESK}/N-002.md`)).toContain("# ملاحظتي");
    expect(gh.log(MEMO)[0]).toContain("N-002");
  });
  test("keeps the work an assistant pushed at the same moment", async () => {
    const site = await openSite(gh);
    justBefore(() => gh.commit(MEMO, "عمل المساعد", { "report/one.md": "# الفصل الأول\n" }));
    await site.sendNote("marsa", draft("ملاحظتي"));
    expect(gh.read(MEMO, "report/one.md")).toBe("# الفصل الأول\n");
    expect(gh.log(MEMO)).toHaveLength(3);
  });
  test("stays on screen while GitHub still shows the list from before", async () => {
    const site = await openSite(gh),
      was = gh.answer("GET", `https://api.github.com/repos/${MEMO}/branches?per_page=100`, { authorization: `Bearer ${gh.key}` }) as {
        json: unknown;
      },
      real = gh.answer.bind(gh);
    gh.answer = (method, url, headers, body) =>
      method === "GET" && /\/branches\?per_page=100$/.test(url)
        ? { status: 200, headers: { etag: 'W/"old"' }, json: was.json }
        : real(method, url, headers, body);
    await site.sendNote("marsa", draft("ملاحظتي"));
    await site.refresh();
    expect(site.d("marsa").notes.map((n) => n.id)).toEqual(["N-001"]);
  });
  test("is not changed over a reply that came meanwhile", async () => {
    gh.commit(MEMO, "ملاحظة", { [`${DESK}/N-001.md`]: note("N-001", "قصّر العناوين") });
    const site = await openSite(gh),
      mine = site.d("marsa").notes[0]!,
      answered = note("N-001", "قصّر العناوين", "done", "قصّرتها في ثلاث صفحات.");
    gh.commit(MEMO, "رد", { [`${DESK}/N-001.md`]: answered });
    expect((await site.editNote("marsa", mine, { text: "قصّر العناوين كلها" }))?.message).toContain("رد");
    expect(gh.read(MEMO, `${DESK}/N-001.md`)).toBe(answered);
    await until(() => site.d("marsa").notes[0]!.reply);
    expect((await site.withdraw("marsa", mine))?.kind).toBe("conflict");
    expect(gh.read(MEMO, `${DESK}/N-001.md`)).toBe(answered);
  });
  test("comes back as it was after it was taken back", async () => {
    const site = await openSite(gh);
    await site.sendNote("marsa", draft("ملاحظة بصورة"), [{ name: "a", ext: "webp", bytes: new Uint8Array([9, 8, 7]) }]);
    await site.settled();
    const src = gh.read(MEMO, `${DESK}/N-001.md`);
    expect(await site.withdraw("marsa", site.d("marsa").notes[0]!)).toBeNull();
    expect(gh.paths(MEMO).filter((p) => p.includes("N-001"))).toEqual([]);
    expect(site.d("marsa").notes).toEqual([]);
    site.toasts.value.at(-1)!.act!.run();
    await until(() => gh.paths(MEMO).includes(`${DESK}/N-001.md`));
    expect(gh.read(MEMO, `${DESK}/N-001.md`)).toBe(src);
    expect(gh.paths(MEMO)).toContain(`${DESK}/pictures/N-001-1.webp`);
  });
  test("waits for the connection, through a closed page, and is saved once", async () => {
    let site = await openSite(gh);
    gh.trouble = () => "offline";
    expect(await site.sendNote("marsa", draft("كتبتها في الطائرة"))).toMatchObject({ state: "kept" });
    expect(site.outbox.value).toHaveLength(1);
    site = await openSite(gh, { again: true });
    expect(site.outbox.value).toHaveLength(1);
    expect(site.d("marsa").questions).toHaveLength(3);
    gh.trouble = () => undefined;
    await site.refresh();
    await Promise.all([site.emptyOutbox(), site.emptyOutbox()]);
    await site.settled();
    expect(site.outbox.value).toEqual([]);
    expect(gh.log(MEMO)).toHaveLength(2);
    expect(gh.read(MEMO, `${DESK}/N-001.md`)).toContain("# كتبتها في الطائرة");
  });
  test("is refused in words when the key may only read, and nothing is lost", async () => {
    gh.trouble = (method) => (method === "GET" ? undefined : { status: 403, message: "Resource not accessible by personal access token" });
    const site = await openSite(gh);
    const r = await site.sendNote("marsa", draft("ملاحظتي"));
    expect(r).toMatchObject({ state: "failed", error: { kind: "readonly" } });
    expect(r.state === "failed" && r.error.message).toContain("صلاحية الكتابة");
    expect(r.state === "failed" && site.cure(r.error, "marsa")?.href).toBe("#/settings/key");
    expect(gh.log(MEMO)).toHaveLength(1);
  });
  test("names a protected branch as the reason", async () => {
    gh.trouble = (method) =>
      method === "PATCH"
        ? { status: 422, message: "Repository rule violations found\n\nChanges must be made through a pull request." }
        : undefined;
    const site = await openSite(gh);
    const r = await site.sendNote("marsa", draft("ملاحظتي"));
    expect(r.state === "failed" && r.error.message).toContain("محمي");
    expect(r.state === "failed" && site.cure(r.error, "marsa")?.href).toBe("#/settings/project/marsa");
  });
  test("finds the new home when the branch is gone", async () => {
    gh.commit(MEMO, "عمل", { "a.md": "# عمل\n" }, { branch: "claude/work", date: new Date("2026-01-12T08:00:00Z") });
    const site = await openSite(gh);
    expect(site.d("marsa").branch).toBe("claude/work");
    gh.commit(MEMO, "دمج", { "a.md": "# عمل\n" }, { date: new Date("2026-01-13T08:00:00Z") });
    gh.drop(MEMO, "claude/work");
    expect(await site.sendNote("marsa", draft("ملاحظتي"))).toMatchObject({ state: "saved" });
    expect(gh.read(MEMO, `${DESK}/N-001.md`)).toContain("# ملاحظتي");
  });
});

describe("answers", () => {
  test("go together in one note, and one given meanwhile is kept", async () => {
    const site = await openSite(gh);
    site.answers.value = { marsa: { "Q-001": { accept: true, text: "" }, "Q-002": { text: "أخضر | فاتح" } } };
    justBefore(() => {
      site.answers.value = { marsa: { ...site.answers.value.marsa, "Q-003": { text: "سارة" } } };
    });
    expect(await site.saveAnswers("marsa")).toBeNull();
    expect(site.answers.value).toEqual({ marsa: { "Q-003": { text: "سارة" } } });
    await site.settled();
    const n = site.d("marsa").notes[0]!;
    expect(n.answers).toEqual([
      { id: "Q-001", text: "", accept: true },
      { id: "Q-002", text: "أخضر | فاتح" },
    ]);
    expect(site.waiting(site.d("marsa")).map((q) => q.id)).toEqual(["Q-003"]);
  });
});

describe("references", () => {
  const board = (...p: Pick[]) => ({ [`${DESK}/references.md`]: writeBoard(p, "2026-01-10") }),
    ids = () => readBoard(gh.read(MEMO, `${DESK}/references.md`)).map((p) => p.id);
  test("chosen on two devices are joined", async () => {
    gh.commit(MEMO, "مراجع", board(pick("P-001"), pick("P-002"), pick("P-003")));
    const site = await openSite(gh),
      had = site.picksOf("marsa");
    site.setPicks("marsa", [
      ...had.filter((p) => p.id !== "P-002").map((p) => (p.id === "P-001" ? { ...p, rank: "lead" as const } : p)),
      pick("P-010"),
    ]);
    gh.commit(MEMO, "من الجوال", board(pick("P-001"), pick("P-002"), pick("P-003", { say: "للخط فقط" }), pick("P-020")));
    expect(await site.savePicks("marsa")).toBeNull();
    expect(ids().sort()).toEqual(["P-001", "P-003", "P-010", "P-020"]);
    const now = readBoard(gh.read(MEMO, `${DESK}/references.md`));
    expect(now.find((p) => p.id === "P-001")!.rank).toBe("lead");
    expect(now.find((p) => p.id === "P-003")!.say).toBe("للخط فقط");
    expect(site.picking.value).toEqual({});
  });
  test("chosen before a refresh do not undo what the refresh brought", async () => {
    const site = await openSite(gh);
    site.setPicks("marsa", [pick("P-010")]);
    gh.commit(MEMO, "من الجوال", board(pick("P-020")));
    await site.refresh();
    expect(
      site
        .picksOf("marsa")
        .map((p) => p.id)
        .sort(),
    ).toEqual(["P-010", "P-020"]);
    await site.savePicks("marsa");
    expect(ids().sort()).toEqual(["P-010", "P-020"]);
  });
  test("of the reader's own get a free number, and their picture goes with them", async () => {
    gh.commit(MEMO, "مراجع", board(pick("R-001")));
    const site = await openSite(gh),
      { id: _, ...x } = pick("", { title: "ملصق" });
    justBefore(() => gh.commit(MEMO, "من الجوال", board(pick("R-001"), pick("R-002"))));
    expect(await site.savePicks("marsa", { pick: x, picture: { ext: "webp", bytes: new Uint8Array([5]) } })).toBeNull();
    expect(ids()).toEqual(["R-001", "R-002", "R-003"]);
    const file = readBoard(gh.read(MEMO, `${DESK}/references.md`))[2]!.file!;
    expect(gh.paths(MEMO)).toContain(file);
    await site.settled();
    site.setPicks(
      "marsa",
      site.picksOf("marsa").filter((p) => p.id !== "R-003"),
    );
    await site.savePicks("marsa");
    expect(gh.paths(MEMO)).not.toContain(file);
    expect(ids()).toEqual(["R-001", "R-002"]);
  });
  test("picked while others are being saved stay in the tray", async () => {
    const site = await openSite(gh);
    site.setPicks("marsa", [pick("P-001")]);
    justBefore(() => site.setPicks("marsa", [...site.picksOf("marsa"), pick("P-002")]));
    await site.savePicks("marsa");
    expect(ids()).toEqual(["P-001"]);
    expect(site.picksOf("marsa").map((p) => p.id)).toEqual(["P-001", "P-002"]);
    expect(await site.savePicks("marsa")).toBeNull();
    expect(ids()).toEqual(["P-001", "P-002"]);
  });
});

describe("the paragraph in the rules", () => {
  test("is added to the rules as they are now", async () => {
    const site = await openSite(gh);
    gh.commit(MEMO, "قاعدة جديدة", { "AGENTS.md": "# تعليمات\n\n- اكتب بالعربية.\n- لا تحذف شيئًا.\n" });
    expect(await site.connect("marsa")).toBeNull();
    const now = gh.read(MEMO, "AGENTS.md");
    expect(now).toContain("- لا تحذف شيئًا.");
    expect(now).toContain(`[${DESK}/README.md](${DESK}/README.md)`);
    await site.settled();
    expect(site.d("marsa").connected).toBe(true);
  });
  test("is never added twice", async () => {
    const site = await openSite(gh);
    await site.connect("marsa");
    const src = gh.read(MEMO, "AGENTS.md"),
      n = gh.log(MEMO).length;
    await site.connect("marsa");
    expect(gh.read(MEMO, "AGENTS.md")).toBe(src);
    expect(gh.log(MEMO)).toHaveLength(n);
  });
});

describe("notes kept in another repository", () => {
  test("never reach the public one", async () => {
    gh.add("tester/open", { secret: false });
    gh.commit("tester/open", "بداية", { "README.md": "# مفتوح\n" });
    const site = await openSite(gh);
    site.change("open", { desk: MEMO });
    await until(() => site.files.value.open?.d?.desk.away);
    await site.settled();
    expect(await site.sendNote("open", draft("ملاحظة خاصة"))).toMatchObject({ state: "saved" });
    expect(gh.log("tester/open")).toHaveLength(1);
    expect(gh.read(MEMO, `${DESK}/for-open/N-001.md`)).toContain("# ملاحظة خاصة");
    await site.settled();
    await site.refresh();
    expect(site.d("open").notes.map((n) => n.id)).toEqual(["N-001"]);
    expect(site.d("marsa").notes).toEqual([]);
  });
});
