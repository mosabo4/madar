import { batch, computed, signal } from "@preact/signals";

/**
 * The address after #. One page at a time, in few steps: a door, one thing behind it, what is in that thing.
 * Every page keeps the way that led to it, so there is a single way back and it always says where it goes.
 */
export const PARTS = {
  "": "",
  write: "اكتب لـ Claude",
  questions: "الأسئلة",
  notes: "ملاحظاتك",
  refs: "المراجع البصرية",
  news: "ما الجديد",
  files: "الملفات",
  decisions: "القرارات",
  work: "الأعمال",
  file: "الملف",
  change: "التعديل",
  design: "التصميم",
  all: "كل الأقسام",
  about: "عن المشروع",
} as const;
export type Part = keyof typeof PARTS;
export type Query = Record<string, string>;
export type Route =
  | { page: "home" }
  | {
      page: "project";
      id: string;
      part: Part;
      /** the path of the file, the number of the change, or what is done with the part */ rest: string;
      q: Query;
    }
  | { page: "search"; q: Query }
  /** the two lists that stand beside the projects: what is known, and who works here */
  | { page: "galaxy" | "brain" | "network" }
  | { page: "area"; id: string }
  | { page: "record"; id: string; /** what is done with it */ part: string }
  | { page: "list"; type: string; q: Query }
  | { page: "form"; type: string; q: Query }
  | { page: "waiting"; part: string }
  | { page: "inbox"; part: string; q: Query }
  /** ideas that are kept for later, and the way of the projects through time */
  | { page: "ideas"; part: string; q: Query }
  | { page: "timeline"; id: string }
  /** what the owner said and nobody has acted on yet */
  | { page: "todo" }
  /** what an assistant is told that the memory does not know yet */
  | { page: "join" }
  | { page: "context"; q: Query }
  | { page: "time"; part: string; q: Query }
  | { page: "review"; part: string }
  /** a file of the central memory that belongs to no project */
  | { page: "plain"; path: string }
  | { page: "settings"; part: string; /** the project the settings are for */ id: string; q: Query }
  | { page: "new"; part: string }
  | { page: "share"; /** what another app handed over in the address */ q: Query }
  | { page: "lost" };

const enc = encodeURIComponent,
  dec = (s: string) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  },
  asked = (search: string): Query =>
    Object.fromEntries(
      search
        .split("&")
        .filter(Boolean)
        .map((kv) => {
          const i = kv.indexOf("=");
          return [dec(i < 0 ? kv : kv.slice(0, i)), dec(i < 0 ? "" : kv.slice(i + 1))];
        }),
    ),
  ask = (q: Query) => {
    const s = Object.entries(q)
      .filter(([, v]) => v)
      .map(([k, v]) => `${enc(k)}=${enc(v)}`)
      .join("&");
    return s ? `?${s}` : "";
  };

export function read(hash: string): Route {
  const [at = "", search = ""] = hash.replace(/^#\/?/, "").split(/\?(.*)/s),
    [page = "", id = "", part = "", ...rest] = at.split("/").filter(Boolean).map(dec),
    q = asked(search);
  if (!page) return { page: "home" };
  if (page === "p" && id) return part in PARTS ? { page: "project", id, part: part as Part, rest: rest.join("/"), q } : { page: "lost" };
  if (page === "search" || page === "share" || page === "context") return { page, q };
  if (page === "galaxy" || page === "brain" || page === "network") return { page };
  if (page === "f" && id) return { page: "plain", path: [id, part, ...rest].filter(Boolean).join("/") };
  if (page === "d" && id) return { page: "area", id };
  if (page === "r" && id) return { page: "record", id, part };
  if (page === "l" && id) return { page: "list", type: id, q };
  if (page === "form") return { page, type: id, q };
  if (page === "waiting" || page === "review") return { page, part: id };
  if (page === "timeline") return { page, id };
  if (page === "todo" || page === "join") return { page };
  if (page === "inbox" || page === "ideas" || page === "time") return { page, part: id, q };
  if (page === "settings") return { page, part: id, id: part, q };
  if (page === "new") return { page, part: id };
  return { page: "lost" };
}
export const toProject = (id: string, part: Part = "", q: Query = {}, rest = ""): string =>
  `#/p/${enc(id)}${part ? `/${part}` : ""}${rest ? `/${rest.split("/").map(enc).join("/")}` : ""}${ask(q)}`;
export const toFile = (id: string, path: string, line?: number): string => toProject(id, "file", line ? { line: String(line) } : {}, path);
export const toChange = (id: string, sha: string): string => toProject(id, "change", {}, sha);
export const toSettings = (id: string): string => `#/settings/project/${enc(id)}`;
export const toRecord = (id: string, part = ""): string => `#/r/${enc(id)}${part ? `/${part}` : ""}`;
export const toPlain = (path: string): string => `#/f/${path.split("/").map(enc).join("/")}`;
export const toArea = (id: string): string => `#/d/${enc(id)}`;
export const toList = (type: string, q: Query = {}): string => `#/l/${enc(type)}${ask(q)}`;
export const toForm = (type = "", q: Query = {}): string => `#/form${type ? `/${enc(type)}` : ""}${ask(q)}`;
export const toContext = (q: Query = {}): string => `#/context${ask(q)}`;
export const toWaiting = (group = ""): string => `#/waiting${group ? `/${group}` : ""}`;
export const toTime = (part = "", q: Query = {}): string => `#/time${part ? `/${enc(part)}` : ""}${ask(q)}`;
export const toIdeas = (part = "", q: Query = {}): string => `#/ideas${part ? `/${part}` : ""}${ask(q)}`;
export const toTimeline = (id = ""): string => `#/timeline${id ? `/${enc(id)}` : ""}`;
export const toSearch = (q = "", id = ""): string => `#/search${ask({ in: id, q })}`;

/** The page above, for an address that was opened by itself. */
function above(r: Route): string {
  if (r.page === "project") {
    if (!r.part) return first();
    if (r.part === "file" || r.part === "work" || (r.part === "files" && r.q.dir)) return toProject(r.id, "files");
    if (r.part === "decisions" && !inOne.peek()) return toProject(r.id, "files");
    if (r.part === "change") return toProject(r.id, "news");
    if (r.rest || r.q.id) return toProject(r.id, r.part);
    return toProject(r.id);
  }
  if (r.page === "settings") return r.id ? "#/settings/projects" : r.part ? "#/settings" : "#/";
  if (r.page === "new") return inOne.peek() ? "#/galaxy" : r.part ? "#/new" : "#/settings/projects";
  if ((r.page === "search" || r.page === "context") && (r.q.in || r.q.p)) return toProject((r.q.in || r.q.p)!);
  if (r.page === "area") return "#/brain";
  if (r.page === "timeline") return r.id ? toTimeline() : "#/galaxy";
  if (r.page === "todo" || r.page === "join") return "#/network";
  if (r.page === "ideas" && r.q.p) return toProject(r.q.p);
  if (r.page === "record") return r.part ? toRecord(r.id) : home(r.id);
  if (r.page === "list" || r.page === "form") return r.q.p ? toProject(r.q.p) : r.q.d ? toArea(r.q.d) : "#/";
  if ((r.page === "waiting" || r.page === "inbox" || r.page === "ideas" || r.page === "time" || r.page === "review") && r.part)
    return r.page === "time" ? toTime() : `#/${r.page}`;
  return "#/";
}
/** the projects are the first page of the site, or stand behind one of its doors */ export const inOne = signal(false);
const first = () => (inOne.peek() ? "#/galaxy" : "#/");
/** Where a record stands. The memory knows it, and it tells this file when it opens. */
let home: (id: string) => string = () => "#/";
export const homesOf = (f: (id: string) => string) => {
  home = f;
};

interface Kept {
  trail?: string[];
}
/** What a page leaves behind for the moment the reader comes back to it. */
interface Stop {
  top: number;
  /** where the reader went from here */ to: string;
  bag: Map<string, unknown>;
}
const DEEP = 60,
  alive = typeof location !== "undefined",
  /** inside a published preview only plain addresses are allowed, so there the address lives in memory alone */ quiet = signal(false),
  now = () => location.hash || "#/",
  here = signal(alive ? now() : "#/"),
  trail = signal<string[]>(alive ? ((history.state as Kept | null)?.trail ?? []) : []),
  /** by how many steps lead to the page */ stops = new Map<number, Stop>(),
  stopAt = (n: number): Stop => {
    let x = stops.get(n);
    if (!x) stops.set(n, (x = { top: 0, to: "", bag: new Map() }));
    return x;
  };
/** The page that is open now: how far down it was, which of its links was taken, and what was typed or unfolded in it. New pages know nothing yet. */
export const stop = (): Stop => stopAt(trail.peek().length);
/** how many pages were opened. A page that is asked for something else is still the same page */ export const step = signal(0);
export const route = computed(() => read(here.value));
export const address = computed(() => here.value);
/** where the way back leads; nothing leads back from the first page */
export const behind = computed(() => (route.value.page === "home" ? "" : (trail.value.at(-1) ?? above(route.value))));

function show(to: string, way: string[], fresh: boolean) {
  const left = stop();
  left.top = scrollY;
  left.to = to;
  if (fresh) for (const n of [...stops.keys()]) if (n >= way.length) stops.delete(n);
  batch(() => {
    trail.value = way;
    here.value = to;
    step.value++;
  });
}
export function beQuiet() {
  quiet.value = true;
  here.value = "#/";
  trail.value = [];
}
/** Goes to a page. One that was already on the way is gone back to, so the way never runs in circles. */
export function go(to: string, how: "push" | "replace" = "push") {
  const h = to.startsWith("#") ? to : `#${to}`,
    way = trail.value;
  if (h === here.value) return;
  const at = how === "push" ? way.lastIndexOf(h) : -1;
  if (at >= 0) {
    unwind(way.length - at);
    return;
  }
  const next = how === "push" ? [...way.slice(-DEEP), here.value] : way;
  if (!quiet.value) history[how === "push" ? "pushState" : "replaceState"]({ trail: next } satisfies Kept, "", h);
  show(h, next, true);
}
function unwind(n: number) {
  const way = trail.value;
  if (quiet.value) show(way.at(-n) ?? "#/", way.slice(0, -n), false);
  else history.go(-n);
}
export function back() {
  if (trail.value.length) unwind(1);
  else if (behind.value) go(behind.value, "replace");
}
/** Changes what the page is asked for. It stays where it is, and the way back stays the same. */
export function setQuery(v: Query) {
  const r = route.value,
    to =
      r.page === "project"
        ? toProject(r.id, r.part, { ...r.q, ...v }, r.rest)
        : r.page === "search" || r.page === "context"
          ? `#/${r.page}${ask({ ...r.q, ...v })}`
          : r.page === "list"
            ? toList(r.type, { ...r.q, ...v })
            : r.page === "form"
              ? toForm(r.type, { ...r.q, ...v })
              : r.page === "time" || r.page === "inbox"
                ? `#/${r.page}${r.part ? `/${enc(r.part)}` : ""}${ask({ ...r.q, ...v })}`
                : "";
  if (!to || to === here.value) return;
  if (!quiet.value) history.replaceState({ trail: trail.value } satisfies Kept, "", to);
  here.value = to;
}
if (alive) {
  history.scrollRestoration = "manual";
  if (!(history.state as Kept | null)?.trail) history.replaceState({ trail: [] } satisfies Kept, "");
  const moved = () => {
    const had = (history.state as Kept | null)?.trail,
      same = now() === here.value,
      way = had ?? (same ? trail.value : [...trail.value.slice(-DEEP), here.value]);
    if (quiet.value || (same && had)) return;
    // an address typed by hand is a step like any other
    if (!had) history.replaceState({ trail: way } satisfies Kept, "");
    if (!same) show(now(), way, !had);
  };
  addEventListener("popstate", moved);
  addEventListener("hashchange", moved);
}
