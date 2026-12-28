import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { agentsNow, type Act } from "../src/core/agents";
import type { Memory } from "../src/core/memory";
import { beyondOf, regionOf, topOf } from "../src/memory/scene";
import { topsOf } from "../src/memory/tell";
import { growBrain, type Brain } from "../src/space/brain";
import { skyOf, stands, starIn, type Beyond, type Sky, type View } from "../src/space/graph";
import { brainPlan, galaxy, globePlan, regionAt } from "../src/space/layout";
import { agent, app, file, memory, rule, starter } from "./core/fix";
import { openCentral, until } from "./device";
import { FakeGitHub } from "./github.mjs";

const NOW = new Date("2026-06-15T09:00:00Z"),
  session = (slug: string, who: string, started: string, more = {}) =>
    file(`projects/garden/sessions/${slug}.md`, {
      id: `session-${slug}`,
      type: "session",
      title: `جلسة ${slug}`,
      agent: `agent-${who}`,
      status: "closed",
      started,
      ended: started,
      created: started.slice(0, 10),
      ...more,
    }),
  FILES = [
    app(),
    agent("helper"),
    agent("silent"),
    file("knowledge/design/colour/README.md", { id: "domain-colour", type: "domain", title: "الألوان", about: "ألوان الشاشات" }),
    rule("space", "knowledge/design", { domain: ["domain-design"], links: ["rule-ink"] }),
    rule("ink", "knowledge/design/colour", { domain: ["domain-colour"], status: "proposed" }),
    rule("both", "knowledge/writing", { domain: ["domain-writing", "domain-design"] }),
    rule("water", "projects/garden", { domain: ["domain-design"] }),
    session("one", "helper", "2026-06-10T10:00:00Z"),
    session("two", "helper", "2026-06-12T10:00:00Z"),
  ];
const told = (m: Memory, acts: Act[] = []): Beyond =>
  beyondOf(
    m,
    agentsNow(m, acts, ["tester"], NOW),
    { record: (id) => `#/r/${id}`, area: (id) => `#/d/${id}` },
    { now: NOW, days: 14, fresh: new Set(["knowledge/design/rules/space.md"]) },
  );

describe("what the brain and the network hold", () => {
  const m = memory(...FILES),
    b = told(m);
  test("every area that stands under no other has a region, and a record lies in one of them only", () => {
    expect(b.regions.map((r) => r.id)).toEqual(topsOf(m).map((d) => d.id));
    expect(b.regions).toHaveLength(13);
    const at = (id: string) => b.regions.filter((r) => r.list.some((t) => t.id === id)).map((r) => r.id);
    expect(at("rule-space")).toEqual(["domain-design"]);
    // what lies deeper is found in the region above it
    expect(topOf(m, "domain-colour")).toBe("domain-design");
    expect(at("rule-ink")).toEqual(["domain-design"]);
    expect(at("rule-both")).toEqual(["domain-writing"]);
    expect(regionOf(m, m.records.get("rule-ink")!)).toBe("domain-design");
    // the rule of one project is no common knowledge
    expect(at("rule-water")).toEqual([]);
  });
  test("a point knows its page, whether it waits, and whether it is new", () => {
    const things = b.regions.flatMap((r) => r.list),
      ink = things.find((t) => t.id === "rule-ink")!;
    expect(ink).toMatchObject({ href: "#/r/rule-ink", say: "قاعدة في التصميم", waits: true, fresh: false });
    expect(things.find((t) => t.id === "rule-space")).toMatchObject({ waits: false, fresh: true });
    expect(b.ties).toContainEqual(["rule-space", "rule-ink"]);
  });
  test("an assistant is tied to a project only by work that was written down", () => {
    expect(b.workers.map((w) => [w.id, w.faint, w.projects])).toEqual([
      ["agent-helper", false, [{ id: "garden", much: 2, late: true }]],
      ["agent-silent", true, []],
    ]);
    expect(b.workers[0]!.list.map((t) => t.id)).toEqual(["session-two", "session-one"]);
  });
  test("two areas that were put under each other do not vanish", () => {
    const round = memory(
      file("knowledge/one/README.md", { id: "domain-one", type: "domain", title: "أول", about: "أ", parent: "domain-two" }),
      file("knowledge/two/README.md", { id: "domain-two", type: "domain", title: "ثان", about: "ب", parent: "domain-one" }),
    );
    expect(topsOf(round).map((d) => d.id)).toEqual(expect.arrayContaining(["domain-one", "domain-two"]));
  });
});

describe("the three pictures", () => {
  const m = memory(...FILES),
    entries = ["README.md", "sessions/one.md", "sessions/two.md", "rules/water.md", "docs/plan.png"].map((path) => ({
      path,
      sha: path,
      size: 500,
    })),
    d = { repo: { full: "tester/memory" }, root: "projects/garden", entries, docs: new Map(), commits: [] } as never,
    sky: Sky = skyOf([{ id: "garden", name: "حديقتي", color: "mint", d, fresh: new Set(), asks: new Map() }], told(m)),
    seen = (p: { light: Float32Array }) => sky.stars.flatMap((s, i) => (p.light[i]! > 0.01 ? [s.key] : []));
  let brain: Brain;
  beforeEach(() => {
    const job = growBrain(3000, 500);
    for (;;) {
      const s = job.next();
      if (!s.done) continue;
      brain = s.value;
      break;
    }
  });
  test("a record has a star in each picture it belongs to, and the page finds the one that is shown", () => {
    const at = (key: string, v: View) => sky.stars[starIn(sky, key, v)]?.key;
    expect([at("rec:rule-space", "brain"), at("rec:rule-space", "galaxy")]).toEqual(["rec:rule-space", undefined]);
    expect(at("rec:rule-water", "galaxy")).toBe("garden:rules/water.md");
    expect([at("rec:session-one", "galaxy"), at("rec:session-one", "network")]).toEqual(["garden:sessions/one.md", "deed:session-one"]);
    expect([at("garden", "galaxy"), at("garden", "network"), at("garden", "brain")]).toEqual(["garden", "garden", undefined]);
    expect(at("rec:project-garden", "galaxy")).toBe("garden");
    expect(at("rec:nobody", "galaxy")).toBeUndefined();
  });
  test("each picture lights only what belongs to it", () => {
    for (const [v, p] of [
      ["galaxy", galaxy(sky, null)],
      ["galaxy", galaxy(sky, "garden")],
      ["brain", brainPlan(sky, null, brain)],
      ["brain", brainPlan(sky, "domain-design", brain)],
      ["network", globePlan(sky, null)],
      ["network", globePlan(sky, "agent-helper")],
    ] as const) {
      expect(new Set(seen(p))).toEqual(new Set(sky.stars.filter((s) => stands(s, v)).map((s) => s.key)));
      expect([...p.orbit, ...p.seat, ...p.size].every(Number.isFinite)).toBe(true);
    }
  });
  test("the brain is divided so that every area has a place of its own, and what belongs to it lies there", () => {
    const p = brainPlan(sky, null, brain);
    expect(p.areas).toHaveLength(13 * 4);
    sky.regions.forEach((g, k) => {
      for (const i of [g.sun, ...g.list]) {
        expect(p.region[i]).toBe(k);
        expect(regionAt(p.areas, p.seat[i * 6]!, p.seat[i * 6 + 1]!, p.seat[i * 6 + 2]!)).toBe(k);
      }
    });
    // no two areas start at the same point
    expect(new Set(sky.regions.map((g) => [...p.seat.subarray(g.sun * 6, g.sun * 6 + 3)].join())).size).toBe(13);
  });
  test("the network stands on a globe, with the threads that were proven", () => {
    const p = globePlan(sky, null),
      i = starIn(sky, "agent:agent-helper", "network");
    expect(Math.hypot(...p.seat.subarray(i * 6, i * 6 + 3))).toBeCloseTo(1);
    expect(sky.work.map((w) => [sky.stars[w.a]!.key, sky.stars[w.b]!.key, w.much])).toEqual([["agent:agent-helper", "garden", 2]]);
    // an assistant that nobody has seen at work is drawn fainter
    expect(p.light[i]!).toBeGreaterThan(p.light[starIn(sky, "agent:agent-silent", "network")]!);
  });
});

describe("the picture behind a page", () => {
  let gh: FakeGitHub;
  beforeEach(() => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {} }));
    gh = new FakeGitHub();
    gh.add("tester/memory");
    gh.commit("tester/memory", "ذاكرة", Object.fromEntries([...starter(), ...FILES].map((f) => [f.path, f.text])));
  });
  afterEach(() => gh.close());
  test("keeps every project when something else in the memory changes", async () => {
    gh.commit("tester/memory", "مشروع ثان", {
      "projects/kitchen/README.md": app({ id: "project-kitchen", title: "المطبخ" }).text,
      "projects/kitchen/plan.md": "# خطة",
    });
    const site = await openCentral(gh);
    await until(() => ["garden", "kitchen"].every((id) => site.files.value[id]?.d));
    const { sky, watchSky } = await import("../src/state/space"),
      { make } = await import("../src/state/records"),
      stop = watchSky(),
      names = () => sky.value.systems.map((s) => s.name).sort();
    await until(() => sky.value.systems.length);
    expect(names()).toEqual(["المطبخ", "حديقتي"].sort());
    const { id } = make("note", { title: "ملاحظة جديدة", text: "كلام", kind: "fact", status: "current" }, { domain: "domain-general" });
    await until(() => sky.value.at.has(`rec:${id}`));
    expect(names()).toEqual(["المطبخ", "حديقتي"].sort());
    stop();
  });
  test("is the one that holds what the page speaks of, and stays where a page belongs to none", async () => {
    const site = await openCentral(gh);
    await until(() => site.projects.value.length);
    const { sceneOf } = await import("../src/state/space"),
      { read } = await import("../src/state/route");
    let at = { view: "galaxy" as View, focus: null as string | null };
    const open = (to: string) => {
      at = sceneOf(read(to), at);
      return [at.view, at.focus];
    };
    expect(open("#/")).toEqual(["galaxy", null]);
    expect(open("#/brain")).toEqual(["brain", null]);
    expect(open("#/d/domain-colour")).toEqual(["brain", "domain-design"]);
    expect(open("#/r/rule-both")).toEqual(["brain", "domain-writing"]);
    expect(open("#/waiting")).toEqual(["brain", "domain-writing"]);
    expect(open("#/join")).toEqual(["network", null]);
    expect(open("#/network")).toEqual(["network", null]);
    // a session is seen among the work of its assistant, and in its project when one comes from there
    expect(open("#/r/session-one")).toEqual(["network", "agent-helper"]);
    expect(open("#/p/garden/news")).toEqual(["galaxy", "garden"]);
    expect(open("#/r/session-one")).toEqual(["galaxy", "garden"]);
    expect(open("#/r/agent-silent")).toEqual(["network", "agent-silent"]);
    expect(open("#/l/task")).toEqual(["network", null]);
    expect(open("#/l/task?p=garden")).toEqual(["galaxy", "garden"]);
    expect(open("#/l/rule")).toEqual(["brain", null]);
    expect(open("#/r/nobody")).toEqual(["brain", null]);
  });
});
