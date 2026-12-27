import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { FakeGitHub } from "./github.mjs";
import { openCentral, until } from "./device";
import { agent, app, file, rule, starter, task } from "./core/fix";

const HOME = "tester/memory",
  SHELF = "tester/plant-pictures",
  text = (list: { path: string; text: string }[]) => Object.fromEntries(list.map((f) => [f.path, f.text])),
  old = (days: number) => new Date(Date.now() - days * 86_400_000);
let gh: FakeGitHub;
beforeEach(() => {
  gh = new FakeGitHub();
  gh.add(HOME, { about: "ذاكرة" });
  gh.commit(HOME, "ذاكرة فارغة", text(starter()), { date: old(30) });
  gh.commit(
    HOME,
    "أول مشروع",
    {
      ...text([
        app({
          repos: [
            { full: SHELF, role: "مكتبة المراجع البصرية" },
            { full: "tester/code", role: "الكود" },
            { full: "tester/gone-pictures", role: "Library of the old one" },
          ],
        }),
        agent("helper", { names: ["Claude"] }),
        task("water", { status: "review", claimed_by: "agent-helper" }),
        task("publish", { sensitive: true }),
        rule("quiet", "projects/garden", { status: "proposed" }),
        rule("loud", "profile"),
        file("projects/garden/questions/shade.md", {
          id: "question-shade",
          type: "question",
          title: "أي نبتة في الظل؟",
          status: "open",
          priority: "high",
        }),
        file("inbox/hose.md", { id: "inbox-hose", type: "inbox", title: "خرطوم أطول", status: "new" }),
        file(
          "knowledge/general/notes/soil.md",
          { id: "note-soil", type: "note", title: "التربة", domain: ["domain-general"] },
          "تحتاج هواء.",
        ),
      ]),
      "projects/garden/report/soil.md": "# التربة\n\nتحتاج إلى تهوية.\n",
      "projects/garden/OPEN_QUESTIONS.md":
        "# الأسئلة\n\n| ID | السؤال | القرار المؤقت | الأولوية | الحالة |\n|---|---|---|---|---|\n| Q-001 | كم مرة نسقي في الصيف؟ | مرتين | منخفضة | مفتوح |\n| Q-002 | من يسقي في السفر؟ | جار | | مغلق |\n",
    },
    { date: old(20) },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  gh.close();
});
const open = async () => {
  const site = await openCentral(gh),
    [waits, links, library] = await Promise.all([
      import("../src/state/waits"),
      import("../src/state/links"),
      import("../src/state/library"),
    ]);
  await until(() => waits.allSeen.value);
  return { ...site, ...waits, ...links, ...library };
};

describe("what waits for the owner", () => {
  test("is counted once, wherever it is written", async () => {
    const site = await open(),
      by = Object.fromEntries([...site.waitsNow.value].map(([k, l]) => [k, l.map((x) => x.id ?? x.code)]));
    // the weightiest question first, whether it is a record or a line in a table
    expect(by.questions).toEqual(["question-shade", "Q-001"]);
    expect(by.review).toEqual(["task-water"]);
    expect(by.approve!.sort()).toEqual(["rule-quiet", "task-publish"]);
    expect(by.inbox).toEqual(["inbox-hose"]);
    expect(site.waitsCount.value).toBe(6);
    expect(site.waitsIn("garden", "questions").length).toBe(2);
    expect(site.waitsIn("garden", "inbox")).toEqual([]);
  });
  test("goes down by one with every answer, and comes back when it is taken back", async () => {
    const site = await open(),
      back = site.answer("question-shade", "النعناع");
    expect(site.waitsCount.value).toBe(5);
    back();
    expect(site.waitsCount.value).toBe(6);
  });
  test("what was put off comes last for the rest of the day", async () => {
    const site = await open(),
      list = site.waitsNow.value.get("questions")!;
    site.putOff(list[0]!);
    expect(site.inTurn(list).map((x) => x.id ?? x.code)).toEqual(["Q-001", "question-shade"]);
  });
  test("the owner's own words that could not be saved come before two rules that disagree", async () => {
    gh.commit(
      HOME,
      "قاعدتان",
      text([
        rule("wide", "profile", { kind: "mandatory", topic: "digits", value: "latin" }),
        rule("near", "projects/garden", { kind: "mandatory", topic: "digits", value: "arabic" }),
      ]),
    );
    const site = await open();
    expect(site.waitsNow.value.get("clash")!.map((x) => x.key.split(":")[0])).toEqual(["clash"]);
    site.amend("note-soil", { title: "تربتي" });
    gh.commit(
      HOME,
      "مساعد",
      text([file("knowledge/general/notes/soil.md", { id: "note-soil", type: "note", title: "تربتها", domain: ["domain-general"] })]),
    );
    expect((await site.keepNow("note-soil")).at).toBe("held");
    expect(site.waitsNow.value.get("clash")!.map((x) => x.key.split(":")[0])).toEqual(["held", "clash"]);
  });
});

describe("one address for each thing", () => {
  test("a record has its page, a document its own, and what is not there has none", async () => {
    const site = await open(),
      { d } = { d: site.d("garden") };
    expect(site.pageOf(site.rec("project-garden")!)).toBe("#/p/garden");
    expect(site.pageOf(site.rec("domain-design")!)).toBe("#/d/domain-design");
    expect(site.pageOf(site.rec("rule-loud")!)).toBe("#/r/rule-loud");
    expect(site.pageOfPath("projects/garden/tasks/water.md")).toBe("#/r/task-water");
    expect(site.pageOfPath("projects/garden/report/soil.md", 3)).toBe("#/p/garden/file/report/soil.md?line=3");
    expect(site.pageOfPath("projects/garden/")).toBe("#/p/garden");
    expect(site.pageOfPath("system/PROTOCOL.md")).toMatch(/^#\/.*PROTOCOL\.md$/);
    expect(site.pageOfPath("projects/garden/gone.md")).toBeUndefined();
    expect(site.fileHref("garden", d, "tasks/water.md")).toBe("#/r/task-water");
    expect(site.fileHref("garden", d, "report/soil.md")).toBe("#/p/garden/file/report/soil.md");
  });
  test("the page of a record that went leads back to its list", async () => {
    await open();
    const route = await import("../src/state/route"),
      from = (h: string) => {
        route.go("#/", "replace");
        route.go(h, "replace");
        return route.behind.value;
      };
    vi.stubGlobal("scrollY", 0);
    route.beQuiet();
    expect(from("#/r/question-shade")).toBe("#/p/garden/questions");
    expect(from("#/r/agent-helper")).toBe("#/network");
    expect(from("#/r/inbox-hose")).toBe("#/inbox");
    expect(from("#/r/task-water")).toBe("#/l/task?p=garden");
    expect(from("#/r/note-soil")).toBe("#/l/note?d=domain-general");
  });
});

test("the references of a project may stand in a repository of their own, and one that cannot be read says so", async () => {
  gh.add(SHELF);
  gh.commit(SHELF, "بطاقات", {
    "README.md": "# صور\n",
    "cards/V-001.md": "---\nid: V-001\ntitle: ورق عريض\noriginal_url: https://example.org/leaf\n---\n\n## ماذا نأخذ\n\nالأرض البيضاء.\n",
  });
  const site = await open();
  await site.openLibraries();
  // the repository of the code is no library, whatever stands in it
  expect(site.libraries.value.map((x) => [x.full, x.project])).toEqual([
    [SHELF, "garden"],
    ["tester/gone-pictures", "garden"],
  ]);
  const [shelf, gone] = site.libraries.value;
  expect(shelf!.d!.cards.map((c) => c.id)).toEqual(["V-001"]);
  expect(shelf!.lost).toBeUndefined();
  expect(gone!.d).toBeUndefined();
  expect(gone!.lost).toMatch(/\p{L}/u);
});

describe("a record that was changed", () => {
  test("is saved by itself after some seconds, as one commit with the others", async () => {
    const site = await open(),
      auto = await import("../src/state/auto"),
      page = Object.assign(new EventTarget(), { hidden: false }),
      wide = new EventTarget(),
      n = gh.log(HOME).length;
    vi.stubGlobal("document", page);
    vi.stubGlobal("addEventListener", wide.addEventListener.bind(wide));
    vi.stubGlobal("removeEventListener", wide.removeEventListener.bind(wide));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const stop = auto.watchSaves();
    site.decide("rule-quiet", "approved");
    site.answer("question-shade", "النعناع");
    await vi.advanceTimersByTimeAsync(auto.WAIT - 500);
    expect(gh.log(HOME).length).toBe(n);
    await vi.advanceTimersByTimeAsync(1000);
    vi.useRealTimers();
    await until(() => !site.pushing.value && !site.changes.value.length);
    expect(gh.log(HOME).length).toBe(n + 1);
    expect(gh.read(HOME, "projects/garden/rules/quiet.md")).toMatch(/^status: approved$/m);
    expect(gh.read(HOME, "projects/garden/questions/shade.md")).toMatch(/^status: answered$/m);
    stop();
  });
});
