import { inProject, str, strings, type Memory, type Rec } from "../core/memory";

/**
 * What a project is made of beyond what every project has: sections of its own, that its page names or that records were put into by name.
 * A section shows the documents of a folder, the records of one kind, and every record that says it belongs there.
 */
export interface Section {
  title: string;
  /** counted from the folder of the project */ folder?: string;
  type?: string;
  /** it stands in the page of the project, and not only in its records */ told: boolean;
}
type Told = { title?: unknown; folder?: unknown; type?: unknown };
export const toldOf = (p: Rec): Told[] => (Array.isArray(p.data.sections) ? (p.data.sections as Told[]) : []);
const tidy = (folder: string) => folder.replace(/^\.?\/+|\/+$/g, "");

export function sectionsOf(m: Memory, p: Rec): Section[] {
  const told = toldOf(p).flatMap((x): Section[] => {
      const title = str(x.title).trim(),
        folder = tidy(str(x.folder)),
        type = str(x.type).trim();
      return title ? [{ title, told: true, ...(folder ? { folder } : {}), ...(type ? { type } : {}) }] : [];
    }),
    named = new Set(inProject(m, p.id).map((r) => str(r.data.section).trim()));
  return [
    ...told,
    ...[...named]
      .filter((t) => t && !told.some((x) => x.title === t))
      .sort((a, b) => a.localeCompare(b, "ar"))
      .map((title) => ({ title, told: false })),
  ];
}
export const recordsIn = (m: Memory, p: Rec, s: Section): Rec[] =>
  inProject(m, p.id).filter((r) => r.type !== "project" && (str(r.data.section).trim() === s.title || (!!s.type && r.type === s.type)));
/** Is this kind of record out of the way in this project? What was written of it stays where it is. */
export const hides = (p: Rec, type: string): boolean => strings(p.data.hide).includes(type);
