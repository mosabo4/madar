import { Lexer, type Token, type Tokens } from "marked";
import { plain } from "../words";

/**
 * Markdown as data. The files are read into tokens and drawn from them (ui/Prose.tsx); no text of a file ever becomes HTML,
 * so a file can never run anything on this page.
 */
export interface Block {
  t: Token;
  line: number;
}
export interface Head {
  depth: number;
  text: string;
  line: number;
  id: string;
}
export interface Table {
  head: string[];
  rows: { cells: string[]; raw: string[]; line: number }[];
  line: number;
  under: Head[];
  before: string;
}
export interface Parsed {
  meta: Record<string, string | string[]>;
  blocks: Block[];
  heads: Head[];
  tables: Table[];
  title: string;
  bodyLine: number;
}

/** The small part of YAML that front matter uses here: key: value, "quoted", [a, b] and - lists. */
export function readMeta(src: string): { meta: Record<string, string | string[]>; body: string; lines: number } {
  const m = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(src);
  if (!m) return { meta: {}, body: src, lines: 0 };
  const meta: Record<string, string | string[]> = {};
  let last = "";
  const clean = (v: string) => {
    const t = v.trim();
    if (/^".*"$/.test(t)) {
      try {
        return JSON.parse(t) as string;
      } catch {
        return t.slice(1, -1);
      }
    }
    if (/^'.*'$/.test(t)) return t.slice(1, -1).replace(/''/g, "'");
    return t.replace(/\s+#.*$/, "");
  };
  for (const l of m[1]!.split(/\r?\n/)) {
    const item = /^\s+-\s+(.*)$/.exec(l);
    if (item && last) {
      const had = meta[last];
      meta[last] = [...(Array.isArray(had) ? had : []), clean(item[1]!)];
      continue;
    }
    const kv = /^([\w-]+)\s*:\s*(.*)$/.exec(l);
    if (!kv) continue;
    last = kv[1]!;
    const v = kv[2]!.trim();
    if (/^\[.*\]/.test(v)) {
      const inner = v.slice(1, v.lastIndexOf("]"));
      meta[last] = (inner.match(/"(?:[^"\\]|\\.)*"|'[^']*'|[^,]+/g) ?? []).map(clean).filter(Boolean);
    } else meta[last] = clean(v);
  }
  return { meta, body: src.slice(m[0].length), lines: m[0].split("\n").length - 1 };
}

/** What a passage says, without its marks. */
export function textOf(t: Token | Token[] | undefined): string {
  if (!t) return "";
  if (Array.isArray(t)) return t.map(textOf).join("");
  switch (t.type) {
    case "text":
    case "paragraph":
    case "heading":
    case "strong":
    case "em":
    case "del":
    case "link":
      return "tokens" in t && t.tokens ? textOf(t.tokens) : decode((t as Tokens.Text).text ?? "");
    case "codespan":
      return decode((t as Tokens.Codespan).text);
    case "escape":
      return (t as Tokens.Escape).text;
    case "br":
      return "\n";
    case "space":
    case "hr":
    case "def":
      return "";
    case "html":
      return /^<br/i.test(t.raw) ? "\n" : "";
    case "image":
      return (t as Tokens.Image).text;
    case "list":
      return (t as Tokens.List).items.map((i) => textOf(i.tokens)).join("\n");
    case "code":
      return (t as Tokens.Code).text;
    case "blockquote":
      return textOf((t as Tokens.Blockquote).tokens);
    case "table": {
      const x = t as Tokens.Table;
      return [x.header, ...x.rows].map((r) => r.map((c) => textOf(c.tokens)).join(" | ")).join("\n");
    }
    default:
      return "";
  }
}
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
export const decode = (s: string) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, k: string) => ENT[k]!);

/** The address GitHub gives a heading, so links between files keep working here. */
export const slug = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "")
    .replace(/ /g, "-");

export function parse(src: string): Parsed {
  const { meta, body, lines } = readMeta(src.replace(/\r\n/g, "\n"));
  const tokens = new Lexer({ gfm: true }).lex(body);
  const blocks: Block[] = [],
    heads: Head[] = [],
    tables: Table[] = [],
    seen = new Map<string, number>();
  let line = lines + 1,
    path: Head[] = [],
    before = "";
  for (const t of tokens) {
    if (t.type !== "space" && t.type !== "def") blocks.push({ t, line });
    if (t.type === "heading") {
      const text = textOf(t).trim(),
        s = slug(text),
        n = seen.get(s) ?? 0;
      seen.set(s, n + 1);
      const h: Head = { depth: (t as Tokens.Heading).depth, text, line, id: n ? `${s}-${n}` : s };
      heads.push(h);
      path = [...path.filter((p) => p.depth < h.depth), h];
      before = "";
    } else if (t.type === "table") {
      const x = t as Tokens.Table;
      tables.push({
        head: x.header.map((c) => textOf(c.tokens).trim()),
        line,
        under: path,
        before,
        rows: x.rows.map((r, i) => ({ cells: r.map((c) => textOf(c.tokens).trim()), raw: r.map((c) => c.text), line: line + 2 + i })),
      });
    } else if (t.type === "paragraph") before = textOf(t);
    line += (t.raw.match(/\n/g) ?? []).length;
  }
  return { meta, blocks, heads, tables, title: heads.find((h) => h.depth === 1)?.text ?? heads[0]?.text ?? "", bodyLine: lines + 1 };
}

/** Every link in a file, with the line it stands on. */
export function linksOf(p: Parsed): { href: string; text: string; line: number }[] {
  const out: { href: string; text: string; line: number }[] = [];
  const walk = (t: Token, line: number): void => {
    if (t.type === "link") out.push({ href: (t as Tokens.Link).href, text: textOf(t), line });
    if (t.type === "table") {
      const x = t as Tokens.Table;
      x.header.forEach((c) => c.tokens.forEach((k) => walk(k, line)));
      x.rows.forEach((r, i) => r.forEach((c) => c.tokens.forEach((k) => walk(k, line + 2 + i))));
      return;
    }
    if (t.type === "list") {
      let at = line;
      for (const i of (t as Tokens.List).items) {
        i.tokens.forEach((k) => walk(k, at));
        at += (i.raw.match(/\n/g) ?? []).length;
      }
      return;
    }
    if ("tokens" in t && Array.isArray(t.tokens)) (t.tokens as Token[]).forEach((k) => walk(k, line));
  };
  p.blocks.forEach((b) => walk(b.t, b.line));
  return out;
}

export const has = (s: string, re: RegExp) => re.test(plain(s));

/**
 * The level of each heading, by its line. The text stands under the heading of the page, so its widest headings are of the second level, and
 * none is left out on the way down, however it was written.
 */
export function levelsOf(blocks: readonly Block[]): Map<number, number> {
  const out = new Map<number, number>(),
    above: number[] = [];
  for (const { t, line } of blocks) {
    if (t.type !== "heading") continue;
    const { depth } = t as Tokens.Heading;
    while (above.length && above.at(-1)! >= depth) above.pop();
    above.push(depth);
    out.set(line, Math.min(6, above.length + 1));
  }
  return out;
}
