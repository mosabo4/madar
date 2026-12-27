import type { Branch, Entry, Held, Repo, Source } from "../github/types";
import { ApiError } from "../github/types";
import { MARKER, SCHEMAS, readConfig, type Config } from "../core/config";
import { buildMemory, folderOf, readRecord, str, type File, type Half, type Memory } from "../core/memory";
import { readSchemas, type Schemas } from "../core/schema";

/** Where a central memory stands. */
export interface Place {
  full: string;
  branch: string;
}
/** A central memory as it was read at one commit: every record, and the names of all other files. */
export interface Central extends Place {
  repo: Repo;
  branches: Branch[];
  head: string;
  entries: Entry[];
  at: ReadonlyMap<string, Entry>;
  config: Config;
  m: Memory;
  /** the texts it was made of */ files: ReadonlyMap<string, File>;
  /** documents that were opened: they are found by a search and named in a context, but nobody waits for them */ docs: ReadonlyMap<
    string,
    File
  >;
  /** false while only the first files have arrived */ whole: boolean;
  /** the day it is seen as of; without it, now */ past?: string;
}

/** The memory that a key reaches: the branch its own settings name, or while it has not arrived there, the one that moved last. */
export function pickPlace(held: readonly Held[]): Place | undefined {
  const by = new Map<string, Held[]>();
  for (const h of held) by.set(h.full, [...(by.get(h.full) ?? []), h]);
  const best = [...by.values()].map((l) => {
    const last = [...l].sort((a, b) => b.date.localeCompare(a.date))[0]!;
    return l.find((h) => h.branch === readConfig(last.text).branch) ?? last;
  });
  const [first] = best.sort((a, b) => b.date.localeCompare(a.date));
  return first && { full: first.full, branch: first.branch };
}

const isMd = (e: Entry) => /\.(md|markdown)$/i.test(e.path);
/** The folders in which records of a project stand; everything else there is a document and waits until the project is opened. */
export const kindFolders = (s: Schemas): ReadonlySet<string> =>
  new Set([...s.values()].filter((x) => x["x-place"] !== "root").flatMap((x) => (x["x-folder"] ? [x["x-folder"].split("/").at(-1)!] : [])));
/** a document of this size is not a record */ const LONG = 200_000;
export function isRecordPath(path: string, folders: ReadonlySet<string>, own: ReadonlyMap<string, ReadonlySet<string>>): boolean {
  const p = path.split("/");
  if (p[0] !== "projects") return /^(knowledge|agents|profile|inbox|resources|archive)$/.test(p[0]!) && p.length > 1;
  if (p.length === 3) return /^readme\.md$/i.test(p[2]!);
  return p.length > 3 && (folders.has(p[2]!) || !!own.get(p[1]!)?.has(p[2]!));
}

/** The descriptions of the kinds, made once for each version of their files: everything that was read with them stays good as long. */
const made = new Map<string, Schemas>(),
  halves = new WeakMap<Schemas, Map<string, Half | undefined>>();
function schemasOf(files: File[]): Schemas {
  const key = files.map((f) => f.sha).join();
  let s = made.get(key);
  if (!s) made.set(key, (s = readSchemas(files)));
  return s;
}
const reader = (s: Schemas) => {
  let had = halves.get(s);
  if (!had) halves.set(s, (had = new Map()));
  const kept = had;
  return (f: File) => {
    const key = `${f.path}:${f.sha}`;
    if (!kept.has(key)) kept.set(key, readRecord(f, s));
    return kept.get(key);
  };
};
/** The memory that these files make. Reading a file is done once for each version of it. */
export function memoryOf(files: Iterable<File>): { m: Memory; config: Config } {
  const all = [...files].sort((a, b) => a.path.localeCompare(b.path)),
    s = schemasOf(all.filter((f) => f.path.startsWith(SCHEMAS)));
  return {
    m: buildMemory(
      all.filter((f) => !f.path.startsWith("system/")),
      s,
      reader(s),
    ),
    config: readConfig(all.find((f) => f.path === MARKER)?.text),
  };
}
const remade = (files: ReadonlyMap<string, File>, docs: ReadonlyMap<string, File>) => ({
  ...memoryOf([...files.values(), ...docs.values()]),
  files,
  docs,
});
/** The same memory with the words of some of its documents. */
export function withDocs(c: Central, list: readonly File[]): Central {
  const more = list.filter((f) => !c.files.has(f.path) && c.docs.get(f.path)?.sha !== f.sha && c.at.get(f.path)?.sha === f.sha);
  if (!more.length) return c;
  return { ...c, ...remade(c.files, new Map([...c.docs, ...more.map((f) => [f.path, f] as const)])) };
}
/** The same memory with other files: what was just written, before it is read again. */
export function withFiles(
  c: Central,
  change: readonly { path: string; sha: string; size: number; text?: string }[],
  gone: readonly string[] = [],
): Central {
  const files = new Map(c.files),
    docs = new Map(c.docs),
    at = new Map(c.at);
  for (const p of gone) {
    files.delete(p);
    docs.delete(p);
    at.delete(p);
  }
  for (const f of change) {
    at.set(f.path, { path: f.path, sha: f.sha, size: f.size });
    if (f.text !== undefined) (docs.has(f.path) ? docs : files).set(f.path, { path: f.path, sha: f.sha, text: f.text });
  }
  return { ...c, ...remade(files, docs), at, entries: [...at.values()].sort((a, b) => a.path.localeCompare(b.path)) };
}

/** Reads the files with these paths at one commit. What is known by its version is not asked for again. */
async function read(
  s: Source,
  full: string,
  entries: readonly Entry[],
  known: ReadonlyMap<string, string>,
  step?: (done: number, all: number) => void,
): Promise<File[]> {
  const need = entries.filter((e) => !known.has(e.sha)),
    got = need.length ? await s.texts(full, need, step) : new Map<string, string>();
  return entries.flatMap((e) => {
    const text = known.get(e.sha) ?? got.get(e.sha);
    return text === undefined ? [] : [{ path: e.path, sha: e.sha, text }];
  });
}

/**
 * Reads a central memory. `show` is called as soon as the projects, the areas and the assistants are known, and again when every record is.
 * `past`: an exact commit of an earlier day, which can be looked at and not changed.
 */
export async function loadCentral(
  s: Source,
  place: Place,
  o: { known?: Central; show?: (c: Central) => void; step?: (done: number, all: number) => void; past?: { sha: string; day: string } } = {},
): Promise<Central> {
  const [repo, listed] = await Promise.all([s.repo(place.full), s.branches(place.full)]),
    // GitHub leads from an old name to the new one, but nothing may be written through an old name for long
    { full } = repo,
    branches = full === place.full ? listed : await s.branches(full);
  let branch = branches.find((b) => b.name === place.branch) ?? branches.find((b) => b.name === repo.base);
  if (!branch) throw new ApiError("missing", "المستودع فارغ");
  const texts = new Map(o.known ? [...o.known.files.values()].map((f) => [f.sha, f.text]) : []),
    treeOf = async (sha: string) => (await s.tree(full, sha)).entries,
    configAt = async (entries: Entry[]) => {
      const e = entries.find((x) => x.path === MARKER);
      return e && readConfig(texts.get(e.sha) ?? (await s.text(full, e.sha)));
    };
  let entries = await treeOf(o.past?.sha ?? branch.sha),
    config = await configAt(entries);
  if (!o.past) {
    // the branch that the settings name takes over on the day the memory arrives there
    const home = config && config.branch !== branch.name ? branches.find((b) => b.name === config!.branch) : undefined,
      there = home && (await treeOf(home.sha).catch(() => undefined)),
      theirs = there && (await configAt(there));
    if (home && there && theirs) [branch, entries, config] = [home, there, theirs];
    const k = o.known;
    if (k?.whole && !k.past && k.full === full && k.branch === branch.name && k.head === branch.sha && k.repo.canWrite === repo.canWrite)
      return k.branches.length === branches.length && k.branches.every((b, i) => b.sha === branches[i]!.sha && b.name === branches[i]!.name)
        ? k
        : { ...k, repo, branches };
  }
  if (!config) throw new ApiError("missing", "لم تعد الذاكرة في هذا المكان");

  const has = (e: Entry) => isMd(e) && e.size <= LONG,
    early = entries.filter(
      (e) =>
        e.path === MARKER ||
        (e.path.startsWith(SCHEMAS) && e.path.endsWith(".json")) ||
        (/^projects\/[^/]+\/activity\.json$/.test(e.path) && e.size <= LONG) ||
        (has(e) && /^(projects|knowledge|agents)\/[^/]+\/README\.md$/i.test(e.path)),
    );
  const at = new Map(entries.map((e) => [e.path, e])),
    docs = new Map([...(o.known?.docs ?? [])].filter(([p, f]) => at.get(p)?.sha === f.sha));
  const make = (files: File[], whole: boolean): Central => ({
    full,
    branch: branch.name,
    repo,
    branches,
    head: o.past?.sha ?? branch.sha,
    entries,
    at,
    ...memoryOf([...files, ...docs.values()]),
    files: new Map(files.map((f) => [f.path, f])),
    docs,
    whole,
    ...(o.past ? { past: o.past.day } : {}),
  });
  const first = await read(s, full, early, texts),
    begun = make(first, false),
    folders = kindFolders(begun.m.schemas),
    own = new Map(
      (begun.m.byType.get("project") ?? []).map((p) => [
        folderOf(p.path).split("/").at(-1)!,
        new Set(
          (Array.isArray(p.data.sections) ? (p.data.sections as { folder?: unknown }[]) : [])
            .map(
              (x) =>
                str(x?.folder)
                  .replace(/^\/|\/$/g, "")
                  .split("/")[0]!,
            )
            .filter(Boolean),
        ),
      ]),
    ),
    had = new Set(early),
    rest = entries.filter((e) => has(e) && !had.has(e) && isRecordPath(e.path, folders, own));
  if (!o.known) o.show?.(begun);
  const files = [...first, ...(await read(s, full, rest, texts, o.step))];
  return make(files, true);
}
