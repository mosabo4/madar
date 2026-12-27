import type { Dossier } from "./dossier";
import type { Ref } from "./refs";

/** Every reference that can be chosen: this project's own cards and the cards of the other projects. What has a picture comes first. */
export interface Shelf {
  project: string;
  d: Dossier;
  ref: Ref;
}
export function shelvesOf(all: { id: string; d: Dossier }[], first: string): Shelf[] {
  const seen = new Set<string>(),
    out: Shelf[] = [];
  for (const { id, d } of [...all].sort((a, b) => Number(b.id === first) - Number(a.id === first)))
    for (const ref of d.cards) {
      if (seen.has(ref.id)) continue;
      seen.add(ref.id);
      out.push({ project: id, d, ref });
    }
  const seenAs = ({ ref: r }: Shelf) => Number(!(r.file || r.picture));
  return out.sort((a, b) => seenAs(a) - seenAs(b));
}
