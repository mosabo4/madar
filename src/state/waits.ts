import { computed } from "@preact/signals";
import { all, str, type Rec } from "../core/memory";
import { notesOn, type Note } from "../core/health";
import { isoDay } from "../words";
import { central, memory, settings } from "./central";
import { slugFor } from "./links";
import { held } from "./records";
import { files, later, projects, waitingAll } from "./store";

/** Everything that waits for the owner, wherever it is written, in the few groups in which it is gone through one by one. */
export type Group = "questions" | "approve" | "review" | "inbox" | "clash" | "secret";
export interface Item {
  key: string;
  group: Group;
  /** a record of the central memory */ id?: string;
  /** a question or a proposal in a table of this project, by its code */ project?: string;
  code?: string;
  /** two records that contradict each other, or a file that holds a key */ note?: Note;
}
/** What the memory says about itself: it is asked once for every version of it. */
export const notes = computed<Note[]>(() => (central.value?.whole ? notesOn(memory.value, settings()) : []));

const WEIGHT: Record<string, number> = { high: 3, normal: 2, low: 1 },
  GROUP: Partial<Record<Note["what"], Group>> = {
    approve: "approve",
    allow: "approve",
    unproven: "approve",
    review: "review",
    sort: "inbox",
    clash: "clash",
    secret: "secret",
  };
const weigh = (r: Rec) => WEIGHT[str(r.data.priority)] ?? 2;
export const itemOf = (r: Rec, group: Group): Item => ({ key: `rec:${r.id}`, group, id: r.id });
/** Questions: the weightiest first, and with the same weight in the order of the projects. */
const questions = computed<Item[]>(() => {
  const list: { x: Item; w: number }[] = waitingAll.value.flatMap((p) =>
    p.list.map((q) => ({ x: { key: `${p.id}:${q.id}`, group: "questions" as const, project: p.id, code: q.id }, w: q.weight })),
  );
  for (const r of all(memory.value, "question")) if (r.status === "open") list.push({ x: itemOf(r, "questions"), w: weigh(r) });
  return list.sort((a, b) => b.w - a.w).map((y) => y.x);
});
export const waitsNow = computed<ReadonlyMap<Group, Item[]>>(() => {
  const out = new Map<Group, Item[]>(),
    add = (x: Item) => out.set(x.group, [...(out.get(x.group) ?? []), x]);
  for (const x of questions.value) add(x);
  // the reader's own words that could not be saved come before two rules that say different things
  for (const x of held.value) add({ key: `held:${x.id}:${x.at}`, group: "clash" });
  const seen = new Set<string>();
  for (const n of notes.value) {
    const group = n.need === "you" && GROUP[n.what];
    if (!group) continue;
    const [id = ""] = n.ids,
      key = group === "clash" ? `clash:${n.ids.join("+")}` : group === "secret" ? `secret:${n.path}` : `rec:${id}`;
    if (seen.has(group + key)) continue;
    seen.add(group + key);
    add({ key, group, ...(id ? { id } : {}), ...(group === "clash" || group === "secret" ? { note: n } : {}) });
  }
  return out;
});
/** Every project has been looked into. Until then a number would grow in front of the reader's eyes. */
export const allSeen = computed(() => projects.value.every((p) => files.value[p.id]?.d || files.value[p.id]?.status === "error"));
export const waitsCount = computed(() => [...waitsNow.value.values()].reduce((n, l) => n + l.length, 0));

const inside = (x: Item, project: string) =>
  x.project ? x.project === project : !!x.id && slugFor(memory.value.records.get(x.id)?.project ?? "") === project;
/** What waits in one project. */
export const waitsIn = (project: string, group: Group): Item[] => (waitsNow.value.get(group) ?? []).filter((x) => inside(x, project));
/** What was proposed in one project: first the records that wait for a word, then the lines of its older tables, which do not. */
export const offersIn = (project: string): Item[] => [
  ...waitsIn(project, "approve"),
  ...(waitingAll.value.find((w) => w.id === project)?.offers ?? []).map((c): Item => ({
    key: `${project}:${c.id}`,
    group: "approve",
    project,
    code: c.id,
  })),
];

/** What was put off comes after everything else for the rest of the day. */
export const putOff = (x: Item) => {
  later.value = { ...later.value, [x.key]: isoDay(new Date()) };
};
export function inTurn(list: readonly Item[]): Item[] {
  const today = isoDay(new Date()),
    off = (x: Item) => later.peek()[x.key] === today;
  return [...list.filter((x) => !off(x)), ...list.filter(off)];
}
