import { computed, effect, signal } from "@preact/signals";
import { ApiError, type Me, type Repo, type Source, type Trouble } from "../github/types";
import { GitHub } from "../github/live";
import { sweep, wipe } from "../github/cache";
import { proposals, readmeOf, waiting, type Dossier } from "../memory/dossier";
import { freshOf, type Fresh } from "../memory/fresh";
import { loadDossier, type Project } from "../memory/load";
import { loadRooted, projectsOf } from "../memory/rooted";
import { withDocs, type Place } from "../memory/central";
import { callAll, readable } from "../memory/naming";
import type { Pick } from "../memory/board";
import type { Draft } from "../memory/notes";
import { COLORS, type Color } from "../space/tints";
import { toDate } from "../words";
import { asking, because, lastRead, me, phase, sample, source, space, stopped } from "./base";
import { central, centered, closeMemory, findMemory, fresh as recent, now as memoryNow, openMemory, past, place } from "./central";
import { changes, same, type Change } from "./changes";
import { dropParcel } from "./parcel";
import { dropKey, kept, keepKey, lockKey, openKey, unlockKey } from "./key";
import { forgetAll, keep, onElsewhere, recall } from "./local";

/** Everything the pages share. Pages read signals; only the functions here change them. */
export { asking, lastRead, me, phase, sample, source, space, stopped } from "./base";
export type { Phase, Stopped } from "./base";
export interface Loaded {
  status: "wait" | "loading" | "ready" | "error";
  d?: Dossier;
  fresh?: Fresh;
  trouble?: Trouble;
  say?: string;
  done?: number;
  all?: number;
}
export interface Seen {
  at: string;
  before?: string;
}
export interface Answering {
  accept?: boolean;
  text: string;
}
/** the board as it was when choosing began, and as it should become */
export interface Picking {
  was: Pick[];
  now: Pick[];
}
/** a note that was written without a connection */
export interface Waiting {
  id: string;
  project: string;
  draft: Draft;
  at: string;
}
export const projects = signal<Project[]>([]),
  files = signal<Record<string, Loaded>>({}),
  seen = signal<Record<string, Seen>>({});
/** answers and picks that are chosen but not yet saved in the project */
export const answers = signal<Record<string, Record<string, Answering>>>({}),
  later = signal<Record<string, string>>({}),
  picking = signal<Record<string, Picking>>({}),
  outbox = signal<Waiting[]>([]);
export const projectOf = (id: string) => projects.value.find((p) => p.id === id);
export const readyOnes = computed(() =>
  projects.value.flatMap((p) => {
    const d = files.value[p.id]?.d;
    return d ? [{ id: p.id, p, d }] : [];
  }),
);
/** What the reader has answered here already: chosen but not saved, or saved as soon as there is a connection. */
export const spoken = (project: string): ReadonlySet<string> =>
  new Set([
    ...Object.keys(answers.value[project] ?? {}),
    ...outbox.value.filter((w) => w.project === project).flatMap((w) => w.draft.answers.map((a) => a.id)),
  ]);
/** What needs a word from the reader. Only open questions are counted; proposals are offered apart, because many of them are in use already. */
export const waitingAll = computed(() =>
  readyOnes.value.map((x) => {
    const had = spoken(x.id),
      list = waiting(x.d).filter((q) => !had.has(q.id)),
      offers = proposals(x.d).filter((c) => !had.has(c.id));
    return { ...x, list, offers, n: list.length };
  }),
);

const kinds = { projects, seen, answers, later, picking, outbox, changes, memory: place } as const;
let loaded = false;
function openSpace() {
  loaded = false;
  closeMemory();
  const s = space();
  place.value = recall(`${s}memory`, null);
  changes.value = recall(`${s}changes`, []);
  projects.value = place.value ? [] : recall(`${s}projects`, []);
  seen.value = recall(`${s}seen`, {});
  answers.value = recall(`${s}answers`, {});
  later.value = recall(`${s}later`, {});
  picking.value = recall(`${s}picking`, {});
  outbox.value = recall(`${s}outbox`, []);
  files.value = {};
  loaded = true;
}
for (const [name, sig] of Object.entries(kinds))
  effect(() => {
    const v = sig.value;
    // the projects of a central memory stand in it, and are not kept a second time here
    if (loaded && !(name === "projects" && place.peek())) keep(space() + name, v);
  });
effect(() => {
  const c = central.value;
  if (!c) return;
  const list = projectsOf(c);
  if (!same(list, projects.peek())) projects.value = list;
});
/** Another day of the memory is another set of files. */
effect(() => {
  void past.value;
  if (place.peek()) files.value = {};
});

const idOf = (full: string, taken: string[]) => {
  const base = full.split("/")[1]!.toLowerCase();
  let id = base,
    n = 2;
  while (taken.includes(id)) id = `${base}-${n++}`;
  return id;
};
/** A colour nobody else wears yet. */
export const freeColor = (used: (string | undefined)[]): Color =>
  COLORS.find((c) => !used.includes(c)) ?? COLORS[used.length % COLORS.length]!;
export function projectFrom(r: Repo, among: Project[]): Project {
  return {
    id: idOf(
      r.full,
      among.map((p) => p.id),
    ),
    full: r.full,
    name: readable(r.name),
    auto: true,
    color: freeColor(among.map((p) => p.color)),
    order: among.length,
  };
}

const jobs = new Map<string, Promise<void>>();
let lastAsk = 0;
const patch = (id: string, v: Partial<Loaded>) => {
  files.value = { ...files.value, [id]: { ...(files.value[id] ?? { status: "wait" }), ...v } };
  if (v.d) callThem();
};
/** Until the reader names a project, it is called what its README calls it. */
function callThem() {
  const own = projects.value.flatMap((p) => {
    const d = p.auto && files.value[p.id]?.d,
      page = d && readmeOf(d);
    return page ? [{ id: p.id, repo: p.full.split("/")[1]!, title: page.title }] : [];
  });
  const names = callAll(
    own,
    projects.value.filter((p) => !own.some((x) => x.id === p.id)).map((p) => p.name),
  );
  if (projects.value.some((p) => names.has(p.id) && names.get(p.id) !== p.name))
    projects.value = projects.value.map((p) => (names.has(p.id) ? { ...p, name: names.get(p.id)! } : p));
}
/** `light`: only what tells what waits in it, for a project that nobody has opened yet. */
export function openProject(id: string, again = false, light = false): Promise<void> {
  if (centered.value) return openRooted(id, again, light);
  const had = jobs.get(id);
  if (had) return had;
  const p = projectOf(id),
    s = source.value;
  if (!p || !s) return Promise.resolve();
  if (!again && files.value[id]?.status === "ready") return Promise.resolve();
  let known = files.value[id]?.d;
  if (!known) patch(id, { status: "loading", done: 0, all: 0 });
  asking.value++;
  const job = (async () => {
    // what was read last time comes first, then the news
    if (!known && s.cached) {
      try {
        known = await loadDossier(s.cached(), p, () => undefined);
        if (s !== source.value) return;
        patch(id, { d: known, status: "ready" });
      } catch {
        /* a first visit */
      }
    }
    try {
      let tick = 0;
      const d = await loadDossier(
        s,
        p,
        (x) => patch(id, { d: x, status: x.whole ? "ready" : known ? "ready" : "loading" }),
        known,
        (done, all) => {
          const now = performance.now();
          if (known || (now - tick < 90 && done < all)) return;
          tick = now;
          patch(id, { done, all });
        },
      );
      if (s !== source.value) return;
      patch(id, { d, status: "ready", trouble: undefined, say: undefined } as Partial<Loaded>);
      stopped.value = s.lag ? because(s.lag) : null;
      freshOf(s, d)
        .then((fresh) => patch(id, { fresh }))
        .catch(() => undefined);
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError("server", "تعذرت قراءة الملف");
      if (!(e instanceof ApiError)) console.error(e);
      if (s !== source.value) return;
      if (known) {
        stopped.value = because(err);
        return;
      }
      patch(id, { status: "error", trouble: err.kind, say: err.message });
      if (err.kind === "auth" || err.kind === "offline" || err.kind === "limit") stopped.value = because(err);
    }
  })().finally(() => {
    jobs.delete(id);
    asking.value--;
    if (!stopped.value) lastRead.value = Date.now();
  });
  jobs.set(id, job);
  return job;
}
/** A project of the central memory: its records are there already, and its documents are read when somebody asks for them. */
async function openRooted(id: string, again: boolean, light: boolean): Promise<void> {
  const s = source.value;
  if (!s) return;
  await openMemory(again);
  const busy = jobs.get(id);
  if (busy) await busy;
  const p = projectOf(id),
    c = past.value ?? memoryNow.value,
    known = files.value[id]?.d;
  if (!p?.root || !c?.whole || s !== source.value) return;
  // read at this very commit already
  if (known && known.head === c.head && (known.whole || light)) return;
  const { root } = p,
    whole = !light || !!known?.whole;
  if (!known) patch(id, { status: light ? "wait" : "loading", done: 0, all: 0 });
  asking.value++;
  const job = (async () => {
    try {
      let tick = 0;
      const got = await loadRooted(s, { ...p, root }, c, {
        ...(known ? { known } : {}),
        light: !whole,
        step: (done, all) => {
          const at = performance.now();
          if (known?.whole || !whole || (at - tick < 90 && done < all)) return;
          tick = at;
          patch(id, { done, all });
        },
      });
      if (s !== source.value || (past.value ?? memoryNow.value)?.full !== c.full || (past.value?.head ?? "") !== (c.past ? c.head : ""))
        return;
      const at = c.past ? past : memoryNow;
      if (at.value) at.value = withDocs(at.value, got.files);
      const here = `${root}/`;
      patch(id, {
        d: got.d,
        status: "ready",
        trouble: undefined,
        say: undefined,
        fresh: { paths: new Set([...recent.value].flatMap((x) => (x.startsWith(here) ? [x.slice(here.length)] : []))), young: false },
      } as Partial<Loaded>);
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError("server", "تعذرت قراءة المشروع");
      if (!(e instanceof ApiError)) console.error(e);
      if (s !== source.value) return;
      if (known) stopped.value = because(err);
      else if (!light) patch(id, { status: "error", trouble: err.kind, say: err.message });
    }
  })().finally(() => {
    jobs.delete(id);
    asking.value--;
  });
  jobs.set(id, job);
  return job;
}
export async function refresh(): Promise<void> {
  lastAsk = Date.now();
  // the projects of a central memory all stand on one commit, so it is asked for once
  const one = centered.value;
  if (one) await openMemory(true);
  for (const p of projects.value) await openProject(p.id, !one, !files.value[p.id]?.d?.whole);
  setTimeout(() => void tidy(), 8000);
}
/** Once a week the browser lets go of old versions of files. Only after a full reading, so that nothing in use goes. */
async function tidy(): Promise<void> {
  const last = recall("swept", 0),
    c = memoryNow.value,
    all = projects.value.map((p) => files.value[p.id]?.d);
  if (source.value?.kind !== "github" || stopped.value || asking.value || !all.length) return;
  if (c ? !c.whole : !all.every((d) => d?.whole)) return;
  if (!last) {
    keep("swept", Date.now());
    return;
  }
  if (Date.now() - last < 7 * 86_400_000) return;
  keep("swept", Date.now());
  await sweep(new Set((c ? [c.entries] : all.map((d) => d!.entries)).flatMap((l) => l.map((e) => e.sha))));
}
/** Two open tabs of the site show the same answers and choices; signing out in one closes the other. */
function followTabs() {
  onElsewhere((name) => {
    if (name === "key" && kept() === "none" && phase.value === "in" && !sample.value) {
      location.reload();
      return;
    }
    const k = name.slice(space().length) as keyof typeof kinds;
    if (!loaded || !name.startsWith(space()) || !(k in kinds)) return;
    const sig = kinds[k] as { value: unknown; peek(): unknown };
    sig.value = recall(name, sig.peek());
  });
}
/** Coming back to the page after a while brings the news without asking for it. */
export function stayAwake() {
  followTabs();
  const look = () => {
    if (phase.value === "in" && !document.hidden && Date.now() - lastAsk > 120_000) void refresh();
  };
  document.addEventListener("visibilitychange", look);
  addEventListener("online", () => {
    lastAsk = 0;
    look();
  });
  setInterval(() => {
    if (Date.now() - lastAsk > 300_000) look();
  }, 60_000);
}

/** a central memory that was found while the site still stands on a list of repositories */
export const offer = signal<Place | null>(null);
/** why nobody can say yet whether this key reaches a memory: GitHub did not answer the search for it */
export const missed = signal("");
const unheard = (e: unknown) => {
  if (!(e instanceof ApiError)) console.error(e);
  missed.value = e instanceof ApiError ? e.message : "تعذرت قراءة مستودعاتك";
  return undefined;
};
/** `known`: the key was kept here, so what was read with it may be shown even when GitHub does not answer now. */
export async function enter(s: Source, known = false): Promise<void> {
  const who = await s.me().catch((e: unknown) => {
    const me = recall<Me | null>("me", null);
    if (known && me && e instanceof ApiError && e.kind !== "auth") return me;
    throw e;
  });
  // a new key counts only when GitHub itself has answered to it, not the copy of an older answer
  if (!known && s.lag) throw s.lag;
  // another person's key on this browser: nothing of the one before may show
  if (s.kind === "github" && who.login) {
    const before = recall<Me | null>("me", null);
    if (before?.login && before.login !== who.login) {
      forgetAll();
      await wipe();
    }
    keep("me", who);
  }
  source.value = s;
  me.value = who;
  openSpace();
  stopped.value = null;
  offer.value = null;
  missed.value = "";
  // one repository that holds everything is found by the file that marks it; without one the projects are chosen by hand
  if (!place.value && (!projects.value.length || Date.now() - recall(`${space()}looked`, 0) > 86_400_000)) {
    const look = findMemory(s)
      .then((found) => {
        if (s === source.value) keep(`${space()}looked`, Date.now());
        return found;
      })
      .catch((e: unknown) => (s === source.value ? unheard(e) : undefined));
    if (projects.value.length)
      void look.then((found) => {
        if (s === source.value) offer.value = found ?? null;
      });
    else {
      const found = await look;
      if (s !== source.value) return;
      if (found) place.value = found;
    }
  }
  if (!place.value && !projects.value.length) {
    phase.value = "choose";
    return;
  }
  phase.value = "in";
  void refresh();
}
/** Looks once more for the central memory: it was moved, or it has just been made. */
export async function lookAgain(): Promise<boolean> {
  const s = source.value;
  missed.value = "";
  const found = s && (await findMemory(s).catch(unheard));
  if (!found || s !== source.value) return false;
  await moveTo(found, changes.value);
  return true;
}
/** Stands on a memory from now on. What has not been sent yet goes along only when it is the same memory under another name. */
export async function moveTo(to: Place, waits: Change[] = []): Promise<void> {
  if (to.full !== place.value?.full || to.branch !== place.value?.branch) {
    closeMemory();
    files.value = {};
    projects.value = [];
    changes.value = waits;
    place.value = to;
    offer.value = null;
  }
  phase.value = "in";
  await refresh();
}
/** the key of this visit; it is never written anywhere but by the functions below */ let live = "";
/** a passcode that was right, for the new key that replaces an ended one */ let again = "";
/** whether the key is kept under a passcode */ export const coded = signal(false);
export async function signIn(key: string): Promise<void> {
  await enter(new GitHub(key));
  live = key;
  if (again) await lockKey(key, again);
  else keepKey(key);
  coded.value = !!again;
  again = "";
}
export async function unlock(code: string): Promise<boolean> {
  const key = await unlockKey(code);
  if (!key) return false;
  try {
    await enter(new GitHub(key), true);
  } catch (e) {
    if (!(e instanceof ApiError) || e.kind !== "auth") throw e;
    again = code;
    stopped.value = because(e);
    phase.value = "out";
    return true;
  }
  live = key;
  coded.value = true;
  return true;
}
/** A new key for the same person: names, colours, answers and everything else that was arranged here stay. */
export function changeKey(): void {
  source.value = null;
  loaded = false;
  files.value = {};
  closeMemory();
  live = "";
  again = "";
  coded.value = false;
  dropKey();
  phase.value = "out";
}
export async function setCode(code: string): Promise<void> {
  if (!live) return;
  await lockKey(live, code);
  coded.value = true;
}
export function dropCode(): void {
  if (!live) return;
  keepKey(live);
  coded.value = false;
}
/** Called once when the page opens. */
export async function start(): Promise<void> {
  const k = kept();
  if (k === "locked") {
    phase.value = "locked";
    return;
  }
  if (k === "none") {
    phase.value = "out";
    return;
  }
  try {
    const key = openKey();
    await enter(new GitHub(key), true);
    live = key;
  } catch (e) {
    stopped.value = { kind: e instanceof ApiError ? e.kind : "server", text: e instanceof Error ? e.message : "" };
    phase.value = "out";
  }
}
export async function signOut(): Promise<void> {
  source.value = null;
  loaded = false;
  me.value = null;
  projects.value = [];
  files.value = {};
  closeMemory();
  live = "";
  again = "";
  coded.value = false;
  stopped.value = null;
  dropKey();
  forgetAll();
  await Promise.all([wipe(), dropParcel()]);
  phase.value = "out";
}
export function leaveSample() {
  source.value = null;
  loaded = false;
  projects.value = [];
  files.value = {};
  closeMemory();
  me.value = null;
  phase.value = kept() === "locked" ? "locked" : "out";
}
/** Takes a project off this site. Nothing changes on GitHub. */
export function removeProject(id: string) {
  projects.value = projects.value.filter((p) => p.id !== id);
  const { [id]: _, ...rest } = files.value;
  files.value = rest;
}
export function addProjects(list: Project[]) {
  projects.value = [...projects.value, ...list.map((p, i) => ({ ...p, order: projects.value.length + i }))];
  for (const p of list) void openProject(p.id);
}
export function moveProject(id: string, by: number) {
  const l = [...projects.value],
    i = l.findIndex((p) => p.id === id),
    j = i + by;
  if (i < 0 || j < 0 || j >= l.length) return;
  [l[i], l[j]] = [l[j]!, l[i]!];
  projects.value = l.map((p, k) => ({ ...p, order: k }));
}
export function choose(list: Project[]) {
  projects.value = list.map((p, i) => ({ ...p, order: i }));
  phase.value = "in";
  void refresh();
}
export const change = (id: string, v: Partial<Project>) => {
  projects.value = projects.value.map((p) => (p.id === id ? { ...p, ...v } : p));
  if ("branch" in v || "desk" in v) {
    const { [id]: _, ...rest } = files.value;
    files.value = rest;
    void openProject(id, true);
  }
};

/** Entering a project starts a new visit when the last look is more than half an hour old. */
export function visit(id: string, now = new Date()) {
  const s = seen.value[id],
    at = now.toISOString();
  const fresh = !s || now.getTime() - toDate(s.at).getTime() > 1_800_000;
  seen.value = { ...seen.value, [id]: fresh ? { at, ...(s ? { before: s.at } : {}) } : { ...s, at } };
}
const mine = (title: string) => /\[skip ci\]/.test(title) && /^(ملاحظة|أجوبة|مراجع|ربط)/.test(title);
/** What came since then, without what this page wrote itself. */
export const newsSince = (d: Dossier, at?: string) => (at ? d.commits.filter((c) => toDate(c.date) > toDate(at) && !mine(c.title)) : []);
