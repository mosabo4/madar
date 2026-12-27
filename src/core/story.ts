import { dayOf, folderOf, inProject, str, type Memory, type Rec } from "./memory";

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

/** How many changes the code of a project had on each day, counted by the tool from the history of its repository. */
export const ACTIVITY = "activity.json";
export type Counted = Record<string, Record<string, number>>;
export function readActivity(text: string | undefined): Counted {
  try {
    const { repos } = JSON.parse(text ?? "") as { repos?: Counted };
    return Object.fromEntries(
      Object.entries(repos ?? {}).map(([k, days]) => [
        k,
        Object.fromEntries(Object.entries(days ?? {}).filter(([d, n]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isInteger(n) && n > 0)),
      ]),
    );
  } catch {
    return {};
  }
}
/** A new count joins the old one. A copy may hold only the end of a history, so the larger number of a day stays. */
export function writeActivity(had: Counted, repo: string, days: Record<string, number>): string {
  const all: Record<string, number> = { ...had[repo] };
  for (const [d, n] of Object.entries(days)) all[d] = Math.max(all[d] ?? 0, n);
  const repos = Object.fromEntries(
    Object.entries({ ...had, [repo]: all })
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => [k, Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))]),
  );
  return `${JSON.stringify({ repos }, null, 2)}\n`;
}
/** The changes to the code by day, of all repositories of a project. */
export function editsOf(m: Memory, r: Rec): Map<string, number> {
  const at = `${folderOf(r.path)}/${ACTIVITY}`,
    out = new Map<string, number>();
  for (const days of Object.values(readActivity(m.docs.find((f) => f.path === at)?.text)))
    for (const [d, n] of Object.entries(days)) out.set(d, (out.get(d) ?? 0) + n);
  return out;
}
/** What was written down on each day: records and changes to the code, one for one. It counts traces of work and never hours. */
export function loadOf(moments: readonly Moment[], edits: ReadonlyMap<string, number>): Map<string, number> {
  const out = new Map(edits);
  for (const x of moments) out.set(x.day, (out.get(x.day) ?? 0) + 1);
  return out;
}
const DAY_MS = 86_400_000,
  nth = (d: string) => Math.round(Date.parse(`${d}T00:00:00Z`) / DAY_MS),
  named = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);
/**
 * The stretch in which most was done: the days around the busiest ones, as long as a day with its neighbours holds half of the most.
 * Undefined where there is too little to tell, or where the work was even: then no stretch stands out, and none is made up.
 */
export function rushOf(load: ReadonlyMap<string, number>, from: string, to: string): { from: string; to: string } | undefined {
  const days = [...load].filter(([d]) => d >= from && d <= to),
    total = days.reduce((a, [, n]) => a + n, 0);
  if (days.length < 4 || total < 8) return undefined;
  const a = nth(from),
    b = nth(to),
    of = (i: number) => load.get(named(i)) ?? 0,
    near = (i: number) => (of(i - 1) + of(i) + of(i + 1)) / 3;
  let top = a;
  for (let i = a; i <= b; i++) if (near(i) > near(top)) top = i;
  const half = near(top) / 2;
  let x = top,
    y = top;
  while (x > a && near(x - 1) >= half) x--;
  while (y < b && near(y + 1) >= half) y++;
  while (x < y && !of(x)) x++;
  while (y > x && !of(y)) y--;
  let inside = 0;
  for (let i = x; i <= y; i++) inside += of(i);
  const long = y - x + 1,
    all = b - a + 1;
  return long < all && inside / long >= 1.5 * (total / all) ? { from: named(x), to: named(y) } : undefined;
}
