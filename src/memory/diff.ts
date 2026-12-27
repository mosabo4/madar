import type { Field, Schema } from "../core/schema";
import { day, listed, time } from "../words";
import { bare } from "./codes";

/** A change as rows: what went, what came, and what stood around it. */
export interface Row {
  kind: "same" | "in" | "out" | "gap";
  text: string;
  line?: number;
  look?: "head" | "item";
}
export function rowsOf(patch: string): Row[] {
  const out: Row[] = [];
  let now = 0;
  for (const l of patch.split("\n")) {
    const h = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(l);
    if (h) {
      now = Number(h[1]);
      if (out.length) out.push({ kind: "gap", text: "" });
      continue;
    }
    if (l.startsWith("\\")) continue;
    const text = l.slice(1);
    if (l.startsWith("+")) out.push({ kind: "in", text, line: now++ });
    else if (l.startsWith("-")) out.push({ kind: "out", text });
    else out.push({ kind: "same", text, line: now++ });
  }
  return out;
}
/** What a change did to one field of a record. */
export interface Told {
  key: string;
  title: string;
  was: string;
  is: string;
}
const LINE = /^([a-z_]+):\s*(.*)$/,
  /** a line that belongs to the field above it: an item of a list, or a part of a group */ PART = /^\s+(?:-\s+)?(?:([a-z_]+):\s+)?(\S.*)$/,
  /** written by the tools with every change */ QUIET = new Set(["updated", "created", "id", "type", "claim_until", "claimed_at"]),
  /** parts of a source that only a program reads */ HUSHED = new Set(["date", "where"]);
/** Tells the head of a record from its words: what a field said, what it says now, and the rows that are left. */
export function fieldsIn(rows: Row[], s: Schema | undefined, name: (id: string) => string): { fields: Told[]; rest: Row[] } {
  if (!s) return { fields: [], rest: rows };
  const by = new Map<string, Told>(),
    own = (raw: string, f: Field | undefined): string => {
      const v = raw.trim().replace(/^(["'])(.*)\1$/, "$2"),
        list = /^\[(.*)\]$/.exec(v);
      if (list && f?.items) return listed(list[1]!.split(",").flatMap((x) => own(x, f.items) || []));
      if (v === "owner") return "أنت";
      if (f?.format?.startsWith("date") && /^\d{4}-\d{2}-\d{2}/.test(v))
        return v.length > 10 && f.format === "date-time" ? `${day(v)}، ${time(v)}` : day(v.slice(0, 10));
      return f?.["x-names"]?.[v] ?? (/^[a-z]+(?:-[a-z0-9]+)+$/.test(v) ? name(v) : v);
    },
    put = (key: string, f: Field, side: "was" | "is", value: string, glue = "، ") => {
      const had = by.get(key) ?? { key, title: f.title ?? key, was: "", is: "" };
      // a sign that the text goes on in the next lines is no text
      if (value && !/^[>|][-+]?$/.test(value)) by.set(key, { ...had, [side]: had[side] ? `${had[side]}${glue}${value}` : value });
    };
  /** the field the next lines belong to */ let at = "",
    /** not known where a piece of a file begins that does not show its first line */ head: boolean | undefined;
  const rest = rows.filter((r, i) => {
    if (r.kind === "gap") {
      at = "";
      head &&= undefined;
      return true;
    }
    if (r.text.trim() === "---") {
      head = head !== false && (r.line === 1 || !i);
      at = "";
      return false;
    }
    if (head === false) return true;
    const x = LINE.exec(r.text),
      f = x ? s.properties?.[x[1]!] : undefined,
      part = !x && at ? PART.exec(r.text) : null,
      side = r.kind === "in" ? "is" : "was";
    if (f) {
      at = x![1]!;
      if (r.kind !== "same" && !QUIET.has(at)) put(at, f, side, own(x![2]!, f));
      return false;
    }
    if (part) {
      const g = s.properties![at]!,
        one = g.items ?? g;
      if (r.kind !== "same" && !QUIET.has(at) && !HUSHED.has(part[1] ?? ""))
        // a line without a mark of its own goes on with the sentence above it
        put(
          at,
          g,
          side,
          part[1] === "quote" ? `«${own(part[2]!, undefined)}»` : own(part[2]!, part[1] ? one.properties?.[part[1]] : one),
          part[1] || /^\s*-\s/.test(r.text) ? "، " : " ",
        );
      return false;
    }
    if (x) at = "";
    else if (r.text.trim() && !head) head = false;
    return true;
  });
  return { fields: [...by.values()], rest };
}
/** A Markdown change as it reads, not as it is typed: headings and list items keep their looks, the signs that make them go. */
export function readable(rows: Row[]): Row[] {
  const clean = rows
    .flatMap((r): Row[] => {
      if (r.kind === "gap") return [r];
      if (!r.text.trim() || (/^[\s|:-]+$/.test(r.text) && r.text.includes("--"))) return [];
      const item = /^\s*(?:[-*+]|(\d+[.)]))\s+(?:\[([ xX])\]\s+)?/.exec(r.text),
        text = bare(item ? r.text.slice(item[0].length) : r.text),
        look = /^\s{0,3}#{1,6}\s/.test(r.text) ? ("head" as const) : item ? ("item" as const) : undefined;
      return [
        {
          ...r,
          text: `${item?.[1] ? `${item[1]} ` : ""}${item?.[2] ? (item[2] === " " ? "☐ " : "☑ ") : ""}${text}`,
          ...(look ? { look } : {}),
        },
      ];
    })
    .filter((r, i, all) => r.kind !== "gap" || (i > 0 && i < all.length - 1 && all[i - 1]!.kind !== "gap"));
  // when only the signs changed, the signs are what there is to see
  const mates = pairs(clean),
    raw = new Map(rows.map((r) => [`${r.kind}${r.line ?? ""}`, r.text]));
  return clean.map((r, i) => {
    const m = mates.get(i);
    return m !== undefined && clean[m]!.text === r.text && r.line !== undefined
      ? { ...r, text: raw.get(`${r.kind}${r.line}`) ?? r.text }
      : r;
  });
}
/** The words that differ between an old line and the new one, so a changed number does not hide in a long table row. */
export function words(a: string, b: string): { old: { text: string; hit: boolean }[]; new: { text: string; hit: boolean }[] } {
  const A = a.match(/\s+|[^\s]+/g) ?? [],
    B = b.match(/\s+|[^\s]+/g) ?? [],
    n = A.length,
    m = B.length;
  if (n * m > 90_000) return { old: [{ text: a, hit: false }], new: [{ text: b, hit: false }] };
  const T = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) T[i]![j] = A[i] === B[j] ? T[i + 1]![j + 1]! + 1 : Math.max(T[i + 1]![j]!, T[i]![j + 1]!);
  const o: { text: string; hit: boolean }[] = [],
    w: typeof o = [],
    add = (l: typeof o, text: string, hit: boolean) => {
      const z = l.at(-1);
      if (z && z.hit === hit) z.text += text;
      else l.push({ text, hit });
    };
  let i = 0,
    j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) {
      add(o, A[i++]!, false);
      add(w, B[j++]!, false);
    } else if (j >= m || (i < n && T[i + 1]![j]! >= T[i]![j + 1]!)) add(o, A[i++]!, true);
    else add(w, B[j++]!, true);
  }
  return { old: o, new: w };
}
/** Pairs each removed line with the added line that took its place. */
export function pairs(rows: Row[]): Map<number, number> {
  const out = new Map<number, number>();
  for (let i = 0; i < rows.length; i++) {
    if (rows[i]!.kind !== "out") continue;
    let a = i;
    while (rows[i]?.kind === "out") i++;
    let b = i;
    const end = a;
    while (rows[b]?.kind === "in") b++;
    const outs = i - end,
      ins = b - i;
    if (outs === ins)
      for (let k = 0; k < outs; k++) {
        out.set(end + k, i + k);
        out.set(i + k, end + k);
      }
    i = b - 1;
  }
  return out;
}
