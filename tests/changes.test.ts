import { describe, expect, test } from "vitest";
import { buildMemory } from "../src/core/memory";
import { readFront } from "../src/core/front";
import { lay, put, same, valuesIn, withChange, type Change } from "../src/state/changes";
import type { Central } from "../src/memory/central";
import { DEFAULTS } from "../src/core/config";
import { SCHEMAS, app, starter, task } from "./core/fix";

const NOW = "2026-06-15T10:00:00Z";
const central = (...more: Parameters<typeof buildMemory>[0][]): Central => {
  const files = [...starter(), app(), ...more.flat()];
  return {
    full: "a/m",
    branch: "main",
    repo: { full: "a/m", name: "m", owner: "a", secret: true, base: "main", pushedAt: "", about: "", canWrite: true, url: "" },
    branches: [],
    head: "1",
    entries: files.map((f) => ({ path: f.path, sha: f.sha, size: f.text.length })),
    at: new Map(files.map((f) => [f.path, { path: f.path, sha: f.sha, size: f.text.length }])),
    config: DEFAULTS,
    m: buildMemory(
      files.filter((f) => !f.path.startsWith("system/")),
      SCHEMAS,
    ),
    files: new Map(files.map((f) => [f.path, f])),
    docs: new Map(),
    whole: true,
  };
};
const t = task("water", { when: "next", priority: "normal" }),
  edit = (set: Change["set"], was: Change["was"], more: Partial<Change> = {}): Change => ({
    id: "task-water",
    type: "task",
    path: t.path,
    title: "تعديل",
    at: NOW,
    set,
    was,
    ...more,
  });

describe("changes that wait", () => {
  test("two of one record become one, and what is changed back disappears", () => {
    let list = put([], edit({ when: "now" }, { when: "next" }), SCHEMAS);
    list = put(list, edit({ priority: "high" }, { priority: "normal" }), SCHEMAS);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ set: { when: "now", priority: "high" }, was: { when: "next", priority: "normal" } });
    list = put(list, edit({ when: "next", priority: "normal" }, { when: "now", priority: "high" }), SCHEMAS);
    expect(list).toEqual([]);
  });
  test("nothing is added to one that is on its way", () => {
    const first = edit({ when: "now" }, { when: "next" }),
      list = put([first], edit({ when: "later" }, { when: "now" }), SCHEMAS, new Set([first]));
    expect(list).toHaveLength(2);
    expect(lay(central([t]), list).m.records.get("task-water")!.data.when).toBe("later");
  });
  test("a new record that waits is changed in place, and taken back without a trace", () => {
    const fresh = task("feed"),
      made: Change = { id: "task-feed", type: "task", path: fresh.path, title: "مهمة", at: NOW, text: fresh.text };
    let list = put([], made, SCHEMAS);
    list = put(list, edit({ when: "now", text: "كلام آخر" }, {}, { id: "task-feed", path: fresh.path }), SCHEMAS);
    expect(list).toHaveLength(1);
    expect(readFront(list[0]!.text!)).toMatchObject({ data: { when: "now", id: "task-feed" }, body: "كلام آخر\n" });
    expect(lay(central(), list).m.records.get("task-feed")).toMatchObject({ body: "كلام آخر" });
    expect(put(list, { ...made, text: undefined, drop: list[0]!.text! } as Change, SCHEMAS)).toEqual([]);
  });
  test("the memory is shown with them, without touching the one that was read", () => {
    const c = central([t]),
      shown = lay(c, [edit({ when: "now", text: "اسقِ الليمون" }, { when: "next", text: "" })]);
    expect(shown.m.records.get("task-water")).toMatchObject({ body: "اسقِ الليمون", updated: "2026-06-15" });
    expect(c.m.records.get("task-water")!.data.when).toBe("next");
    expect(lay(c, [])).toBe(c);
    expect(lay(c, [edit({ when: "now" }, { when: "next" }, { clash: { when: "later" } })])).toBe(c);
  });
  test("values are compared by what would be written", () => {
    expect(same(undefined, "")).toBe(true);
    expect(same([], undefined)).toBe(true);
    expect(same(["a"], ["a"])).toBe(true);
    expect(same("a", "b")).toBe(false);
    expect(valuesIn(SCHEMAS.get("task"), t.text)).toMatchObject({ when: "next", title: "مهمة water" });
    expect(withChange(SCHEMAS, edit({ when: "now" }, { when: "next" }), t.text)).toContain("when: now");
  });
});
