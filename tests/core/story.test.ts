import { describe, expect, it } from "vitest";
import { buildMemory } from "../../src/core/memory";
import { edited } from "../../src/core/make";
import { editsOf, loadOf, momentsOf, readActivity, rushOf, spanOf, writeActivity } from "../../src/core/story";
import { readSchemas } from "../../src/core/schema";
import { starter } from "./fix";

const schemas = readSchemas(starter().filter((f) => f.path.startsWith("system/schemas/")) as never);
const memory = (head: string, ...more: { path: string; text: string }[]) =>
  buildMemory(
    [
      { path: "projects/a/README.md", text: `---\nid: project-a\ntype: project\ntitle: أ\nabout: شيء\n${head}\n---\n` },
      {
        path: "projects/a/sessions/s.md",
        text: "---\nid: session-s\ntype: session\ntitle: عمل\nstatus: closed\nagent: agent-x\nstarted: 2026-03-04T10:00:00Z\n---\n",
      },
      ...more,
    ].map((f, i) => ({ sha: String(i), ...f })) as never,
    schemas,
  );
const span = (head: string) => {
  const m = memory(head);
  return spanOf(m, m.records.get("project-a")!);
};
describe("the way of a project through time", () => {
  it("takes the days that were written down, and says when it only knows the oldest trace", () => {
    expect(span("status: active\nstarted: 2026-01-02\ncreated: 2026-03-01")).toEqual({
      from: "2026-01-02",
      to: "",
      sureFrom: true,
      sureTo: false,
    });
    expect(span("status: active\ncreated: 2026-03-20")).toMatchObject({ from: "2026-03-04", sureFrom: false });
    expect(span("status: active\ntrace: 2026-02-01")).toMatchObject({ from: "2026-02-01", sureFrom: false });
    expect(span("status: done\nstarted: 2026-01-02\nended: 2026-04-01")).toMatchObject({ to: "2026-04-01", sureTo: true });
    expect(span("status: done\nstarted: 2026-01-02")).toMatchObject({ to: "2026-03-04", sureTo: false });
    // a project that is only an idea has not begun
    expect(span("status: idea\ncreated: 2026-01-02")).toBeUndefined();
  });
  it("has a point for a day of work", () => {
    expect(momentsOf(memory("status: active"), "project-a").map((x) => [x.day, x.rec.id])).toEqual([["2026-03-04", "session-s"]]);
  });
  it("counts the code by day, and a copy that holds less takes nothing away", () => {
    const one = writeActivity({}, "app", { "2026-03-04": 5, "2026-03-05": 2 }),
      two = writeActivity(readActivity(one), "app", { "2026-03-05": 1, "2026-03-06": 4 });
    expect(readActivity(two)).toEqual({ app: { "2026-03-04": 5, "2026-03-05": 2, "2026-03-06": 4 } });
    expect(readActivity("not json")).toEqual({});
    const m = memory("status: active", { path: "projects/a/activity.json", text: two }),
      r = m.records.get("project-a")!,
      load = loadOf(momentsOf(m, r.id), editsOf(m, r));
    expect(load.get("2026-03-04")).toBe(6);
  });
  it("finds the stretch in which most was done, and none where the work was even or too little", () => {
    const days = (x: Record<string, number>) => new Map(Object.entries(x));
    expect(
      rushOf(
        days({ "2026-03-01": 1, "2026-03-10": 9, "2026-03-11": 12, "2026-03-12": 10, "2026-03-20": 1, "2026-03-28": 2 }),
        "2026-03-01",
        "2026-04-01",
      ),
    ).toEqual({ from: "2026-03-10", to: "2026-03-12" });
    expect(
      rushOf(days({ "2026-03-01": 3, "2026-03-02": 3, "2026-03-03": 3, "2026-03-04": 3 }), "2026-03-01", "2026-03-04"),
    ).toBeUndefined();
    expect(rushOf(days({ "2026-03-01": 1, "2026-03-02": 2 }), "2026-03-01", "2026-04-01")).toBeUndefined();
  });
  it("writes down by itself when a project begins, ends and goes on", () => {
    const s = schemas.get("project"),
      of = (head: string, set: Record<string, string>) => edited(s, `---\nid: project-a\ntype: project\n${head}\n---\n`, set, "2026-05-05");
    expect(of("status: idea", { status: "active" })).toContain("started: 2026-05-05");
    expect(of("status: active\nstarted: 2026-01-01", { status: "done" })).toMatch(/started: 2026-01-01[\s\S]*ended: 2026-05-05/);
    expect(of("status: active", { status: "done", ended: "2026-04-04" })).toContain("ended: 2026-04-04");
    expect(of("status: done\nended: 2026-04-04", { status: "active" })).not.toContain("ended");
  });
});
