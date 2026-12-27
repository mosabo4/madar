import { describe, expect, test } from "vitest";
import type { Data } from "../src/core/front";
import { all, type Rec } from "../src/core/memory";
import { levelsOf, parse } from "../src/memory/md";
import { mix, uncovered } from "../src/memory/mixed";
import { hides, recordsIn, sectionsOf } from "../src/memory/sections";
import { guess, sayOf } from "../src/memory/guess";
import {
  brief,
  factsOf,
  groupsOf,
  inArea,
  ofProject,
  tally,
  tiesOf,
  topsOf,
  unlink,
  waitsForYou,
  wordOf,
  type Now,
} from "../src/memory/tell";
import { dirOf, objOf, waitWord } from "../src/words";
import { app, agent, file, memory, rule, task, TODAY } from "./core/fix";

const at: Now = { today: TODAY, now: `${TODAY}T10:00:00Z` },
  note = (slug: string, more: Data = {}, body = "") =>
    file(
      `knowledge/general/notes/${slug}.md`,
      { id: `note-${slug}`, type: "note", title: slug, domain: ["domain-general"], ...more },
      body,
    );

describe("a record in a line", () => {
  test("says its first sentence, without marks, tables or its own title", () => {
    const m = memory(
      app(),
      note("a", { title: "ري الصباح" }, "| أ | ب |\n|---|---|\n| 1 | 2 |\n\n- **يُسقى** [[project-garden]] قبل [الشروق](x.md)\n"),
      note("b", { title: "ري المساء" }, "ري المساء\n"),
    );
    expect(brief(m, m.records.get("note-a")!)).toBe("يُسقى حديقتي قبل الشروق");
    // what only repeats the title is not a second line
    expect(brief(m, m.records.get("note-b")!)).toBe("");
    expect(brief(m, m.records.get("project-garden")!)).toBe("تطبيق يتابع سقي النباتات");
    expect(unlink(m, "حسب [[project-garden|التطبيق]] و[[rule-gone]]")).toBe("حسب التطبيق وrule-gone");
  });
  test("says at its end what the heading above it does not", () => {
    const m = memory(
        app(),
        agent("codex", { title: "Codex" }),
        task("held", { status: "claimed", claimed_by: "agent-codex", claim_until: `${TODAY}T12:00:00Z` }),
        task("over", { status: "claimed", claimed_by: "agent-codex", claim_until: `${TODAY}T09:00:00Z` }),
        task("ask", { sensitive: true }),
        task("yes", { sensitive: true, ok: "given", priority: "high" }),
        task("due", { due: "2026-06-20" }),
        rule("brief", "profile", { until: "2026-06-30" }),
        rule("gone", "profile", { until: "2026-06-01" }),
      ),
      word = (id: string) => wordOf(m, m.records.get(id)!, at);
    expect(["held", "over", "ask", "yes", "due"].map((x) => word(`task-${x}`))).toEqual([
      "Codex",
      "",
      "تنتظر موافقتك",
      "أولوية عالية",
      "حتى 20 يونيو",
    ]);
    expect(["brief", "gone"].map((x) => word(`rule-${x}`))).toEqual(["حتى 30 يونيو", "انتهت في 1 يونيو"]);
  });
});

describe("a list in its parts", () => {
  const keys = (type: string, m = memory()) => groupsOf(m, type, all(m, type), at).map((g) => [g.key, g.list.length, g.fold]);
  test("what waits for the owner comes first, and what is over is folded", () => {
    const m = memory(
      rule("a", "profile", { status: "proposed" }),
      rule("b", "profile", { kind: "mandatory" }),
      rule("c", "profile"),
      rule("d", "profile", { until: "2026-06-01" }),
      rule("e", "profile", { status: "paused" }),
    );
    expect(keys("rule", m)).toEqual([
      ["offered", 1, false],
      ["mandatory", 1, false],
      ["default", 1, false],
      ["paused", 1, true],
      ["over", 1, true],
    ]);
    expect(tally(m, "rule", all(m, "rule"), at)).toEqual({ n: 3, hot: 1 });
  });
  test("a task whose claim ran out stands with the open ones again", () => {
    const claim = { status: "claimed", claimed_by: "agent-codex" };
    const m = memory(
      app(),
      agent("codex"),
      task("a", { ...claim, claim_until: `${TODAY}T12:00:00Z`, when: "now" }),
      task("b", { ...claim, claim_until: `${TODAY}T09:00:00Z`, when: "now" }),
      task("c", { status: "review", claimed_by: "agent-codex" }),
      task("d", { sensitive: true }),
      task("e", { status: "done" }),
    );
    expect(keys("task", m)).toEqual([
      ["review", 1, false],
      ["leave", 1, false],
      ["busy", 1, false],
      ["now", 1, false],
      ["done", 1, true],
    ]);
    expect(
      all(m, "task")
        .filter(waitsForYou)
        .map((r) => r.id)
        .sort(),
    ).toEqual(["task-c", "task-d"]);
  });
  test("the ordinary ones need no name and come first, and a value that nobody foresaw is shown", () => {
    const pattern = (slug: string, more: Data = {}) =>
        file(`knowledge/design/patterns/${slug}.md`, { id: `pattern-${slug}`, type: "pattern", title: slug, ...more }),
      m = memory(pattern("a", { status: "maybe" }), pattern("b"), pattern("c", { status: "odd" }), pattern("d", { status: "old" }));
    expect(groupsOf(m, "pattern", all(m, "pattern"), at).map((g) => [g.key, g.title, g.fold])).toEqual([
      ["", "", false],
      ["maybe", "للتجربة", false],
      ["old", "تُرك", true],
      ["odd", "odd", false],
    ]);
  });
});

test("the fields a form asks for are read first, and what only a program needs is left out", () => {
  const m = memory(
      app(),
      file("projects/garden/ideas/drip.md", {
        id: "idea-drip",
        type: "idea",
        title: "ري بالتنقيط",
        status: "new",
        tags: ["ماء"],
        reason: "يوفر الماء",
        created: "2026-05-02",
      }),
    ),
    { first, rest } = factsOf(m, m.records.get("idea-drip")!);
  expect([...first, ...rest].map((f) => f.key)).not.toContain("status");
  expect(rest.map((f) => f.key)).toEqual(expect.arrayContaining(["tags", "created"]));
  expect(first.every((f) => !["tags", "created", "id", "title"].includes(f.key))).toBe(true);
});

describe("areas", () => {
  test("a rule of one project is read in that project, and what it taught in the area too", () => {
    const m = memory(
      app(),
      rule("mine", "projects/garden", { domain: ["domain-design"] }),
      rule("all", "knowledge/design"),
      file("projects/garden/lessons/wind.md", { id: "lesson-wind", type: "lesson", title: "الريح", domain: ["domain-design"] }),
    );
    expect(
      inArea(m, "domain-design")
        .map((r) => r.id)
        .sort(),
    ).toEqual(["lesson-wind", "rule-all"]);
  });
  test("two areas under each other do not vanish both", () => {
    const area = (slug: string, more: Data) =>
        file(`knowledge/${slug}/README.md`, { id: `domain-${slug}`, type: "domain", title: slug, ...more }),
      m = memory(
        area("x", { parent: "domain-y" }),
        area("y", { parent: "domain-x" }),
        area("z", { parent: "domain-design" }),
        area("off", { hide: true }),
      ),
      ids = topsOf(m).map((d) => d.id);
    expect(ids).toEqual(expect.arrayContaining(["domain-x", "domain-y", "domain-design"]));
    expect(ids).not.toContain("domain-z");
    expect(ids).not.toContain("domain-off");
  });
});

describe("what belongs to a project", () => {
  test("a section shows its folder, its kind and what was put into it by name", () => {
    const m = memory(
        app({
          sections: [{ title: "المقابلات", folder: "./talks/" }, { title: "الأفكار", type: "idea" }, { folder: "no-title" }],
          hide: ["issue"],
        }),
        file("projects/garden/ideas/a.md", { id: "idea-a", type: "idea", title: "أ" }),
        file("projects/garden/ideas/b.md", { id: "idea-b", type: "idea", title: "ب", section: "المواسم" }),
        file("projects/garden/tasks/c.md", { id: "task-c", type: "task", title: "ج", section: "المقابلات" }),
      ),
      p = m.records.get("project-garden")!,
      list = sectionsOf(m, p);
    expect(list).toEqual([
      { title: "المقابلات", folder: "talks", told: true },
      { title: "الأفكار", type: "idea", told: true },
      { title: "المواسم", told: false },
    ]);
    expect(list.map((s) => recordsIn(m, p, s).map((r) => r.id))).toEqual([["task-c"], ["idea-a", "idea-b"], ["idea-b"]]);
    expect([hides(p, "issue"), hides(p, "idea")]).toEqual([true, false]);
  });
  test("the patterns it was drawn with are its own as well, each once", () => {
    const m = memory(
      app(),
      file("knowledge/design/patterns/grid.md", { id: "pattern-grid", type: "pattern", title: "شبكة", used_in: ["project-garden"] }),
      file("knowledge/design/patterns/list.md", {
        id: "pattern-list",
        type: "pattern",
        title: "قائمة",
        used_in: ["project-garden"],
        projects: ["project-garden"],
      }),
    );
    expect(
      ofProject(m, "project-garden")
        .map((r) => r.id)
        .sort(),
    ).toEqual(["pattern-grid", "pattern-list"]);
    expect(tiesOf(m, m.records.get("project-garden")!).map((r) => r.id)).toEqual(expect.arrayContaining(["pattern-grid", "domain-design"]));
  });
  test("a record that carries the code of a line in a table stands for it", () => {
    const rec = (id: string, code?: string) => ({ id, data: code ? { code } : {} }) as unknown as Rec,
      rows = [{ id: "D-001" }, { id: "D-002" }],
      left = uncovered(rows, [rec("decision-a", " D-001 "), rec("decision-b")]);
    expect(left).toEqual([{ id: "D-002" }]);
    const piles = mix(
      [
        ["approved", "معتمدة"],
        ["rejected", "مرفوضة", true],
      ],
      [
        { key: "approved", title: "", fold: false, list: [rec("decision-a", "D-001")] },
        { key: "odd", title: "غيرها", fold: false, list: [rec("decision-b")] },
      ],
      new Map([["rejected", left]]),
    );
    expect(piles.map((p) => [p.title, p.fold, p.list.length])).toEqual([
      ["معتمدة", false, 1],
      ["مرفوضة", true, 1],
      ["غيرها", false, 1],
    ]);
  });
});

describe("where a few words belong", () => {
  const m = memory(app({ aliases: ["Garden"] })),
    of = (s: string) => guess(m, s);
  test("a word that commands, an address, a question", () => {
    expect(of("لا تستخدم لونين متقاربين في صفحة واحدة").types[0]).toBe("rule");
    expect(of("https://example.org/grid شبكة الصفحات").types[0]).toBe("resource");
    expect(of("هل نضيف صفحة للطقس؟").types).toContain("question");
    expect(of("الضوء من الشرق").types).toEqual(["note"]);
  });
  test("the project that is named, also by another name of it", () => {
    expect(of("أصلح شاشة حديقتي").project).toBe("project-garden");
    expect(of("fix the garden screen").project).toBe("project-garden");
    expect(of("أصلح الشاشة").project).toBeUndefined();
  });
  test("the area whose words are in it", () => expect(of("الخرائط تحتاج طبقات في GIS").domain).toBe("domain-gis"));
  test("what a kind says of one of its choices", () => {
    const say = "إلزامية: لا تُتجاوز. افتراضية: يُعمل بها ما لم توجد تعليمة أخص.";
    expect([sayOf(say, "إلزامية"), sayOf(say, "افتراضية"), sayOf(say, "غيرها"), sayOf(undefined, "أ")]).toEqual([
      "لا تُتجاوز",
      "يُعمل بها ما لم توجد تعليمة أخص",
      "",
      "",
    ]);
  });
});

test("headings begin below the page's own and leave no level out", () => {
  const levels = (src: string) => [...levelsOf(parse(src).blocks).values()];
  expect(levels("# أ\n\n## ب\n\n### ج\n\n## د\n")).toEqual([2, 3, 4, 3]);
  expect(levels("### أ\n\n##### ب\n\n### ج\n\n# د\n")).toEqual([2, 3, 2, 2]);
  expect(levels("نص بلا عناوين\n")).toEqual([]);
});

describe("words", () => {
  test("the name of a kind after a verb", () =>
    expect(["قرار", "نمط تصميمي", "جلسة عمل", "خطأ", "مورد"].map(objOf)).toEqual(["قرارًا", "نمطًا تصميميًا", "جلسة عمل", "خطأً", "موردًا"]));
  test("a number that waits, without its noun", () =>
    expect([1, 2, 3, 12].flatMap((n) => [waitWord(n, false), waitWord(n, true)])).toEqual([
      "واحد ينتظرك",
      "واحدة تنتظرك",
      "اثنان ينتظرانك",
      "اثنتان تنتظرانك",
      "3 تنتظرك",
      "3 تنتظرك",
      "12 ينتظرك",
      "12 تنتظرك",
    ]));
  test("an Arabic name with Latin words in it reads from the right", () => {
    expect(dirOf("هوية Traffic Counter Studio")).toBe("rtl");
    expect(dirOf("Harbour District Library")).toBe("ltr");
    expect(dirOf("انسخ `npm run tool`")).toBe("rtl");
    expect(dirOf("«عنوان» in the README file of the site")).toBe("ltr");
    expect(dirOf("2040", "ltr")).toBe("ltr");
  });
});
