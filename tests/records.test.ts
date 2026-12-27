import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { readFront } from "../src/core/front";
import { openCentral, until } from "./device";
import { FakeGitHub } from "./github.mjs";
import { agent, app, rule, starter, task, file } from "./core/fix";

const HOME = "tester/memory",
  WATER = "projects/garden/tasks/water.md",
  ASK = "projects/garden/questions/soil.md";
const text = (list: { path: string; text: string }[]) => Object.fromEntries(list.map((f) => [f.path, f.text]));
let gh: FakeGitHub;
beforeEach(() => {
  gh = new FakeGitHub();
  gh.add(HOME);
  gh.commit(HOME, "ذاكرة", {
    ...text(starter()),
    ...text([
      app(),
      agent("helper"),
      task("water", { when: "next", status: "review", claimed_by: "agent-helper" }),
      rule("quiet", "projects/garden", { project: "project-garden", status: "proposed", source: [{ who: "agent-helper" }] }),
      file(ASK, { id: "question-soil", type: "question", title: "ما التربة؟", status: "open", interim: "رملية", created: "2026-05-04" }),
      file("inbox/note.md", { id: "inbox-note", type: "inbox", title: "فكرة سريعة", status: "new", created: "2026-05-05" }, "ري بالتنقيط"),
    ]),
  });
});
afterEach(() => gh.close());
const at = (path: string) => readFront(gh.read(HOME, path))!;
/** Lets somebody else act at the last moment, just before the branch is moved. */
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

describe("writing into the central memory", () => {
  test("a new record is shown at once, and saved as a file that anybody can read", async () => {
    const site = await openCentral(gh),
      { id, faults } = site.make(
        "idea",
        { title: "ري بالتنقيط", text: "يوفر الماء", certainty: "confirmed", source: [{ who: "owner" }] },
        { project: "project-garden" },
      );
    expect(faults).toEqual([]);
    expect(site.rec(id)).toMatchObject({ title: "ري بالتنقيط", project: "project-garden", body: "يوفر الماء" });
    expect(gh.paths(HOME).filter((p) => p.includes("/ideas/"))).toEqual([]);
    expect(await site.keepNow(id)).toEqual({ at: "saved", id });
    const path = site.rec(id)!.path;
    expect(path).toBe("projects/garden/ideas/ri-b-al-tnqit.md");
    expect(at(path)).toMatchObject({ data: { id, type: "idea", title: "ري بالتنقيط", by: "owner" }, body: "يوفر الماء\n" });
    expect(gh.log(HOME)[0]).toBe("فكرة: ري بالتنقيط");
    expect(site.changes.value).toEqual([]);
    await site.settled();
    expect(site.rec(id)?.title).toBe("ري بالتنقيط");
  });
  test("what is missing is named, and nothing is written", async () => {
    const site = await openCentral(gh),
      made = site.make("rule", { title: "" }, {});
    expect(made.faults.length).toBeGreaterThan(0);
    expect(site.changes.value).toEqual([]);
  });
  test("several changes make one commit, and undoing one leaves no trace", async () => {
    const site = await openCentral(gh);
    site.answer("question-soil", "طينية");
    const undo = site.amend("task-water", { when: "now" });
    site.decide("rule-quiet", "approved");
    undo();
    expect(site.changes.value).toHaveLength(2);
    const before = gh.log(HOME).length;
    expect(await site.keepNow()).toMatchObject({ at: "saved" });
    expect(gh.log(HOME).length).toBe(before + 1);
    expect(gh.log(HOME)[0]).toBe("تعديلان من الموقع");
    expect(at(ASK).data).toMatchObject({ status: "answered", answer: "طينية" });
    expect(at(ASK).data.source).toEqual([{ who: "owner", quote: "طينية", where: "موقع الذاكرة", date: expect.any(String) }]);
    expect(at("projects/garden/rules/quiet.md").data).toMatchObject({ status: "approved", certainty: "confirmed" });
    expect(at(WATER).data.when).toBe("next");
  });
  test("a pressed button is not written down as words of the owner", async () => {
    const site = await openCentral(gh);
    site.decide("rule-quiet", "approved");
    await site.keepNow();
    const { source } = at("projects/garden/rules/quiet.md").data as { source: Record<string, string>[] };
    expect(source.at(-1)).toEqual({ who: "owner", where: "موقع الذاكرة", date: expect.any(String) });
  });
  test("undoing after the save writes the old value back", async () => {
    const site = await openCentral(gh),
      undo = site.amend("task-water", { when: "now" });
    await site.keepNow();
    expect(at(WATER).data.when).toBe("now");
    undo();
    expect(site.rec("task-water")!.data.when).toBe("next");
    await site.keepNow();
    expect(at(WATER).data.when).toBe("next");
  });
  test("accepting what stood there meanwhile makes it the answer", async () => {
    const site = await openCentral(gh);
    site.answer("question-soil", "", true);
    await site.keepNow();
    expect(at(ASK).data).toMatchObject({ status: "answered", answer: "رملية" });
  });
  test("finished work goes back with what is still to do, and the agent gets a review", async () => {
    const site = await openCentral(gh);
    site.judge("task-water", false, "الجدول ناقص", 2);
    await site.keepNow();
    expect(at(WATER)).toMatchObject({ data: { status: "open", when: "now" }, body: expect.stringContaining("الجدول ناقص") });
    expect(at(WATER).data.claimed_by).toBeUndefined();
    const [r] = site.all("review");
    expect(r).toMatchObject({
      path: expect.stringMatching(/^agents\/helper\/reviews\//),
      data: { verdict: "changes", rating: 2, about: "task-water" },
    });
    const site2 = await openCentral(gh);
    site2.judge("task-water", true);
    await site2.keepNow();
    expect(at(WATER).data).toMatchObject({ status: "done" });
    expect(site2.all("review")).toHaveLength(1);
  });
  test("something from the inbox becomes a record, and the inbox says which", async () => {
    const site = await openCentral(gh),
      { id } = site.sortOut("inbox-note", "idea", { title: "ري بالتنقيط", text: "ري بالتنقيط" }, { project: "project-garden" });
    await site.keepNow();
    expect(at("inbox/note.md").data).toMatchObject({ status: "sorted", became: id });
    expect(site.rec(id)).toMatchObject({ type: "idea", project: "project-garden" });
    expect(
      site
        .m()
        .back.get("inbox-note")!
        .map((t) => t.from),
    ).toContain(id);
  });
  test("links are written on one side and found from both", async () => {
    const site = await openCentral(gh);
    site.link("task-water", "question-soil", true);
    await site.keepNow();
    expect(at(WATER).data.links).toEqual(["question-soil"]);
    expect(
      site
        .m()
        .back.get("question-soil")!
        .map((t) => t.from),
    ).toContain("task-water");
    site.link("task-water", "question-soil", false);
    await site.keepNow();
    expect(at(WATER).data.links).toBeUndefined();
  });
  test("a picture is saved beside its record, in the same commit", async () => {
    const site = await openCentral(gh),
      before = gh.log(HOME).length,
      r = await site.makeNow("showcase", { title: "صفحة هادئة", verdict: "liked" }, {}, [
        { name: "لقطة", ext: "webp", bytes: new Uint8Array([1, 2, 3]) },
      ]);
    expect(r).toMatchObject({ at: "saved", faults: [] });
    expect(gh.log(HOME).length).toBe(before + 1);
    const rec = site.rec(r.id)!,
      name = `${rec.path.split("/").at(-1)!.replace(".md", "")}-1.webp`;
    expect(rec.data.pictures).toEqual([name]);
    expect(gh.paths(HOME)).toContain(`knowledge/design/showcase/${name}`);
    expect(await site.attach(r.id, [{ name: "أخرى", ext: "png", bytes: new Uint8Array([4]) }])).toMatchObject({ at: "saved" });
    expect(site.rec(r.id)!.data.pictures).toHaveLength(2);
  });
});

describe("two writers", () => {
  test("another file changed at the last moment: both changes stand", async () => {
    const site = await openCentral(gh);
    justBefore(() => gh.commit(HOME, "مساعد", text([task("feed")])));
    site.amend("task-water", { when: "now" });
    expect(await site.keepNow()).toMatchObject({ at: "saved" });
    expect(at(WATER).data.when).toBe("now");
    expect(gh.paths(HOME)).toContain("projects/garden/tasks/feed.md");
    await site.settled();
    expect(site.rec("task-feed")).toBeTruthy();
  });
  test("another field of the same record changed: both changes stand", async () => {
    const site = await openCentral(gh);
    justBefore(() =>
      gh.commit(HOME, "مساعد", text([task("water", { when: "next", status: "review", claimed_by: "agent-helper", result: "انتهت" })])),
    );
    site.amend("task-water", { when: "now" });
    await site.keepNow();
    expect(at(WATER).data).toMatchObject({ when: "now", result: "انتهت" });
  });
  test("the same field changed: nothing is written over, and the owner chooses", async () => {
    const site = await openCentral(gh),
      other = () => gh.commit(HOME, "مساعد", text([task("water", { when: "later", status: "review", claimed_by: "agent-helper" })]));
    justBefore(other);
    site.amend("task-water", { when: "now" });
    await site.keepNow();
    expect(at(WATER).data.when).toBe("later");
    await site.settled();
    expect(site.held.value).toHaveLength(1);
    expect(site.held.value[0]).toMatchObject({ set: { when: "now" }, clash: { when: "later" } });
    // while it waits the page shows what stands in GitHub, and it is not sent again
    expect(site.rec("task-water")!.data.when).toBe("later");
    await site.keepNow();
    expect(at(WATER).data.when).toBe("later");
    site.settle(site.held.value[0]!, true);
    expect(site.rec("task-water")!.data.when).toBe("now");
    await site.keepNow();
    expect(at(WATER).data.when).toBe("now");
  });
  test("giving way leaves what the other one wrote", async () => {
    const site = await openCentral(gh);
    justBefore(() => gh.commit(HOME, "مساعد", text([task("water", { when: "later", status: "review", claimed_by: "agent-helper" })])));
    site.amend("task-water", { when: "now", priority: "high" });
    await site.keepNow();
    site.settle(site.held.value[0]!, false);
    expect(site.changes.value).toMatchObject([{ set: { priority: "high" } }]);
    await site.keepNow();
    expect(at(WATER).data).toMatchObject({ when: "later", priority: "high" });
  });
  test("a record that was moved to another folder is found again by its id", async () => {
    const site = await openCentral(gh);
    justBefore(() =>
      gh.commit(HOME, "نقل", {
        [WATER]: null,
        "projects/garden/tasks/2026/water.md": task("water", { when: "next", status: "open" }).text,
      }),
    );
    site.amend("task-water", { when: "now" });
    await site.keepNow();
    await site.settled();
    await until(() => !site.held.value.length);
    await site.keepNow();
    expect(at("projects/garden/tasks/2026/water.md").data.when).toBe("now");
  });
  test("an answer of GitHub that was lost does not make the change twice", async () => {
    const site = await openCentral(gh);
    let once = false;
    const real = gh.answer.bind(gh);
    gh.answer = (m, u, h, b) => {
      const a = real(m, u, h, b);
      if (m === "PATCH" && !once) {
        once = true;
        return "offline";
      }
      return a;
    };
    const { id } = site.make("idea", { title: "مرة واحدة" }, { project: "project-garden" });
    expect((await site.keepNow(id)).at).toBe("kept");
    expect(await site.keepNow(id)).toMatchObject({ at: "saved" });
    expect(gh.log(HOME).filter((l) => l.includes("مرة واحدة"))).toHaveLength(1);
    expect(site.changes.value).toEqual([]);
  });
  test("a name that was taken meanwhile gets another one", async () => {
    const site = await openCentral(gh),
      { id } = site.make("domain", { title: "Music", about: "سماع" });
    expect(id).toBe("domain-music");
    gh.commit(HOME, "مساعد", {
      "knowledge/music/README.md": file("x", { id: "domain-music", type: "domain", title: "موسيقى", about: "عزف" }).text,
    });
    const fate = await site.keepNow(id);
    // nobody has to be asked: both stay, and the page goes on with the one that was written here
    expect(fate).toMatchObject({ at: "saved", id: expect.stringMatching(/^domain-music-\w{3}$/) });
    expect(site.held.value).toEqual([]);
    await site.settled();
    expect(site.all("domain").filter((d) => /موسيقى|Music/.test(d.title))).toHaveLength(2);
    expect(site.recordOf(id)!.title).toBe("موسيقى");
    expect(site.rec(fate.id)!).toMatchObject({ title: "Music", path: `knowledge/${fate.id.slice(7)}/README.md` });
  });
  test("what speaks of a record with a new name says the new name too", async () => {
    gh.commit(HOME, "وارد", text([file("inbox/hose.md", { id: "inbox-hose", type: "inbox", title: "خرطوم", status: "new" })]));
    const site = await openCentral(gh),
      { id } = site.sortOut("inbox-hose", "idea", { title: "خرطوم أطول", certainty: "confirmed" }, { project: "project-garden" }),
      path = site.rec(id)!.path;
    justBefore(() => gh.commit(HOME, "مساعد", { [path]: file(path, { id, type: "idea", title: "خرطوم أطول", status: "new" }).text }));
    const fate = await site.keepNow(id);
    expect(fate.at).toBe("saved");
    expect(fate.id).not.toBe(id);
    expect(at("inbox/hose.md").data).toMatchObject({ status: "sorted", became: fate.id });
    expect(gh.log(HOME)[0]).not.toBe("مساعد");
  });
  test("a save that was held back is never called saved", async () => {
    const site = await openCentral(gh);
    justBefore(() => gh.commit(HOME, "مساعد", text([task("water", { when: "later" })])));
    site.amend("task-water", { when: "now" });
    expect(await site.keepNow("task-water")).toEqual({ at: "held", id: "task-water" });
    expect(at(WATER).data.when).toBe("later");
    site.settle(site.held.value[0]!, true);
    expect(await site.keepNow("task-water")).toEqual({ at: "saved", id: "task-water" });
    expect(at(WATER).data.when).toBe("now");
  });
});

describe("when GitHub does not take it", () => {
  test("without a connection it stays here, also after closing the page, and is saved later", async () => {
    const site = await openCentral(gh);
    gh.trouble = () => "offline";
    site.amend("task-water", { when: "now" });
    expect((await site.keepNow()).at).toBe("kept");
    const later = await openCentral(gh, { again: true });
    expect(later.rec("task-water")!.data.when).toBe("now");
    gh.trouble = () => undefined;
    expect((await later.keepNow()).at).toBe("saved");
    expect(at(WATER).data.when).toBe("now");
  });
  test("a key that may only read says so, and keeps the change", async () => {
    gh.close();
    gh = new FakeGitHub();
    gh.add(HOME, { canWrite: false });
    gh.commit(HOME, "ذاكرة", { ...text(starter()), ...text([app(), task("water")]) });
    const site = await openCentral(gh);
    expect(site.canChange.value).toBe(false);
    expect(site.why.value).toBe("readonly");
    site.amend("task-water", { when: "now" });
    expect(await site.keepNow()).toMatchObject({ at: "failed", error: { kind: "readonly" } });
    expect(site.changes.value).toHaveLength(1);
  });
  test("a note for a project in the memory is written into its own folder", async () => {
    const site = await openCentral(gh);
    await site.openProject("garden");
    await site.saveNote("garden", { kind: "do", when: "normal", title: "", text: "اسقِ الليمون", about: [], refs: [], answers: [] });
    expect(gh.paths(HOME).filter((p) => /notes-to-claude\/N-/.test(p))).toEqual([
      expect.stringMatching(/^projects\/garden\/notes-to-claude\/N-001/),
    ]);
    await site.settled();
    await until(() => site.d("garden").notes.length === 1);
  });
});
