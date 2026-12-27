import type { Rec } from "../core/memory";
import type { Group, Head } from "./tell";

/**
 * A project keeps its decisions and questions as records, and may still have others in the tables of older documents. The site shows
 * them as one list. Where a record carries the code of a line in a table, the record is what counts and the line is left out.
 */
export type Mixed<T> = { rec: Rec; row?: undefined } | { row: T; rec?: undefined };
export interface Pile<T> {
  key: string;
  title: string;
  fold: boolean;
  list: Mixed<T>[];
}
export const uncovered = <T extends { id: string }>(rows: readonly T[], recs: readonly Rec[]): T[] => {
  const codes = new Set(recs.map((r) => (typeof r.data.code === "string" ? r.data.code.trim() : "")).filter(Boolean));
  return codes.size ? rows.filter((x) => !codes.has(x.id)) : [...rows];
};
export function mix<T>(
  heads: readonly Head[],
  groups: readonly Group[],
  rows: ReadonlyMap<string, readonly T[]>,
  newest?: (x: Mixed<T>) => string,
): Pile<T>[] {
  const known = new Set(heads.map(([k]) => k)),
    pile = (key: string, title: string, fold: boolean): Pile<T>[] => {
      const list: Mixed<T>[] = [
        ...(groups.find((g) => g.key === key)?.list ?? []).map((rec) => ({ rec })),
        ...(rows.get(key) ?? []).map((row) => ({ row })),
      ];
      if (newest) list.sort((a, b) => newest(b).localeCompare(newest(a)));
      return list.length ? [{ key, title, fold, list }] : [];
    };
  return [
    ...heads.flatMap(([key, title, fold]) => pile(key, title, !!fold)),
    // a state that nobody foresaw is still shown
    ...groups.filter((g) => !known.has(g.key)).flatMap((g) => pile(g.key, g.title, g.fold)),
  ];
}
