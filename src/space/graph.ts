import { outside, pathIn, pathOut, resolve, type Doc, type Dossier } from "../memory/dossier";
import { linksOf } from "../memory/md";
import { urgency } from "../memory/roles";

/** The three pictures. A star may stand in more than one: a project has its place in the galaxy and one on the globe of the network. */
export type View = "galaxy" | "brain" | "network";
const IN = { galaxy: 1, brain: 2, network: 4 } as const;
/** One star is one file. Every project has a sun of its own, and files that speak of each other are tied together. */
export interface Star {
  key: string;
  project: string;
  path: string;
  title: string;
  folder: string;
  kind: "sun" | "doc" | "file";
  size: number;
  ties: number;
  fresh: boolean;
  asks: number;
  /** the pictures it stands in */ on: number;
  /** what it opens, where that is not a file of a project */ href?: string;
  /** one more thing about it */ say?: string;
  /** it is known, but nothing it did is */ faint?: boolean;
}
export interface System {
  id: string;
  name: string;
  color: string;
  sun: number;
  first: number;
  count: number;
  last: string;
}
export interface Sky {
  stars: Star[];
  ties: [number, number][];
  near: number[][];
  systems: System[];
  at: Map<string, number>;
  /** the areas of the brain and the workers of the network, each with the stars that belong to it */ regions: Group[];
  workers: Group[];
  /** how much two stars of the network have to do with each other, and when that was last */ work: {
    a: number;
    b: number;
    much: number;
    late: boolean;
  }[];
}
export interface Group {
  id: string;
  sun: number;
  list: number[];
}
export interface Known {
  id: string;
  name: string;
  color: string;
  d: Dossier;
  fresh: ReadonlySet<string>;
  asks: ReadonlyMap<string, number>;
}
/** Something small in the brain or in the network: a record. */
export interface Thing {
  id: string;
  title: string;
  href: string;
  say: string;
  /** how much is written in it */ length: number;
  /** it says how to work, or it is only something to look up */ main: boolean;
  fresh: boolean;
  waits: boolean;
}
export interface Region {
  id: string;
  name: string;
  href: string;
  say: string;
  list: Thing[];
}
export interface Worker extends Region {
  /** nothing it did is recorded */ faint: boolean;
  /** the projects it worked on */ projects: { id: string; much: number; late: boolean }[];
  /** the workers it handed something to */ gave: string[];
}
/** What a central memory holds besides its projects. */
export interface Beyond {
  regions: Region[];
  workers: Worker[];
  /** records that speak of each other */ ties: [string, string][];
  /** the file of a project that is also a record: the name of the record, then the star */ also: [string, string][];
}
export const EMPTY: Sky = { stars: [], ties: [], near: [], systems: [], at: new Map(), regions: [], workers: [], work: [] };
export const MOST = 2600;
export const stands = (s: Star, v: View): boolean => (s.on & IN[v]) > 0;
const sizeOf = (bytes: number) => Math.min(1, Math.log10(1 + bytes / 300) / 3);

const PATHS =
  /[\p{L}\p{N}_@][\p{L}\p{N}_@.()[\]-]{0,79}(?:\/[\p{L}\p{N}_@.()[\]-]{1,80}){0,8}\.(?:md|tsx?|jsx?|mjs|json|py|css|html?|svg|png|jpe?g|webp|ya?ml|toml|csv|txt|pdf|sh|sql|geojson)(?![\p{L}\p{N}])/gu;
const spoken = new WeakMap<Doc, { links: string[]; names: string[] }>();
/** The files a page speaks of: by a link, or only by name. */
function speaksOf(doc: Doc) {
  let had = spoken.get(doc);
  if (!had)
    spoken.set(
      doc,
      (had = {
        links: linksOf(doc.p).map((l) => l.href),
        names: [...new Set(doc.src.length < 600_000 ? (doc.src.match(PATHS) ?? []) : [])],
      }),
    );
  return had;
}

const safe = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
/** Reads ahead what the pages of one memory speak of, a few milliseconds at a time. */
export async function warm(d: Dossier): Promise<void> {
  let end = performance.now() + 9;
  for (const doc of d.docs.values()) {
    if (spoken.has(doc)) continue;
    speaksOf(doc);
    if (performance.now() > end) {
      await new Promise((r) => setTimeout(r));
      end = performance.now() + 9;
    }
  }
}
export function skyOf(all: Known[], beyond?: Beyond): Sky {
  // without a central memory the brain shows the files of one project
  const FILES = beyond ? IN.galaxy : IN.galaxy | IN.brain,
    SUNS = beyond ? IN.galaxy | IN.network : FILES;
  const stars: Star[] = [],
    systems: System[] = [],
    at = new Map<string, number>(),
    room = Math.max(120, Math.floor(MOST / Math.max(1, all.length)));
  /** The project a file of a repository belongs to. In a central memory many projects stand in one repository, each in its folder. */
  const homeOf = (full: string, path: string): { id: string; path: string } | undefined => {
    for (const x of all) {
      if (x.d.repo.full.toLowerCase() !== full.toLowerCase()) continue;
      const inside = pathOut(x.d, path);
      if (inside !== undefined) return { id: x.id, path: inside };
    }
    return undefined;
  };
  for (const x of all) {
    const first = stars.length,
      sun = first;
    stars.push({
      key: x.id,
      project: x.id,
      path: "",
      title: x.name,
      folder: "",
      kind: "sun",
      size: 1,
      ties: 0,
      fresh: false,
      asks: 0,
      on: SUNS,
    });
    at.set(x.id, sun);
    // when there are too many files the pages stay, and the rest is thinned out evenly
    const docs = x.d.entries.filter((e) => x.d.docs.has(e.path)),
      rest = x.d.entries.filter((e) => !x.d.docs.has(e.path)),
      free = Math.max(60, Math.max(room, all.length < 4 ? 900 : 0) - docs.length),
      step = Math.max(1, rest.length / free);
    const kept = rest.length <= free ? rest : Array.from({ length: free }, (_, i) => rest[Math.floor(i * step)]!);
    for (const e of [...docs, ...kept].sort((a, b) => a.path.localeCompare(b.path))) {
      const doc = x.d.docs.get(e.path);
      at.set(`${x.id}:${e.path}`, stars.length);
      stars.push({
        key: `${x.id}:${e.path}`,
        project: x.id,
        path: e.path,
        title: doc?.title ?? e.path.split("/").at(-1)!,
        folder: e.path.includes("/") ? e.path.split("/")[0]! : "",
        kind: doc ? "doc" : "file",
        size: sizeOf(e.size),
        ties: 0,
        fresh: x.fresh.has(e.path),
        asks: x.asks.get(e.path) ?? 0,
        on: FILES,
      });
    }
    systems.push({ id: x.id, name: x.name, color: x.color, sun, first, count: stars.length - first, last: x.d.commits[0]?.date ?? "" });
  }
  const regions: Group[] = [],
    workers: Group[] = [],
    work: Sky["work"] = [];
  const thing = (key: string, x: Thing, home: string, on: number): number => {
    at.set(key, stars.length);
    stars.push({
      key,
      project: home,
      path: "",
      title: x.title,
      folder: "",
      kind: x.main ? "doc" : "file",
      size: sizeOf(x.length),
      ties: 0,
      fresh: x.fresh,
      asks: x.waits ? 1 : 0,
      on,
      href: x.href,
      say: x.say,
    });
    return stars.length - 1;
  };
  const group = (x: Region, key: string, on: number, part: string, faint = false): Group => {
    const sun = stars.length;
    at.set(key, sun);
    stars.push({
      key,
      project: x.id,
      path: "",
      title: x.name,
      folder: "",
      kind: "sun",
      size: 1,
      ties: x.list.length,
      fresh: false,
      asks: 0,
      on,
      href: x.href,
      say: x.say,
      ...(faint ? { faint } : {}),
    });
    return { id: x.id, sun, list: x.list.map((t) => thing(`${part}:${t.id}`, t, x.id, on)) };
  };
  for (const r of beyond?.regions ?? []) regions.push(group(r, `area:${r.id}`, IN.brain, "rec"));
  for (const w of beyond?.workers ?? []) workers.push(group(w, `agent:${w.id}`, IN.network, "deed", w.faint));
  const near: number[][] = stars.map(() => []),
    ties: [number, number][] = [],
    had = new Set<number>();
  const tie = (a: number, b: number) => {
    if (a === b) return;
    const k = Math.min(a, b) * 10_000 + Math.max(a, b);
    if (had.has(k)) return;
    had.add(k);
    ties.push([a, b]);
    near[a]!.push(b);
    near[b]!.push(a);
    stars[a]!.ties++;
    stars[b]!.ties++;
  };
  for (const x of all) {
    const byName = new Map<string, string | null>();
    for (const e of x.d.entries) {
      const n = e.path.split("/").at(-1)!;
      byName.set(n, byName.has(n) ? null : e.path);
    }
    const find = (from: string, raw: string) => {
      const p = resolve(from, raw)?.path.replace(/\/$/, "");
      for (const c of [p, raw.replace(/^\.?\//, ""), byName.get(raw.split("/").at(-1)!) ?? undefined])
        if (c && at.has(`${x.id}:${c}`)) return at.get(`${x.id}:${c}`);
      return undefined;
    };
    for (const doc of x.d.docs.values()) {
      const me = at.get(`${x.id}:${doc.path}`);
      if (me === undefined) continue;
      const said = speaksOf(doc);
      for (const href of said.links) {
        const out = /^https?:\/\/github\.com\/([^/]+\/[^/#?]+)(?:\/(?:blob|tree)\/[^/]+\/([^#?]+))?/i.exec(href),
          far = !out && x.d.root && outside(doc.path, href) ? resolve(pathIn(x.d, doc.path), href)?.path : undefined,
          to = out
            ? homeOf(out[1]!.replace(/\.git$/, ""), out[2] ? safe(out[2]) : "")
            : far !== undefined
              ? homeOf(x.d.repo.full, far)
              : undefined;
        if (to) {
          const s = at.get(to.path ? `${to.id}:${to.path}` : to.id) ?? at.get(to.id);
          if (s !== undefined) tie(me, s);
          continue;
        }
        const s = find(doc.path, href.split("#")[0]!);
        if (s !== undefined) tie(me, s);
      }
      for (const name of said.names) {
        const s = find(doc.path, name);
        if (s !== undefined) tie(me, s);
      }
    }
  }
  for (const [a, b] of beyond?.ties ?? []) {
    const x = at.get(`rec:${a}`),
      y = at.get(`rec:${b}`);
    if (x !== undefined && y !== undefined) tie(x, y);
  }
  for (const g of [...regions, ...workers]) near[g.sun]!.push(...g.list);
  for (const w of beyond?.workers ?? []) {
    const a = at.get(`agent:${w.id}`)!;
    for (const p of w.projects) {
      const b = at.get(p.id);
      if (b === undefined) continue;
      work.push({ a, b, much: p.much, late: p.late });
      near[a]!.push(b);
      near[b]!.push(a);
    }
    for (const g of w.gave) {
      const b = at.get(`agent:${g}`);
      if (b === undefined || b === a) continue;
      work.push({ a, b, much: 1, late: false });
      near[a]!.push(b);
      near[b]!.push(a);
    }
  }
  // a sun is tied to what matters most in its project; those threads are not counted as links between files
  for (const s of systems) {
    const list = Array.from({ length: s.count - 1 }, (_, i) => s.first + 1 + i)
      .sort(
        (a, b) =>
          Number(stars[b]!.kind === "doc") - Number(stars[a]!.kind === "doc") ||
          urgency(stars[a]!.path) - urgency(stars[b]!.path) ||
          stars[b]!.ties - stars[a]!.ties,
      )
      .slice(0, 150);
    for (const i of list) near[s.sun]!.push(i);
    stars[s.sun]!.ties = s.count - 1;
  }
  for (const [name, key] of beyond?.also ?? []) {
    const i = at.get(key);
    if (i !== undefined) at.set(`file:${name}`, i);
  }
  return { stars, ties, near, systems, at, regions, workers, work };
}
/** The star a page means, in the picture that is shown. A record can stand in several: in its project, in its area, and among the work of an assistant. */
export function starIn(sky: Sky, key: string, view: View): number {
  const id = /^rec:(.+)$/.exec(key)?.[1],
    all = (id ? [key, `file:${id}`, `deed:${id}`] : [key]).flatMap((k) => sky.at.get(k) ?? []);
  return all.find((i) => stands(sky.stars[i]!, view)) ?? -1;
}
