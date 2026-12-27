import { describe, expect, test } from "vitest";
import { changedPicks, mergePicks, nextOwn, readBoard, writeBoard, type Pick } from "../src/memory/board";
import { pairs, readable as asRead, rowsOf, words } from "../src/memory/diff";
import { callAll, namesIn, readable } from "../src/memory/naming";
import { mergeNotes, nextId, readNote, rulesWithout, titleFrom, writeNote, POINTER, type Note } from "../src/memory/notes";
import { repoName, skeleton } from "../src/memory/skeleton";

const note = (more: Partial<Note> = {}): Omit<Note, "path"> => ({
  id: "N-004",
  kind: "fix",
  when: "first",
  stage: "new",
  created: "2026-01-15 14:05",
  title: "الرقم في الجدول لا يطابق النص",
  text: "الرقم في الجدول لا يطابق النص\n\nفي الجدول 22 وفي النص 24.",
  about: ["report/PLAN.md#L12", "Q-007"],
  refs: ["P01-002"],
  answers: [],
  ...more,
});

describe("a note on paper", () => {
  test.each<[string, Partial<Note>]>([
    [
      "with everything",
      { quote: "سطر أول\nسطر ثانٍ", reply: "صححته في الجدول.\n\n- وراجعت النص.", stage: "done", replied: "2026-01-16 09:00" },
    ],
    ["of one line", { text: "الرقم في الجدول لا يطابق النص" }],
    [
      "with answers that hold signs of a table",
      {
        kind: "answer",
        title: "أجوبة 2 من الأسئلة",
        text: "",
        answers: [
          { id: "Q-001", text: "", accept: true },
          { id: "Q-002", text: "أزرق | فاتح" },
          { id: "Q-003", text: "نعم، مع هامش", accept: true },
        ],
      },
    ],
    ["whose text looks like front matter", { title: "جرّب هذا", text: "جرّب هذا\n\n---\nid: X\n---" }],
    ["with a colon in what it is about", { about: ["ملف: خاص.md", 'a "b"'] }],
  ])("%s reads back as it was written", (_, more) => {
    const n = note(more),
      back = readNote("notes-to-claude/N-004.md", writeNote(n))!,
      first = n.text.split("\n")[0] === n.title ? n.text.split("\n").slice(1).join("\n").trim() : n.text;
    expect(back).toEqual({ ...n, text: first, path: "notes-to-claude/N-004.md" });
  });
  test("is understood after an assistant wrote its reply by hand", () => {
    const src =
      writeNote(note()).replace("status: new", "status: done\nreplied: 2026-01-16 09:00") + "\n## رد Claude\n\nتم في الصفحة 12.\n";
    expect(readNote("notes-to-claude/N-004.md", src)).toMatchObject({
      stage: "done",
      reply: "تم في الصفحة 12.",
      replied: "2026-01-16 09:00",
    });
  });
  test("is new again only when nothing says otherwise", () => {
    expect(readNote("x/N-1.md", "# عنوان\n")!.stage).toBe("new");
    expect(readNote("x/N-1.md", "# عنوان\n\n## رد Claude\n\nتم.\n")!.stage).toBe("done");
    expect(readNote("x/README.md", "# شرح\n")).toBeUndefined();
  });
  test("shows the furthest stage when it stands on two branches", () => {
    const a = { ...note(), path: "n/N-004.md" },
      b = { ...a, stage: "done" as const, reply: "تم" };
    expect(mergeNotes([[a], [b]])).toEqual([b]);
    expect(mergeNotes([[b], [a]])).toEqual([b]);
  });
  test("takes the number after the highest", () => {
    expect(nextId([])).toBe("N-001");
    expect(nextId(["d/N-009.md", "d/N-012.md", "d/pictures/N-040-1.webp", "d/README.md"])).toBe("N-013");
  });
  test("is titled by its first line", () => {
    expect(titleFrom("- اجعل العنوان أقصر.\nتفاصيل")).toBe("اجعل العنوان أقصر");
    expect(titleFrom("كلمة ".repeat(40)).length).toBeLessThanOrEqual(71);
  });
});

describe("the rules of a project", () => {
  const read = (files: Record<string, string>) => (p: string) => files[p];
  test("need the paragraph wherever an assistant starts", () => {
    expect(rulesWithout(read({ "AGENTS.md": "# أ" }))).toEqual(["AGENTS.md"]);
    expect(rulesWithout(read({ "AGENTS.md": "# أ", "CLAUDE.md": "@AGENTS.md" }))).toEqual(["AGENTS.md"]);
    expect(rulesWithout(read({ "AGENTS.md": "# أ", "CLAUDE.md": "# قواعد أخرى" }))).toEqual(["AGENTS.md", "CLAUDE.md"]);
    expect(rulesWithout(read({ "CLAUDE.md": "# أ" }))).toEqual(["CLAUDE.md"]);
    expect(rulesWithout(read({ "AGENTS.md": `# أ\n${POINTER}`, "CLAUDE.md": "@AGENTS.md" }))).toEqual([]);
  });
});

describe("the board of references", () => {
  const p = (id: string, more: Partial<Pick> = {}): Pick => ({
    id,
    title: `مرجع ${id}`,
    rank: "hint",
    likes: [],
    say: "",
    url: "",
    added: "2026-01-10",
    ...more,
  });
  test("reads back as it was written", () => {
    const list = [
      p("P-1", {
        rank: "lead",
        likes: ["الألوان", "الخط"],
        say: "خذ التدرج\nواترك الخط",
        url: "https://example.com/a?b=1&c=(2)",
        picture: "https://example.com/a.webp",
        card: "https://github.com/x/y/blob/main/cards/a%20b.md",
      }),
      p("R-001", { file: "notes-to-claude/pictures/R-001.webp" }),
      p("P-3", { rank: "avoid", likes: ["الحركة"], title: "ملصق | صيف" }),
    ];
    expect(readBoard(writeBoard(list, "2026-01-10"))).toEqual(list.map((x) => ({ ...x, say: x.say.replace("\n", " ") })));
    expect(readBoard(writeBoard([], "2026-01-10"))).toEqual([]);
  });
  test("joins what changed in two places", () => {
    const was = [p("A"), p("B"), p("C"), p("D")],
      mine = [p("A", { rank: "lead" }), p("C"), p("D", { say: "هنا" }), p("E")],
      theirs = [p("A"), p("B"), p("C", { say: "هناك" }), p("F")];
    // B went here, D went there after it was changed here, E came here, F came there
    expect(mergePicks(was, mine, theirs)).toEqual([
      p("A", { rank: "lead" }),
      p("C", { say: "هناك" }),
      p("F"),
      p("D", { say: "هنا" }),
      p("E"),
    ]);
    expect(mergePicks(was, was, theirs)).toEqual(theirs);
    expect(mergePicks(was, mine, was)).toEqual(mine);
  });
  test("counts what changed", () => {
    expect(changedPicks([p("A"), p("B")], [p("A", { rank: "lead" }), p("C")])).toBe(3);
    expect(changedPicks([p("A")], [{ ...p("A"), added: "2026-02-01" }])).toBe(0);
  });
  test("numbers the reader's own", () => expect(nextOwn([p("P-9"), p("R-007")])).toBe("R-008"));
});

describe("the name of a project", () => {
  test("is what its README calls it, Arabic first and without what it is", () => {
    expect(namesIn("مرسى الواحة | ذاكرة المشروع المشتركة", "marsa")).toEqual(["مرسى الواحة"]);
    expect(namesIn("SpringExpo — معرض الربيع", "SpringExpo")).toEqual(["معرض الربيع", "Spring Expo"]);
    expect(namesIn("README", "x")).toEqual([]);
    expect(namesIn("Harbour District Visual Library", "harbour-district-visual-library")).toEqual(["Harbour District Visual Library"]);
    expect(readable("my-CoolRepo_two")).toBe("my Cool Repo two");
  });
  test("tells two apart that begin alike", () => {
    expect([
      ...callAll([
        { id: "a", repo: "wave-memory", title: "موجة | ذاكرة" },
        { id: "b", repo: "wave-library", title: "موجة | مكتبة الصور" },
        { id: "c", repo: "wave-site", title: "موجة" },
      ]).values(),
    ]).toEqual(["موجة", "مكتبة الصور", "wave site"]);
    expect(callAll([{ id: "a", repo: "wave", title: "موجة" }], ["موجة"]).get("a")).toBe("wave");
  });
});

describe("a change", () => {
  const patch =
    "@@ -1,4 +1,5 @@\n # عنوان\n-- **التالي:** رسم الخريطة\n+- **التالي:** تصدير الخريطة\n+- [x] مراجعة\n \n@@ -20,1 +21,1 @@\n-| أ | 22 |\n+| أ | 24 |";
  test("keeps the numbers of its lines", () =>
    expect(rowsOf(patch).map((r) => [r.kind, r.line])).toEqual([
      ["same", 1],
      ["out", undefined],
      ["in", 2],
      ["in", 3],
      ["same", 4],
      ["gap", undefined],
      ["out", undefined],
      ["in", 21],
    ]));
  test("in Markdown is shown as it reads", () =>
    expect(asRead(rowsOf(patch)).map((r) => [r.kind, r.text, r.look])).toEqual([
      ["same", "عنوان", "head"],
      ["out", "التالي: رسم الخريطة", "item"],
      ["in", "التالي: تصدير الخريطة", "item"],
      ["in", "☑ مراجعة", "item"],
      ["gap", "", undefined],
      ["out", "أ، 22", undefined],
      ["in", "أ، 24", undefined],
    ]));
  test("marks the words that differ", () => {
    const w = words("طول الممشى 22 كم", "طول الممشى 24 كم");
    expect(w.old.filter((x) => x.hit).map((x) => x.text)).toEqual(["22"]);
    expect(w.new.map((x) => x.text).join("")).toBe("طول الممشى 24 كم");
  });
  test("pairs an old line with the new one only when their numbers agree", () => {
    expect(pairs(rowsOf("@@ -1,1 +1,1 @@\n-أ\n+ب"))).toEqual(
      new Map([
        [0, 1],
        [1, 0],
      ]),
    );
    expect(pairs(rowsOf("@@ -1,1 +1,2 @@\n-أ\n+ب\n+ج")).size).toBe(0);
  });
});

describe("a new memory", () => {
  test("starts with files that this site and the assistants read", () => {
    const f = skeleton("معرض الربيع", "", "2026-01-15"),
      paths = f.map((x) => x.path);
    expect(paths).toEqual([
      "START_HERE.md",
      "AGENTS.md",
      "CLAUDE.md",
      "HANDOFF.md",
      "DECISIONS.md",
      "OPEN_QUESTIONS.md",
      "notes-to-claude/README.md",
    ]);
    expect(rulesWithout((p) => f.find((x) => x.path === p)?.text)).toEqual([]);
  });
  test("gets a name GitHub accepts", () => {
    expect(repoName(" Spring Expo 2026! ")).toBe("spring-expo-2026");
    expect(repoName("معرض")).toBe("");
    expect(repoName("..x")).toBe("x");
  });
});
