import type { Commit, Entry, Source } from "../github/types";
import { toDate } from "../words";
import { headOf, type Dossier } from "./dossier";

/** Files that are not what they were `days` ago: the brightest stars. Two lists of files are enough to know. */
const DAYS = 7;
export interface Fresh {
  paths: ReadonlySet<string>;
  /** nothing older exists: the project itself is new */ young: boolean;
}
const NONE: Fresh = { paths: new Set(), young: false };

async function lastBefore(s: Source, d: Dossier, when: Date, pages = 4): Promise<Commit | undefined> {
  let list = d.commits,
    page = 1;
  for (;;) {
    const hit = list.find((c) => toDate(c.date) < when);
    if (hit) return hit;
    if (list.length < 100 || page >= pages) return undefined;
    list = await s.commits(d.repo.full, { ref: headOf(d), page: ++page });
  }
}
const changedSince = (now: readonly Entry[], then: readonly Entry[]) => {
  const old = new Map(then.map((e) => [e.path, e.sha]));
  return new Set(now.filter((e) => old.get(e.path) !== e.sha).map((e) => e.path));
};

export async function freshOf(s: Source, d: Dossier, now = new Date()): Promise<Fresh> {
  const from = new Date(now.getTime() - DAYS * 86_400_000);
  if (!d.commits[0] || toDate(d.commits[0].date) < from) return NONE;
  const c = await lastBefore(s, d, from);
  if (!c) return { paths: new Set(), young: true };
  return { paths: changedSince(d.entries, (await s.tree(d.repo.full, c.sha)).entries), young: false };
}
