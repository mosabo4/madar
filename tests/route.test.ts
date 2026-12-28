import { beforeEach, describe, expect, test, vi } from "vitest";

type R = typeof import("../src/state/route");
let r: R;
beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal("scrollY", 0);
  r = await import("../src/state/route");
  r.beQuiet();
});

describe("an address", () => {
  test("says the project, the part, and what is open in it", () => {
    expect(r.read("")).toEqual({ page: "home" });
    expect(r.read("#/p/marsa")).toEqual({ page: "project", id: "marsa", part: "", rest: "", q: {} });
    expect(r.read("#/p/marsa/questions?id=Q-001")).toEqual({
      page: "project",
      id: "marsa",
      part: "questions",
      rest: "",
      q: { id: "Q-001" },
    });
    expect(r.read("#/settings/project/marsa")).toEqual({ page: "settings", part: "project", id: "marsa", q: {} });
  });
  test("names what a central memory holds: an area, a record, a list, a form, a day, a file", () => {
    expect(r.read("#/galaxy")).toEqual({ page: "galaxy" });
    expect(r.read(r.toArea("domain-design"))).toEqual({ page: "area", id: "domain-design" });
    expect(r.read(r.toRecord("rule-a", "history"))).toEqual({ page: "record", id: "rule-a", part: "history" });
    expect(r.read(r.toList("task", { p: "garden" }))).toEqual({ page: "list", type: "task", q: { p: "garden" } });
    expect(r.read(r.toForm("rule", { d: "domain-gis" }))).toEqual({ page: "form", type: "rule", q: { d: "domain-gis" } });
    expect(r.read(r.toTime("2026-06-01", { f: "a b.md" }))).toEqual({ page: "time", part: "2026-06-01", q: { f: "a b.md" } });
    expect(r.read(r.toPlain("inbox/صورة ١.png"))).toEqual({ page: "plain", path: "inbox/صورة ١.png" });
    expect(r.read(r.toContext({ p: "garden", w: "شاشة" }))).toEqual({ page: "context", q: { p: "garden", w: "شاشة" } });
    expect(r.read("#/settings/start?from=backup")).toEqual({ page: "settings", part: "start", id: "", q: { from: "backup" } });
  });
  test("survives any name of a file", () => {
    for (const path of ["report/one.md", "تقرير/الفصل ١.md", "a b/50% #1?.md", "x&y=z.md"])
      expect(r.read(r.toFile("marsa", path, 12))).toMatchObject({ part: "file", rest: path, q: { line: "12" } });
  });
  test("that is unknown or broken opens the page that says so, and never fails", () => {
    expect(r.read("#/p/marsa/zzz")).toEqual({ page: "lost" });
    expect(r.read("#/zzz")).toEqual({ page: "lost" });
    expect(r.read("#/p/50%/file/%E0%A4%A")).toMatchObject({ page: "project", id: "50%" });
  });
  test("asks for nothing that is empty", () => expect(r.toSearch("", "")).toBe("#/search"));
});

describe("the way back", () => {
  test("leads up when the page was opened by itself", () => {
    const up = (to: string) => {
      r.beQuiet();
      r.go(to, "replace");
      return r.behind.value;
    };
    expect(up("#/")).toBe("");
    expect(up("#/join")).toBe("#/network");
    expect(up("#/p/marsa")).toBe("#/");
    expect(up("#/p/marsa/notes")).toBe("#/p/marsa");
    expect(up("#/p/marsa/notes?id=N-001")).toBe("#/p/marsa/notes");
    expect(up("#/p/marsa/decisions?id=D-001")).toBe("#/p/marsa/files");
    expect(up("#/p/marsa/change/abc")).toBe("#/p/marsa/news");
    expect(up("#/p/marsa/refs/library")).toBe("#/p/marsa/refs");
    expect(up("#/search?in=marsa")).toBe("#/p/marsa");
    expect(up("#/settings/project/marsa")).toBe("#/settings/projects");
    expect(up("#/settings/key")).toBe("#/settings");
    expect(up("#/new")).toBe("#/settings/projects");
    r.back();
    expect(r.address.value).toBe("#/settings/projects");
  });
  test("leads up through the doors of a central memory", () => {
    r.inOne.value = true;
    r.homesOf((id) => (id === "rule-a" ? r.toList("rule", { d: "domain-design" }) : "#/"));
    const up = (to: string) => {
      r.beQuiet();
      r.go(to, "replace");
      return r.behind.value;
    };
    expect(up("#/galaxy")).toBe("#/");
    expect(up("#/p/garden")).toBe("#/galaxy");
    expect(up("#/p/garden/decisions")).toBe("#/p/garden");
    expect(up("#/d/domain-design")).toBe("#/brain");
    expect(up("#/r/rule-a")).toBe("#/l/rule?d=domain-design");
    expect(up("#/r/rule-a/edit")).toBe("#/r/rule-a");
    expect(up("#/l/task?p=garden")).toBe("#/p/garden");
    expect(up("#/l/rule?d=domain-design")).toBe("#/d/domain-design");
    expect(up("#/time/2026-06-01")).toBe("#/time");
    expect(up("#/inbox/new")).toBe("#/inbox");
    expect(up("#/review/twin")).toBe("#/review");
    expect(up("#/settings/backup")).toBe("#/settings");
  });
  test("goes through every page that was opened", () => {
    for (const to of ["#/p/marsa", "#/p/marsa/news", "#/p/marsa/change/abc"]) r.go(to);
    expect(r.behind.value).toBe("#/p/marsa/news");
    r.back();
    r.back();
    expect(r.address.value).toBe("#/p/marsa");
    r.back();
    expect([r.address.value, r.behind.value]).toEqual(["#/", ""]);
  });
  test("ends at the first page, however it was reached", () => {
    r.go("#/p/marsa/news", "replace");
    r.go("#/");
    expect(r.behind.value).toBe("");
    r.go("#/settings");
    expect(r.behind.value).toBe("#/");
  });
  test("never runs in circles", () => {
    for (const to of ["#/p/marsa", "#/p/marsa/files", "#/p/marsa/file/a.md", "#/p/marsa/files", "#/p/marsa/file/b.md"]) r.go(to);
    expect(r.behind.value).toBe("#/p/marsa/files");
    r.back();
    expect(r.behind.value).toBe("#/p/marsa");
  });
  test("is not made longer by a new question for the same page", () => {
    r.go("#/search");
    r.setQuery({ q: "ممشى" });
    expect(r.route.value).toEqual({ page: "search", q: { q: "ممشى" } });
    expect(r.behind.value).toBe("#/");
    r.setQuery({ q: "" });
    expect(r.address.value).toBe("#/search");
  });
  test("brings back what was typed in a page, and a new page knows nothing yet", () => {
    r.go("#/p/marsa/write");
    r.stop().bag.set("text", "نص");
    r.go("#/p/marsa/refs");
    expect(r.stop().bag.size).toBe(0);
    r.back();
    expect(r.stop().bag.get("text")).toBe("نص");
    r.back();
    r.go("#/p/marsa/write");
    expect(r.stop().bag.size).toBe(0);
  });
});
