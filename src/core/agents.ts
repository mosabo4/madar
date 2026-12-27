import { all, inProject, str, strings, type Memory, type Rec } from "./memory";
import { holder } from "./work";

/**
 * What is known about each assistant, and how. Nothing here is guessed: an agent counts as connected only when a change it signed or a
 * session it wrote stands in the history, and what the memory cannot measure is said to be unknown.
 */
export interface Act {
  sha: string;
  /** a moment */ date: string;
  author: string;
  /** the account behind the name */ login?: string;
  title: string;
  body: string;
  /** files it changed, when that was asked for */ files?: string[];
}
const trailer = (body: string, name: string) => new RegExp(`^${name}:[ \\t]*(.+)$`, "im").exec(body)?.[1]?.trim() ?? "";
/** The accounts of one tool: the owner may have several, and each is an assistant of its own. */
export function twinsOf(m: Memory, id: string): Rec[] {
  const root = str(m.records.get(id)?.data.twin) || id;
  return all(m, "agent").filter((r) => r.id === root || str(r.data.twin) === root);
}
/** What only names the tool proves an account while it is the only one. After a second one joined, such a change belongs to nobody known. */
function only(m: Memory, id: string, day: string): string {
  const root = str(m.records.get(id)?.data.twin) || id;
  return twinsOf(m, id).some((r) => r.id !== root && r.created.slice(0, 10) <= day.slice(0, 10)) ? "" : root;
}
/** Who made a change: an agent by its line in the message or by its known signature, else the owner by the account, else nobody known. */
export function whoDid(m: Memory, a: Act, owners: string[]): string {
  const said = trailer(a.body, "Agent");
  if (said) {
    const id = m.records.has(said) ? said : (m.names.get(said) ?? `agent-${said}`);
    if (m.records.get(id)?.type === "agent") return id;
  }
  const words = `${a.title}\n${a.body}`.toLowerCase();
  for (const g of all(m, "agent"))
    if (strings(g.data.signs).some((s) => s && words.includes(s.toLowerCase()))) return only(m, g.id, a.date);
  const names = [a.author, a.login ?? ""].map((n) => n.toLowerCase().trim()).filter(Boolean);
  for (const g of all(m, "agent")) if (strings(g.data.names).some((n) => names.includes(n.toLowerCase()))) return g.id;
  return owners.some((o) => names.includes(o.toLowerCase())) ? "owner" : "";
}
/** The owner's own site signs what it writes. A change from the owner's account without that may also come from an assistant that used it. */
export const byHand = (a: Act) => /^Via: site$/m.test(a.body);
export type Contact = "active" | "proven" | "registered";
export interface AgentState {
  rec: Rec;
  /** registered: only a file; proven: something it did is recorded; active: and not long ago */ contact: Contact;
  /** what shows that it was here, and when */ proof: { kind: "change" | "session"; at: string; ref: string }[];
  lastWrite: string;
  lastRead: string;
  lastContact: string;
  acts: Act[];
  sessions: Rec[];
  open: Rec[];
  done: Rec[];
  doing: Rec[];
  gave: Rec[];
  took: Rec[];
  issues: Rec[];
  reviews: Rec[];
  /** the mean of the owner's ratings, or undefined when there is none */ rating: number | undefined;
  projects: string[];
  /** how many of the read changes are known file by file */ files: Map<string, number>;
}
const day = 86_400_000;
export const startOf = (s: Rec) => str(s.data.started) || s.created;
export const endOf = (s: Rec) => str(s.data.ended) || str(s.data.started) || s.created;
export function agentsNow(m: Memory, acts: Act[], owners: string[], now: Date, activeDays = 14): AgentState[] {
  const by = new Map<string, Act[]>();
  for (const a of acts) {
    const w = whoDid(m, a, owners);
    if (w) by.set(w, [...(by.get(w) ?? []), a]);
  }
  const moment = now.toISOString();
  return all(m, "agent").map((rec) => {
    const id = rec.id,
      mine = (by.get(id) ?? []).sort((a, b) => b.date.localeCompare(a.date)),
      sessions = all(m, "session")
        .filter((s) => str(s.data.agent) === id)
        .sort((a, b) => startOf(b).localeCompare(startOf(a))),
      reviews = all(m, "review").filter((r) => str(r.data.agent) === id),
      rated = reviews.map((r) => r.data.rating).filter((n): n is number => typeof n === "number"),
      reads = sessions.filter((s) => strings(s.data.read).length),
      // a session without a read list still shows that the agent was here
      last = [mine[0]?.date ?? "", sessions[0] ? endOf(sessions[0]) : ""].sort().at(-1)!,
      files = new Map<string, number>();
    for (const a of mine) for (const f of a.files ?? []) files.set(f, (files.get(f) ?? 0) + 1);
    const projects = new Set([...strings(rec.data.projects), ...sessions.map((s) => s.project).filter(Boolean)]);
    return {
      rec,
      contact: !last ? "registered" : now.getTime() - Date.parse(last) <= activeDays * day ? "active" : "proven",
      proof: [
        ...mine.slice(0, 1).map((a) => ({ kind: "change" as const, at: a.date, ref: a.sha })),
        ...sessions.slice(0, 1).map((s) => ({ kind: "session" as const, at: endOf(s), ref: s.id })),
      ],
      lastWrite: mine[0]?.date ?? "",
      lastRead: reads[0] ? startOf(reads[0]) : "",
      lastContact: last,
      acts: mine,
      sessions,
      open: sessions.filter((s) => s.status === "open"),
      done: all(m, "task").filter((t) => ["done", "review"].includes(t.status) && str(t.data.claimed_by) === id),
      doing: all(m, "task").filter((t) => holder(t, moment) === id),
      gave: all(m, "handoff").filter((h) => str(h.data.from) === id),
      took: all(m, "handoff").filter((h) => str(h.data.accepted_by) === id),
      issues: all(m, "issue").filter((i) => str(i.data.agent) === id),
      reviews,
      rating: rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : undefined,
      projects: [...projects],
      files,
    };
  });
}
/** Which sessions had a rule in front of them, and which say that they worked by it. */
export function knownBy(m: Memory, rule: string): { read: Rec[]; applied: Rec[] } {
  const s = all(m, "session");
  return { read: s.filter((x) => strings(x.data.read).includes(rule)), applied: s.filter((x) => strings(x.data.applied).includes(rule)) };
}
export const sessionsOf = (m: Memory, project: string) =>
  inProject(m, project)
    .filter((r) => r.type === "session")
    .sort((a, b) => endOf(b).localeCompare(endOf(a)));
