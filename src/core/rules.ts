import { above, all, below, dayOf, str, strings, type Memory, type Rec } from "./memory";
import { alike, bagOf } from "./text";

/**
 * Which instructions hold for a task, and why. The order is written down for people in system/RULES.md and must stay the same there:
 * 1. Only what the owner approved is an instruction. Proposals are shown apart; what is paused, archived or past its day sleeps.
 * 2. Strength first: mandatory, then default, then preference. A reference is never an order.
 * 3. Two rules on the same topic with different values: a mandatory one wins over everything narrower, unless the owner approved an
 *    exception; among defaults, and among preferences, the narrower one wins, then the higher priority, then the newer one.
 */
export const LEVELS = ["general", "domain", "project", "section", "task"] as const;
export type Level = (typeof LEVELS)[number];
export const KINDS = ["mandatory", "default", "preference", "reference"] as const;
export type Kind = (typeof KINDS)[number];
export interface Target {
  project?: string;
  section?: string;
  task?: string;
  /** areas of knowledge the work is about; empty: whatever the project itself touches */ domains?: string[];
  outputs?: string[];
  today: string;
}
export interface Holds {
  rule: Rec;
  level: Level;
  kind: Kind;
  /** a word on why it holds here */ why: string;
}
export interface Over {
  rule: Rec;
  by: Rec;
  how: "exception" | "stronger" | "narrower" | "priority" | "newer" | "replaced" | "same";
}
export interface Clash {
  a: Rec;
  b: Rec;
  topic: string;
  /** exception: a narrower rule contradicts a mandatory one; undecided: nothing but the date tells which one counts */
  how: "exception" | "undecided";
}
export interface Ruling {
  holds: Holds[];
  over: Over[];
  offered: Rec[];
  references: Rec[];
  clashes: Clash[];
}

export const kindOf = (r: Rec): Kind =>
  (KINDS as readonly string[]).includes(str(r.data.kind)) ? (str(r.data.kind) as Kind) : "reference";
export const levelOf = (r: Rec): Level =>
  r.data.task ? "task" : r.data.section && r.project ? "section" : r.project ? "project" : r.domains.length ? "domain" : "general";
const rank = (r: Rec) => LEVELS.indexOf(levelOf(r));
const weight = (r: Rec) => (typeof r.data.priority === "number" ? r.data.priority : 3);
export const isOver = (r: Rec, today: string) => !!str(r.data.until) && str(r.data.until) < today;
/** An instruction in force: approved, not paused, and its last day has not passed. */
export const awake = (r: Rec, today: string) => r.status === "approved" && !isOver(r, today);

const wanted = (r: Rec, t: Target) => {
  const o = strings(r.data.outputs);
  return !o.length || !t.outputs?.length || o.some((x) => t.outputs!.includes(x));
};
/** The areas a task touches, with those above and below them: a rule on design also holds for icons. */
export function areasOf(m: Memory, t: Target): ReadonlySet<string> {
  const own = t.domains?.length ? t.domains : strings(m.records.get(t.project ?? "")?.data.domain);
  return new Set(own.flatMap((d) => [d, ...above(m, d), ...below(m, d)]));
}
/** Whether the place of a rule or an exception holds the task. `loose` leaves out what only narrows the subject. */
function covers(r: Rec, t: Target, areas: ReadonlySet<string>): boolean {
  if (r.project && r.project !== t.project && !strings(r.data.projects).includes(t.project ?? "")) return false;
  if (r.data.section && str(r.data.section) !== t.section) return false;
  if (r.data.task && str(r.data.task) !== t.task) return false;
  if (r.domains.length && !r.domains.some((d) => areas.has(d))) return !!r.project && !t.domains?.length;
  return true;
}
const WHY: Record<Level, string> = {
  general: "قاعدة عامة",
  domain: "من المجال",
  project: "من المشروع",
  section: "من قسم المشروع",
  task: "من المهمة نفسها",
};

const stronger = (a: Rec, b: Rec) => KINDS.indexOf(kindOf(a)) - KINDS.indexOf(kindOf(b));
/** Which of two rules on one topic counts, and what decided it. */
export function between(a: Rec, b: Rec): { first: Rec; second: Rec; how: Over["how"]; sure: boolean } {
  const s = stronger(a, b);
  if (s) return s < 0 ? { first: a, second: b, how: "stronger", sure: true } : { first: b, second: a, how: "stronger", sure: true };
  const l = rank(a) - rank(b);
  if (l) {
    // a mandatory rule is not undone by a narrower one: that takes an exception
    const wide = kindOf(a) === "mandatory",
      first = l < 0 === wide ? a : b;
    return { first, second: first === a ? b : a, how: wide ? "stronger" : "narrower", sure: !wide };
  }
  const p = weight(b) - weight(a);
  if (p) return p < 0 ? { first: a, second: b, how: "priority", sure: true } : { first: b, second: a, how: "priority", sure: true };
  const first = dayOf(a) >= dayOf(b) ? a : b;
  return { first, second: first === a ? b : a, how: "newer", sure: false };
}

export function rulesFor(m: Memory, t: Target): Ruling {
  const areas = areasOf(m, t),
    here = all(m, "rule").filter((r) => covers(r, t, areas) && wanted(r, t)),
    over: Over[] = [],
    clashes: Clash[] = [],
    offered = here.filter((r) => r.status === "proposed" && !isOver(r, t.today)),
    references = here.filter((r) => awake(r, t.today) && kindOf(r) === "reference");
  let live = here.filter((r) => awake(r, t.today) && kindOf(r) !== "reference");
  const drop = (rule: Rec, by: Rec, how: Over["how"]) => {
    over.push({ rule, by, how });
    live = live.filter((r) => r !== rule);
  };
  for (const x of all(m, "exception")) {
    if (!awake(x, t.today) || !covers(x, t, areas)) continue;
    const r = live.find((y) => y.id === str(x.data.rule));
    if (r) drop(r, x, "exception");
  }
  for (const r of [...live])
    for (const id of strings(r.data.replaces)) {
      const old = live.find((y) => y.id === id);
      if (old && live.includes(r) && (kindOf(old) !== "mandatory" || rank(r) <= rank(old))) drop(old, r, "replaced");
    }
  const topics = new Map<string, Rec[]>();
  for (const r of live) {
    const k = str(r.data.topic);
    if (k && str(r.data.value)) topics.set(k, [...(topics.get(k) ?? []), r]);
  }
  for (const [topic, list] of topics) {
    let best = list[0]!;
    for (const r of list.slice(1)) {
      const same = str(best.data.value) === str(r.data.value),
        w = between(best, r);
      if (!same && !w.sure) clashes.push({ a: w.first, b: w.second, topic, how: w.how === "stronger" ? "exception" : "undecided" });
      drop(w.second, w.first, same ? "same" : w.how);
      best = w.first;
    }
  }
  const holds = live
    .map((rule) => ({ rule, level: levelOf(rule), kind: kindOf(rule), why: WHY[levelOf(rule)] }))
    .sort(
      (a, b) =>
        KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) ||
        weight(b.rule) - weight(a.rule) ||
        LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level) ||
        a.rule.id.localeCompare(b.rule.id),
    );
  return { holds, over, offered, references, clashes };
}

/** The projects a rule reaches. */
export function reachOf(m: Memory, r: Rec, today: string): Rec[] {
  const x = all(m, "exception").filter((e) => awake(e, today) && str(e.data.rule) === r.id && !e.data.section && !e.data.task);
  return all(m, "project").filter((p) => {
    if (x.some((e) => e.project === p.id)) return false;
    if (r.project) return r.project === p.id || strings(r.data.projects).includes(p.id);
    if (!r.domains.length) return true;
    const areas = areasOf(m, { project: p.id, today });
    return r.domains.some((d) => areas.has(d));
  });
}
const meet = (a: string[], b: string[]) => !a.length || !b.length || a.some((x) => b.includes(x));
/** Rules that cannot both be followed somewhere, and that no exception and no order of precedence settles beyond doubt. */
export function clashesOf(m: Memory, today: string): Clash[] {
  const topics = new Map<string, Rec[]>(),
    out: Clash[] = [];
  for (const r of all(m, "rule"))
    if (awake(r, today) && kindOf(r) !== "reference" && str(r.data.topic) && str(r.data.value))
      topics.set(str(r.data.topic), [...(topics.get(str(r.data.topic)) ?? []), r]);
  for (const [topic, list] of topics)
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]!,
          b = list[j]!;
        if (str(a.data.value) === str(b.data.value) || !meet(strings(a.data.outputs), strings(b.data.outputs))) continue;
        if (strings(a.data.replaces).includes(b.id) || strings(b.data.replaces).includes(a.id)) continue;
        const w = between(a, b);
        if (w.sure) continue;
        const reachB = new Set(reachOf(m, b, today).map((p) => p.id)),
          both = reachOf(m, a, today).some((p) => reachB.has(p.id));
        const near = !a.project && !b.project && (!a.domains.length || !b.domains.length || a.domains.some((d) => b.domains.includes(d)));
        if ((both || near) && (!a.data.section || !b.data.section || a.data.section === b.data.section))
          out.push({ a: w.first, b: w.second, topic, how: w.how === "stronger" ? "exception" : "undecided" });
      }
  return out;
}
export interface Twin {
  a: Rec;
  b: Rec;
  same: number;
}
/** Records of one kind that say the same thing in nearly the same words, or point to the same address. */
export function twinsOf(m: Memory, types = ["rule", "lesson", "idea", "resource", "note", "pattern"], least = 0.7): Twin[] {
  const out: Twin[] = [];
  for (const type of types) {
    const list = all(m, type).filter((r) => !["archived", "rejected", "old"].includes(r.status)),
      bags = list.map((r) => bagOf(`${r.title} ${r.text === r.title ? "" : r.text}`)),
      where = new Map<string, number[]>();
    bags.forEach((b, i) => b.forEach((w) => where.set(w, [...(where.get(w) ?? []), i])));
    for (let i = 0; i < list.length; i++) {
      const near = new Map<number, number>();
      for (const w of bags[i]!) {
        const at = where.get(w)!;
        // a word that stands everywhere tells nothing
        if (at.length <= Math.max(12, list.length / 4)) for (const j of at) if (j > i) near.set(j, (near.get(j) ?? 0) + 1);
      }
      const url = str(list[i]!.data.url).replace(/\/$/, "");
      for (let j = i + 1; j < list.length; j++) {
        if (url && url === str(list[j]!.data.url).replace(/\/$/, "")) out.push({ a: list[i]!, b: list[j]!, same: 1 });
        else if (near.has(j)) {
          const s = alike(bags[i]!, bags[j]!);
          if (s >= least && Math.min(bags[i]!.size, bags[j]!.size) > 2) out.push({ a: list[i]!, b: list[j]!, same: s });
        }
      }
    }
  }
  return out.sort((x, y) => y.same - x.same);
}
