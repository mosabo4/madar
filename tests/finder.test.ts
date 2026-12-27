import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { openCentral, until } from "./device";
import { FakeGitHub } from "./github.mjs";
import { agent, app, rule, starter } from "./core/fix";

const HOME = "tester/memory",
  text = (list: { path: string; text: string }[]) => Object.fromEntries(list.map((f) => [f.path, f.text]));
let gh: FakeGitHub;
beforeEach(() => {
  gh = new FakeGitHub();
  gh.add(HOME);
  gh.commit(HOME, "ذاكرة فارغة", text(starter()), { date: new Date(Date.now() - 20 * 86_400_000) });
  gh.commit(HOME, "أول مشروع", {
    ...text([
      app(),
      agent("helper", { names: ["Claude"] }),
      rule("quiet", "knowledge/design", { title: "لا زحام في الصفحة", status: "proposed", source: [{ who: "agent-helper" }] }),
    ]),
    "projects/garden/img/plan.png": "png",
    "projects/garden/docs/guide.md": "# دليل السقي\n\nالتربة الطينية تحتاج إلى تهوية.\n",
    "projects/garden/OPEN_QUESTIONS.md":
      "# الأسئلة\n\n| ID | السؤال | القرار المؤقت | الحالة |\n|---|---|---|---|\n| Q-001 | كم مرة نسقي في الصيف؟ | مرتين | مفتوح |\n",
  });
});
afterEach(() => gh.close());

describe("the search of the whole memory", () => {
  test("reaches records, table lines, documents, pictures and changes, and every line leads to its own page", async () => {
    const site = await openCentral(gh);
    await site.openProject("garden");
    await until(() => site.files.value.garden?.d?.whole);
    const f = await import("../src/state/finder"),
      first = (q: string, n = {}) => {
        const h = f.seek(q, n, 60)[0];
        return h && [f.kindOfHit(h), f.pageOfHit(h), f.homeOfHit(h)];
      };
    expect(first("زحام")).toEqual(["قاعدة", "#/r/rule-quiet", "domain-design"]);
    expect(first("نسقي في الصيف")).toEqual(["سؤال", "#/p/garden/questions?id=Q-001", "project-garden"]);
    expect(first("الطينية")).toEqual(["ملف", "#/p/garden/file/docs/guide.md?line=3", "project-garden"]);
    expect(first("plan.png")).toEqual(["ملف", "#/p/garden/file/img/plan.png", "project-garden"]);
    expect(first("حديقتي", { types: ["project"] })).toEqual(["مشروع", "#/p/garden", "project-garden"]);
    expect(first("أول مشروع", { types: ["commit"] })?.[0]).toBe("تعديل");
    // a question that waits in a table is found by the same state as one that is a record
    expect(f.seek("", { types: ["question"], status: "open" }, 60).map((h) => h.more?.words)).toEqual(["Q-001"]);
    expect(f.seek("", { project: "project-garden", types: ["file"] }, 60).map((h) => h.path)).toEqual(
      expect.arrayContaining(["projects/garden/docs/guide.md", "projects/garden/img/plan.png"]),
    );
    // nothing is told twice: the line of the question is not also a passage of its file
    expect(f.seek("نسقي في الصيف", {}, 60)).toHaveLength(1);
  });
});
