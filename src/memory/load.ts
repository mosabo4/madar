import { ApiError, type Branch, type Entry, type Repo, type Source } from "../github/types";
import { get, put } from "../github/cache";
import { Doc, buildDossier, inHome, isBoard, type Desk, type Dossier, type Parts } from "./dossier";
import { HOME, urgency } from "./roles";

/** What the reader decided about one project. Everything else is found out by looking. */
export interface Project {
  id: string;
  full: string;
  name: string;
  /** the name was read, not chosen, and may follow the README */ auto?: boolean;
  color?: string;
  /** always this branch, and not the newest one */ branch?: string;
  /** private repository that keeps the notes of a public one */ desk?: string;
  order: number;
  /** finished: it stands apart from those that are worked on */ done?: boolean;
  /** its folder in a central memory, and the record that describes it there */ root?: string;
  rec?: string;
}

const SKIP = /^(gh-pages|dependabot\/|renovate\/|revert-|pages$)/;
const IGNORE = /(^|\/)(node_modules|vendor|dist|build|\.git|third_party|venv|\.venv)\//;
const BIG = 1_500_000;
export const MANY = 500;
export const isDoc = (e: Entry) => /\.(md|markdown)$/i.test(e.path) && !IGNORE.test(e.path) && e.size <= BIG;

/** The day a branch last moved. The answer for one commit never changes. */
async function moved(s: Source, full: string, b: Branch): Promise<string> {
  const key = `when:${full}:${b.sha}`,
    had = s.kind === "github" ? await get<string>("blobs", key) : undefined;
  if (had) return had;
  const date = (await s.commits(full, { ref: b.sha, size: 1 }))[0]?.date ?? "";
  if (date && s.kind === "github") void put("blobs", key, date);
  return date;
}

/**
 * The branch where the memory lives. The default branch, unless another one is ahead of it: assistants often work on a branch
 * of their own, and then the default branch quietly tells an old story.
 */
export async function chooseBranch(
  s: Source,
  repo: Repo,
  branches: Branch[],
  pinned?: string,
): Promise<{ branch: Branch; base?: Branch; gap?: { ahead: number; behind: number }; recent: Branch[] }> {
  const base = branches.find((b) => b.name === repo.base),
    usable = branches.filter((b) => !SKIP.test(b.name)).slice(0, 24);
  const dated = await Promise.all(usable.map(async (b) => ({ b, at: await moved(s, repo.full, b).catch(() => "") })));
  dated.sort((x, y) => y.at.localeCompare(x.at) || Number(y.b === base) - Number(x.b === base));
  const recent = dated.slice(0, 4).map((x) => x.b),
    pin = pinned ? branches.find((b) => b.name === pinned) : undefined,
    top = pin ?? dated[0]?.b ?? base ?? branches[0];
  if (!top) throw new ApiError("missing", "المستودع فارغ");
  if (!base || top.name === base.name) return { branch: top, ...(base ? { base } : {}), recent };
  if (top.sha === base.sha) return { branch: pin ?? base, base, recent };
  const gap = await s.compare(repo.full, base.sha, top.sha).catch(() => undefined);
  if (!pin && gap && gap.ahead === 0) return { branch: base, base, recent };
  return { branch: top, base, ...(gap ? { gap } : {}), recent };
}

async function inBatches<T>(xs: T[], size: number, work: (x: T) => Promise<void>, after?: () => void): Promise<void> {
  for (let i = 0; i < xs.length; i += size) {
    await Promise.all(xs.slice(i, i + size).map(work));
    after?.();
  }
}

/**
 * Reads one project. `show` is called as soon as the files that matter most have arrived, and again when all have.
 * With `known` (what is on screen already) nothing is read again that did not change.
 */
export async function loadDossier(
  s: Source,
  project: Project,
  show: (d: Dossier) => void,
  known?: Dossier,
  step?: (done: number, all: number) => void,
): Promise<Dossier> {
  const full = project.full,
    [repo, branches] = await Promise.all([s.repo(full), s.branches(full)]);
  const { branch, base, gap, recent } = await chooseBranch(s, repo, branches, project.branch);
  const same =
    known?.whole &&
    known.branch === branch.name &&
    known.branches.length === branches.length &&
    known.branches.every((b) => branches.some((x) => x.name === b.name && x.sha === b.sha)) &&
    known.repo.canWrite === repo.canWrite &&
    !project.desk;
  if (same) return known;

  const [{ entries, cut }, commits] = await Promise.all([s.tree(full, branch.sha), s.commits(full, { ref: branch.sha })]);
  const docs: Doc[] = [],
    wanted = entries
      .filter(isDoc)
      .filter((e) => !inHome(e.path) && !isBoard(e.path))
      .sort((a, b) => urgency(a.path) - urgency(b.path))
      .slice(0, MANY);

  // notes are read from every branch that moved lately: an answer may have been written where the work was done
  const notes: Parts["notes"] = [],
    desk: Desk = { full, branch: branch.name, folder: HOME, secret: repo.secret, away: false };
  let board: string | undefined, baseRules: string | undefined;
  const readDesk = async (at: string, b: Branch, folder: string, main: boolean) => {
    const list = main && at === full ? entries : (await s.tree(at, b.sha)).entries;
    await Promise.all(
      list
        .filter((e) => inHome(e.path, folder) && /\/N-\d+\.md$/.test(e.path))
        .map(async (e) => {
          notes.push({ branch: b.name, path: e.path, sha: e.sha, src: await s.text(at, e.sha) });
        }),
    );
    if (main) {
      const b0 = list.find((e) => isBoard(e.path, folder));
      if (b0) board = await s.text(at, b0.sha);
    }
  };
  if (project.desk) {
    const home = await s.repo(project.desk),
      bs = await s.branches(project.desk),
      c = await chooseBranch(s, home, bs),
      folder = `${HOME}/for-${repo.name.toLowerCase()}`;
    Object.assign(desk, { full: home.full, branch: c.branch.name, folder, secret: home.secret, away: true });
    await readDesk(home.full, c.branch, folder, true);
  } else {
    await readDesk(full, branch, HOME, true);
    await Promise.all(recent.filter((b) => b.name !== branch.name).map((b) => readDesk(full, b, HOME, false).catch(() => undefined)));
  }
  if (base && base.name !== branch.name) {
    const t = await s.tree(full, base.sha).catch(() => undefined),
      rules = t?.entries.filter((e) => /^(agents|claude)\.md$/i.test(e.path)) ?? [];
    baseRules = (await Promise.all(rules.map((e) => s.text(full, e.sha)))).join("\n");
  }

  const make = (whole: boolean) =>
    buildDossier({
      repo,
      branch: branch.name,
      branches,
      ...(gap ? { gap } : {}),
      entries,
      docs: [...docs],
      commits,
      notes,
      ...(board !== undefined ? { board } : {}),
      desk,
      ...(baseRules !== undefined ? { baseRules } : {}),
      whole: whole && !cut,
      at: Date.now(),
    });
  const first = wanted.filter((e) => urgency(e.path) < 40),
    rest = wanted.filter((e) => urgency(e.path) >= 40);
  // a file that did not change keeps its tokens, and reading happens in small steps so the page never freezes
  let done = 0;
  const old = new Map(known ? [...known.docs.values()].map((d) => [`${d.path}:${d.sha}`, d]) : []);
  const take = async (e: Entry) => {
    const doc = old.get(`${e.path}:${e.sha}`) ?? new Doc(e.path, e.sha, await s.text(full, e.sha), branch.name);
    void doc.p;
    docs.push(doc);
    step?.(++done, wanted.length);
  };
  await inBatches(first, 40, take);
  if (rest.length && !known) show(make(false));
  await inBatches(rest, 40, take);
  const order = new Map(entries.map((e, i) => [e.path, i]));
  docs.sort((a, b) => order.get(a.path)! - order.get(b.path)!);
  const d = make(true);
  show(d);
  return d;
}
