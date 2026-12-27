import { effect } from "@preact/signals";
import { folderOf, type Rec } from "../core/memory";
import type { Dossier } from "../memory/dossier";
import { central, memory, place } from "./central";
import { renamed } from "./changes";
import { homesOf, inOne, toArea, toFile, toList, toPlain, toProject, toRecord } from "./route";

/** Where things of the central memory are shown. Every page and every word that leads to a record asks here, so each has one address. */
/** The name of a project in an address is the name of its folder. */
export const slugOf = (r: Rec | undefined): string => (r ? folderOf(r.path).split("/").at(-1)! : "");
export const slugFor = (id: string): string => slugOf(memory.value.records.get(id));
/** A record by its id, by a name it had before, or by the one it lost on its way to GitHub. */
export const recordOf = (word: string): Rec | undefined => {
  const m = memory.value;
  return m.records.get(word) ?? m.records.get(m.names.get(word) ?? renamed.get(word) ?? "");
};
export const pageOf = (r: Rec): string =>
  r.type === "project" ? toProject(slugOf(r)) : r.type === "domain" ? toArea(r.id) : toRecord(r.id);

/** The page of a file of one project: a record has a page of its own, and so has the project itself. */
export function fileHref(project: string, d: Dossier, path: string, line?: number): string {
  // asked of the memory itself, which knows its records also while the documents of the project are still on their way
  const r = d.root ? memory.value.byPath.get(`${d.root}/${path}`) : undefined;
  return !r ? toFile(project, path, line) : r.type === "project" ? toProject(slugOf(r), "about") : pageOf(r);
}

/** The page for any path of the memory: a record, a document of a project, or another file. What does not exist has none. */
export function pageOfPath(full: string, line?: number): string | undefined {
  const c = central.value;
  if (!c) return undefined;
  const path = full.replace(/\/$/, ""),
    rec = c.m.byPath.get(path) ?? c.m.byPath.get(path ? `${path}/README.md` : "");
  if (rec) return pageOf(rec);
  const [, slug = "", rest = ""] = /^projects\/([^/]+)\/(.+)$/.exec(path) ?? [],
    own = !!slug && !!c.m.byPath.get(`projects/${slug}/README.md`);
  if (c.at.has(path)) return own ? toFile(slug, rest, line) : toPlain(path);
  if (!path || !c.entries.some((e) => e.path.startsWith(`${path}/`))) return undefined;
  return own ? toProject(slug, "files", { dir: rest }) : `https://github.com/${c.full}/tree/${c.branch}/${path}`;
}

homesOf((id) => {
  const r = memory.value.records.get(id);
  if (!r) return "#/";
  if (r.type === "agent") return "#/network";
  if (r.type === "inbox") return "#/inbox";
  if (r.type === "idea" && !r.project) return "#/ideas";
  if (r.type === "profile") return "#/brain";
  const p = r.project && slugFor(r.project);
  if (p)
    return r.type === "question" ? toProject(p, "questions") : r.type === "decision" ? toProject(p, "decisions") : toList(r.type, { p });
  if (r.agent && (r.type === "review" || r.type === "session")) return toRecord(r.agent);
  return toList(r.type, r.domains[0] ? { d: r.domains[0] } : {});
});
effect(() => {
  inOne.value = !!place.value;
});
