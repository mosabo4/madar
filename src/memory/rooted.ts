import type { Source } from "../github/types";
import { all, folderOf, str, type File } from "../core/memory";
import { COLORS, type Color } from "../space/tints";
import { BOARD } from "./board";
import type { Central } from "./central";
import { Doc, buildDossier, inHome, isBoard, type Dossier, type Parts } from "./dossier";
import { MANY, isDoc, type Project } from "./load";
import { HOME, roleOf, type Role } from "./roles";

export type Rooted = Project & { root: string; rec: string };
/** The projects of a central memory are found in it, so a new folder with its page is a new project, here and for everybody. */
export function projectsOf(c: Central): Rooted[] {
  const list = all(c.m, "project")
      .filter((r) => /^projects\/[^/]+\/README\.md$/i.test(r.path))
      .sort(
        (a, b) =>
          (Number(a.data.order ?? 1e6) || 0) - (Number(b.data.order ?? 1e6) || 0) ||
          (a.created || "9").localeCompare(b.created || "9") ||
          a.path.localeCompare(b.path),
      ),
    worn = new Set(list.map((r) => str(r.data.color))),
    free = COLORS.filter((x) => !worn.has(x));
  return list.map((r, order) => ({
    id: folderOf(r.path).split("/").at(-1)!,
    full: c.full,
    name: r.title,
    // a star that was given no colour takes one that nobody wears
    color: (COLORS as string[]).includes(str(r.data.color))
      ? str(r.data.color)
      : ((free.shift() ?? COLORS[order % COLORS.length]!) as Color),
    order,
    ...(r.status === "done" ? { done: true } : {}),
    root: folderOf(r.path),
    rec: r.id,
  }));
}
/** The files that hold questions and decisions: enough to say what waits, before the whole project is opened. */
const FIRST: ReadonlySet<Role> = new Set(["note", "questions", "handoff", "decisions", "status", "ideas"]);

/**
 * One project of a central memory, read as if its folder were a repository of its own. Its records are known already and only lend
 * their titles; what is read here are its documents: the report, the tables of questions and decisions, the notes.
 */
export async function loadRooted(
  s: Source,
  project: Project & { root: string },
  c: Central,
  o: { known?: Dossier; /** only what tells what waits */ light?: boolean; step?: (done: number, all: number) => void } = {},
): Promise<{ d: Dossier; files: File[] }> {
  const { root } = project,
    here = `${root}/`,
    folder = `${root}/${HOME}`,
    mine = c.entries.filter((e) => e.path.startsWith(here)),
    out = (path: string) => path.slice(here.length),
    entries = mine.map((e) => ({ ...e, path: out(e.path) }));
  if (o.known && (o.known.whole || o.light) && o.known.root === root && o.known.head === c.head) return { d: o.known, files: [] };
  const wanted = mine.filter((e) => isDoc(e) && (!o.light || (!c.m.byPath.has(e.path) && FIRST.has(roleOf(out(e.path)))))).slice(0, MANY),
    /** what is asked from GitHub: neither a record nor something that was read before */ need = wanted.filter(
      (e) => c.files.get(e.path)?.sha !== e.sha && c.docs.get(e.path)?.sha !== e.sha,
    ),
    [got, commits] = await Promise.all([
      need.length ? s.texts(c.full, need, o.step) : new Map<string, string>(),
      o.light ? [] : s.commits(c.full, { ref: c.head, path: root }),
    ]),
    textOf = (path: string, sha: string) =>
      got.get(sha) ?? [c.files.get(path), c.docs.get(path)].find((f) => f?.sha === sha)?.text ?? undefined;
  const docs: Doc[] = [],
    notes: Parts["notes"] = [],
    files: File[] = [];
  let board: string | undefined;
  for (const e of wanted) {
    const text = textOf(e.path, e.sha);
    if (text === undefined) continue;
    files.push({ path: e.path, sha: e.sha, text });
    if (isBoard(e.path, folder)) board = text;
    if (inHome(e.path, folder) || isBoard(e.path, folder)) {
      if (/\/N-\d+\.md$/.test(e.path)) notes.push({ branch: c.branch, path: e.path, sha: e.sha, src: text });
      continue;
    }
    const rec = c.m.byPath.get(e.path);
    docs.push(new Doc(out(e.path), e.sha, text, c.branch, rec && { id: rec.id, title: rec.title }));
  }
  const order = new Map(entries.map((e, i) => [e.path, i]));
  docs.sort((a, b) => order.get(a.path)! - order.get(b.path)!);
  const d = buildDossier({
    repo: c.repo,
    branch: c.branch,
    branches: c.branches,
    head: c.head,
    root,
    entries,
    docs,
    commits,
    notes,
    ...(board !== undefined ? { board } : {}),
    desk: { full: c.full, branch: c.branch, folder, secret: c.repo.secret, away: false },
    whole: !o.light,
    at: Date.now(),
  });
  return { d, files };
}
/** Where the chosen references of a project stand in the memory. */
export const boardOf = (root: string) => `${root}/${BOARD}`;
