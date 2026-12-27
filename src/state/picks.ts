import type { Ref } from "../memory/refs";
import { changedPicks, mergePicks, refOfPick, type Pick, type Rank } from "../memory/board";
import { pathIn, type Dossier } from "../memory/dossier";
import { isoDay } from "../words";
import { shelfRoom } from "./library";
import { files, picking } from "./store";

const saved = (project: string): Pick[] => files.value[project]?.d?.picks ?? [];
/** References are chosen one tap at a time and written into the project together, in one commit. */
export const picksOf = (project: string): Pick[] => {
  const p = picking.value[project];
  return p ? mergePicks(p.was, p.now, saved(project)) : saved(project);
};
export const pickOf = (project: string, id: string) => picksOf(project).find((p) => p.id === id);
export function setPicks(project: string, list: Pick[]) {
  const was = saved(project),
    { [project]: _, ...rest } = picking.value;
  picking.value = changedPicks(was, list) ? { ...rest, [project]: { was, now: list } } : rest;
}
export const patchPick = (project: string, id: string, v: Partial<Pick>) =>
  setPicks(
    project,
    picksOf(project).map((p) => (p.id === id ? { ...p, ...v } : p)),
  );
/** Gives a reference its place, moves it to another one, or lets it go. */
export function rankIt(project: string, ref: Ref, from: Dossier, rank: Rank | null) {
  const list = picksOf(project),
    had = list.find((p) => p.id === ref.id);
  if (!rank) {
    setPicks(
      project,
      list.filter((p) => p.id !== ref.id),
    );
    return;
  }
  if (had) {
    patchPick(project, ref.id, { rank });
    return;
  }
  setPicks(project, [
    ...list,
    {
      id: ref.id,
      title: ref.title,
      rank,
      likes: [],
      say: "",
      url: ref.url,
      ...(ref.picture ? { picture: ref.picture } : {}),
      ...(ref.path
        ? { card: `${from.repo.url}/blob/${encodeURIComponent(from.branch).replace(/%2F/g, "/")}/${encodeURI(pathIn(from, ref.path))}` }
        : {}),
      added: isoDay(new Date()),
    },
  ]);
}
/** The reference behind a pick, with the memory its picture is kept in. */
export function findRef(project: string, id: string): { d: Dossier; ref: Ref; from: string } | undefined {
  const own = files.value[project]?.d,
    mine = pickOf(project, id);
  for (const x of shelfRoom().sort((a, b) => Number(b.id === project) - Number(a.id === project))) {
    const ref = x.d.cards.find((r) => r.id === id);
    if (ref) return { d: x.d, ref, from: x.id };
  }
  return own && mine ? { d: own, ref: refOfPick(mine), from: project } : undefined;
}
