import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { writeFront } from "../src/core/front";
import { kindFolders, isRecordPath, pickPlace } from "../src/memory/central";
import type { Held } from "../src/github/types";
import { answerFrom, openCentral } from "./device";
import { FakeGitHub } from "./github.mjs";
import { SCHEMAS, agent, app, rule, starter, task } from "./core/fix";

const HOME = "tester/memory";
const text = (list: { path: string; text: string }[]) => Object.fromEntries(list.map((f) => [f.path, f.text]));
const old = (days: number) => new Date(Date.now() - days * 86_400_000);
let gh: FakeGitHub;
beforeEach(() => {
  gh = new FakeGitHub();
  gh.add("tester/other", { pushedAt: "2026-05-01T00:00:00Z" });
  gh.commit("tester/other", "بداية", { "README.md": "# مستودع آخر\n" }, { date: old(40) });
  gh.add(HOME, { about: "ذاكرة" });
  gh.commit(HOME, "ذاكرة فارغة", text(starter()), { date: old(30) });
  gh.commit(
    HOME,
    "أول مشروع",
    {
      ...text([
        app(),
        agent("helper", { names: ["Claude"] }),
        task("water", { when: "now" }),
        rule("quiet", "projects/garden", { project: "project-garden" }),
      ]),
      "projects/garden/report/notes.md": "# ملاحظات البحث\n\nالتربة الطينية تحتاج إلى تهوية.\n",
      "projects/garden/OPEN_QUESTIONS.md":
        "# الأسئلة\n\n| ID | السؤال | القرار المؤقت | الحالة |\n|---|---|---|---|\n| Q-001 | كم مرة نسقي في الصيف؟ | مرتين | مفتوح |\n",
    },
    { date: old(20) },
  );
});
afterEach(() => gh.close());
const held = (full: string, branch: string, date: string, main = "main"): Held => ({
  full,
  branch,
  head: `${full}${branch}`,
  date,
  text: JSON.stringify({ branch: main }),
});

describe("finding the memory", () => {
  test("the branch that its settings name comes first, and while it is not there, the one that moved last", () => {
    expect(pickPlace([])).toBeUndefined();
    expect(pickPlace([held("a/m", "work", "2026-06-02"), held("a/m", "older", "2026-06-01")])).toEqual({ full: "a/m", branch: "work" });
    expect(pickPlace([held("a/m", "work", "2026-06-02"), held("a/m", "main", "2026-05-01")])).toEqual({ full: "a/m", branch: "main" });
  });
  test("of two memories, the one in use", () => {
    expect(pickPlace([held("a/left", "main", "2026-01-01"), held("a/used", "main", "2026-06-01")])?.full).toBe("a/used");
  });
  test("where records stand is told by the kinds themselves", () => {
    const f = kindFolders(SCHEMAS),
      own = new Map([["garden", new Set(["plants"])]]),
      is = (p: string) => isRecordPath(p, f, own);
    expect(is("projects/garden/README.md")).toBe(true);
    expect(is("projects/garden/tasks/x.md")).toBe(true);
    expect(is("projects/garden/plants/x.md")).toBe(true);
    expect(is("projects/other/plants/x.md")).toBe(false);
    expect(is("projects/garden/report/x.md")).toBe(false);
    expect(is("knowledge/design/rules/x.md")).toBe(true);
    expect(is("inbox/x.md")).toBe(true);
    expect(is("README.md")).toBe(false);
  });
});

describe("the site on a central memory", () => {
  test("finds it by itself, and takes the projects from it", async () => {
    const site = await openCentral(gh);
    expect(site.phase.value).toBe("in");
    expect(site.place.value).toEqual({ full: HOME, branch: "main" });
    expect(site.projects.value.map((p) => [p.id, p.name, p.root])).toEqual([["garden", "حديقتي", "projects/garden"]]);
    expect(site.config.value.name).toBeTruthy();
    expect(site.all("domain").length).toBe(13);
    expect(site.rec("task-water")?.project).toBe("project-garden");
    expect(site.canChange.value).toBe(true);
  });
  test("a table of questions in a document of the project is read without opening the project", async () => {
    const site = await openCentral(gh),
      d = site.d("garden");
    expect(d.whole).toBe(false);
    expect([...d.docs.values()].map((x) => x.path)).toEqual(["OPEN_QUESTIONS.md"]);
    expect(site.waitingAll.value[0]!.list.map((q) => q.id)).toEqual(["Q-001"]);
    await site.openProject("garden");
    expect(site.d("garden").whole).toBe(true);
    expect([...site.d("garden").docs.values()].map((x) => [x.path, x.role])).toContainEqual(["tasks/water.md", "record"]);
    expect([...site.d("garden").docs.values()].map((x) => x.path)).toContain("report/notes.md");
    // what was opened can be searched
    expect(site.central.value!.docs.has("projects/garden/report/notes.md")).toBe(true);
  });
  test("a new project and a new area appear without any change to the site", async () => {
    const site = await openCentral(gh);
    gh.commit(
      HOME,
      "جديد",
      text([
        {
          path: "projects/kitchen/README.md",
          text: writeFront({ id: "project-kitchen", type: "project", title: "المطبخ", about: "وصفات", status: "idea" }, ""),
        },
        {
          path: "knowledge/music/README.md",
          text: writeFront({ id: "domain-music", type: "domain", title: "الموسيقى", about: "سماع" }, ""),
        },
      ]),
    );
    await site.refresh();
    expect(site.projects.value.map((p) => p.name)).toEqual(["حديقتي", "المطبخ"]);
    expect(site.projects.value[0]!.color).not.toBe(site.projects.value[1]!.color);
    expect(site.all("domain").map((d) => d.title)).toContain("الموسيقى");
  });
  test("a section of its own in a project is read as records", async () => {
    gh.commit(HOME, "قسم", {
      ...text([app({ sections: [{ title: "النباتات", folder: "plants", type: "note" }] })]),
      "projects/garden/plants/mint.md": writeFront({ id: "note-mint", type: "note", title: "النعناع", kind: "fact" }, "يحب الظل."),
    });
    const site = await openCentral(gh);
    expect(site.rec("note-mint")).toMatchObject({ title: "النعناع", project: "project-garden" });
  });
  test("what did not change is not asked for again, and a later visit shows it at once", async () => {
    const site = await openCentral(gh);
    gh.asked = [];
    await site.refresh();
    expect(gh.asked.filter((a) => /graphql|blobs|trees/.test(a.path))).toEqual([]);
    gh.commit(HOME, "تعديل", text([task("water", { when: "later" })]));
    gh.asked = [];
    await site.refresh();
    expect(site.rec("task-water")?.data.when).toBe("later");
    expect(gh.asked.filter((a) => /blobs/.test(a.path)).length).toBeLessThanOrEqual(1);
    gh.trouble = () => "offline";
    const later = await openCentral(gh, { again: true });
    expect(later.projects.value.map((p) => p.name)).toEqual(["حديقتي"]);
    expect(later.rec("task-water")?.data.when).toBe("later");
    expect(later.stopped.value?.kind).toBe("offline");
  });
  test("the memory moves to its own branch, and the site goes with it", async () => {
    gh.close();
    gh = new FakeGitHub();
    gh.add(HOME);
    gh.commit(HOME, "قديم", { "README.md": "# قديم\n" }, { date: old(60) });
    gh.commit(HOME, "ذاكرة", { ...text(starter()), ...text([app()]) }, { branch: "work", date: old(3) });
    const site = await openCentral(gh);
    expect(site.place.value).toEqual({ full: HOME, branch: "work" });
    gh.commit(HOME, "وصلت", { ...text(starter()), ...text([app({ title: "الحديقة" })]) });
    await site.refresh();
    expect(site.place.value).toEqual({ full: HOME, branch: "main" });
    expect(site.projects.value[0]!.name).toBe("الحديقة");
  });
  test("an earlier day is shown as it was, and cannot be changed", async () => {
    const site = await openCentral(gh);
    gh.commit(HOME, "اليوم", text([app({ title: "حديقة اليوم" })]));
    await site.refresh();
    expect(site.projects.value[0]!.name).toBe("حديقة اليوم");
    const day = old(10).toISOString().slice(0, 10);
    expect(await site.seeDay(day)).toBe(true);
    expect(site.projects.value[0]!.name).toBe("حديقتي");
    expect(site.today()).toBe(day);
    expect(site.canChange.value).toBe(false);
    expect(await site.seeDay("2020-01-01")).toBe(false);
    site.leavePast();
    expect(site.projects.value[0]!.name).toBe("حديقة اليوم");
    expect(site.canChange.value).toBe(true);
  });
  test("the newest changes are kept with who made them, and the files of the last week are new", async () => {
    gh.commit(HOME, "عمل اليوم", text([task("prune")]), { author: "Claude" });
    const site = await openCentral(gh);
    expect(site.acts.value.list[0]).toMatchObject({ title: "عمل اليوم", author: "Claude" });
    expect([...site.fresh.value]).toEqual(["projects/garden/tasks/prune.md"]);
  });
  test("without a memory the projects are chosen by hand as before", async () => {
    gh.close();
    gh = new FakeGitHub();
    gh.add("tester/other");
    gh.commit("tester/other", "بداية", { "README.md": "# مشروع\n" });
    const site = await openCentral(gh);
    expect(site.phase.value).toBe("choose");
    expect(site.centered.value).toBe(false);
    // it is made meanwhile, and found when asked
    gh.add(HOME);
    gh.commit(HOME, "ذاكرة", { ...text(starter()), ...text([app()]) });
    expect(await site.lookAgain()).toBe(true);
    await site.settled();
    expect(site.projects.value.map((p) => p.name)).toEqual(["حديقتي"]);
  });
  test("a file whose head cannot be read breaks nothing and is reported", async () => {
    gh.commit(HOME, "خطأ", { "projects/garden/tasks/bad.md": "---\nid: [\n---\n\nنص\n", "projects/garden/tasks/plain.md": "بلا رأس\n" });
    const site = await openCentral(gh);
    expect(site.rec("task-water")).toBeTruthy();
    expect(site.m().troubles.map((t) => t.path)).toContain("projects/garden/tasks/bad.md");
  });
  test("two people on two computers see the same memory", async () => {
    const one = await openCentral(gh);
    gh.commit(HOME, "من جهاز آخر", text([task("feed")]));
    answerFrom(gh);
    await one.refresh();
    expect(one.rec("task-feed")).toBeTruthy();
  });
});
