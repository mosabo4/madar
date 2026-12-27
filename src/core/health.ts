import { all, dayOf, inProject, schemaOf, str, strings, type Memory, type Rec } from "./memory";
import { awake, clashesOf, isOver, twinsOf, type Clash, type Twin } from "./rules";
import { faultsOf } from "./schema";
import { holder } from "./work";
import { owned } from "./make";
import { bodyField } from "./schema";

/** What deserves a look: things that wait for the owner, things that contradict, things that grew old, and things that are missing. */
export interface Note {
  what:
    | "approve"
    | "answer"
    | "review"
    | "allow"
    | "sort"
    | "clash"
    | "twin"
    | "old"
    | "ended"
    | "stuck"
    | "quiet"
    | "missing"
    | "broken"
    | "unproven"
    | "secret"
    | "applied";
  /** the owner decides, or it is only good to know */ need: "you" | "look";
  ids: string[];
  path: string;
  text: string;
}
export interface Settings {
  today: string;
  /** a moment */ now: string;
  /** after how many days a question, a proposal or an active project counts as left lying */ staleDays: number;
}
const DAY = 86_400_000;
export const ageOf = (d: string, today: string) => (d ? Math.round((Date.parse(today) - Date.parse(d.slice(0, 10))) / DAY) : 0);

/** Things that look like keys. Only the kind is named, never the value. */
const SECRETS: [string, RegExp][] = [
  ["مفتاح GitHub", /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/],
  [
    "مفتاح خدمة",
    /\b(?:sk-[A-Za-z0-9_-]{24,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|xox[abprs]-[0-9A-Za-z-]{20,}|figd_[A-Za-z0-9_-]{30,})\b/,
  ],
  ["مفتاح خاص", /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
  ["رمز دخول", /\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\b/],
];
export function secretsIn(text: string): { kind: string; line: number }[] {
  const out: { kind: string; line: number }[] = [];
  text.split("\n").forEach((l, i) => {
    for (const [kind, re] of SECRETS) if (re.test(l)) out.push({ kind, line: i + 1 });
  });
  return out;
}

export function notesOn(m: Memory, s: Settings): Note[] {
  const out: Note[] = [],
    say = (what: Note["what"], need: Note["need"], recs: Rec[], text: string) =>
      out.push({ what, need, ids: recs.map((r) => r.id), path: recs[0]?.path ?? "", text });
  // ---- waits for the owner
  for (const type of ["rule", "exception", "decision"])
    for (const r of all(m, type)) if (r.status === "proposed") say("approve", "you", [r], r.title);
  for (const r of all(m, "question")) if (r.status === "open") say("answer", "you", [r], r.title);
  for (const r of all(m, "task")) {
    if (r.status === "review") say("review", "you", [r], r.title);
    if (r.data.sensitive === true && r.data.ok !== "given" && r.data.ok !== "refused" && ["open", "blocked"].includes(r.status))
      say("allow", "you", [r], r.title);
  }
  for (const r of all(m, "inbox")) if (r.status !== "sorted") say("sort", "you", [r], r.title);
  for (const r of all(m, "decision")) if (r.status === "applied") say("applied", "look", [r], `طُبّق قبل أن تعتمده: ${r.title}`);
  // ---- contradicts or repeats
  for (const c of clashesOf(m, s.today)) say("clash", "you", [c.a, c.b], clashText(c));
  for (const t of twinsOf(m)) say("twin", "look", [t.a, t.b], twinText(t));
  // ---- grew old
  for (const r of m.records.values()) {
    if (str(r.data.check_by) && str(r.data.check_by) < s.today && !["archived", "old", "done"].includes(r.status))
      say("old", "look", [r], `مرّ موعد مراجعته: ${r.title}`);
    if ((r.type === "rule" || r.type === "exception") && r.status === "approved" && isOver(r, s.today))
      say("ended", "look", [r], `انتهت مدته: ${r.title}`);
    if (r.type === "question" && r.status === "open" && r.created && ageOf(dayOf(r), s.today) > s.staleDays)
      say("old", "look", [r], `مفتوح منذ ${ageOf(r.created, s.today)} يومًا: ${r.title}`);
  }
  for (const t of all(m, "task"))
    if (t.status === "claimed" && !holder(t, s.now)) say("stuck", "look", [t], `انتهى حجزها ولم تُسلَّم: ${t.title}`);
  for (const x of all(m, "session"))
    if (x.status === "open" && ageOf(str(x.data.started) || x.created, s.today) > 2) say("stuck", "look", [x], `جلسة لم تُغلق: ${x.title}`);
  for (const p of all(m, "project")) {
    if (p.status !== "active") continue;
    const last =
      [p, ...inProject(m, p.id)]
        .map((r) => str(r.data.ended).slice(0, 10) || dayOf(r))
        .sort()
        .at(-1) ?? "";
    if (last && ageOf(last, s.today) > s.staleDays)
      say("quiet", "look", [p], `لم يُسجل فيه شيء منذ ${ageOf(last, s.today)} يومًا: ${p.title}`);
  }
  // ---- is missing
  for (const p of all(m, "project")) {
    const no = [
      !strings(p.data.goals).length && "الأهداف",
      p.status === "active" && !p.data.next && "الخطوة التالية",
      !p.data.stage && "المرحلة",
    ].filter(Boolean);
    if (no.length) say("missing", "look", [p], `${p.title}: ينقصه ${no.join("، ")}`);
  }
  for (const r of [...all(m, "rule"), ...all(m, "exception"), ...all(m, "decision")])
    if (r.status === "approved" && !owned(r)) say("unproven", "you", [r], `معتمد بلا كلام منك يثبته: ${r.title}`);
  for (const r of m.records.values()) {
    const sch = schemaOf(m, r);
    if (!sch) continue;
    const main = bodyField(sch),
      bad = faultsOf(sch, main && r.body ? { ...r.data, [main]: r.body } : r.data);
    if (bad.length) say("broken", "look", [r], `${r.title}: ${bad.map((f) => f.text).join("؛ ")}`);
  }
  for (const t of m.troubles) out.push({ what: "broken", need: "look", ids: [], path: t.path, text: `${t.path}: ${t.text}` });
  for (const l of m.lost) {
    const r = m.records.get(l.from)!;
    say("broken", "look", [r], `${r.title}: يشير إلى ${l.to} وهو غير موجود`);
  }
  for (const r of m.records.values())
    for (const x of secretsIn(`${r.body}\n${JSON.stringify(r.data)}`))
      say("secret", "you", [r], `فيه ما يشبه ${x.kind}. احذفه وألغِ المفتاح من مصدره`);
  for (const d of m.docs)
    for (const x of secretsIn(d.text))
      out.push({ what: "secret", need: "you", ids: [], path: d.path, text: `${d.path}:${x.line} فيه ما يشبه ${x.kind}` });
  return out;
}
export const clashText = (c: Clash) =>
  c.how === "exception"
    ? `«${c.b.title}» تخالف قاعدة إلزامية أوسع منها: «${c.a.title}». يُعمل بالأوسع حتى تعتمد استثناء`
    : `«${c.a.title}» و«${c.b.title}» تقولان شيئين مختلفين في الموضوع نفسه. يُعمل بالأحدث حتى تختار`;
export const twinText = (t: Twin) => `«${t.a.title}» و«${t.b.title}» متشابهتان`;

/** The share of rules, decisions and lessons that say where they come from. */
export function sourced(m: Memory): { with: number; of: number } {
  const x = [...m.records.values()].filter((r) =>
    ["rule", "decision", "lesson", "identity", "showcase", "note", "pattern"].includes(r.type),
  );
  return { with: x.filter((r) => r.source.length).length, of: x.length };
}
/** Records that nothing points to and that point to nothing. */
export const alone = (m: Memory): Rec[] =>
  [...m.records.values()].filter(
    (r) =>
      !["project", "domain", "agent", "profile", "inbox"].includes(r.type) &&
      !r.project &&
      !(m.out.get(r.id) ?? []).length &&
      !(m.back.get(r.id) ?? []).length,
  );
/** The records most others lean on. */
export const hubs = (m: Memory, n = 8): { rec: Rec; ties: number }[] =>
  [...m.records.values()]
    .filter((r) => !["project", "domain", "agent"].includes(r.type))
    .map((rec) => ({ rec, ties: (m.back.get(rec.id) ?? []).length }))
    .filter((x) => x.ties > 0)
    .sort((a, b) => b.ties - a.ties || a.rec.id.localeCompare(b.rec.id))
    .slice(0, n);
/** How many records stood at the end of each month, by the day they were made. What says no day is counted from the start. */
export function growth(m: Memory, today: string): { month: string; new: number; all: number }[] {
  const per = new Map<string, number>();
  let undated = 0;
  for (const r of m.records.values())
    if (/^\d{4}-\d{2}/.test(r.created)) per.set(r.created.slice(0, 7), (per.get(r.created.slice(0, 7)) ?? 0) + 1);
    else undated++;
  const first = [...per.keys()].sort()[0];
  if (!first) return [];
  const out: { month: string; new: number; all: number }[] = [];
  let [y, mo] = first.split("-").map(Number) as [number, number],
    sum = undated;
  for (;;) {
    const k = `${y}-${String(mo).padStart(2, "0")}`;
    if (k > today.slice(0, 7)) break;
    sum += per.get(k) ?? 0;
    out.push({ month: k, new: per.get(k) ?? 0, all: sum });
    if (++mo > 12) {
      mo = 1;
      y++;
    }
  }
  return out;
}
export const inForce = (m: Memory, today: string) => all(m, "rule").filter((r) => awake(r, today));
