import { endOf, type AgentState } from "../core/agents";
import { above, all, folderOf, str, type Memory, type Rec } from "../core/memory";
import { titleOf } from "../core/schema";
import type { Beyond, Region, Thing, Worker } from "../space/graph";
import { N, count, day } from "../words";
import { inArea, topsOf, waitsForYou } from "./tell";

/** What the brain and the network show. Every point is a record, and every thread between an assistant and a project is work that was written down. */
export interface Pages {
  record(id: string): string;
  area(id: string): string;
}
/** as many as the brain has room for, and as many as fit around one assistant */
const ROOM = 1200,
  DEEDS = 140;
/** what is only looked up is drawn fainter than what says how to work */
const LOOKED_UP = new Set(["resource"]),
  OVER = new Set(["archived", "rejected", "old", "previous", "dropped"]);

/** The area that has a region of its own: the one that stands under no other. */
export const topOf = (m: Memory, domain: string): string => above(m, domain).at(-1) ?? domain;
/** The region a record lies in. One that belongs to several areas lies in the first. */
export const regionOf = (m: Memory, r: Rec): string => (r.domains[0] ? topOf(m, r.domains[0]) : "");
const kind = (m: Memory, r: Rec) => {
  const s = m.schemas.get(r.type);
  return s ? titleOf(s) : r.type;
};

export function beyondOf(
  m: Memory,
  network: readonly AgentState[],
  at: Pages,
  o: { now: Date; days: number; fresh: ReadonlySet<string> },
): Beyond {
  const thing = (r: Rec, say: string, main: boolean): Thing => ({
    id: r.id,
    title: r.title,
    href: at.record(r.id),
    say,
    length: r.body.length,
    main,
    fresh: o.fresh.has(r.path),
    waits: waitsForYou(r),
  });
  const tops = topsOf(m),
    had = new Set<string>(),
    lists = tops.map((d) =>
      inArea(m, d.id).filter((r) => {
        // it is drawn once, in the first of its areas that has a region
        const home = r.domains.map((x) => topOf(m, x)).find((x) => tops.some((t) => t.id === x));
        return home === d.id && !had.has(r.id) && had.add(r.id);
      }),
    ),
    many = lists.reduce((a, l) => a + l.length, 0),
    regions: Region[] = tops.map((d, i) => {
      const main = (r: Rec) => !LOOKED_UP.has(r.type) && !OVER.has(r.status),
        list = [...lists[i]!].sort((a, b) => Number(main(b)) - Number(main(a)));
      return {
        id: d.id,
        name: d.title,
        href: at.area(d.id),
        say: list.length ? count(list.length, N.record) : "لم يُكتب فيه شيء بعد",
        list: list
          .slice(0, many > ROOM ? Math.ceil((ROOM * list.length) / many) : undefined)
          .map((r) => thing(r, `${kind(m, r)} في ${d.title}`, main(r))),
      };
    }),
    shown = new Set(regions.flatMap((r) => r.list.map((t) => t.id)));
  const slug = (id: string) =>
    folderOf(m.records.get(id)?.path ?? "")
      .split("/")
      .at(-1) ?? "";
  const workers: Worker[] = [...network]
    .filter((a) => a.rec.status !== "retired")
    .sort((a, b) => b.lastContact.localeCompare(a.lastContact) || a.rec.title.localeCompare(b.rec.title))
    .map((a) => {
      const deeds = [...new Set([...a.sessions, ...a.doing, ...a.done, ...a.gave, ...a.took, ...a.reviews, ...a.issues])],
        when = (r: Rec) => (r.type === "session" ? endOf(r) : str(r.data.done_at) || r.updated || r.created).slice(0, 10),
        on = new Map<string, { much: number; last: string }>();
      for (const r of deeds) {
        if (!r.project || r.type === "review" || r.type === "issue") continue;
        const x = on.get(r.project) ?? { much: 0, last: "" };
        on.set(r.project, { much: x.much + 1, last: [x.last, when(r)].sort().at(-1)! });
      }
      return {
        id: a.rec.id,
        name: a.rec.title,
        href: at.record(a.rec.id),
        say: a.contact === "registered" ? "مسجل، ولم يثبت اتصاله" : a.contact === "active" ? "نشط مؤخرًا" : "اتصل من قبل",
        faint: a.contact === "registered",
        list: deeds
          .sort((x, y) => when(y).localeCompare(when(x)))
          .slice(0, DEEDS)
          .map((r) => thing(r, [kind(m, r), when(r) && day(when(r))].filter(Boolean).join("، "), r.type === "session")),
        projects: [...on].map(([id, x]) => ({
          id: slug(id),
          much: x.much,
          late: !!x.last && o.now.getTime() - Date.parse(x.last) <= o.days * 86_400_000,
        })),
        gave: [...new Set(a.gave.map((h) => str(h.data.accepted_by) || str(h.data.to)).filter(Boolean))],
      };
    });
  const ties: [string, string][] = [];
  for (const id of shown) for (const t of m.out.get(id) ?? []) if (t.as !== "by" && shown.has(t.to)) ties.push([id, t.to]);
  const also: [string, string][] = [];
  for (const p of all(m, "project")) also.push([p.id, slug(p.id)]);
  for (const r of m.records.values()) {
    const [, home, rest] = /^projects\/([^/]+)\/(.+)$/.exec(r.path) ?? [];
    if (home && rest && r.type !== "project") also.push([r.id, `${home}:${rest}`]);
  }
  return { regions, workers, ties, also };
}
