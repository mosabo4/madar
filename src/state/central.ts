import { computed, signal } from "@preact/signals";
import { ApiError, type Commit, type Source } from "../github/types";
import { DEFAULTS, MARKER, type Config } from "../core/config";
import type { Settings } from "../core/health";
import { EMPTY, type Memory } from "../core/memory";
import { moment } from "../core/work";
import { loadCentral, pickPlace, withDocs, type Central, type Place } from "../memory/central";
import { isoDay, toDate } from "../words";
import { asking, because, lastRead, source, stopped, type Stopped } from "./base";
import { changes, lay } from "./changes";

/** The central memory: one repository that holds every project, everything known and every assistant. */
export const place = signal<Place | null>(null),
  /** as it stands in GitHub */ now = signal<Central | null>(null),
  /** as it stood on an earlier day, while the reader looks at one */ past = signal<Central | null>(null);
/** What every page shows: the memory with what is on its way to it, or the one of an earlier day. */
export const central = computed<Central | null>(() => past.value ?? (now.value && lay(now.value, changes.value)));
export const memory = computed<Memory>(() => central.value?.m ?? EMPTY);
export const config = computed<Config>(() => central.value?.config ?? DEFAULTS);
/** the site stands on one central memory, not on a list of repositories */ export const centered = computed(() => !!place.value);
/** why nothing could be shown at all */ export const lost = signal<Stopped | null>(null);
/** how far the first reading is */ export const reading = signal<{ done: number; all: number } | null>(null);
export const canChange = computed(() => !past.value && !!now.value?.whole && now.value.repo.canWrite);
export const today = (): string => past.value?.past ?? isoDay(new Date());
export const settings = (): Settings => ({
  today: today(),
  now: past.value?.past ? `${past.value.past}T23:59:59Z` : moment(new Date()),
  staleDays: config.value.stale_days,
});
export const isOn = (part: string) => !config.value.off.includes(part);

/** The newest changes of the whole memory. What an assistant did is read from them. */
export const acts = signal<{ head: string; list: Commit[]; /** older ones exist */ more: boolean }>({ head: "", list: [], more: false });
/** The list of changes is there, or it will not come: only now may a page say that nothing is known about somebody. */
export const heard = computed(() => !!acts.value.head || !asking.value);
/** files that are not what they were a week ago */ export const fresh = signal<ReadonlySet<string>>(new Set());

/** Looks for a central memory in everything this key can read. */
export async function findMemory(s: Source): Promise<Place | undefined> {
  const repos = await s.repos(),
    found = pickPlace(
      await s.holders(
        repos.map((r) => r.full),
        MARKER,
      ),
    );
  // the copy of an older list may lead to a memory, but it cannot say that there is none
  if (!found && s.lag) throw s.lag;
  return found;
}

let job: Promise<void> | undefined,
  /** somebody asked for news while a reading was under way */ more = false,
  /** how often this page has written: a reading that began before is behind */ wrote = 0;
/** Said after every save, so that no older reading takes its place. */
export const moved = () => void wrote++;
/** Reads the memory: what this browser kept comes first, then the news. */
export function openMemory(again = false): Promise<void> {
  if (job) {
    more ||= again;
    return job;
  }
  if (!source.value || !place.value || (!again && now.value?.whole)) return Promise.resolve();
  asking.value++;
  job = (async () => {
    do {
      more = false;
      await reload();
    } while (more);
  })().finally(() => {
    job = undefined;
    reading.value = null;
    asking.value--;
    if (!stopped.value) lastRead.value = Date.now();
  });
  return job;
}
async function reload(): Promise<void> {
  const s = source.value,
    at = place.value,
    gone = () => s !== source.value || at?.full !== place.value?.full;
  if (!s || !at) return;
  let known = now.value ?? undefined;
  if (!known && s.cached) {
    try {
      known = await loadCentral(s.cached(), at);
      if (gone()) return;
      now.value = known;
    } catch {
      known = undefined; // a first visit
    }
  }
  const turn = wrote;
  try {
    const c = await loadCentral(s, at, {
      ...(known ? { known } : {}),
      show: (x) => {
        if (!gone()) now.value = x;
      },
      step: (done, all) => {
        if (!known) reading.value = { done, all };
      },
    });
    if (gone()) return;
    if (turn !== wrote) {
      more = true;
      return;
    }
    // documents that were opened while this was on its way stay open
    now.value = now.value && now.value !== known ? withDocs(c, [...now.value.docs.values()]) : c;
    lost.value = null;
    if (c.branch !== at.branch || c.full !== at.full) place.value = { full: c.full, branch: c.branch };
    stopped.value = s.lag ? because(s.lag) : null;
    await readActs(s, c);
  } catch (e) {
    if (gone()) return;
    const err = e instanceof ApiError ? e : new ApiError("server", "تعذرت قراءة الذاكرة");
    if (!(e instanceof ApiError)) console.error(e);
    if (known) stopped.value = because(err);
    else lost.value = because(err);
  }
}
const WEEK = 7 * 86_400_000,
  PAGE = 100;
async function readActs(s: Source, c: Central): Promise<void> {
  if (acts.value.head === c.head) return;
  const list = await s.commits(c.full, { ref: c.head, size: PAGE });
  if (s !== source.value) return;
  acts.value = { head: c.head, list, more: list.length === PAGE };
  // what is new is told by two lists of files, not by reading every change of the week
  const from = Date.now() - WEEK,
    before =
      list.find((x) => toDate(x.date).getTime() < from) ??
      (list.length < PAGE
        ? undefined
        : (await s.commits(c.full, { ref: c.head, until: new Date(from).toISOString(), size: 1 }).catch(() => []))[0]);
  if (!before || before === list[0]) {
    fresh.value = new Set();
    return;
  }
  const old = new Map((await s.tree(c.full, before.sha)).entries.map((e) => [e.path, e.sha]));
  if (s === source.value) fresh.value = new Set(c.entries.filter((e) => old.get(e.path) !== e.sha).map((e) => e.path));
}
/** Goes further back in the history. */
export async function moreActs(): Promise<void> {
  const s = source.value,
    c = now.value,
    a = acts.value;
  if (!s || !c || !a.more) return;
  const page = Math.floor(a.list.length / PAGE) + 1,
    list = await s.commits(c.full, { ref: a.head, size: PAGE, page });
  if (acts.value === a) acts.value = { ...a, list: [...a.list, ...list], more: list.length === PAGE };
}

/** Shows the memory as it stood at the end of a day. Everything can be read there, and nothing changed. */
export async function seeDay(day: string): Promise<boolean> {
  const s = source.value,
    c = now.value;
  if (!s || !c) return false;
  const at = await commitOf(s, c, day);
  if (!at) return false;
  const old = await loadCentral(s, { full: c.full, branch: c.branch }, { known: c, past: { sha: at.sha, day } });
  if (s !== source.value) return false;
  past.value = old;
  return true;
}
/** The last change of a day, or of the days before it. */
export async function commitOf(s: Source, c: Central, day: string): Promise<Commit | undefined> {
  const end = new Date(`${day}T23:59:59`);
  return (await s.commits(c.full, { ref: c.head, until: end.toISOString(), size: 1 }))[0];
}
export const leavePast = () => {
  past.value = null;
};
export function closeMemory(): void {
  place.value = null;
  now.value = null;
  past.value = null;
  lost.value = null;
  reading.value = null;
  acts.value = { head: "", list: [], more: false };
  fresh.value = new Set();
  changes.value = [];
}
