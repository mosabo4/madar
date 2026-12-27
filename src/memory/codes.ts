import type { Dossier } from "./dossier";
import { linksOf } from "./md";
import { resolve } from "./dossier";
import { ID_ALL, idCell, type Place, type State } from "./records";
import { unmark } from "../words";

/** A short code such as Q-007 or D-011 and what it stands for, so that no page sends the reader away to look it up. */
export interface Code {
  id: string;
  kind: "question" | "decision" | "ref" | "note" | "row";
  title: string;
  text: string;
  state?: State;
  said?: string;
  place: Place;
  /** the columns of the row that defines it */ cells?: { head: string; text: string }[];
}
const made = new WeakMap<Dossier, Map<string, Code>>();

export function codesOf(d: Dossier): Map<string, Code> {
  const had = made.get(d);
  if (had) return had;
  const out = new Map<string, Code>();
  for (const f of d.docs.values())
    for (const t of f.p.tables)
      for (const r of t.rows) {
        const ids = idCell(r.cells[0] ?? "");
        if (ids.length !== 1 || out.has(ids[0]!)) continue;
        const cells = r.cells
          .slice(1)
          .map((text, i) => ({ head: t.head[i + 1] ?? "", text }))
          .filter((c) => c.text && !/^[-–—]+$/.test(c.text));
        if (!cells.length) continue;
        out.set(ids[0]!, {
          id: ids[0]!,
          kind: "row",
          title: t.under.at(-1)?.text ?? f.title,
          text: cells.reduce((a, c) => (c.text.length > a.length ? c.text : a), ""),
          place: { path: f.path, line: r.line, section: t.under.at(-1)?.text ?? "" },
          cells,
        });
      }
  for (const n of d.notes)
    out.set(n.id, { id: n.id, kind: "note", title: n.title, text: n.text, place: { path: n.path, line: 1, section: "" } });
  for (const r of d.cards)
    out.set(r.id, {
      id: r.id,
      kind: "ref",
      title: r.title,
      text: [r.source, r.place, r.kind].filter(Boolean).join("، "),
      place: { path: r.path ?? "", line: 1, section: "" },
    });
  for (const c of d.decisions)
    if (/^[A-Z]/.test(c.id))
      out.set(c.id, { id: c.id, kind: "decision", title: c.text, text: c.why ?? "", state: c.state, said: c.said, place: c.place });
  for (const q of d.questions)
    out.set(q.id, {
      id: q.id,
      kind: "question",
      title: q.text,
      text: q.answer ?? q.interim ?? "",
      state: q.state,
      said: q.said,
      place: q.place,
    });
  made.set(d, out);
  return out;
}

/** Cuts a line of text at the codes this project knows. Words such as SHA-256 stay words. */
export function cutCodes(s: string, codes: ReadonlyMap<string, Code>): { text: string; code?: Code }[] {
  const out: { text: string; code?: Code }[] = [];
  let at = 0;
  for (const m of s.matchAll(ID_ALL)) {
    const c = codes.get(m[0]);
    if (!c) continue;
    if (m.index > at) out.push({ text: s.slice(at, m.index) });
    out.push({ text: m[0], code: c });
    at = m.index + m[0].length;
  }
  if (at < s.length) out.push({ text: s.slice(at) });
  return out;
}

export interface Mentioned {
  path: string;
  line: number;
  text: string;
}
const joined = new WeakMap<Dossier, { to: Map<string, Mentioned[]>; from: Map<string, Set<string>> }>();
/** Which file speaks of which: links first, then file names written in the text. */
function webOf(d: Dossier) {
  const had = joined.get(d);
  if (had) return had;
  const to = new Map<string, Mentioned[]>(),
    from = new Map<string, Set<string>>(),
    files = new Set(d.entries.map((e) => e.path)),
    names = new Map<string, string | null>();
  for (const p of files) {
    const n = p.split("/").at(-1)!;
    names.set(n, names.has(n) ? null : p);
  }
  const add = (src: string, dst: string, line: number, text: string) => {
    if (src === dst || !files.has(dst)) return;
    let s = from.get(src);
    if (!s) from.set(src, (s = new Set()));
    if (s.has(dst)) return;
    s.add(dst);
    const l = to.get(dst) ?? [];
    l.push({ path: src, line, text });
    to.set(dst, l);
  };
  for (const f of d.docs.values()) {
    const lines = f.src.split("\n");
    for (const l of linksOf(f.p)) {
      const r = resolve(f.path, l.href);
      if (r) add(f.path, r.path, l.line, lines[l.line - 1] ?? l.text);
    }
    lines.forEach((l, i) => {
      for (const m of l.matchAll(/[\w./-]+\.[a-z]{2,4}\b/gi)) {
        const w = m[0]!,
          hit = files.has(w) ? w : names.get(w.split("/").at(-1)!);
        if (hit) add(f.path, hit, i + 1, l);
      }
    });
  }
  const r = { to, from };
  joined.set(d, r);
  return r;
}
export const mentionsOf = (d: Dossier, path: string): Mentioned[] => webOf(d).to.get(path) ?? [];
/** Every line that names a code, apart from the one that defines it. */
export function linesWith(d: Dossier, id: string, not?: Place): Mentioned[] {
  const out: Mentioned[] = [],
    re = new RegExp(`(?<![A-Za-z0-9-])${id}(?![A-Za-z0-9-])`);
  for (const f of d.docs.values()) {
    if (!f.src.includes(id)) continue;
    f.src.split("\n").forEach((l, i) => {
      if (re.test(l) && !(not && f.path === not.path && i + 1 === not.line)) out.push({ path: f.path, line: i + 1, text: l });
    });
  }
  return out;
}
/** A line of markdown as plain words, for lists and previews. */
export const bare = (l: string) =>
  unmark(l.replace(/^[\s>#*-]+/, "").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1"))
    .replace(/^\||\|$/g, "")
    .replace(/\s*\|\s*/g, "، ")
    .replace(/\s+/g, " ")
    .trim();
