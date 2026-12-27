import { signal } from "@preact/signals";
import type { Dossier } from "../memory/dossier";
import { loadDossier } from "../memory/load";
import { all } from "../core/memory";
import { source } from "./base";
import { central } from "./central";
import { slugFor } from "./links";
import { readyOnes } from "./store";

/**
 * References may stand in a repository of their own. A project names it in its record as its library, and it is read when somebody
 * opens the references: only its cards and their pictures count here.
 */
export interface Library {
  /** the project that named it */ project: string;
  full: string;
  d?: Dossier;
  /** why it could not be read */ lost?: string;
}
export const libraries = signal<Library[]>([]);
const IS = /مكتبة|library/i;
/** The libraries that the projects of this memory name. */
function named(): Pick<Library, "project" | "full">[] {
  const m = central.value?.m,
    out: Pick<Library, "project" | "full">[] = [];
  if (!m) return out;
  for (const p of all(m, "project"))
    for (const r of Array.isArray(p.data.repos) ? (p.data.repos as { full?: unknown; role?: unknown }[]) : []) {
      const full = String(r?.full ?? "");
      if (/^[^/\s]+\/[^/\s]+$/.test(full) && IS.test(String(r?.role ?? "")) && !out.some((x) => x.full === full))
        out.push({ project: slugFor(p.id), full });
    }
  return out;
}
const jobs = new Map<string, Promise<void>>();
/** Reads the libraries that were not read yet, and asks the others whether something new came. */
export async function openLibraries(): Promise<void> {
  const s = source.value,
    list = named();
  if (!s) return;
  libraries.value = list.map((x) => ({ ...libraries.peek().find((y) => y.full === x.full), ...x }));
  await Promise.all(
    list.map((x, order) => {
      const had = jobs.get(x.full);
      if (had) return had;
      const patch = (v: Partial<Library>) => {
          if (s === source.value) libraries.value = libraries.peek().map((y) => (y.full === x.full ? { ...y, ...v } : y));
        },
        known = libraries.peek().find((y) => y.full === x.full)?.d,
        job = loadDossier(s, { id: `library:${x.full}`, full: x.full, name: x.full, order }, (d) => patch({ d }), known)
          .then((d) => {
            // what went wrong before is over for this one only
            const { lost: _, ...was }: Library = libraries.peek().find((y) => y.full === x.full) ?? x;
            libraries.value = libraries.peek().map((y) => (y.full === x.full ? { ...was, d } : y));
          })
          .catch((e: unknown) => patch({ lost: e instanceof Error ? e.message : "تعذرت القراءة" }))
          .finally(() => jobs.delete(x.full));
      jobs.set(x.full, job);
      return job;
    }),
  );
}
/** Everything that holds references: the projects, and the libraries they name. */
export const shelfRoom = (): { id: string; d: Dossier }[] => [
  ...readyOnes.value.map(({ id, d }) => ({ id, d })),
  ...libraries.value.flatMap((x) => (x.d ? [{ id: x.project, d: x.d }] : [])),
];
