import { waiting, type Dossier } from "../memory/dossier";
import type { Decision, Place, Question } from "../memory/records";
import { isoDay } from "../words";
import { answers, later, outbox, waitingAll, type Answering } from "./store";

/** Questions and proposals are answered in the same way: take what stands there, or say something else. */
export interface Ask {
  id: string;
  text: string;
  /** what the work rests on until there is an answer */ now?: string;
  why?: string;
  where?: string;
  date?: string;
  kind: "question" | "proposal";
  place: Place;
}
export const askOf = (q: Question): Ask => ({
  id: q.id,
  text: q.text,
  kind: "question",
  place: q.place,
  ...(q.interim ? { now: q.interim } : {}),
  ...(q.why ? { why: q.why } : {}),
  ...(q.where ? { where: q.where } : {}),
  ...(q.date ? { date: q.date } : {}),
});
export const proposalOf = (c: Decision): Ask => ({
  id: c.id,
  text: c.text,
  kind: "proposal",
  place: c.place,
  ...(c.why ? { why: c.why } : {}),
  ...(c.date ? { date: c.date } : {}),
});
export const findAsk = (d: Dossier, id: string): Ask | undefined => {
  const q = d.questions.find((x) => x.id === id),
    c = q ? undefined : d.decisions.find((x) => x.id === id);
  return q ? askOf(q) : c ? proposalOf(c) : undefined;
};

export function setAnswer(project: string, id: string, a: Answering | null) {
  const { [id]: _, ...rest } = answers.value[project] ?? {};
  const mine = a ? { ...rest, [id]: a } : rest,
    { [project]: __, ...others } = answers.value;
  answers.value = Object.keys(mine).length ? { ...others, [project]: mine } : others;
}

/** What the reader said about it, wherever it stands on its way: chosen, kept until there is a connection, or in the project already. */
export type Said = Answering & { at: "here" | "kept" | "saved" };
export function saidOf(project: string, d: Dossier, id: string): Said | undefined {
  const mine = answers.value[project]?.[id];
  if (mine) return { ...mine, at: "here" };
  const kept = outbox.value
    .filter((w) => w.project === project)
    .flatMap((w) => w.draft.answers)
    .find((a) => a.id === id);
  if (kept) return { text: kept.text, ...(kept.accept ? { accept: true } : {}), at: "kept" };
  const note = d.answered.get(id),
    a = note && note.stage !== "declined" ? note.answers.find((x) => x.id === id) : undefined;
  return a && { text: a.text, ...(a.accept ? { accept: true } : {}), at: "saved" };
}
export const inWords = (a: Answering): string => [a.accept ? "موافق على القرار المؤقت" : "", a.text].filter(Boolean).join("، ");

const put = (project: string, id: string) => `${project}:${id}`,
  today = () => isoDay(new Date());
/** A question that was put off comes after all others for the rest of the day. */
export const putOff = (project: string, id: string) => {
  later.value = { ...later.value, [put(project, id)]: today() };
};
/** What waits in one project, the weightiest first, as it stands when the reader begins. */
export function rowOf(project: string, offers: boolean): string[] {
  const x = waitingAll.peek().find((w) => w.id === project),
    ids = (offers ? x?.offers : x?.list)?.map((q) => q.id) ?? [],
    off = (id: string) => later.peek()[put(project, id)] === today();
  return [...ids.filter((id) => !off(id)), ...ids.filter(off)];
}
/** All questions of a project, by what they need from the reader. */
export function sorted(project: string, d: Dossier) {
  const open = new Set(waiting(d).map((q) => q.id)),
    said = (q: Question) => q.state === "open" && !!saidOf(project, d, q.id);
  return {
    wait: d.questions.filter((q) => open.has(q.id) && !said(q)),
    said: d.questions.filter(said),
    shut: d.questions.filter((q) => q.state !== "open" && q.state !== "unclear").reverse(),
    unclear: d.questions.filter((q) => q.state === "unclear"),
  };
}
