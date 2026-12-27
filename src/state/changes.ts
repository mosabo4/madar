import { signal } from "@preact/signals";
import { readFront, trim, type Data } from "../core/front";
import { edited } from "../core/make";
import { bodyField, type Schema, type Schemas } from "../core/schema";
import { withFiles, type Central } from "../memory/central";

/**
 * What the owner changed in the central memory and has not reached GitHub yet. Every page shows the memory with these changes in it, and
 * says that they are on their way. They stay in this browser until GitHub has confirmed them, so nothing is lost when a save fails.
 */
export interface Change {
  /** the record, its kind and the file it stands in */ id: string;
  type: string;
  path: string;
  /** what the history will call this change */ title: string;
  /** a moment */ at: string;
  /** a new record comes with its whole text */ text?: string;
  /** an old one with the fields that change, and with what stood in them when they were changed */ set?: Data;
  was?: Data;
  /** takes away a file that this site has just made, as long as it still says this */ drop?: string;
  /** somebody else changed the same fields meanwhile: what stands there now. It is not sent until the owner has chosen */ clash?: Data;
  /** the file is no longer at its place */ gone?: boolean;
}
export const changes = signal<Change[]>([]);
/** New records whose name somebody else took while they were on their way, and what they are called instead. */
export const renamed = new Map<string, string>();

/** A mark for a text, as short as it can be: the same words always get the same one. */
export function markOf(s: string): string {
  let a = 0xdeadbeef ^ s.length,
    b = 0x41c6ce57 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return `here-${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${s.length.toString(36)}`;
}
const written = (v: unknown) => JSON.stringify((trim({ v }) as { v?: unknown }).v ?? "");
/** Two values say the same when they would be written the same: an empty list is no list. */
export const same = (a: unknown, b: unknown): boolean => written(a) === written(b);
/** What a file says now, with its words under the name they have in this kind of record. */
export function valuesIn(s: Schema | undefined, src: string): Data {
  const h = readFront(src),
    main = bodyField(s);
  return { ...h?.data, ...(main ? { [main]: h?.body.trim() ?? "" } : {}) };
}
/** The text of a file with one change in it. */
export const withChange = (schemas: Schemas, x: Change, src: string): string =>
  x.set ? edited(schemas.get(x.type), src, x.set, x.at.slice(0, 10)) : src;

/** The memory as it will be when everything has arrived. Changes follow one another, also those of one file. */
export function lay(c: Central, list: readonly Change[]): Central {
  const texts = new Map<string, string | null>();
  for (const x of list) {
    if (x.clash || x.gone) continue;
    if (x.drop !== undefined) texts.set(x.path, null);
    else if (x.text !== undefined) texts.set(x.path, x.text);
    else {
      const src = texts.has(x.path) ? texts.get(x.path) : (c.files.get(x.path) ?? c.docs.get(x.path))?.text;
      if (typeof src !== "string") continue;
      try {
        texts.set(x.path, withChange(c.m.schemas, x, src));
      } catch {
        /* a head that cannot be read stays as it is; saving says so */
      }
    }
  }
  if (!texts.size) return c;
  const files = [...texts].flatMap(([path, text]) => (text === null ? [] : [{ path, sha: markOf(text), size: text.length, text }]));
  return withFiles(
    c,
    files,
    [...texts].flatMap(([path, text]) => (text === null ? [path] : [])),
  );
}

/**
 * Adds a change to those that wait. Two changes of one record become one, and what is changed back is no change at all.
 * `busy`: those that are on their way right now; nothing is added to them.
 */
export function put(list: readonly Change[], x: Change, schemas: Schemas, busy: ReadonlySet<Change> = new Set()): Change[] {
  const had = list.filter((y) => y.path === x.path).at(-1);
  if (!had || busy.has(had) || had.gone) return [...list, x];
  const rest = list.filter((y) => y !== had);
  // a new record that has not left yet is taken back without a trace
  if (x.drop !== undefined) return had.text !== undefined ? rest : [...rest, x];
  if (x.text !== undefined || had.drop !== undefined) return [...rest, x];
  if (had.text !== undefined) return [...rest, { ...had, text: withChange(schemas, x, had.text), at: x.at }];
  const set: Data = { ...had.set, ...x.set },
    was: Data = { ...x.was, ...had.was };
  for (const k of Object.keys(set)) if (same(set[k], was[k])) delete set[k];
  if (!Object.keys(set).length) return rest;
  return [...rest, { ...x, set, was: Object.fromEntries(Object.keys(set).map((k) => [k, was[k]])) }];
}
