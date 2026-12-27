import { plain } from "../words";
import type { Dossier } from "./dossier";
import { textOf } from "./md";
import type { Tokens } from "marked";

/** Everything written in a memory, findable whatever the spelling. */
export type HitKind = "question" | "decision" | "note" | "ref" | "file" | "commit" | "text";
export interface Hit {
  kind: HitKind;
  project: string;
  title: string;
  text: string;
  key: string;
  line?: number;
  section?: string;
  score: number;
}
interface Row {
  kind: HitKind;
  title: string;
  text: string;
  key: string;
  line?: number;
  section?: string;
  t: string;
  x: string;
  weight: number;
}
const made = new WeakMap<Dossier, Row[]>();
/** Several statements as one passage, each ending as a sentence does. */
const said = (...parts: (string | undefined)[]) =>
  parts
    .map((p) => p?.trim())
    .filter(Boolean)
    .reduce<string>((a, p) => (a ? `${a}${/[.؟?!:]$/.test(a) ? " " : ". "}${p}` : p!), "");

function rowsOf(d: Dossier): Row[] {
  const had = made.get(d);
  if (had) return had;
  const out: Row[] = [],
    add = (kind: HitKind, key: string, title: string, text: string, weight: number, more: Partial<Row> = {}) =>
      out.push({ kind, key, title, text, weight, t: plain(title), x: plain(text), ...more });
  for (const q of d.questions) add("question", q.id, q.id, said(q.text, q.interim, q.answer), 9);
  for (const c of d.decisions) add("decision", c.id, /^[A-Z]/.test(c.id) ? c.id : c.group, said(c.text, c.why), 8);
  for (const n of d.notes) add("note", n.id, n.title, said(n.text, n.reply), 8);
  for (const r of d.cards)
    add("ref", r.id, r.title, [r.place, r.kind, r.form, r.technique, r.source, ...r.words].filter(Boolean).join("، "), 6);
  for (const f of d.docs.values()) {
    if (f.role === "note") continue;
    add("file", f.path, f.title, f.path, 7);
    let section = "";
    for (const b of f.p.blocks) {
      if (b.t.type === "heading") section = textOf(b.t);
      if (b.t.type === "table")
        (b.t as Tokens.Table).rows.forEach((r, i) =>
          add(
            "text",
            f.path,
            f.title,
            r
              .map((c) => textOf(c.tokens).trim())
              .filter(Boolean)
              .join("، "),
            3,
            { line: b.line + 2 + i, section },
          ),
        );
      else {
        const t = textOf(b.t).trim();
        if (t) add("text", f.path, f.title, t, b.t.type === "heading" ? 5 : 3, { line: b.line, section });
      }
    }
  }
  for (const c of d.commits) add("commit", c.sha, c.title, c.body, 2);
  made.set(d, out);
  return out;
}

/** The words that are looked for. «المرسى» also means «مرسى»: the article alone hides nothing. */
const wordsOf = (query: string) =>
  plain(query)
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => [w, ...(/^ال.{3}/.test(w) ? [w.slice(2)] : [])]);
/** Whether a name holds every word that is looked for. */
export const speaksOf = (name: string, query: string): boolean => {
  const n = plain(name),
    words = wordsOf(query);
  return !!words.length && words.every((w) => w.some((x) => n.includes(x)));
};

export function search(all: { id: string; d: Dossier }[], query: string, limit = 60): Hit[] {
  const words = wordsOf(query);
  if (!words.length) return [];
  const whole = words.map((w) => w[0]).join(" "),
    hits: Hit[] = [];
  for (const { id, d } of all)
    for (const r of rowsOf(d)) {
      let score = 0;
      for (const forms of words) {
        const as = forms.findIndex((w) => r.t.includes(w) || r.x.includes(w));
        if (as < 0) {
          score = -1;
          break;
        }
        const t = r.t.indexOf(forms[as]!),
          x = r.x.indexOf(forms[as]!);
        score -= as;
        score += t === 0 ? 6 : t > 0 ? 4 : 1.5;
        if (x === 0 || (x > 0 && /[\s«(\-–:/]/.test(r.x[x - 1]!))) score += 1;
      }
      if (score < 0) continue;
      if (words.length > 1 && (r.x.includes(whole) || r.t.includes(whole))) score += 4;
      if (r.t === whole) score += 12;
      hits.push({
        kind: r.kind,
        project: id,
        title: r.title,
        text: r.text,
        key: r.key,
        ...(r.line ? { line: r.line } : {}),
        ...(r.section ? { section: r.section } : {}),
        score: score + r.weight,
      });
    }
  // one file should not fill the page: its three best passages speak for it
  const per = new Map<string, number>();
  return hits
    .sort((a, b) => b.score - a.score)
    .filter((h) => {
      if (h.kind !== "text") return true;
      const k = `${h.project}:${h.key}`,
        n = per.get(k) ?? 0;
      per.set(k, n + 1);
      return n < 3;
    })
    .slice(0, limit);
}

/** Cuts a passage around the first word that was looked for, and says which parts to mark. */
export function around(text: string, query: string, size = 170): { text: string; hit: boolean }[] {
  const words = wordsOf(query),
    flat = text.replace(/\s+/g, " ").trim(),
    marks = spots(flat, words),
    first = marks[0]?.[0] ?? 0;
  let a = Math.max(0, first - Math.min(50, Math.round(size / 4)));
  if (a) {
    const s = flat.indexOf(" ", a);
    a = s > 0 && s < first ? s + 1 : a;
  }
  const b = Math.min(flat.length, a + size),
    out: { text: string; hit: boolean }[] = [];
  let at = a;
  if (a) out.push({ text: "…", hit: false });
  for (const [s, e] of marks) {
    if (s < at || e > b) continue;
    if (s > at) out.push({ text: flat.slice(at, s), hit: false });
    out.push({ text: flat.slice(s, e), hit: true });
    at = e;
  }
  if (at < b) out.push({ text: flat.slice(at, b), hit: false });
  if (b < flat.length) out.push({ text: "…", hit: false });
  return out;
}
function spots(s: string, words: string[][]): [number, number][] {
  // plain() may drop marks, so positions are followed letter by letter
  let p = "";
  const map: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = plain(s[i]!);
    for (const ch of c) {
      p += ch;
      map.push(i);
    }
  }
  map.push(s.length);
  const out: [number, number][] = [];
  for (const w of words.flatMap((forms) => forms.find((x) => p.includes(x)) ?? []))
    for (let i = p.indexOf(w); i >= 0 && out.length < 12; i = p.indexOf(w, i + w.length)) out.push([map[i]!, map[i + w.length - 1]! + 1]);
  return out.sort((a, b) => a[0] - b[0]).filter((x, i, l) => !i || x[0] >= l[i - 1]![1]);
}
