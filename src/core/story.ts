import { dayOf, inProject, str, type Memory, type Rec } from "./memory";

/** The way of a project through time. Every point of it was written down on that day; nothing between two points is guessed. */
export interface Moment {
  /** a day */ day: string;
  rec: Rec;
}
const DAY = /^\d{4}-\d{2}-\d{2}/,
  dayIn = (v: unknown) => DAY.exec(str(v))?.[0] ?? "";
/** Work that was done, what was decided, and what was finished, oldest first. */
export function momentsOf(m: Memory, project: string): Moment[] {
  return inProject(m, project)
    .flatMap((rec) => {
      const d = rec.data,
        day =
          rec.type === "session"
            ? dayIn(d.started) || dayIn(rec.created)
            : rec.type === "decision" && ["approved", "applied"].includes(rec.status)
              ? dayIn(d.decided)
              : rec.type === "task" && rec.status === "done"
                ? dayIn(d.done_at)
                : "";
      return day ? [{ day, rec }] : [];
    })
    .sort((a, b) => a.day.localeCompare(b.day) || a.rec.title.localeCompare(b.rec.title, "ar"));
}
export interface Span {
  from: string;
  /** "" while the project goes on */ to: string;
  /** false: nobody wrote the day down, and this is the oldest or the last thing that is known */ sureFrom: boolean;
  sureTo: boolean;
}
/** When a project began and when it ended. Undefined for one that has not begun, or of which no day is known. */
export function spanOf(m: Memory, r: Rec, moments: readonly Moment[] = momentsOf(m, r.id)): Span | undefined {
  const began = dayIn(r.data.started),
    over = r.status === "done",
    ended = over ? dayIn(r.data.ended) : "",
    known = [dayIn(r.data.trace), moments[0]?.day ?? "", dayIn(r.created) || dayIn(dayOf(r))].filter(Boolean).sort()[0] ?? "",
    from = began || (r.status === "idea" ? "" : known);
  if (!from) return undefined;
  const to = over ? ended || moments.at(-1)?.day || dayIn(r.data.updated) || from : "";
  return { from, to: to && to < from ? from : to, sureFrom: !!began, sureTo: !!ended };
}
