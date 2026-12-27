import { describe, expect, it } from "vitest";
import { agentsNow, knownBy, whoDid, type Act } from "../../src/core/agents";
import { contextFor } from "../../src/core/context";
import { find, type More, type Narrow } from "../../src/core/find";
import { breaches } from "../../src/core/guard";
import { alone, growth, hubs, notesOn, secretsIn, sourced } from "../../src/core/health";
import { byOwner, linked } from "../../src/core/make";
import { claim, holder, queue, refused, settle, waitingHandoffs } from "../../src/core/work";
import { readConfig } from "../../src/core/config";
import { tokensIn } from "../../src/core/tokens";
import { writeFront, type Data } from "../../src/core/front";
import type { File } from "../../src/core/memory";
import { agent, app, file, memory, rule, task, TODAY } from "./fix";

const NOW = "2026-06-15T10:00:00Z";
const act = (over: Partial<Act>): Act => ({
  sha: "a1",
  date: "2026-06-14T09:00:00Z",
  author: "someone",
  title: "تعديل",
  body: "",
  ...over,
});

describe("a task belongs to one agent at a time", () => {
  const m = (t: Data = {}, ...more: File[]) => memory(app(), agent("claude"), agent("codex"), task("pots", t), ...more);
  const c = { agent: "agent-claude", now: NOW, hours: 4, session: "session-a" };
  const take = (x: ReturnType<typeof m>, who = "agent-claude") => claim(x, x.records.get("task-pots")!, { ...c, agent: who });
  it("is claimed with an end, and refused to everybody else until then", () => {
    expect(take(m())).toMatchObject({ status: "claimed", claimed_by: "agent-claude", claim_until: "2026-06-15T14:00:00Z" });
    const held = m({ status: "claimed", claimed_by: "agent-codex", claim_until: "2026-06-15T11:00:00Z" });
    expect(take(held)).toEqual({ no: "taken", by: "agent-codex", until: "2026-06-15T11:00:00Z" });
    expect(take(held, "agent-codex")).toMatchObject({ status: "claimed" });
  });
  it("is free again when the hold has ended", () => {
    const old = m({ status: "claimed", claimed_by: "agent-codex", claim_until: "2026-06-15T09:59:59Z" });
    expect(holder(old.records.get("task-pots")!, NOW)).toBe("");
    expect(take(old)).toMatchObject({ claimed_by: "agent-claude" });
    expect(queue(old, NOW).map((t) => t.id)).toEqual(["task-pots"]);
  });
  it("waits for the owner when it is sensitive", () => {
    expect(take(m({ sensitive: true }))).toEqual({ no: "approval" });
    expect(take(m({ sensitive: true, ok: "refused" }))).toEqual({ no: "approval" });
    expect(refused(take(m({ sensitive: true, ok: "given" })))).toBe(false);
  });
  it("is not for agents that are unknown, paused or without the right", () => {
    expect(take(m(), "agent-nobody")).toEqual({ no: "agent", why: "unknown" });
    expect(take(m({}, agent("lazy", { status: "paused" })), "agent-lazy")).toEqual({ no: "agent", why: "paused" });
    expect(take(m({}, agent("reader", { may: ["read"] })), "agent-reader")).toEqual({ no: "agent", why: "may" });
    expect(take(m({ for: "agent-codex" }))).toEqual({ no: "reserved", for: "agent-codex" });
  });
  it("goes to the owner when it is done, unless the agent may close it", () => {
    const x = m({ status: "claimed", claimed_by: "agent-claude", claim_until: "2026-06-15T14:00:00Z" });
    expect(settle(x, x.records.get("task-pots")!, c, { to: "done", result: "تم" })).toMatchObject({ status: "review", result: "تم" });
    const y = memory(
      app(),
      agent("claude", { may: ["read", "write", "claim", "close"] }),
      task("pots", { status: "claimed", claimed_by: "agent-claude", claim_until: "2026-06-15T14:00:00Z" }),
    );
    expect(settle(y, y.records.get("task-pots")!, c, { to: "done" })).toMatchObject({ status: "done", done_at: TODAY });
    expect(settle(x, x.records.get("task-pots")!, { ...c, agent: "agent-codex" }, { to: "open" })).toEqual({
      no: "holder",
      by: "agent-claude",
    });
  });
  it("stands in the queue by when it is wanted and how much it matters", () => {
    const q = memory(
      app(),
      task("late", { when: "later", priority: "high" }),
      task("now", { when: "now" }),
      task("next", { when: "next" }),
      task("first", { when: "now", priority: "high" }),
      task("gone", { status: "done" }),
    );
    expect(queue(q, NOW).map((t) => t.id.slice(5))).toEqual(["first", "now", "next", "late"]);
  });
  it("shows a handover to the one it is meant for", () => {
    const h = (slug: string, to: string) =>
      file(`projects/garden/handoffs/${slug}.md`, {
        id: `handoff-${slug}`,
        type: "handoff",
        title: slug,
        from: "agent-claude",
        to,
        status: "waiting",
      });
    const x = m({}, h("a", "agent-codex"), h("b", "any"));
    expect(waitingHandoffs(x, "agent-codex").map((r) => r.id)).toEqual(["handoff-a", "handoff-b"]);
    expect(waitingHandoffs(x, "agent-claude").map((r) => r.id)).toEqual(["handoff-b"]);
  });
});

describe("what is known of an agent", () => {
  const m = memory(
    app(),
    agent("claude", { names: ["Claude"], signs: ["noreply@anthropic.com"] }),
    agent("codex", { names: ["Codex"] }),
    agent("quiet"),
    file("projects/garden/sessions/s.md", {
      id: "session-s",
      type: "session",
      title: "جلسة",
      agent: "agent-codex",
      status: "open",
      started: "2026-04-01T08:00:00Z",
      read: ["rule-a"],
      applied: ["rule-a"],
    }),
    rule("a", "profile"),
    file("agents/codex/reviews/r.md", { id: "review-r", type: "review", title: "جيد", agent: "agent-codex", verdict: "good", rating: 4 }),
  );
  it("comes from the line in the message, then from its signature, then from its name; else from nobody", () => {
    expect(whoDid(m, act({ body: "Agent: agent-codex\nCo-Authored-By: X <noreply@anthropic.com>" }), ["me"])).toBe("agent-codex");
    expect(whoDid(m, act({ body: "Co-Authored-By: X <noreply@anthropic.com>", author: "me" }), ["me"])).toBe("agent-claude");
    expect(whoDid(m, act({ author: "codex" }), ["me"])).toBe("agent-codex");
    // two accounts of one tool sign alike: only the line with the name tells them apart
    const second = file("agents/claude-2/README.md", {
        id: "agent-claude-2",
        type: "agent",
        title: "Claude العمل",
        tool: "Claude Code",
        status: "registered",
        twin: "agent-claude",
        signs: ["noreply@anthropic.com"],
        created: "2026-06-10",
      }),
      both = memory(agent("claude", { signs: ["noreply@anthropic.com"] }), second),
      robot = "Co-Authored-By: X <noreply@anthropic.com>";
    expect(whoDid(both, act({ body: robot, date: "2026-06-01T10:00:00Z" }), ["me"])).toBe("agent-claude");
    expect(whoDid(both, act({ body: robot, date: "2026-06-12T10:00:00Z", author: "x" }), ["me"])).toBe("");
    expect(whoDid(both, act({ body: `Agent: agent-claude-2\n${robot}`, date: "2026-06-12T10:00:00Z" }), ["me"])).toBe("agent-claude-2");
    expect(whoDid(m, act({ author: "me" }), ["me"])).toBe("owner");
    expect(whoDid(m, act({ body: "Agent: agent-stranger" }), ["me"])).toBe("");
  });
  it("keeps apart who is registered, who was here, and who was here lately", () => {
    const s = agentsNow(m, [act({ body: "Agent: agent-claude" })], ["me"], new Date(NOW));
    expect(Object.fromEntries(s.map((x) => [x.rec.id, x.contact]))).toEqual({
      "agent-claude": "active",
      "agent-codex": "proven",
      "agent-quiet": "registered",
    });
    const codex = s.find((x) => x.rec.id === "agent-codex")!;
    expect(codex).toMatchObject({ lastWrite: "", lastRead: "2026-04-01T08:00:00Z", rating: 4, projects: ["project-garden"] });
    expect(codex.open).toHaveLength(1);
    const quiet = s.find((x) => x.rec.id === "agent-quiet")!;
    expect(quiet).toMatchObject({ lastContact: "", lastRead: "", lastWrite: "", rating: undefined, proof: [], acts: [] });
  });
  it("knows who read or applied a rule only from sessions", () => {
    expect(knownBy(m, "rule-a").read.map((s) => s.id)).toEqual(["session-s"]);
    expect(knownBy(m, "rule-none")).toEqual({ read: [], applied: [] });
  });
});

describe("the context for a task", () => {
  const many = Array.from({ length: 60 }, (_, i) =>
    file(
      `projects/garden/decisions/d${i}.md`,
      { id: `decision-d${i}`, type: "decision", title: `قرار رقم ${i}`, status: "approved", created: "2026-05-05" },
      `تفصيل طويل للقرار رقم ${i} `.repeat(12),
    ),
  );
  const files = [
    app({ identity: "identity-leaf" }),
    rule("must", "profile", { kind: "mandatory" }, "لا تحذف بيانات المستخدم"),
    rule("design", "knowledge/design", {}, "المسافات متساوية"),
    rule("maps", "knowledge/gis", {}, "لكل خريطة مفتاح"),
    file(
      "knowledge/design/identities/leaf/README.md",
      { id: "identity-leaf", type: "identity", title: "ورقة", status: "current", tokens: "tokens.json" },
      "أخضر هادئ",
    ),
    {
      path: "knowledge/design/identities/leaf/tokens.json",
      sha: "",
      text: JSON.stringify({ color: { $type: "color", leaf: { $value: "#2F7F4B" }, main: { $value: "{color.leaf}" } } }),
    },
    file("knowledge/design/showcase/bad.md", {
      id: "showcase-bad",
      type: "showcase",
      title: "البطاقات المزدحمة",
      verdict: "rejected",
      words: "زحمة",
      project: "project-garden",
      problems: ["أكثر من لون"],
    }),
    file("projects/garden/lessons/l.md", { id: "lesson-l", type: "lesson", title: "الصور الكبيرة تبطئ الصفحة" }, "صغّر الصور قبل الرفع"),
    file(
      "projects/garden/decisions/no.md",
      { id: "decision-no", type: "decision", title: "لا إعلانات", status: "rejected", reason: "تزعج" },
      "وضع إعلانات في الصفحة",
    ),
    { path: "projects/garden/docs/secret-plan.md", sha: "", text: "# خطة الألوان\n\nنص طويل عن الألوان لا يُنقل" },
  ];
  const m = memory(...files, ...many),
    ask = (more = {}) =>
      contextFor(m, {
        project: "garden",
        today: TODAY,
        words: "صمم شاشة الألوان",
        outputs: ["app"],
        read: (p) => files.find((f) => f.path === p)?.text,
        ...more,
      });
  it("brings the project, what binds, the identity with its values, and what to avoid", () => {
    const t = ask().text;
    for (const s of [
      "حديقتي",
      "لا تحذف بيانات المستخدم",
      "المسافات متساوية",
      "ورقة",
      "#2F7F4B",
      "البطاقات المزدحمة",
      "زحمة",
      "لا إعلانات",
      "صغّر الصور",
      "projects/garden/docs/secret-plan.md",
    ])
      expect(t).toContain(s);
    expect(t).not.toContain("لكل خريطة مفتاح");
    expect(t).not.toContain("نص طويل عن الألوان لا يُنقل");
  });
  it("stays within the space it is given, and names what did not fit", () => {
    const c = ask({ budget: 1500 });
    expect(c.tokens).toBeLessThan(1900);
    expect(c.left.length).toBeGreaterThan(40);
    expect(c.text).toContain("لم يتسع له السياق");
    expect(c.given).toContain("rule-must");
  });
  it("never leaves out what binds, however little space there is", () => {
    expect(ask({ budget: 1 }).text).toContain("لا تحذف بيانات المستخدم");
  });
  it("is the same for the same question", () => {
    expect(ask().text).toBe(ask().text);
  });
  it("shows a proposal as no order", () => {
    const x = memory(app(), rule("maybe", "profile", { status: "proposed" }, "اجعل كل شيء أزرق"));
    expect(contextFor(x, { project: "garden", today: TODAY }).text).toMatch(/اجعل كل شيء أزرق.*ليس أمرًا/);
  });
  it("works without a project, for an area alone", () => {
    const t = contextFor(m, { today: TODAY, domains: ["gis"] }).text;
    expect(t).toContain("لكل خريطة مفتاح");
    expect(t).not.toContain("المسافات متساوية");
  });
});

describe("finding", () => {
  const m = memory(
    app(),
    rule("a", "knowledge/design", { title: "المسافات المتساوية", tags: ["تنسيق"] }, "بين العناصر"),
    rule(
      "b",
      "projects/garden",
      { title: "الأزرار", status: "proposed", source: [{ who: "agent-claude" }], created: "2026-06-01" },
      "زر واحد في الصفحة",
    ),
    { path: "projects/garden/docs/a.md", sha: "", text: "# دليل\n\nسطر أول\n\nالمسافه بين الأزرار ثمانية\n" },
  );
  const ids = (q: string, n = {}) =>
    find(m, q, n, 60, (p) => (p.startsWith("projects/garden/") ? "project-garden" : "")).map((h) => h.rec?.id ?? `${h.path}:${h.line}`);
  it("does not mind the spelling", () => {
    expect(ids("المسافه")[0]).toBe("rule-a");
    expect(ids("ازرار")).toEqual(expect.arrayContaining(["rule-b", "projects/garden/docs/a.md:5"]));
  });
  it("narrows by kind, place, state, source, tag and day", () => {
    expect(ids("", { types: ["rule"] }).sort()).toEqual(["rule-a", "rule-b"]);
    expect(ids("", { types: ["rule"], project: "project-garden" })).toEqual(["rule-b"]);
    expect(ids("", { status: "proposed" })).toEqual(["rule-b"]);
    expect(ids("", { who: "owner", types: ["rule"] })).toEqual(["rule-a"]);
    expect(ids("", { tag: "تنسيق" })).toEqual(["rule-a"]);
    expect(ids("", { from: "2026-05-30" })).toEqual(["rule-b"]);
    expect(ids("المسافة", { project: "project-garden" })).toEqual(["projects/garden/docs/a.md:5"]);
    expect(ids("", { domain: "domain-design", types: ["rule"] })).toEqual(["rule-a"]);
  });
  it("answers with nothing when there is nothing", () => {
    expect(ids("كلمة غير موجودة")).toEqual([]);
  });
  it("finds what is no record by the same filters, and shows a line of a table once", () => {
    const beside: More[] = [
        {
          key: "Q-7",
          type: "question",
          title: "كم المسافة؟",
          path: "projects/garden/docs/a.md",
          line: 5,
          project: "project-garden",
          status: "open",
        },
        { key: "c1", type: "commit", title: "تعديل المسافات", who: "agent-claude", day: "2026-06-02" },
        {
          key: "p.png",
          type: "file",
          title: "p.png",
          words: "projects/garden/img/p.png",
          path: "projects/garden/img/p.png",
          project: "project-garden",
        },
      ],
      got = (q: string, n: Narrow = {}) =>
        find(m, q, n, 60, () => "project-garden", beside).map((h) => h.more?.key ?? h.rec?.id ?? `${h.path}:${h.line}`);
    expect(got("المسافة")).toEqual(expect.arrayContaining(["rule-a", "Q-7", "c1"]));
    expect(got("المسافة")).not.toContain("projects/garden/docs/a.md:5");
    expect(got("المسافة", { types: ["question"] })).toEqual(["Q-7"]);
    expect(got("", { status: "open", types: ["question"] })).toEqual(["Q-7"]);
    expect(got("", { who: "agent-claude", types: ["commit"] })).toEqual(["c1"]);
    expect(got("", { types: ["commit"], from: "2026-06-03" })).toEqual([]);
    expect(got("img/p")).toEqual(["p.png"]);
    expect(got("", { domain: "domain-design" })).not.toContain("Q-7");
    expect(got("", { types: ["commit", "rule"] })).toEqual(["c1", "rule-b", "rule-a"]);
  });
});

describe("what deserves a look", () => {
  const s = { today: TODAY, now: NOW, staleDays: 30 };
  const kinds = (m: ReturnType<typeof memory>) => notesOn(m, s).map((n) => `${n.what}:${n.ids[0] ?? n.path}`);
  it("collects what waits for the owner", () => {
    const m = memory(
      app({ created: "2026-06-10" }),
      rule("offer", "profile", { status: "proposed" }),
      task("r", { status: "review" }),
      task("s", { sensitive: true }),
      file("projects/garden/questions/q.md", {
        id: "question-q",
        type: "question",
        title: "أي لون؟",
        status: "open",
        created: "2026-06-14",
      }),
      file("inbox/i.md", { id: "inbox-i", type: "inbox", title: "فكرة", status: "new" }),
    );
    expect(kinds(m).sort()).toEqual(["allow:task-s", "answer:question-q", "approve:rule-offer", "review:task-r", "sort:inbox-i"]);
  });
  it("sees what grew old, what is missing and what is broken", () => {
    const m = memory(
      app({ goals: [], created: "2026-01-01" }),
      rule("past", "profile", { until: "2026-01-01", created: "2026-01-01" }),
      rule("bare", "profile", { source: [] }),
      task("stuck", { status: "claimed", claimed_by: "agent-gone", claim_until: "2026-06-01T00:00:00Z", created: "2026-01-02" }),
      file("knowledge/notes/n.md", { id: "note-n", type: "note", title: "قديم", check_by: "2026-06-01", rating: "x" }),
    );
    const k = kinds(m);
    for (const want of [
      "ended:rule-past",
      "unproven:rule-bare",
      "stuck:task-stuck",
      "old:note-n",
      "quiet:project-garden",
      "missing:project-garden",
      "broken:note-n",
      "broken:task-stuck",
    ])
      expect(k).toContain(want);
  });
  it("finds nothing in a tidy memory", () => {
    expect(notesOn(memory(app({ created: "2026-06-10" }), rule("a", "profile")), s)).toEqual([]);
  });
  it("sees a key without repeating it", () => {
    const key = `ghp_${"a1B2".repeat(9)}`;
    expect(secretsIn(`أ\n${key}`)).toEqual([{ kind: "مفتاح GitHub", line: 2 }]);
    const n = notesOn(
      memory(app({ created: "2026-06-10" }), file("inbox/k.md", { id: "inbox-k", type: "inbox", title: "x", status: "sorted" }, key)),
      s,
    );
    expect(n.map((x) => x.what)).toEqual(["secret"]);
    expect(JSON.stringify(n)).not.toContain(key);
  });
  it("counts from the records themselves", () => {
    const m = memory(
      app(),
      rule("a", "profile"),
      rule("b", "profile", { source: [], links: ["rule-a"], created: "2026-06-02" }),
      rule("c", "profile"),
    );
    expect(sourced(m)).toEqual({ with: 2, of: 3 });
    expect(hubs(m).map((h) => [h.rec.id, h.ties])).toEqual([["rule-a", 1]]);
    expect(alone(m).map((r) => r.id)).toEqual(["rule-c"]);
    expect(growth(m, TODAY).slice(-2)).toEqual([
      { month: "2026-05", new: 3, all: 17 },
      { month: "2026-06", new: 1, all: 18 },
    ]);
  });
});

describe("the guard", () => {
  const m = memory(
    app(),
    agent("claude", { paths: ["projects/garden"] }),
    agent("free"),
    agent("off", { status: "paused" }),
    rule("a", "profile"),
  );
  const old = rule("a", "projects/garden").text;
  const kinds = (who: string, t: Parameters<typeof breaches>[1], msg = "") => breaches(m, t, who, msg).map((b) => b.what);
  const change = (over: Data, body?: string) => [
    { path: "projects/garden/rules/a.md", kind: "changed" as const, before: old, after: rule("a", "projects/garden", over, body).text },
  ];
  it("lets an agent work inside its folders and offer what it likes", () => {
    expect(
      kinds("agent-claude", [
        {
          path: "projects/garden/rules/n.md",
          kind: "added",
          after: rule("n", "projects/garden", { status: "proposed", source: [{ who: "agent-claude" }] }).text,
        },
      ]),
    ).toEqual([]);
    expect(kinds("agent-claude", [{ path: "projects/garden/docs/a.md", kind: "changed", before: "أ", after: "ب" }])).toEqual([]);
  });
  it("sees what lies outside its folders, and files that are the owner's", () => {
    expect(kinds("agent-claude", [{ path: "knowledge/x.md", kind: "added", after: "x" }])).toEqual(["path"]);
    expect(kinds("agent-free", [{ path: "system/memory.json", kind: "changed", before: "{}", after: "{} " }])).toEqual(["protected"]);
    expect(kinds("agent-free", [{ path: "AGENTS.md", kind: "changed", before: "a", after: "b" }], "x\n\nOwner-OK: نعم غيّرها")).toEqual([]);
  });
  it("sees an approval nobody gave", () => {
    const n = (more: Data) => [
      { path: "projects/garden/rules/n.md", kind: "added" as const, after: rule("n", "projects/garden", more).text },
    ];
    expect(kinds("agent-free", n({ source: [{ who: "agent-free" }] }))).toEqual(["owner"]);
    expect(kinds("agent-free", n({ source: [{ who: "owner" }] }))).toEqual(["quote"]);
    expect(kinds("agent-free", n({ source: [{ who: "owner", quote: "اعتمدها" }] }))).toEqual([]);
    expect(kinds("agent-free", n({ source: [{ who: "owner", where: "projects/garden/decisions/LOG.md#L4" }] }))).toEqual([]);
    expect(kinds("agent-free", change({ status: "paused" }))).toEqual(["owner"]);
    expect(kinds("agent-free", change({}, "نص مختلف"))).toEqual(["owner"]);
    expect(kinds("agent-free", change({ tags: ["x"] }))).toEqual([]);
    expect(kinds("owner", change({ status: "paused" }, "نص مختلف"))).toEqual([]);
  });
  it("lets a step that can be undone be taken before the owner's yes, but no yes be taken back", () => {
    const d = (status: string) =>
      file("projects/garden/decisions/d.md", { id: "decision-d", type: "decision", title: "قرار", status }).text;
    expect(kinds("agent-free", [{ path: "projects/garden/decisions/d.md", kind: "added", after: d("applied") }])).toEqual([]);
    expect(
      kinds("agent-free", [{ path: "projects/garden/decisions/d.md", kind: "changed", before: d("proposed"), after: d("applied") }]),
    ).toEqual([]);
    expect(
      kinds("agent-free", [{ path: "projects/garden/decisions/d.md", kind: "changed", before: d("approved"), after: d("applied") }]),
    ).toEqual(["owner"]);
  });
  it("sees a record that was deleted or renamed in its name, and a key", () => {
    expect(kinds("agent-free", [{ path: "projects/garden/rules/a.md", kind: "removed", before: old }])).toEqual(["gone"]);
    expect(kinds("agent-free", [{ path: "projects/garden/docs/a.md", kind: "removed", before: "نص" }])).toEqual([]);
    expect(kinds("owner", change({ id: "rule-z" }))).toEqual(["id"]);
    expect(kinds("owner", [{ path: "a.md", kind: "added", after: `x ghp_${"a1B2".repeat(9)}` }])).toEqual(["secret"]);
  });
  it("lets a new agent introduce itself, but not give itself the last word", () => {
    const me = (may: string[]) => [{ path: "agents/new/README.md", kind: "added" as const, after: agent("new", { may }).text }];
    expect(kinds("", me(["read", "write"]))).toEqual([]);
    expect(kinds("", me(["read", "close"]))).toEqual(["owner"]);
    expect(kinds("", [{ path: "a.md", kind: "added", after: "x" }])).toEqual(["agent"]);
    expect(kinds("agent-off", [{ path: "a.md", kind: "added", after: "x" }])).toEqual(["agent"]);
  });
});

describe("small things", () => {
  it("reads the settings, and falls back to the usual ones", () => {
    expect(readConfig('{"owners":["me"],"claim_hours":2,"off":["issue"]}')).toMatchObject({
      owners: ["me"],
      claim_hours: 2,
      active_days: 14,
      off: ["issue"],
      branch: "main",
    });
    expect(readConfig("not json").claim_hours).toBe(4);
  });
  it("follows an alias inside design tokens", () => {
    expect(
      tokensIn('{"a":{"$type":"color","x":{"$value":"#fff"},"y":{"$value":"{a.x}"}},"s":{"$value":{"value":8,"unit":"px"}}}').map(
        (t) => t.value,
      ),
    ).toEqual(["#fff", "#fff", "8px"]);
    expect(tokensIn("{")).toEqual([]);
  });
  it("adds the owner's word to the source and a link to the links, once", () => {
    const r = memory(rule("a", "profile")).records.get("rule-a")!;
    expect(byOwner(r, TODAY, "موافق").source).toEqual([
      { who: "owner", quote: "نعم" },
      { who: "owner", quote: "موافق", date: TODAY },
    ]);
    expect(linked(r, "rule-b", true).links).toEqual(["rule-b"]);
    expect(writeFront(linked(r, "rule-b", false))).toBe("---\n{}\n---\n");
  });
});
