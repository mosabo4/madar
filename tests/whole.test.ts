import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { openCentral } from "./device";
import { FakeGitHub } from "./github.mjs";
import { agent, app, rule, starter } from "./core/fix";

const HOME = "tester/memory",
  NEW = "tester/new-memory",
  MARK = "system/memory.json",
  text = (list: { path: string; text: string }[]) => Object.fromEntries(list.map((f) => [f.path, f.text])),
  PICTURE = Uint8Array.from([137, 80, 78, 71, 0, 255, 254, 13, 10]);
let gh: FakeGitHub;
beforeEach(() => {
  gh = new FakeGitHub();
  gh.add(HOME);
  gh.commit(HOME, "ذاكرة فارغة", text(starter()));
  gh.commit(HOME, "أول مشروع", {
    ...text([app(), agent("helper"), rule("quiet", "projects/garden", { project: "project-garden" })]),
    "projects/garden/img/plan.png": PICTURE as unknown as string,
    [MARK]: gh.read(HOME, MARK).replace('"format": 1,', '"format": 1,\n  "mine": [\n    "a",\n    "b"\n  ],'),
  });
});
afterEach(() => gh.close());
const open = async () => {
  const site = await openCentral(gh),
    setup = await import("../src/state/setup"),
    find = await import("../src/state/finder");
  return { ...site, ...setup, ...find };
};
const repoOf = async (site: Awaited<ReturnType<typeof open>>, full: string) =>
  (await site.source.value!.repos()).find((r) => r.full === full)!;

describe("the settings of the memory", () => {
  test("change alone, and everything else in the file stays as it was", async () => {
    const site = await open();
    expect(site.isOn("inbox")).toBe(true);
    expect(await site.saveConfig({ off: ["inbox"], stale_days: 45 }, "إخفاء الوارد")).toBeNull();
    await site.settled();
    expect(site.isOn("inbox")).toBe(false);
    expect(site.config.value.stale_days).toBe(45);
    const src = gh.read(HOME, MARK),
      now = JSON.parse(src) as Record<string, unknown>;
    expect(now).toMatchObject({ format: 1, mine: ["a", "b"], off: ["inbox"], stale_days: 45, claim_hours: 4 });
    expect(src).toContain('"mine": ["a", "b"]');
    expect(src.endsWith("}\n")).toBe(true);
    expect(gh.log(HOME)[0]).toBe("إعدادات الذاكرة: إخفاء الوارد");
  });
  test("what somebody else changed there meanwhile is kept", async () => {
    const site = await open();
    gh.commit(HOME, "تغيير آخر", { [MARK]: gh.read(HOME, MARK).replace('"claim_hours": 4', '"claim_hours": 9') });
    expect(await site.saveConfig({ name: "بستاني" }, "الاسم")).toBeNull();
    expect(JSON.parse(gh.read(HOME, MARK))).toMatchObject({ name: "بستاني", claim_hours: 9 });
  });
  test("a key that may only read says so, and nothing changes", async () => {
    const site = await open();
    gh.trouble = (method) => (method === "GET" ? undefined : 403);
    const e = await site.saveConfig({ name: "بستاني" }, "الاسم");
    expect(e?.kind).toBe("readonly");
    expect(JSON.parse(gh.read(HOME, MARK))).not.toMatchObject({ name: "بستاني" });
  });
});

describe("a copy of everything", () => {
  test("holds every file as it stands in GitHub, and becomes a memory again in an empty repository", async () => {
    const site = await open(),
      steps: number[] = [],
      { blob, files } = await site.backup((done, all) => steps.push(done / all));
    expect(files).toBe(gh.paths(HOME).length);
    expect(steps.at(-1)).toBe(1);
    const back = await site.openBackup(new Uint8Array(await blob.arrayBuffer()));
    expect(back.files.map((f) => f.path).sort()).toEqual(gh.paths(HOME).sort());
    expect(Array.from(back.files.find((f) => f.path.endsWith("plan.png"))!.bytes)).toEqual(Array.from(PICTURE));

    gh.add(NEW);
    gh.commit(NEW, "Initial commit", { "README.md": "# new-memory\n" });
    expect(await site.plant(site.source.value!, await repoOf(site, NEW), site.writtenFrom(back.files), "استعادة")).toBeNull();
    const runs = (l: string[]) => l.filter((p) => !p.startsWith(".github/workflows/")).sort();
    expect(gh.paths(NEW).sort()).toEqual(runs(gh.paths(HOME)));
    for (const p of runs(gh.paths(HOME))) expect(gh.read(NEW, p), p).toBe(gh.read(HOME, p));

    await site.moveTo({ full: NEW, branch: "main" });
    await site.settled();
    expect(site.place.value?.full).toBe(NEW);
    expect(site.projects.value.map((p) => p.id)).toEqual(["garden"]);
    expect((await site.memories(site.source.value!)).map((x) => x.at.full).sort()).toEqual([HOME, NEW]);
  });
  test("never goes into a repository that holds something else", async () => {
    const site = await open();
    gh.add("tester/busy");
    gh.commit("tester/busy", "بداية", { "README.md": "# عمل\n", "src/a.ts": "1" });
    const e = await site.plant(site.source.value!, await repoOf(site, "tester/busy"), [{ path: MARK, text: "{}" }], "استعادة");
    expect(e?.message).toContain("ملفات أخرى");
    expect(gh.paths("tester/busy").sort()).toEqual(["README.md", "src/a.ts"]);
  });
  test("a zip without a memory in it is refused", async () => {
    const site = await open(),
      { zip } = await import("../src/core/zip"),
      b = new Uint8Array(await new Blob(zip([{ path: "a.md", bytes: PICTURE }])).arrayBuffer());
    await expect(site.openBackup(b)).rejects.toThrow("لا توجد ذاكرة");
  });
});

describe("a new memory", () => {
  test("starts with its kinds and areas, and knows whose it is", async () => {
    const site = await open();
    gh.add(NEW);
    const repo = await repoOf(site, NEW);
    expect(await site.plant(site.source.value!, repo, await site.starterFiles(repo, "tester"), "ذاكرة جديدة")).toBeNull();
    await site.moveTo({ full: NEW, branch: "main" });
    await site.settled();
    expect(site.config.value.owners).toEqual(["tester"]);
    expect(site.all("domain")).toHaveLength(13);
    expect(site.all("project")).toEqual([]);
    expect(site.m().troubles).toEqual([]);
  });
});
