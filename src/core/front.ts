import { Document, isMap, isScalar, parseDocument, visit, type Node } from "yaml";

/**
 * A record is one Markdown file: its data stands between two lines of --- at the top, its words below. People, assistants and
 * GitHub itself read that without this program. Here it is read into data, and changed without touching what was not asked for.
 */
export type Data = Record<string, unknown>;
export interface Front {
  data: Data;
  body: string;
  /** the line of the file where the body begins, counted from 1 */ line: number;
  errors: string[];
  /** it could be read only after a value was put between quotes, which whoever wrote it forgot */ mended: boolean;
}
const HEAD = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)(?:\r?\n)?---[ \t]*(?:\r?\n|$)/;

const parse = (yaml: string) => parseDocument(yaml, { version: "1.2", prettyErrors: false, uniqueKeys: true });
/** «title: الذاكرة: كيف تعمل» is no YAML, and yet everybody writes it. Such a line is read as it was meant. */
const quoted = (yaml: string) =>
  yaml.replace(
    /^([\w-]+):[ \t]+(?!["'[{|>&*!%@`#])(.*(?::[ \t]|:$|[ \t]#).*)$/gm,
    (_, k: string, v: string) => `${k}: ${JSON.stringify(v.trim())}`,
  );
function parsed(yaml: string): { doc: ReturnType<typeof parse>; mended: boolean } {
  const doc = parse(yaml);
  if (!doc.errors.length) return { doc, mended: false };
  const again = parse(quoted(yaml));
  return again.errors.length ? { doc, mended: false } : { doc: again, mended: true };
}
/** Undefined when the file has no head at all: then it is a document like any other. */
export function readFront(src: string): Front | undefined {
  const m = HEAD.exec(src);
  if (!m) return undefined;
  const { doc, mended } = parsed(m[1]!),
    errors = doc.errors.map((e) => e.message.split("\n")[0]!);
  let data: unknown;
  try {
    data = doc.toJS({ maxAliasCount: 50 });
  } catch (e) {
    errors.push(String(e instanceof Error ? e.message : e));
  }
  if (data !== null && data !== undefined && (typeof data !== "object" || Array.isArray(data)))
    errors.push("the head is not a list of names and values");
  return {
    data: data && typeof data === "object" && !Array.isArray(data) ? (data as Data) : {},
    body: src.slice(m[0].length).replace(/^(?:[ \t]*\r?\n)+/, ""),
    line: 1 + (src.slice(0, src.length - src.slice(m[0].length).replace(/^(?:[ \t]*\r?\n)+/, "").length).match(/\n/g)?.length ?? 0),
    errors,
    mended,
  };
}

const empty = (v: unknown): boolean =>
  v === undefined ||
  v === null ||
  v === "" ||
  (Array.isArray(v) && !v.length) ||
  (typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length);
/** Without the values that say nothing, also inside lists and groups. */
export function trim(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(trim).filter((x) => !empty(x));
  if (v && typeof v === "object")
    return Object.fromEntries(
      Object.entries(v)
        .map(([k, x]) => [k, trim(x)] as const)
        .filter(([, x]) => !empty(x)),
    );
  return typeof v === "string" ? v.trim() : v;
}
/** Long words stand on lines of their own, and short lists of short words on one line. */
function neat(doc: Document) {
  visit(doc, {
    Scalar(key, node) {
      if (key === "key" || typeof node.value !== "string") return;
      if (node.value.includes("\n")) node.type = "BLOCK_LITERAL";
      else if (node.value.length > 110) node.type = "BLOCK_FOLDED";
    },
    Seq(_, node) {
      const flat = node.items.every(
        (i) => isScalar(i) && (typeof i.value !== "string" || (i.value.length < 40 && !/[,،\n[\]{}#:]/.test(i.value))),
      );
      node.flow =
        flat &&
        node.items.length > 0 &&
        node.items.reduce<number>((n, i) => n + String((i as { value?: unknown }).value).length + 2, 0) < 100;
    },
  });
}
const text = (doc: Document) => doc.toString({ lineWidth: 110, minContentWidth: 40, flowCollectionPadding: false }).trimEnd();
export function writeFront(data: Data, body = ""): string {
  const doc = new Document(trim(data));
  neat(doc);
  const b = body.trim();
  return `---\n${text(doc)}\n---\n${b ? `\n${b}\n` : ""}`;
}

/** Changes some values and leaves the rest of the file as it is: its order, its remarks, its words. An empty value takes the name away. */
export function changeFront(src: string, change: Data, body?: string): string {
  const m = HEAD.exec(src);
  if (!m) return writeFront(change, body ?? src);
  const { doc } = parsed(m[1]!);
  if (doc.errors.length) throw new Error(`the head of this file cannot be read: ${doc.errors[0]!.message.split("\n")[0]}`);
  if (!isMap(doc.contents)) doc.contents = doc.createNode({}) as never;
  for (const [k, raw] of Object.entries(change)) {
    const v = trim(raw);
    if (empty(v)) doc.delete(k);
    else {
      const node = doc.createNode(v) as Node,
        part = new Document(v);
      neat(part);
      doc.set(k, part.contents ?? node);
    }
  }
  const rest = body === undefined ? src.slice(m[0].length) : body.trim() ? `\n${body.trim()}\n` : "";
  return `---\n${text(doc)}\n---\n${rest}`;
}
