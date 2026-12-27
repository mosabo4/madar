import { describe, expect, test } from "vitest";
import { bare } from "../src/memory/codes";
import { Doc, introOf } from "../src/memory/dossier";
import { linksOf, parse, readMeta, textOf } from "../src/memory/md";
import { decisionsOf, idCell, idsWithRanges, questionsOf, stateOf, worksOf } from "../src/memory/records";
import { roleOf } from "../src/memory/roles";
import { sessionsOf } from "../src/memory/sessions";
import { cardOf } from "../src/memory/refs";

const one = (path: string, src: string) => [{ path, p: parse(src), role: roleOf(path, "") }];

describe("markdown as data", () => {
  test("keeps the line every block stands on, also under front matter", () => {
    const p = parse('---\nid: X-1\nwords: [أ, "ب، ج"]\n---\n# عنوان\n\nسطر\n\n| أ | ب |\n|---|---|\n| 1 | 2 |\n| 3 | 4 |\n');
    expect(p.meta).toEqual({ id: "X-1", words: ["أ", "ب، ج"] });
    expect(p.title).toBe("عنوان");
    expect(p.heads[0]!.line).toBe(5);
    expect(p.tables[0]!.line).toBe(9);
    expect(p.tables[0]!.rows.map((r) => r.line)).toEqual([11, 12]);
  });
  test("front matter reads quotes, comments and lists", () =>
    expect(readMeta('---\na: "x: y"\nb: 5 # خمسة\nc:\n  - 1\n  - 2\n---\nنص').meta).toEqual({ a: "x: y", b: "5", c: ["1", "2"] }));
  test("never turns text of a file into HTML", () => {
    expect(textOf(parse("قبل <img src=x onerror=alert(1)> بعد").blocks[0]!.t)).toBe("قبل  بعد");
    expect(textOf(parse("`<b>` و &amp;").blocks[0]!.t)).toBe("<b> و &");
  });
  test("finds links inside tables and lists", () =>
    expect(linksOf(parse("- [أ](a.md)\n- [ب](b.md)\n\n| س |\n|---|\n| [ج](c.md#x) |\n")).map((l) => [l.href, l.line])).toEqual([
      ["a.md", 1],
      ["b.md", 2],
      ["c.md#x", 6],
    ]));
});

describe("plain words from markdown", () => {
  test("lose the marks and keep the underscores of a name", () => {
    expect(bare("- راجع `OPEN_QUESTIONS.md` ثم **chapters_v5**")).toBe("راجع OPEN_QUESTIONS.md ثم chapters_v5");
    expect(bare("هذه _كلمة مهمة_ و__أخرى__.")).toBe("هذه كلمة مهمة وأخرى.");
    expect(bare("![صورة](a.png) و[رابط](b.md)")).toBe("صورة ورابط");
  });
  test("a file is called by its heading, also when that is a name with underscores", () => {
    expect(new Doc("a/b.md", "1", "# LATEST_HANDOFF: **اليوم**\n", "main").title).toBe("LATEST_HANDOFF: اليوم");
    expect(new Doc("a/OPEN_QUESTIONS.md", "1", "بلا عنوان\n", "main").title).toBe("OPEN_QUESTIONS");
  });
});

describe("what a project says it is", () => {
  const of = (files: Record<string, string>) =>
    introOf({ docs: new Map(Object.entries(files).map(([p, s]) => [p, new Doc(p, "1", s, "main")])) });
  test("the first sentence of its README, not the badges above it", () =>
    expect(
      of({ "README.md": "# اسم\n\n[![x](https://a.b/c.svg)](https://a.b)\n\nأداة **مجانية** تعدّ المركبات\nفي فيديو.\n\nثم غيره.\n" }),
    ).toBe("أداة مجانية تعدّ المركبات في فيديو."));
  test("one sentence is enough", () =>
    expect(of({ "README.md": "# ا\n\nأداة تعدّ المركبات في الشارع من فيديو v2.1 واحد. هذا المستودع خاص، وفيه الكود.\n" })).toBe(
      "أداة تعدّ المركبات في الشارع من فيديو v2.1 واحد.",
    ));
  test("the Arabic one when there are two", () =>
    expect(of({ "README.md": "# N\n\nA tool that counts cars.\n", "README.ar.md": "# ا\n\nأداة تعدّ المركبات في الشارع.\n" })).toBe(
      "أداة تعدّ المركبات في الشارع.",
    ));
  test("nothing, when it says nothing", () => {
    expect(of({ "README.md": "# اسم فقط\n" })).toBe("");
    expect(of({})).toBe("");
  });
});

describe("codes", () => {
  test("a range names everything in it", () =>
    expect(idsWithRanges("Q-011 إلى Q-014 وQ-020")).toEqual(expect.arrayContaining(["Q-011", "Q-012", "Q-013", "Q-014", "Q-020"])));
  test("a cell of codes is told from a sentence with one", () => {
    expect(idCell("Q-011 وQ-012")).toEqual(["Q-011", "Q-012"]);
    expect(idCell("Q-013 (أ) و(ب)")).toEqual(["Q-013"]);
    expect(idCell("راجع Q-011 أولًا")).toEqual([]);
  });
});

describe("the state of a record", () => {
  test.each([
    ["مفتوح", "open"],
    ["أُغلق 2026-01-15", "closed"],
    ["تم", "closed"],
    ["معتمد", "approved"],
    ["مقترح", "proposed"],
    ["مرفوض", "rejected"],
    ["قيد العمل", "doing"],
    ["Approved by the owner", "approved"],
    ["Superseded by D-004", "rejected"],
    ["In progress", "doing"],
    ["بانتظار الجواب", "open"],
    ["—", undefined],
    ["كلام آخر", undefined],
  ])("%s", (said, state) => expect(stateOf(said)).toBe(state));
  test("half an ending is not an ending", () => {
    expect(stateOf("أُغلق جزء الألوان، وبقي جزء الخطوط")).toBe("open");
    expect(stateOf("أُغلق جزئيًّا")).toBe("open");
  });
});

describe("questions", () => {
  const T = "| ID | السؤال | الأولوية | لماذا مهم | القرار المؤقت | الحالة |\n|---|---|---|---|---|---|\n";
  test("are read with everything the table says", () => {
    const [q] = questionsOf(
      one("OPEN_QUESTIONS.md", `# الأسئلة\n\n${T}| Q-001 | كم طول الممشى؟ | عالية | يحدد الميزانية | 6 كم | مفتوح |\n`),
    );
    expect(q).toMatchObject({
      id: "Q-001",
      text: "كم طول الممشى؟",
      weight: 3,
      why: "يحدد الميزانية",
      interim: "6 كم",
      state: "open",
      place: { path: "OPEN_QUESTIONS.md", line: 5 },
    });
  });
  test("are closed by a later table and by a sentence, and opened again", () => {
    const src = `# الأسئلة\n\n${T}| Q-001 | أ؟ | عالية | | | مفتوح |\n| Q-002 | ب؟ | عالية | | | مفتوح |\n| Q-003 | ج؟ | عالية | | | مفتوح |\n\n## أجوبة 2026-01-12\n\n| السؤال | الجواب |\n|---|---|\n| Q-001 | نعم |\n\nأُغلق Q-002 بعد المراجعة.\n\n- **Q-002:** يبقى السؤال مفتوحًا بعد تغير البيانات.\n`,
      qs = new Map(questionsOf(one("OPEN_QUESTIONS.md", src)).map((q) => [q.id, q]));
    expect(qs.get("Q-001")).toMatchObject({ state: "closed", answer: "نعم", text: "أ؟" });
    expect(qs.get("Q-002")!.state).toBe("open");
    expect(qs.get("Q-003")!.state).toBe("open");
    expect(qs.get("Q-002")!.life).toHaveLength(3);
  });
  test("that a hand-over closed are not asked again", () => {
    const docs = one(
        "OPEN_QUESTIONS.md",
        `# الأسئلة 2026-01-10\n\n| ID | السؤال | القرار المؤقت |\n|---|---|---|\n| Q-001 | أ؟ | ب |\n| Q-002 | ج؟ | د |\n`,
      ),
      log = one("HANDOFF.md", "# التسليم\n\n## 2026-01-14 | مراجعة\n\n- وأُغلق Q-001 في هذه الجلسة.\n");
    expect(questionsOf(docs, log).map((q) => q.state)).toEqual(["closed", "open"]);
  });
  test("whose last word is unclear are left to the reader", () =>
    expect(
      questionsOf(
        one(
          "OPEN_QUESTIONS.md",
          `# الأسئلة\n\n${T}| Q-001 | أ؟ | عالية | | | مفتوح |\n\n## لاحقًا\n\n| ID | الحالة |\n|---|---|\n| Q-001 | عند المصمم |\n`,
        ),
      )[0]!.state,
    ).toBe("unclear"));
});

describe("decisions", () => {
  test("come from tables, dated bullets and single records", () => {
    const list = decisionsOf([
      ...one(
        "DECISIONS.md",
        "# القرارات\n\n| ID | القرار | السبب | الحالة | التاريخ |\n|---|---|---|---|---|\n| D-001 | خط واحد | للوضوح | معتمد | 2026-01-10 |\n| D-002 | لون أزرق | تجربة | مقترح | 2026-01-11 |\n",
      ),
      ...one("decisions/LOG.md", "# سجل\n\n- **2026-01-12 — قائمة قصيرة (معتمدة).** أسرع في الجوال.\n"),
      ...one(
        "adr/0003-one-file.md",
        "# 0003 - ملف واحد لكل ملاحظة\n\nStatus: Accepted\nDate: 2026-01-09\n\n## Context\n\nحتى لا يتعارض كاتبان.\n",
      ),
    ]);
    expect(list.map((d) => [d.date, d.state, d.text])).toEqual([
      ["2026-01-12", "approved", "قائمة قصيرة"],
      ["2026-01-11", "proposed", "لون أزرق"],
      ["2026-01-10", "approved", "خط واحد"],
      ["2026-01-09", "approved", "ملف واحد لكل ملاحظة"],
    ]);
    expect(list[2]).toMatchObject({ id: "D-001", why: "للوضوح", place: { line: 5 } });
  });
  test("never take a question for a decision", () =>
    expect(decisionsOf(one("DECISIONS.md", "# القرارات\n\n| ID | القرار | الحالة |\n|---|---|---|\n| Q-001 | سؤال | مفتوح |\n"))).toEqual(
      [],
    ));
});

describe("work", () => {
  test("comes from tables with a state and from ticked lists", () =>
    expect(
      worksOf(
        one(
          "BACKLOG.md",
          "# الأعمال\n\n| ID | العمل | الحالة |\n|---|---|---|\n| W-01 | رسم الخريطة | قيد العمل |\n\n## قائمة\n\n- [ ] مراجعة النص\n- [x] ترتيب الصور\n- ملاحظة عادية\n",
        ),
      ).map((w) => [w.text, w.state]),
    ).toEqual([
      ["رسم الخريطة", "doing"],
      ["مراجعة النص", "open"],
      ["ترتيب الصور", "closed"],
    ]));
});

describe("sessions", () => {
  const now = new Date(2026, 0, 20);
  test("are the dated parts of a log, the newest first, with what comes next", () => {
    const s = sessionsOf(
      one(
        "HANDOFF.md",
        "# التسليم\n\n## 2026-01-14 | Claude | الخرائط\n\n- **ما أُنجز:** ثلاث خرائط.\n- **التالي:** مراجعة الألوان.\n\n## 2026-01-12\n\nبدأ Claude بقراءة الملفات. ثم كتب الخطة.\n",
      ),
      now,
    );
    expect(s.map((x) => [x.date, x.title, x.name, x.who])).toEqual([
      ["2026-01-14", "الخرائط", "الخرائط", "Claude"],
      ["2026-01-12", "", "بدأ Claude بقراءة الملفات.", "Claude"],
    ]);
    expect(s[0]!.next.map((p) => p.text)).toEqual(["مراجعة الألوان."]);
    expect(s[0]!.points.map((p) => p.label)).toEqual(["ما أُنجز"]);
  });
  test("know a day that is still to come from the day of the work", () =>
    expect(sessionsOf(one("HANDOFF.md", "# التسليم\n\n## 2026-01-14 | الموعد\n\nالتسليم النهائي يوم 2026-03-01.\n"), now)[0]!.until).toBe(
      "2026-01-14",
    ));
});

describe("reference cards", () => {
  test("carry their picture, also when it is a file of the project", () => {
    const card = (seen: string) =>
      cardOf(
        "cards/P01-002.md",
        parse(
          `---\nreference_id: P01-002\ntitle: خريطة خطوط\noriginal_url: https://example.com/a\nvisual_preview: ${seen}\nkeywords: [خرائط, خطوط]\n---\n# خريطة\n\n## ماذا نأخذ\n\nالألوان.\n`,
        ),
      )!;
    expect(card("https://example.com/a.webp")).toMatchObject({
      id: "P01-002",
      picture: "https://example.com/a.webp",
      words: ["خرائط", "خطوط"],
      parts: [{ head: "ماذا نأخذ", text: "الألوان." }],
    });
    expect(card("../media/a.webp").file).toBe("media/a.webp");
  });
  test("never keep an address that could run something", () =>
    expect(cardOf("cards/P01-003.md", parse('---\nid: P01-003\noriginal_url: "javascript:alert(1)"\n---\n# x\n'))!.url).toBe(""));
  test("leave out the empty pattern", () => expect(cardOf("cards/P00-000.md", parse("---\nid: P00-000\n---\n# نموذج\n"))).toBeUndefined());
});
