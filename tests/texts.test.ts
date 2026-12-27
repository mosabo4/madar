import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { answerFrom } from "./device";
import { FakeGitHub } from "./github.mjs";

let gh: FakeGitHub;
beforeEach(() => {
  gh = new FakeGitHub();
  globalThis.indexedDB = new IDBFactory();
  vi.resetModules();
  answerFrom(gh);
});
afterEach(() => gh.close());
const live = async () => new (await import("../src/github/live")).GitHub(gh.key);

test("many files come in few questions, and none is asked for twice", async () => {
  gh.add("a/m");
  const files = Object.fromEntries(Array.from({ length: 130 }, (_, i) => [`f/${i}.md`, `ملف ${i}`]));
  gh.commit("a/m", "كثير", files);
  const s = await live(),
    [b] = await s.branches("a/m"),
    { entries } = await s.tree("a/m", b!.sha);
  gh.asked = [];
  const steps: number[] = [],
    got = await s.texts("a/m", entries, (done) => steps.push(done));
  expect(got.size).toBe(130);
  expect(got.get(entries.find((e) => e.path === "f/7.md")!.sha)).toBe("ملف 7");
  expect(gh.asked.length).toBeLessThanOrEqual(3);
  expect(steps.at(-1)).toBe(130);
  gh.asked = [];
  expect((await s.texts("a/m", entries)).size).toBe(130);
  expect(gh.asked).toEqual([]);
});
test("what the quick way cannot give is fetched one by one", async () => {
  gh.add("a/m");
  gh.commit("a/m", "ملفات", { "a.md": "نص", "b.md": "x".repeat(320_000) });
  const s = await live(),
    [b] = await s.branches("a/m"),
    { entries } = await s.tree("a/m", b!.sha);
  gh.trouble = (_, path) => (path === "/graphql" ? 502 : undefined);
  const got = await s.texts("a/m", entries);
  expect([...got.values()].map((t) => t.length).sort((x, y) => x - y)).toEqual([2, 320_000]);
});
test.each(["offline", 401, 403] as const)("the quick way may be closed to a browser or to a key alone: %s", async (what) => {
  gh.add("a/m");
  const files = Object.fromEntries(Array.from({ length: 130 }, (_, i) => [`f/${i}.md`, `ملف ${i}`]));
  gh.commit("a/m", "كثير", { ...files, "system/memory.json": '{"format":1}' });
  gh.trouble = (_, path) => (path === "/graphql" ? what : undefined);
  const s = await live();
  expect((await s.holders(["a/m"], "system/memory.json")).map((h) => h.branch)).toEqual(["main"]);
  const [b] = await s.branches("a/m"),
    { entries } = await s.tree("a/m", b!.sha),
    got = await s.texts("a/m", entries);
  expect(got.size).toBe(131);
  expect(got.get(entries.find((e) => e.path === "f/7.md")!.sha)).toBe("ملف 7");
  // what is closed for good is not tried again with every reading
  gh.asked = [];
  gh.commit("a/m", "تعديل", { "f/7.md": "ملف جديد" });
  const [c] = await s.branches("a/m");
  await s.texts("a/m", (await s.tree("a/m", c!.sha)).entries);
  if (what !== 403) expect(gh.asked.some((x) => x.path === "/graphql")).toBe(false);
});
test("a wrong key or a lost connection is an error, not an empty memory", async () => {
  gh.add("a/m");
  gh.commit("a/m", "ملف", { "a.md": "نص" });
  const s = await live(),
    [b] = await s.branches("a/m"),
    { entries } = await s.tree("a/m", b!.sha);
  gh.trouble = () => "offline";
  await expect(s.texts("a/m", entries)).rejects.toMatchObject({ kind: "offline" });
  gh.trouble = () => 401;
  await expect(s.texts("a/m", entries)).rejects.toMatchObject({ kind: "auth" });
});
test("the file that marks a memory is found on every branch that has it", async () => {
  for (const n of ["one", "two", "three"]) gh.add(`a/${n}`);
  gh.commit("a/one", "بلا علامة", { "README.md": "# واحد" });
  gh.commit("a/two", "بداية", { "README.md": "# اثنان" }, { date: new Date("2026-01-01T00:00:00Z") });
  gh.commit("a/two", "علامة", { "system/memory.json": '{"format":1}' }, { branch: "work", date: new Date("2026-02-01T00:00:00Z") });
  const s = await live(),
    held = await s.holders(["a/one", "a/two", "a/three"], "system/memory.json");
  expect(held.map((h) => [h.full, h.branch, h.text])).toEqual([["a/two", "work", '{"format":1}']]);
  // the same answer by the slower way
  gh.trouble = (_, path) => (path === "/graphql" ? 502 : undefined);
  const again = await (await live()).holders(["a/one", "a/two"], "system/memory.json");
  expect(again.map((h) => [h.full, h.branch])).toEqual([["a/two", "work"]]);
});
