import { describe, expect, it } from "vitest";
import { clashesOf, reachOf, rulesFor, twinsOf, type Target } from "../../src/core/rules";
import type { File } from "../../src/core/memory";
import { app, file, memory, rule, task, TODAY } from "./fix";

const ask = (files: File[], more: Partial<Target> = {}) =>
  rulesFor(memory(app(), ...files), { project: "project-garden", today: TODAY, ...more });
const held = (r: ReturnType<typeof ask>) => r.holds.map((h) => h.rule.id.replace("rule-", ""));
const over = (r: ReturnType<typeof ask>) => r.over.map((o) => [o.rule.id.replace(/^rule-/, ""), o.by.id.replace(/^rule-/, ""), o.how]);
const lang = (value: string, more = {}) => ({ topic: "language", value, ...more });

describe("which instructions hold", () => {
  it("comes down from the general to the project, and no further than its place", () => {
    const r = ask([
      rule("all", "profile"),
      rule("design", "knowledge/design"),
      rule("maps", "knowledge/gis"),
      rule("own", "projects/garden"),
      file("projects/other/README.md", { id: "project-other", type: "project", title: "غيره", about: "x", status: "active" }),
      rule("theirs", "projects/other"),
    ]);
    expect(held(r).sort()).toEqual(["all", "design", "own"]);
    expect(Object.fromEntries(r.holds.map((h) => [h.rule.id, h.level]))).toEqual({
      "rule-all": "general",
      "rule-design": "domain",
      "rule-own": "project",
    });
  });
  it("takes only what the owner approved, what is not paused and whose time has not passed", () => {
    const r = ask([
      rule("yes", "profile"),
      rule("offer", "profile", { status: "proposed" }),
      rule("sleeps", "profile", { status: "paused" }),
      rule("gone", "profile", { status: "archived" }),
      rule("past", "profile", { until: "2026-06-14" }),
      rule("today", "profile", { until: TODAY }),
      rule("info", "profile", { kind: "reference" }),
    ]);
    expect(held(r).sort()).toEqual(["today", "yes"]);
    expect(r.offered.map((x) => x.id)).toEqual(["rule-offer"]);
    expect(r.references.map((x) => x.id)).toEqual(["rule-info"]);
  });
  it("lets the narrower default win over the wider one", () => {
    const r = ask([
      rule("wide", "profile", lang("ar")),
      rule("mid", "knowledge/design", lang("en")),
      rule("near", "projects/garden", lang("fr")),
    ]);
    expect(held(r)).toEqual(["near"]);
    expect(r.clashes).toEqual([]);
  });
  it("does not let anything narrower undo a mandatory rule", () => {
    const files = [
      rule("must", "profile", lang("ar", { kind: "mandatory" })),
      rule("near", "projects/garden", lang("en", { priority: 5 })),
    ];
    expect(held(ask(files))).toEqual(["must"]);
    expect(over(ask(files))).toEqual([["near", "must", "stronger"]]);
  });
  it("keeps the wider of two mandatory rules and asks the owner", () => {
    const r = ask([
      rule("must", "profile", lang("ar", { kind: "mandatory" })),
      rule("near", "projects/garden", lang("en", { kind: "mandatory" })),
    ]);
    expect(held(r)).toEqual(["must"]);
    expect(r.clashes.map((c) => [c.a.id, c.b.id, c.how])).toEqual([["rule-must", "rule-near", "exception"]]);
  });
  it("opens a mandatory rule only by an approved exception, there and nowhere else", () => {
    const must = rule("must", "profile", lang("ar", { kind: "mandatory" })),
      near = rule("near", "projects/garden", lang("en")),
      door = (status: string, more = {}) =>
        file("projects/garden/exceptions/x.md", {
          id: "exception-x",
          type: "exception",
          title: "واجهة إنجليزية",
          rule: "rule-must",
          reason: "متجر عالمي",
          status,
          ...more,
        });
    expect(held(ask([must, near, door("proposed")]))).toEqual(["must"]);
    expect(held(ask([must, near, door("approved")]))).toEqual(["near"]);
    expect(held(ask([must, near, door("approved", { until: "2026-01-01" })]))).toEqual(["must"]);
    expect(held(ask([must, near, door("approved", { section: "store" })]))).toEqual(["must"]);
    expect(held(ask([must, near, door("approved", { section: "store" })], { section: "store" }))).toEqual(["near"]);
    const m = memory(
      app(),
      must,
      door("approved"),
      file("projects/other/README.md", { id: "project-other", type: "project", title: "غيره", about: "x", status: "active" }),
    );
    expect(rulesFor(m, { project: "project-other", today: TODAY }).holds.map((h) => h.rule.id)).toEqual(["rule-must"]);
    expect(reachOf(m, m.records.get("rule-must")!, TODAY).map((p) => p.id)).toEqual(["project-other"]);
  });
  it("puts a default above a preference, and a preference where nothing stronger speaks", () => {
    expect(held(ask([rule("wide", "profile", lang("ar")), rule("like", "projects/garden", lang("en", { kind: "preference" }))]))).toEqual([
      "wide",
    ]);
    expect(held(ask([rule("like", "projects/garden", lang("en", { kind: "preference" }))]))).toEqual(["like"]);
  });
  it("then looks at the priority, then at the day, and says when only the day decided", () => {
    const a = (more = {}) => rule("a", "profile", lang("ar", more)),
      b = (more = {}) => rule("b", "profile", lang("en", more));
    expect(held(ask([a({ priority: 4 }), b()]))).toEqual(["a"]);
    expect(ask([a({ priority: 4 }), b()]).clashes).toEqual([]);
    const r = ask([a(), b({ created: "2026-05-20" })]);
    expect(held(r)).toEqual(["b"]);
    expect(r.clashes.map((c) => c.how)).toEqual(["undecided"]);
  });
  it("does not call it a clash when both say the same", () => {
    const r = ask([rule("a", "profile", lang("ar")), rule("b", "projects/garden", lang("ar"))]);
    expect(held(r)).toEqual(["b"]);
    expect(r.clashes).toEqual([]);
  });
  it("holds a rule of a section or a task only there", () => {
    const files = [
      task("pots"),
      rule("sec", "projects/garden", { section: "store" }),
      rule("job", "projects/garden", { task: "task-pots" }),
      rule("own", "projects/garden"),
    ];
    expect(held(ask(files)).sort()).toEqual(["own"]);
    expect(held(ask(files, { section: "store" })).sort()).toEqual(["own", "sec"]);
    expect(held(ask(files, { task: "task-pots" })).sort()).toEqual(["job", "own"]);
  });
  it("leaves out rules for another kind of work", () => {
    const files = [rule("slides", "knowledge/design", { outputs: ["slides"] }), rule("any", "knowledge/design")];
    expect(held(ask(files, { outputs: ["app"] }))).toEqual(["any"]);
    expect(held(ask(files, { outputs: ["slides"] })).sort()).toEqual(["any", "slides"]);
  });
  it("replaces a rule that a newer one names, but no wider mandatory one", () => {
    expect(held(ask([rule("old", "profile"), rule("new", "profile", { replaces: ["rule-old"] })]))).toEqual(["new"]);
    expect(
      held(ask([rule("old", "profile", { kind: "mandatory" }), rule("new", "projects/garden", { replaces: ["rule-old"] })])).sort(),
    ).toEqual(["new", "old"]);
  });
  it("narrows to the area that was asked for", () => {
    const files = [rule("design", "knowledge/design"), rule("code", "knowledge/programming"), rule("all", "profile")];
    expect(held(ask(files, { domains: ["domain-design"] })).sort()).toEqual(["all", "design"]);
  });
});

describe("the whole memory of rules", () => {
  it("lists only contradictions that no order settles", () => {
    const m = memory(
      app(),
      rule("a", "profile", lang("ar")),
      rule("b", "projects/garden", lang("en")),
      rule("c", "profile", { topic: "tone", value: "calm", kind: "mandatory" }),
      rule("d", "projects/garden", { topic: "tone", value: "loud", kind: "mandatory" }),
      rule("e", "knowledge/gis", { topic: "tone", value: "x", kind: "mandatory" }),
    );
    // the second is asked for although no project touches maps yet: both could never be followed there
    expect(
      clashesOf(m, TODAY)
        .map((c) => [c.a.id, c.b.id, c.how])
        .sort(),
    ).toEqual([
      ["rule-c", "rule-d", "exception"],
      ["rule-c", "rule-e", "exception"],
    ]);
  });
  it("sees two rules in nearly the same words, in Arabic too", () => {
    const m = memory(
      rule("a", "profile", { title: "المسافات بين العناصر المتشابهة متساوية" }, "اجعل المسافات بين العناصر المتشابهة متساوية دائمًا"),
      rule("b", "knowledge/design", { title: "تساوي المسافات بين العناصر المتشابهة" }, "المسافات بين العناصر المتشابهه متساوية"),
      rule("c", "knowledge/design", { title: "الأرقام بالإنجليزية" }, "اكتب الأرقام بالإنجليزية"),
    );
    expect(twinsOf(m).map((t) => [t.a.id, t.b.id])).toEqual([["rule-b", "rule-a"]]);
  });
  it("tells which projects a rule reaches", () => {
    const m = memory(
      app(),
      file("projects/talk/README.md", {
        id: "project-talk",
        type: "project",
        title: "عرض",
        about: "x",
        status: "done",
        domain: "domain-presentations",
      }),
      rule("all", "profile"),
      rule("design", "knowledge/design"),
      rule("own", "projects/talk"),
    );
    const reach = (id: string) => reachOf(m, m.records.get(id)!, TODAY).map((p) => p.id);
    expect(reach("rule-all")).toEqual(["project-garden", "project-talk"]);
    expect(reach("rule-design")).toEqual(["project-garden"]);
    expect(reach("rule-own")).toEqual(["project-talk"]);
  });
});
