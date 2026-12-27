import { computed } from "@preact/signals";
import { find, type Found, type More, type Narrow } from "../core/find";
import { inProject } from "../core/memory";
import { titleOf } from "../core/schema";
import { uncovered } from "../memory/mixed";
import type { Decision, Question } from "../memory/records";
import { clean } from "../words";
import { acts, central, memory } from "./central";
import { shelfRoom } from "./library";
import { pageOf, pageOfPath, slugFor } from "./links";
import { doerOf } from "./network";
import { toProject, toRecord, toTime } from "./route";
import { readyOnes } from "./store";

/** What the search of a central memory finds, where each thing leads, and how it is called. */
/** The states of a line in a table, by the names that records use. */
const QUESTION: Partial<Record<Question["state"], string>> = { open: "open", closed: "answered", rejected: "dropped" },
  DECISION: Partial<Record<Decision["state"], string>> = { approved: "approved", proposed: "proposed", rejected: "rejected" };
const said = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(". ");

/** Everything beside the records: lines of older tables, notes, pictures and other files, references and changes. */
export const besides = computed<readonly More[]>(() => {
  const c = central.value,
    out: More[] = [];
  if (!c) return out;
  const { m } = c;
  for (const { id, p, d } of readyOnes.value) {
    if (!d.root || !p.rec) continue;
    const at = { project: p.rec },
      full = (path: string) => `${d.root}/${path}`,
      own = inProject(m, p.rec);
    for (const q of uncovered(
      d.questions,
      own.filter((r) => r.type === "question"),
    ))
      out.push({
        ...at,
        key: `${id}:${q.id}`,
        type: "question",
        title: q.text,
        text: said(q.answer, q.interim),
        words: q.id,
        path: full(q.place.path),
        line: q.place.line,
        ...(QUESTION[q.state] ? { status: QUESTION[q.state]! } : {}),
        ...(q.date ? { day: q.date } : {}),
      });
    for (const x of uncovered(
      d.decisions,
      own.filter((r) => r.type === "decision"),
    ))
      out.push({
        ...at,
        key: `${id}:${/^[A-Z]/.test(x.id) ? x.id : `${x.place.path}:${x.place.line}`}`,
        type: "decision",
        title: x.text,
        text: x.why ?? "",
        words: x.id,
        path: full(x.place.path),
        line: x.place.line,
        ...(DECISION[x.state] ? { status: DECISION[x.state]! } : {}),
        ...(x.date ? { day: x.date } : {}),
      });
    for (const n of d.notes)
      out.push({
        ...at,
        key: `${id}:${n.id}`,
        type: "said",
        title: n.title,
        text: said(n.text, n.reply),
        words: n.id,
        who: "owner",
        day: n.created,
      });
  }
  for (const { id, d } of shelfRoom()) {
    const project = readyOnes.value.find((x) => x.id === id)?.p.rec;
    for (const r of d.cards)
      out.push({
        key: `${id}:${r.id}`,
        type: "ref",
        title: r.title,
        text: [r.place, r.kind, r.form, r.technique, r.source, ...r.words].filter(Boolean).join("، "),
        words: r.id,
        ...(project ? { project } : {}),
      });
  }
  // a file that is no text is found by its name
  const read = new Set(m.docs.map((f) => f.path));
  for (const e of c.entries)
    if (!m.byPath.has(e.path) && !read.has(e.path)) {
      const slug = /^projects\/([^/]+)\//.exec(e.path)?.[1],
        project = slug && m.byPath.get(`projects/${slug}/README.md`)?.id;
      out.push({
        key: e.path,
        type: "file",
        title: e.path.split("/").at(-1)!,
        words: e.path,
        path: e.path,
        ...(project ? { project } : {}),
      });
    }
  for (const x of acts.value.list)
    out.push({ key: x.sha, type: "commit", title: clean(x.title), day: x.date.slice(0, 10), who: doerOf(x).id });
  return out;
});
const projectAt = (path: string): string => {
  const slug = /^projects\/([^/]+)\//.exec(path)?.[1];
  return (slug && memory.value.byPath.get(`projects/${slug}/README.md`)?.id) || "";
};
export const seek = (query: string, narrow: Narrow, limit: number): Found[] =>
  find(memory.value, query, narrow, limit, projectAt, besides.value);

/** What kind of thing it is: the kinds of the memory, and the few that are no records. */
export const OTHER: Record<string, [one: string, many: string]> = {
  file: ["ملف", "الملفات"],
  ref: ["مرجع بصري", "المراجع البصرية"],
  said: ["ملاحظتك", "ملاحظاتك"],
  commit: ["تعديل", "التعديلات"],
};
export const typeOfHit = (h: Found): string => h.rec?.type ?? h.more?.type ?? "file";
export const kindOfHit = (h: Found): string => {
  const t = typeOfHit(h);
  return OTHER[t]?.[0] ?? titleOf(memory.value.schemas.get(t)) ?? t;
};
/** The project or the area it belongs to, by id. */
export const homeOfHit = (h: Found): string =>
  h.rec ? h.rec.project || h.rec.domains[0] || "" : (h.more?.project ?? (h.path ? projectAt(h.path) : ""));
export function pageOfHit(h: Found): string {
  if (h.rec) return h.rec.type === "project" || h.rec.type === "domain" ? pageOf(h.rec) : toRecord(h.rec.id);
  const x = h.more;
  if (!x || x.type === "file") return pageOfPath(h.path, h.line > 1 ? h.line : undefined) ?? "#/";
  if (x.type === "commit") return toTime(x.key);
  const i = x.key.indexOf(":"),
    slug = x.key.slice(0, i),
    id = x.key.slice(i + 1),
    part = ({ question: "questions", decision: "decisions", said: "notes", ref: "refs" } as const)[x.type as "question"];
  return part ? toProject(slug || slugFor(x.project ?? ""), part, { id }) : "#/";
}
export const starOfHit = (h: Found): string | undefined => {
  if (h.rec) return h.rec.type === "project" ? slugFor(h.rec.id) : `rec:${h.rec.id}`;
  const [, slug, rest] = /^projects\/([^/]+)\/(.+)$/.exec(h.path) ?? [];
  return slug && rest ? `${slug}:${rest}` : undefined;
};
