import { readFront, type Data } from "./front";
import { bodyField, type Field, type Schema, type Schemas } from "./schema";

/** One file as it stands in the repository. */
export interface File {
  path: string;
  sha: string;
  text: string;
}
export type Certainty = "confirmed" | "proposed" | "inferred" | "";
export interface Origin {
  who: string;
  where?: string;
  quote?: string;
  date?: string;
}
/** One record of the memory. What is only to be shown or checked stays in `data`. */
export interface Rec {
  id: string;
  type: string;
  title: string;
  path: string;
  sha: string;
  data: Data;
  /** the words below the head of the file */ body: string;
  /** the line where they begin */ line: number;
  /** what the record says: its body, or its title when nothing else is written */ text: string;
  status: string;
  certainty: Certainty;
  source: Origin[];
  /** ids: the project whose folder it stands in, and the areas of knowledge it belongs to */ project: string;
  domains: string[];
  agent: string;
  tags: string[];
  created: string;
  updated: string;
}
export interface Tie {
  from: string;
  to: string;
  /** the field that names it, or "text" for a link in the words */ as: string;
}
export interface Trouble {
  path: string;
  line: number;
  what: "head" | "id" | "twice" | "type" | "folder" | "quotes";
  text: string;
}
export interface Memory {
  schemas: Schemas;
  records: ReadonlyMap<string, Rec>;
  byType: ReadonlyMap<string, Rec[]>;
  byPath: ReadonlyMap<string, Rec>;
  /** old names of records, and the names of folders */ names: ReadonlyMap<string, string>;
  /** ties that reach a record, by where they start and where they end */ out: ReadonlyMap<string, Tie[]>;
  back: ReadonlyMap<string, Tie[]>;
  /** ties whose end does not exist */ lost: Tie[];
  /** files that are read but are no records */ docs: File[];
  troubles: Trouble[];
}

export const strings = (v: unknown): string[] =>
  (Array.isArray(v) ? v : v === undefined || v === null || v === "" ? [] : [v])
    .filter((x) => typeof x === "string" || typeof x === "number")
    .map(String);
export const str = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : "");
/** A source may be written as a list, as one group, or as plain words. */
export function originsOf(v: unknown): Origin[] {
  const one = (x: unknown): Origin | undefined => {
    if (typeof x === "string" && x.trim()) return /^(owner|agent-[a-z0-9-]+)$/.test(x) ? { who: x } : { who: "", where: x };
    if (!x || typeof x !== "object" || Array.isArray(x)) return undefined;
    const o = x as Data;
    return {
      who: str(o.who),
      ...(o.where ? { where: str(o.where) } : {}),
      ...(o.quote ? { quote: str(o.quote) } : {}),
      ...(o.date ? { date: str(o.date) } : {}),
    };
  };
  return (Array.isArray(v) ? v : [v]).map(one).filter((x): x is Origin => !!x);
}
export const folderOf = (path: string) => path.split("/").slice(0, -1).join("/");
export const parentOf = (path: string) => folderOf(path);
const isMd = (path: string) => /\.(md|markdown)$/i.test(path);

export type Half = Omit<Rec, "project" | "domains" | "agent"> & { errors: string[]; mended: boolean };
/** One file by itself. The same text always gives the same answer, so it can be kept by the mark of its version. */
export function readRecord(f: File, schemas: Schemas): Half | undefined {
  // the notes a site leaves for an assistant have a form of their own (src/memory/notes.ts)
  if (!isMd(f.path) || /(^|\/)notes-to-claude\//.test(f.path)) return undefined;
  const h = readFront(f.text);
  if (!h || (!h.data.type && !h.errors.length)) return undefined;
  const d = h.data,
    type = str(d.type),
    s = schemas.get(type);
  // a file with another kind of head (a card of a library, a page of a site) is a document, not a broken record
  if (!d.id && !(s && !h.errors.length) && !(h.errors.length && /^id:|\nid:/.test(f.text.slice(0, 600)))) return undefined;
  const title = str(d.title) || str(d.id),
    main = bodyField(s);
  return {
    id: str(d.id),
    type,
    title,
    path: f.path,
    sha: f.sha,
    data: d,
    body: h.body.trimEnd(),
    line: h.line,
    text: h.body.trim() || (main ? str(d[main]) : "") || str(d.about) || title,
    status: str(d.status),
    certainty: (["confirmed", "proposed", "inferred"].includes(str(d.certainty)) ? str(d.certainty) : "") as Certainty,
    source: originsOf(d.source),
    tags: strings(d.tags),
    created: str(d.created).slice(0, 10),
    updated: str(d.updated).slice(0, 10),
    errors: h.errors,
    mended: h.mended,
  };
}

/** The ids a record names, field by field, also inside groups and lists. */
export function namesIn(s: Field | undefined, data: Data, at = ""): { id: string; as: string }[] {
  const out: { id: string; as: string }[] = [];
  for (const [k, f] of Object.entries(s?.properties ?? {})) {
    const v = data[k];
    if (v === undefined || v === null) continue;
    const as = at || k;
    if (f.format === "id") for (const id of strings(v)) out.push({ id, as });
    else if (f.type === "array" && f.items?.format === "id") for (const id of strings(v)) out.push({ id, as });
    else if (f.type === "array" && f.items?.properties)
      for (const x of Array.isArray(v) ? v : []) if (x && typeof x === "object") out.push(...namesIn(f.items, x as Data, as));
    if (f.properties && typeof v === "object" && !Array.isArray(v)) out.push(...namesIn(f, v as Data, as));
  }
  return out;
}
const ID = /^[a-z]+(?:-[a-z0-9]+)+$/;
/** Links in the words: [[id]] or [[id|words]], and ordinary links to the file of another record. */
export function linksIn(body: string): { ids: string[]; hrefs: string[] } {
  const words = body.replace(/```[\s\S]*?```|`[^`\n]*`/g, "");
  return {
    ids: [...words.matchAll(/\[\[([a-z][a-z0-9-]+)(?:\|[^\]\n]*)?\]\]/g)].map((m) => m[1]!),
    hrefs: [...words.matchAll(/\]\(<?([^)>\s]+)>?(?:\s+"[^"]*")?\)/g)]
      .map((m) => m[1]!)
      .filter((h) => !/^[a-z][a-z+.-]*:|^\/\/|^#/i.test(h)),
  };
}
export function reach(from: string, href: string): string {
  let h = href.split("#")[0]!;
  try {
    h = decodeURIComponent(h);
  } catch {
    /* a stray % stays as it is */
  }
  const at = h.startsWith("/") ? [] : from.split("/").slice(0, -1);
  for (const s of h.split("/"))
    if (s === "..") at.pop();
    else if (s && s !== ".") at.push(s);
  return at.join("/");
}

const HOMES = new Set(["project", "domain", "agent"]);
/** Puts the files together: who stands in whose folder, what names what, and what is wrong. */
export function buildMemory(files: File[], schemas: Schemas, read: (f: File) => Half | undefined = (f) => readRecord(f, schemas)): Memory {
  const records = new Map<string, Rec>(),
    byType = new Map<string, Rec[]>(),
    byPath = new Map<string, Rec>(),
    names = new Map<string, string>(),
    docs: File[] = [],
    troubles: Trouble[] = [],
    halves: Half[] = [];
  for (const f of files) {
    const h = read(f);
    if (!h) {
      docs.push(f);
      continue;
    }
    if (h.errors.length) {
      troubles.push({ path: f.path, line: 1, what: "head", text: `بيانات الملف لا تُقرأ: ${h.errors[0]}` });
      docs.push(f);
      continue;
    }
    if (!ID.test(h.id)) {
      troubles.push({ path: f.path, line: 1, what: "id", text: h.id ? `المعرّف «${h.id}» لا يوافق الشكل type-name` : "لا يوجد معرّف (id)" });
      docs.push(f);
      continue;
    }
    if (h.mended)
      troubles.push({
        path: f.path,
        line: 1,
        what: "quotes",
        text: "في بيانات الملف قيمة فيها نقطتان أو #. ضعها بين علامتي تنصيص حتى تقرأها كل البرامج",
      });
    if (!schemas.has(h.type))
      troubles.push({ path: f.path, line: 1, what: "type", text: `النوع «${h.type}» لا يصفه أي ملف في system/schemas` });
    halves.push(h);
  }
  halves.sort((a, b) => a.path.localeCompare(b.path));
  const homes = new Map<string, Half>();
  for (const h of halves) if (HOMES.has(h.type) && /(^|\/)README\.md$/i.test(h.path)) homes.set(folderOf(h.path), h);
  /** the nearest folder above that belongs to a project, an area or an agent */
  const homeOf = (path: string, type: string): Half | undefined => {
    for (let at = folderOf(path); at; at = folderOf(at)) if (homes.get(at)?.type === type) return homes.get(at);
    return undefined;
  };
  for (const { errors: _, mended: __, ...h } of halves) {
    const had = records.get(h.id);
    if (had) {
      troubles.push({ path: h.path, line: 1, what: "twice", text: `المعرّف ${h.id} مستعمل في ${had.path}` });
      continue;
    }
    const project = h.type === "project" ? h.id : (homeOf(h.path, "project")?.id ?? ""),
      area = h.type === "domain" ? undefined : homeOf(h.path, "domain"),
      rec: Rec = {
        ...h,
        project: project || (h.type !== "project" && str(h.data.project)) || "",
        domains: [...new Set([...(area ? [area.id] : []), ...strings(h.data.domain)])],
        agent: h.type === "agent" ? h.id : str(h.data.agent) || (homeOf(h.path, "agent")?.id ?? ""),
      };
    records.set(rec.id, rec);
    byPath.set(rec.path, rec);
    byType.set(rec.type, [...(byType.get(rec.type) ?? []), rec]);
    for (const a of strings(h.data.aliases)) names.set(a, rec.id);
    if (HOMES.has(h.type)) names.set(folderOf(h.path).split("/").at(-1)!, rec.id);
  }
  // a folder of projects whose page is missing would hide everything in it
  const slugs = new Set(
    files.flatMap((f) => (/^projects\/([^/]+)\/.+/.exec(f.path)?.[1] ? [/^projects\/([^/]+)\//.exec(f.path)![1]!] : [])),
  );
  for (const s of slugs)
    if (!homes.has(`projects/${s}`))
      troubles.push({ path: `projects/${s}`, line: 1, what: "folder", text: `المجلد projects/${s} بلا README.md يعرّف المشروع` });
  const out = new Map<string, Tie[]>(),
    back = new Map<string, Tie[]>(),
    lost: Tie[] = [];
  const find = (id: string) => (records.has(id) ? id : names.get(id));
  for (const r of records.values()) {
    const had = new Set<string>(),
      tie = (raw: string, as: string, sure: boolean) => {
        const to = find(raw);
        if (!to) {
          if (sure) lost.push({ from: r.id, to: raw, as });
          return;
        }
        if (to === r.id || had.has(to)) return;
        had.add(to);
        const t = { from: r.id, to, as };
        out.set(r.id, [...(out.get(r.id) ?? []), t]);
        back.set(to, [...(back.get(to) ?? []), t]);
      };
    for (const n of namesIn(schemas.get(r.type), r.data)) tie(n.id, n.as, true);
    for (const o of r.source) if (o.where && ID.test(o.where)) tie(o.where, "source", false);
    if (ID.test(str(r.data.by))) tie(str(r.data.by), "by", false);
    const l = linksIn(r.body);
    for (const id of l.ids) tie(id, "text", true);
    for (const h of l.hrefs) {
      const p = reach(r.path, h),
        to = byPath.get(p) ?? byPath.get(`${p}/README.md`);
      if (to) tie(to.id, "text", false);
    }
  }
  return { schemas, records, byType, byPath, names, out, back, lost, docs, troubles };
}
export const EMPTY: Memory = buildMemory([], new Map());

export const all = (m: Memory, type: string): Rec[] => m.byType.get(type) ?? [];
/** Finds a record by its id, by an older name, by the name of its folder, or by its code in a project. */
export function lookup(m: Memory, word: string, type?: string): Rec | undefined {
  const w = word.trim(),
    hit = m.records.get(w) ?? m.records.get(m.names.get(w) ?? "") ?? (type ? m.records.get(`${type}-${w}`) : undefined);
  if (hit && (!type || hit.type === type)) return hit;
  const [p, code] = w.includes(":") ? w.split(":") : ["", w];
  return [...m.records.values()].find(
    (r) => str(r.data.code) === code && (!p || r.project === lookup(m, p!, "project")?.id) && (!type || r.type === type),
  );
}
/** The areas above an area, nearest first. */
export function above(m: Memory, domain: string): string[] {
  const out: string[] = [];
  let at = m.records.get(domain);
  while (at) {
    const folder = folderOf(folderOf(at.path)),
      up = m.records.get(str(at.data.parent)) ?? m.byPath.get(`${folder}/README.md`);
    if (!up || up.type !== "domain" || out.includes(up.id) || up.id === domain) break;
    out.push(up.id);
    at = up;
  }
  return out;
}
export const below = (m: Memory, domain: string): string[] =>
  all(m, "domain")
    .filter((d) => above(m, d.id).includes(domain))
    .map((d) => d.id);
/** Everything that belongs to a project: what stands in its folder, and what names it. */
export const inProject = (m: Memory, id: string): Rec[] =>
  [...m.records.values()].filter((r) => r.id !== id && (r.project === id || strings(r.data.projects).includes(id)));
export const inDomain = (m: Memory, id: string): Rec[] => {
  const set = new Set([id, ...below(m, id)]);
  return [...m.records.values()].filter((r) => r.id !== id && r.type !== "project" && r.domains.some((d) => set.has(d)));
};
export const schemaOf = (m: Memory, r: { type: string }): Schema | undefined => m.schemas.get(r.type);
export const dayOf = (r: Rec): string => r.updated || r.created;
export const byDay = (a: Rec, b: Rec) => dayOf(b).localeCompare(dayOf(a)) || a.id.localeCompare(b.id);
