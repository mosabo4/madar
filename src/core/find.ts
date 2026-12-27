import { plain } from "../words";
import { dayOf, str, strings, type Memory, type Rec } from "./memory";
import { stem, wordsOf } from "./text";

/** Finds anything in the memory, whatever the spelling, and narrows it by what it is, where it belongs, how sure it is and when. */
export interface Narrow {
  types?: string[];
  /** a project or an area of knowledge */ project?: string;
  domain?: string;
  status?: string;
  certainty?: string;
  /** owner, or the id of an agent */ who?: string;
  tag?: string;
  from?: string;
  to?: string;
}
/** Something that can be found and is no record: a line in the table of an older document, a picture, a change. */
export interface More {
  key: string;
  type: string;
  title: string;
  text?: string;
  /** its code, its path and whatever else it may be called */ words?: string;
  path?: string;
  /** the line it stands on; the passage of the document there is not shown a second time */ line?: number;
  /** the id of its project */ project?: string;
  status?: string;
  who?: string;
  day?: string;
}
export interface Found {
  rec?: Rec;
  more?: More;
  /** a file that is no record */ path: string;
  title: string;
  text: string;
  line: number;
  score: number;
}
interface Row {
  rec?: Rec;
  more?: More;
  path: string;
  title: string;
  text: string;
  line: number;
  /** title, words, and the rest, ready to be compared */ t: string;
  x: string;
  k: string;
}
const made = new WeakMap<Memory, Row[]>();
const deep = (v: unknown): string =>
  typeof v === "string"
    ? v
    : Array.isArray(v)
      ? v.map(deep).join(" ")
      : v && typeof v === "object"
        ? Object.values(v).map(deep).join(" ")
        : "";
function rowsOf(m: Memory): Row[] {
  const had = made.get(m);
  if (had) return had;
  const out: Row[] = [];
  for (const r of m.records.values()) {
    const { id: _, type: __, title: ___, ...rest } = r.data;
    out.push({
      rec: r,
      path: r.path,
      title: r.title,
      text: r.text === r.title ? "" : r.text,
      line: r.line,
      t: plain(r.title),
      x: plain(r.text),
      k: plain(`${r.id} ${r.path} ${deep(rest)}`),
    });
  }
  // a document is found by its passages, so that the reader lands on the line
  for (const f of m.docs) {
    if (!/\.(md|markdown|txt|csv|json|ya?ml)$/i.test(f.path) || f.text.length > 400_000) continue;
    const title = /^#\s+(.+)$/m.exec(f.text)?.[1]?.replace(/[*`]/g, "").trim() || f.path.split("/").at(-1)!,
      t = plain(title);
    out.push({ path: f.path, title, text: "", line: 1, t, x: "", k: plain(f.path) });
    if (!/\.(md|markdown|txt)$/i.test(f.path)) continue;
    let from = 1,
      part: string[] = [];
    const close = (next: number) => {
      const text = part.join("\n").trim();
      if (text) out.push({ path: f.path, title, text, line: from, t: "", x: plain(text), k: t });
      part = [];
      from = next;
    };
    f.text.split("\n").forEach((l, i) => {
      if (/^\s*$/.test(l) || /^#{1,6}\s/.test(l) || /^\s*\|/.test(l) || part.join("").length > 900) close(i + 1);
      if (!part.length && !l.trim()) return;
      if (!part.length) from = i + 1;
      part.push(l);
    });
    close(0);
  }
  made.set(m, out);
  return out;
}
const madeOf = new WeakMap<readonly More[], Row[]>();
function rowsBeside(list: readonly More[]): Row[] {
  let had = madeOf.get(list);
  if (!had)
    madeOf.set(
      list,
      (had = list.map((x) => ({
        more: x,
        path: x.path ?? "",
        title: x.title,
        text: x.text ?? "",
        line: x.line ?? 1,
        t: plain(x.title),
        x: plain(x.text ?? ""),
        k: plain(`${x.words ?? ""} ${x.path ?? ""}`),
      }))),
    );
  return had;
}
const within = (d: string, n: Narrow) => !((n.from && (!d || d < n.from)) || (n.to && (!d || d > n.to)));
const fits = (r: Row, n: Narrow): boolean => {
  const c = r.rec,
    o = r.more;
  if (o)
    return (
      (!n.types?.length || n.types.includes(o.type)) &&
      (!n.project || o.project === n.project) &&
      !(n.domain || n.certainty || n.tag) &&
      (!n.status || o.status === n.status) &&
      (!n.who || o.who === n.who) &&
      within(o.day ?? "", n)
    );
  if (n.types?.length && !n.types.includes(c?.type ?? "file")) return false;
  if (n.project && !(c ? c.id === n.project || c.project === n.project || strings(c.data.projects).includes(n.project) : false))
    return false;
  if (!c) return !(n.domain || n.status || n.certainty || n.who || n.tag || n.from || n.to);
  if (n.domain && !c.domains.includes(n.domain) && c.id !== n.domain) return false;
  if (n.status && c.status !== n.status) return false;
  if (n.certainty && c.certainty !== n.certainty) return false;
  if (n.who && !c.source.some((s) => s.who === n.who) && str(c.data.by) !== n.who) return false;
  if (n.tag && !c.tags.includes(n.tag)) return false;
  return within(dayOf(c), n);
};
export function find(
  m: Memory,
  query: string,
  narrow: Narrow = {},
  limit = 60,
  projectOf?: (path: string) => string,
  beside: readonly More[] = [],
): Found[] {
  const words = wordsOf(query).map((w) => [...new Set([w, stem(w)])]),
    whole = plain(query).trim(),
    hits: Found[] = [];
  const near = narrow.project && projectOf ? { ...narrow, project: undefined } : undefined,
    told = new Set(beside.flatMap((x) => (x.path && x.line ? [`${x.path}:${x.line}`] : [])));
  for (const r of beside.length ? [...rowsOf(m), ...rowsBeside(beside)] : rowsOf(m)) {
    if (r.rec || r.more || !near ? !fits(r, narrow) : projectOf!(r.path) !== narrow.project || !fits(r, near as Narrow)) continue;
    // without words a list is asked for: every document stands in it once, and the newest things come first
    if (!r.rec && !r.more && !r.t && (!words.length || told.has(`${r.path}:${r.line}`))) continue;
    let score = !words.length ? 0 : r.rec ? 4 : r.more ? 2.5 : r.t ? 3 : 0;
    for (const forms of words) {
      let best = 0;
      forms.forEach((w, i) => {
        const less = i * 0.6,
          at = r.t.indexOf(w);
        if (at >= 0) best = Math.max(best, (at === 0 || /[\s«(\-–:/]/.test(r.t[at - 1]!) ? 7 : 4) - less);
        const x = r.x.indexOf(w);
        if (x >= 0) best = Math.max(best, (x === 0 || /[\s«(\-–:/]/.test(r.x[x - 1]!) ? 3 : 1.5) - less);
        if (r.k.includes(w)) best = Math.max(best, 1.2 - less);
      });
      if (!best) {
        score = -1;
        break;
      }
      score += best;
    }
    if (score < 0) continue;
    // a title that says just this, or the code of a thing
    if (whole && (r.t === whole || (/\d/.test(whole) && ` ${r.k} `.includes(` ${whole} `)))) score += 12;
    else if (words.length > 1 && (r.t.includes(whole) || r.x.includes(whole))) score += 5;
    if (words.length && r.rec && ["archived", "rejected", "old", "previous", "dropped"].includes(r.rec.status)) score -= 3;
    hits.push({
      ...(r.rec ? { rec: r.rec } : {}),
      ...(r.more ? { more: r.more } : {}),
      path: r.path,
      title: r.title,
      text: r.text,
      line: r.line,
      score,
    });
  }
  // one document should not fill the page: its three best passages speak for it
  const per = new Map<string, number>(),
    on = (h: Found) => (h.rec ? dayOf(h.rec) : (h.more?.day ?? ""));
  return hits
    .sort((a, b) => b.score - a.score || on(b).localeCompare(on(a)) || a.path.localeCompare(b.path) || a.line - b.line)
    .filter((h) => {
      if (h.rec || h.more) return true;
      const n = per.get(h.path) ?? 0;
      per.set(h.path, n + 1);
      return n < 3;
    })
    .slice(0, limit);
}
