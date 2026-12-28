import { computed, effect, signal } from "@preact/signals";
import { str } from "../core/memory";
import { waiting, type Dossier } from "../memory/dossier";
import { beyondOf, regionOf, topOf } from "../memory/scene";
import { EMPTY, skyOf, warm, type Beyond, type Known, type Sky, type View } from "../space/graph";
import type { Room, Stage } from "../space/stage";
import { COLORS } from "../space/tints";
import { central, config, fresh, memory } from "./central";
import { slugFor } from "./links";
import { network } from "./network";
import { inOne, route, toArea, toRecord, type Route } from "./route";
import { files, phase, readyOnes } from "./store";

/** What the scene shows. The pages speak to it through these few words and never touch the drawing itself. */

/** which of the doors on the first page is pointed at, so that the scene can show what is behind it */
export const door = signal<"" | "brain" | "network">("");
/** One of the three pictures, and what stands in its middle: a project in the galaxy, an area in the brain, an assistant in the network. */
export interface Scene {
  view: View;
  focus: string | null;
}
const WORK = new Set(["agent", "session", "handoff", "task", "issue", "review"]),
  PLANS = new Set(["project", "decision", "question", "idea"]);
/** The picture behind a page. A page that belongs to none keeps what is there: a picture that changes without a reason only disturbs. */
export function sceneOf(r: Route, was: Scene): Scene {
  const at = (view: View, focus: string | null = null): Scene => ({ view, focus });
  // without a central memory the galaxy is every project, and the brain is the memory of one
  if (!inOne.value) return r.page === "project" ? at("brain", r.id) : r.page === "search" && r.q.in ? at("brain", r.q.in) : at("galaxy");
  const m = memory.value,
    area = (id: string) => at("brain", topOf(m, id));
  if (r.page === "home") return at(door.value || "galaxy");
  if (r.page === "galaxy" || r.page === "brain" || r.page === "network") return at(r.page);
  if (r.page === "join") return at("network");
  if (r.page === "project") return at("galaxy", r.id);
  if (r.page === "area") return area(r.id);
  if (r.page === "record") {
    const x = m.records.get(r.id);
    if (!x) return was;
    if (x.type === "agent") return at("network", x.id);
    const agent = x.agent || str(x.data.claimed_by) || str(x.data.from),
      home = regionOf(m, x),
      all = [
        ...(x.project && slugFor(x.project) ? [at("galaxy", slugFor(x.project))] : []),
        ...(home ? [at("brain", home)] : []),
        ...(agent && m.records.has(agent) && WORK.has(x.type) ? [at("network", agent)] : []),
      ];
    return all.find((s) => s.view === was.view) ?? all[0] ?? was;
  }
  if (r.page === "search" && r.q.in) return at("galaxy", r.q.in);
  if (r.page === "list" || r.page === "form" || r.page === "context" || r.page === "search") {
    if (r.q.p) return at("galaxy", r.q.p);
    if (r.q.d) return area(r.q.d.split(",")[0]!);
    const who = r.q.a ?? r.q.agent;
    if (who) return at("network", who);
    if (r.page === "list" || (r.page === "form" && r.type))
      return at(WORK.has(r.type) ? "network" : PLANS.has(r.type) ? "galaxy" : "brain");
  }
  return was;
}
export const scene = signal<Scene>({ view: "galaxy", focus: null });
effect(() => {
  const was = scene.peek(),
    is = sceneOf(route.value, was);
  if (is.view !== was.view || is.focus !== was.focus) scene.value = is;
});
export const focus = computed(() => scene.value.focus);
export const view = computed(() => scene.value.view);
/** the star of what is open */
export const reading = computed(() => {
  const r = route.value;
  if (r.page === "project" && r.part === "file") return `${r.id}:${r.rest}`;
  if (r.page === "area") return `area:${topOf(memory.value, r.id)}`;
  if (r.page === "record") return memory.value.records.get(r.id)?.type === "agent" ? `agent:${r.id}` : `rec:${r.id}`;
  return "";
});
export const stage: { now: Stage | undefined } = { now: undefined };
/** the part of the window where the scene can be seen; null while the page needs all of it */ export const room = signal<Room | null>(
  null,
);
/** this browser cannot draw the scene; every list still works */ export const flat = signal(false);
/** the star that is pointed at, and whether a hand on the scene or a list on the page points at it */
export const pointed = signal<{ key: string; by: "hand" | "list"; held?: boolean } | null>(null);
export const pointAt = (key: string | null) => {
  if (key) pointed.value = { key, by: "list" };
  else if (pointed.peek()?.by === "list") pointed.value = null;
};
/** stars that light up together: what a search found, or what a word on the page stands for */
export const lit = signal<ReadonlySet<string> | null>(null);
/** one column: no room for the scene beside a text */ const ONE = matchMedia("(max-width: 999px)");
export const single = signal(ONE.matches);
ONE.addEventListener("change", () => {
  single.value = ONE.matches;
});

/** pictures of the page stand where the scene would be */ export const covered = signal(false);
/** a list at the door, before a memory is open, is a page of words like any other */ export const wordy = signal(false);
/** How bright the scene is behind a page: the picture itself on the two first steps, company beside a text, gone where pictures or a phone need the room. */
export const light = computed(() => {
  const r = route.value,
    front = ["home", "galaxy", "brain", "network"].includes(r.page) || (r.page === "project" && !r.part);
  if (phase.value === "in" ? front : !wordy.value) return 1;
  return single.value || covered.value ? 0 : 0.5;
});
export const sky = signal<Sky>(EMPTY);
/** what is shown before a memory is open: made-up stars, no names */ export const guest = signal<Known[]>([]);
const days = new WeakMap<Dossier, ReadonlyMap<string, number>>();
const asksOf = (d: Dossier) => {
  let m = days.get(d);
  if (!m) {
    const x = new Map<string, number>();
    for (const q of waiting(d)) x.set(q.place.path, (x.get(q.place.path) ?? 0) + 1);
    days.set(d, (m = x));
  }
  return m;
};
/** says which files a project has and in which version; the same files give the same picture */
const marked = new WeakMap<Dossier, string>();
const filesOf = (d: Dossier) => {
  let s = marked.get(d);
  if (s === undefined) marked.set(d, (s = d.entries.map((e) => e.sha.slice(-7)).join("")));
  return s;
};
/** what a central memory holds besides its projects */
const beyond = computed<Beyond | undefined>(() => {
  const c = central.value;
  if (!c) return undefined;
  return beyondOf(
    memory.value,
    network.value,
    { record: toRecord, area: toArea },
    {
      now: c.past ? new Date(`${c.past}T23:59:59Z`) : new Date(),
      days: config.value.active_days,
      fresh: fresh.value,
    },
  );
});
/** Draws the sky anew when a memory changed. Reading what files say of each other happens in small steps, so nothing freezes. */
export function watchSky(): () => void {
  let turn = 0,
    last = "",
    drawn = new Map<string, Dossier>(),
    timer: ReturnType<typeof setTimeout> | undefined;
  const off = effect(() => {
    const known: Known[] = !readyOnes.value.length
      ? guest.value
      : readyOnes.value.map(({ id, p, d: is }) => {
          // a project that is read again stays as it was until all of it is there
          const was = drawn.get(id),
            d = was?.whole && !is.whole ? was : is;
          return {
            id,
            name: p.name,
            color: p.color ?? COLORS[0]!,
            d,
            fresh: files.value[id]?.fresh?.paths ?? new Set<string>(),
            asks: asksOf(d),
          };
        });
    drawn = new Map(known.map((k) => [k.id, k.d]));
    const more = beyond.value,
      sign = [
        ...known.map((k) => [k.id, k.name, k.color, filesOf(k.d), k.d.docs.size, k.fresh.size, k.d.notes.length, k.asks.size].join()),
        more ? JSON.stringify(more) : "",
      ].join("|");
    if (sign === last) return;
    last = sign;
    const mine = ++turn;
    clearTimeout(timer);
    timer = setTimeout(
      () => {
        void (async () => {
          for (const k of known) {
            await warm(k.d);
            if (mine !== turn) return;
          }
          sky.value = skyOf(known, more);
        })();
      },
      sky.peek().stars.length ? 120 : 10,
    );
  });
  return () => {
    turn++;
    clearTimeout(timer);
    off();
  };
}
