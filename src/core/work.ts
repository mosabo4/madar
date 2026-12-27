import { all, dayOf, folderOf, str, strings, type File, type Memory, type Rec } from "./memory";
import type { Data } from "./front";

/**
 * Who works on what. A task belongs to one agent at a time: it writes its name and an end of its hold into the file of the task, and
 * pushes. Git accepts only the first of two such pushes, so the second sees that the task is taken. A hold ends by itself after some
 * hours, so an agent that vanished blocks nothing.
 */
export interface Claimer {
  agent: string;
  session?: string;
  /** a moment, as 2026-12-26T14:30:00Z */ now: string;
  hours: number;
}
export type No =
  | { no: "taken"; by: string; until: string }
  | { no: "approval" }
  | { no: "reserved"; for: string }
  | { no: "closed"; status: string }
  | { no: "agent"; why: "unknown" | "paused" | "may" }
  | { no: "holder"; by: string };
export const moment = (d: Date) => d.toISOString().replace(/\.\d+Z$/, "Z");
export const later = (now: string, hours: number) => moment(new Date(Date.parse(now) + hours * 3_600_000));
/** Whoever holds the task now, or nobody when the hold has ended. */
export const holder = (t: Rec, now: string): string =>
  t.status === "claimed" && (!str(t.data.claim_until) || str(t.data.claim_until) > now) ? str(t.data.claimed_by) : "";

export function allowed(m: Memory, agent: string, what: "read" | "write" | "propose" | "claim" | "close"): No | undefined {
  const a = m.records.get(agent);
  if (!a || a.type !== "agent") return { no: "agent", why: "unknown" };
  if (a.status !== "registered") return { no: "agent", why: "paused" };
  const may = strings(a.data.may);
  return may.length && !may.includes(what) ? { no: "agent", why: "may" } : undefined;
}
export function claim(m: Memory, t: Rec, c: Claimer): Data | No {
  const not = allowed(m, c.agent, "claim");
  if (not) return not;
  const who = holder(t, c.now);
  if (who && who !== c.agent) return { no: "taken", by: who, until: str(t.data.claim_until) };
  if (["done", "dropped", "review"].includes(t.status)) return { no: "closed", status: t.status };
  if (t.data.sensitive === true && t.data.ok !== "given") return { no: "approval" };
  const aim = str(t.data.for);
  if (aim && aim !== c.agent) return { no: "reserved", for: aim };
  return {
    status: "claimed",
    claimed_by: c.agent,
    claimed_at: c.now,
    claim_until: later(c.now, c.hours),
    session: c.session ?? "",
    why_blocked: "",
  };
}
/** Gives the task back, hands it in for review, or says what stops it. */
export function settle(
  m: Memory,
  t: Rec,
  c: { agent: string; now: string },
  how: { to: "open" | "review" | "done" | "blocked"; result?: string; why?: string },
): Data | No {
  const who = holder(t, c.now);
  if (who && who !== c.agent) return { no: "holder", by: who };
  if (["done", "dropped"].includes(t.status)) return { no: "closed", status: t.status };
  const free = { claimed_by: "", claimed_at: "", claim_until: "" };
  if (how.to === "open") return { status: "open", ...free };
  if (how.to === "blocked") return { status: "blocked", why_blocked: how.why ?? "", ...free };
  // only an agent that the owner trusts with it closes a task alone; for everyone else done means: look at it
  const to = how.to === "done" && allowed(m, c.agent, "close") ? "review" : how.to;
  return {
    status: to,
    result: how.result ?? str(t.data.result),
    claim_until: "",
    ...(to === "done" ? { done_at: c.now.slice(0, 10) } : {}),
  };
}
export const refused = (x: Data | No): x is No => "no" in x;

const ORDER: Record<string, number> = { now: 0, next: 1, later: 2 },
  WEIGHT: Record<string, number> = { high: 0, normal: 1, low: 2 };
export const byTurn = (a: Rec, b: Rec) =>
  (ORDER[str(a.data.when)] ?? 1) - (ORDER[str(b.data.when)] ?? 1) ||
  (WEIGHT[str(a.data.priority)] ?? 1) - (WEIGHT[str(b.data.priority)] ?? 1) ||
  a.created.localeCompare(b.created) ||
  a.id.localeCompare(b.id);
/** What an agent can take now, in the order in which it should be taken. */
export function queue(m: Memory, now: string, agent = "", project = ""): Rec[] {
  return all(m, "task")
    .filter((t) => (!project || t.project === project) && (t.status === "open" || (t.status === "claimed" && !holder(t, now))))
    .filter((t) => !str(t.data.for) || !agent || str(t.data.for) === agent)
    .sort(byTurn);
}
/** The order in which the owner is asked: what weighs most, then what has waited longest. */
export const byWeight = (a: Rec, b: Rec) =>
  (WEIGHT[str(a.data.priority)] ?? 1) - (WEIGHT[str(b.data.priority)] ?? 1) || dayOf(a).localeCompare(dayOf(b));
/** What still waits for an answer of the owner. A project named: only what belongs to it. */
export const openQuestions = (m: Memory, project = ""): Rec[] =>
  all(m, "question")
    .filter((q) => q.status === "open" && (!project || q.project === project))
    .sort(byWeight);
/** What the owner has answered and nobody has acted on yet. An answer reaches an assistant only when it is told of it. */
export const answersLeft = (m: Memory, project = ""): Rec[] =>
  all(m, "question")
    .filter((q) => q.status === "answered" && (!project || q.project === project))
    .sort(byWeight);
/** The same for the older notes: answers to the lines of a table stand there, and each file says how far it has come. */
export function notesLeft(m: Memory, project = ""): File[] {
  const home = project ? `${folderOf(m.records.get(project)?.path ?? "")}/` : "";
  return m.docs.filter(
    (f) =>
      f.path.startsWith(home) &&
      /(?:^|\/)notes-to-claude\/N-\d+\.md$/.test(f.path) &&
      /^status:[ \t]*(?:new|read|doing)[ \t]*$/m.test(f.text),
  );
}
/** What the owner thought of and keeps for its time. */
export const ideasKept = (m: Memory, project = ""): Rec[] =>
  all(m, "idea").filter((r) => r.status === "kept" && (!project || r.project === project || strings(r.data.projects).includes(project)));
export const waitingHandoffs = (m: Memory, agent = "") =>
  all(m, "handoff").filter(
    (h) => h.status === "waiting" && (!agent || !str(h.data.to) || str(h.data.to) === "any" || str(h.data.to) === agent),
  );
