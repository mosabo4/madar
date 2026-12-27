import { computed, signal } from "@preact/signals";
import { ApiError, type Written } from "../github/types";
import type { Data } from "../core/front";
import { answered, byOwner, chance, draft, linked, permitted, ruled, type Spot } from "../core/make";
import { folderOf, str, strings, type Rec } from "../core/memory";
import { bodyField, type Fault } from "../core/schema";
import { moment } from "../core/work";
import { withFiles } from "../memory/central";
import { N, count, isoDay } from "../words";
import { source } from "./base";
import { central, moved, now, openMemory, today } from "./central";
import { changes, markOf, put, renamed, same, valuesIn, withChange, type Change } from "./changes";

/**
 * Everything the owner writes into the central memory goes through here. A change is shown at once, waits a moment for others, and is
 * then sent with them in one commit on top of what stands in GitHub at that moment. A field that somebody else changed meanwhile is
 * never written over: the change is kept back and the owner chooses.
 */
export interface Pic {
  name: string;
  ext: string;
  bytes: Uint8Array;
}
export const pushing = signal(false),
  /** why the last try did not work */ refusal = signal<ApiError | null>(null);
/** what is being sent right now */ const flying = new Set<Change>();
/** what stands on its way, or was held back, for one record */
export const waysOf = (id: string): Change[] => changes.value.filter((x) => x.id === id);
export const held = computed(() => changes.value.filter((x) => x.clash || x.gone));
export const recOf = (id: string): Rec | undefined => central.value?.m.records.get(id);
const stampNow = () => moment(new Date()),
  add = (x: Change) => {
    const c = now.value;
    if (c) changes.value = put(changes.value, x, c.m.schemas, flying);
  };

export interface Made {
  id: string;
  faults: Fault[];
}
interface How {
  /** for kinds that live in a folder with their own name */ slug?: string;
  id?: string;
  /** what the history calls it */ title?: string;
}
function build(type: string, values: Data, spot: Spot, w: How): { x?: Change; faults: Fault[] } {
  const c = central.value;
  if (!c) return { faults: [] };
  const d = draft(c.m, type, values, {
    today: today(),
    by: "owner",
    spot,
    ...(w.slug ? { slug: w.slug } : {}),
    ...(w.id ? { id: w.id } : {}),
  });
  return {
    x: {
      id: d.id,
      type,
      path: d.path,
      title: w.title ?? `${c.m.schemas.get(type)?.title ?? type}: ${str(values.title)}`,
      at: stampNow(),
      text: d.text,
    },
    faults: d.faults,
  };
}
/** A new record of any kind. It is shown at once, and saved with the next save. */
export function make(type: string, values: Data, spot: Spot = {}, w: How = {}): Made {
  const { x, faults } = build(type, values, spot, w);
  if (x && !faults.length) add(x);
  return { id: x?.id ?? "", faults };
}
/** Other values for a record. Gives back the way to undo it. */
export function amend(id: string, values: Data, title?: string): () => void {
  const c = central.value,
    r = c?.m.records.get(id);
  if (!c || !r) return () => undefined;
  const s = c.m.schemas.get(r.type),
    main = bodyField(s),
    is = (k: string) => (k === main ? r.body || str(r.data[k]) : r.data[k]),
    set = Object.fromEntries(Object.entries(values).filter(([k, v]) => !same(v, is(k)))),
    was = Object.fromEntries(Object.keys(set).map((k) => [k, is(k)]));
  if (!Object.keys(set).length) return () => undefined;
  const x: Change = { id, type: r.type, path: r.path, title: title ?? `${s?.title ?? r.type}: ${r.title}`, at: stampNow(), set, was };
  add(x);
  return () => add({ ...x, title: `تراجع: ${x.title}`, at: stampNow(), set: was, was: set });
}
/** Takes back a record that was just made here. A file that says something else by now stays. */
export function takeBack(id: string): void {
  const c = central.value,
    r = c?.m.records.get(id),
    text = r && c?.files.get(r.path)?.text;
  if (r && text !== undefined) add({ id, type: r.type, path: r.path, title: `تراجع: ${r.title}`, at: stampNow(), drop: text });
}

/** What the change is called in the history, and a line that tells it from what an assistant writes through the same account. */
export const VIA = "Via: site";
function wordsOf(list: readonly Change[]): string {
  const names = [...new Set(list.map((x) => x.title.replace(/\s+/g, " ").trim().slice(0, 160)))];
  if (names.length === 1) return `${names[0]}\n\n${VIA}\n`;
  return `${count(names.length, N.edit)} من الموقع\n\n${names.map((n) => `- ${n}`).join("\n")}\n\n${VIA}\n`;
}
const failed = (e: unknown): ApiError => {
  if (e instanceof ApiError) return e;
  console.error(e);
  return new ApiError("server", "لم يُحفظ التعديل");
};

let job: Promise<ApiError | null> | undefined;
/** One save at a time; the next one waits for it. */
async function turn(work: () => Promise<ApiError | null>): Promise<ApiError | null> {
  while (job) await job;
  return (job = work().finally(() => {
    job = undefined;
  }));
}
const waiting = () => changes.value.filter((x) => !x.clash && !x.gone);
/** The same new record under a name of its own, for when somebody else has just taken the first one. Both stay. */
function besideIt(x: Change): Change {
  const more = `-${chance(3)}`;
  return {
    ...x,
    id: `${x.id}${more}`,
    path: x.path.replace(/(\/README)?\.md$/i, (end) => `${more}${end}`),
    text: x.text!.replace(`id: ${x.id}\n`, `id: ${x.id}${more}\n`),
  };
}
/** Values that speak of a record by a name it no longer has. */
const nowNamed = (v: unknown): unknown =>
  typeof v === "string"
    ? (renamed.get(v) ?? v)
    : Array.isArray(v)
      ? v.map(nowNamed)
      : v && typeof v === "object"
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, nowNamed(x)]))
        : v;
/** Sends everything that waits, in one commit. Says why when it did not work. */
export const push = (): Promise<ApiError | null> => turn(() => send(waiting()));
/** Sends these changes, and with the last of them the pictures that belong to it. */
async function send(list: readonly Change[], beside: Written[] = []): Promise<ApiError | null> {
  const s = source.value,
    c = now.value,
    own = beside.length ? list.at(-1) : undefined;
  if (!s || !c || !list.length) return null;
  const { schemas } = c.m,
    /** new records, as they are called by now */ placed = new Map<Change, Change>(),
    back = new Map<Change, Pick<Change, "clash" | "gone">>(),
    texts = new Map<string, string | null>();
  pushing.value = true;
  for (const x of list) flying.add(x);
  try {
    await s.save(c.full, c.branch, async (at) => {
      // asked again when somebody else was faster: everything is looked at once more
      back.clear();
      texts.clear();
      const sent: Change[] = [],
        stands = async (path: string) => (texts.has(path) ? texts.get(path)! : ((await at.text(path)) ?? null));
      // new records come first, because the others may speak of them by name
      for (const x of list) {
        if (x.text === undefined) continue;
        let y = placed.get(x) ?? x,
          src = await stands(y.path);
        // its pictures are named after it, so it cannot move alone; the owner presses once more, and it gets a free name then
        if (x === own && src !== null && src !== y.text) back.set(x, { clash: {} });
        else {
          while (src !== null && src !== y.text) {
            y = besideIt(x);
            src = await stands(y.path);
          }
          placed.set(x, y);
          if (y !== x) renamed.set(x.id, y.id);
          // the same text at its place: an answer of GitHub was lost on its way, and the file is there already
          if (src !== null) continue;
          texts.set(y.path, y.text!);
          sent.push(x);
        }
      }
      for (const x of list) {
        if (x.text !== undefined) continue;
        const src = await stands(x.path);
        if (x.drop !== undefined) {
          if (src === null) continue;
          if (src !== x.drop) back.set(x, { clash: {} });
          else {
            texts.set(x.path, null);
            sent.push(x);
          }
        } else if (src === null) back.set(x, { gone: true });
        else {
          const is = valuesIn(schemas.get(x.type), src),
            set = nowNamed(x.set ?? {}) as Data,
            keys = Object.keys(set),
            other = keys.filter((k) => !same(is[k], x.was?.[k]) && !same(is[k], set[k]));
          if (other.length) back.set(x, { clash: Object.fromEntries(other.map((k) => [k, is[k] ?? ""])) });
          else if (keys.some((k) => !same(is[k], set[k]))) {
            texts.set(x.path, withChange(schemas, { ...x, set }, src));
            sent.push(x);
          }
        }
      }
      return {
        message: wordsOf(sent.length ? sent : list),
        files: [
          ...[...texts].flatMap(([path, text]) => (text === null || !sent.length ? [] : [{ path, text }])),
          ...(own && sent.includes(own) ? beside : []),
        ],
        remove: [...texts].flatMap(([path, text]) => (text === null ? [path] : [])),
      };
    });
    const kept = own && back.has(own) ? new ApiError("conflict", "تغيّر السجل في اللحظة نفسها. أعد المحاولة") : null;
    const at = now.value;
    if (at && s === source.value)
      now.value = withFiles(
        at,
        [
          ...[...texts].flatMap(([path, text]) => (text === null ? [] : [{ path, sha: markOf(text), size: text.length, text }])),
          ...(kept ? [] : beside.map((f) => ({ path: f.path, sha: `here-${f.path}`, size: f.bytes?.length ?? 0 }))),
        ],
        [...texts].flatMap(([path, text]) => (text === null ? [path] : [])),
      );
    changes.value = changes.value.flatMap((x) => (back.has(x) ? [{ ...x, ...back.get(x)! }] : list.includes(x) ? [] : [x]));
    refusal.value = kept;
    moved();
    void openMemory(true).then(find);
    return kept;
  } catch (e) {
    return (refusal.value = failed(e));
  } finally {
    for (const x of list) flying.delete(x);
    pushing.value = false;
  }
}
/** A record that was moved to another folder is found again by its id, and the change follows it. */
function find(): void {
  const m = now.value?.m;
  if (!m || !changes.value.some((x) => x.gone && m.records.has(x.id))) return;
  changes.value = changes.value.map((x) => {
    const r = x.gone && m.records.get(x.id);
    if (!r) return x;
    const { gone: _, ...rest } = x;
    return { ...rest, path: r.path };
  });
}
/** The owner chose between two values: their own goes on top of what stands there now, or gives way to it. */
export function settle(x: Change, mine: boolean): void {
  const { clash, gone: _, ...rest } = x,
    set = Object.fromEntries(Object.entries(x.set ?? {}).filter(([k]) => mine || !(k in (clash ?? {})))),
    next = !x.gone && Object.keys(set).length ? { ...rest, at: stampNow(), set, was: { ...x.was, ...clash } } : undefined;
  changes.value = changes.value.flatMap((y) => (y !== x ? [y] : next ? [next] : []));
}

/**
 * How a save went. saved: it stands in GitHub. kept: there is no connection, and it goes by itself when there is one. held: somebody else
 * changed the same thing meanwhile, so nothing was written, and the owner chooses. failed: GitHub refused it.
 */
export type Fate = { at: "saved" | "kept" | "held"; id: string } | { at: "failed"; id: string; error: ApiError };
function fateOf(e: ApiError | null, was: string): Fate {
  const id = renamed.get(was) ?? was;
  if (e) return e.kind === "offline" ? { at: "kept", id } : { at: "failed", id, error: e };
  return { at: held.value.some((x) => x.id === id) ? "held" : "saved", id };
}
/** Saves everything that waits right now and says how it went. What GitHub did not take stays here and is tried again. */
export const keepNow = async (id = ""): Promise<Fate> => fateOf(await push(), id);
/** The names of the pictures of a record: they stand beside it and are called like it. */
function namesFor(path: string, pics: readonly Pic[], taken: ReadonlySet<string> = new Set()): string[] {
  const folder = folderOf(path),
    base = path
      .split("/")
      .at(-1)!
      .replace(/\.md$/i, "")
      .replace(/^README$/i, "picture");
  let n = 1;
  return pics.map((p) => {
    while (taken.has(`${folder}/${base}-${n}.${p.ext}`)) n++;
    return `${base}-${n++}.${p.ext}`;
  });
}
const besides = (path: string, names: readonly string[], pics: readonly Pic[]): Written[] =>
  names.map((n, i) => ({ path: `${folderOf(path)}/${n}`, bytes: pics[i]!.bytes }));
/** Makes a record and saves it at once. Pictures are too large to wait in the browser, so with them it is saved now or not at all. */
export async function makeNow(
  type: string,
  values: Data,
  spot: Spot = {},
  pics: readonly Pic[] = [],
  w: How = {},
): Promise<Fate & { faults: Fault[] }> {
  const first = build(type, values, spot, w);
  if (!first.x || first.faults.length)
    return { at: "failed", id: "", error: new ApiError("conflict", "بقي ما يجب كتابته"), faults: first.faults };
  const { x } = first;
  if (!pics.length) {
    add(x);
    return { ...(await keepNow(x.id)), faults: [] };
  }
  const names = namesFor(x.path, pics),
    had = (values.pictures as string[] | undefined) ?? [],
    whole = build(type, { ...values, pictures: [...had, ...names] }, spot, {
      ...w,
      id: x.id,
      ...(x.path.endsWith("/README.md") ? { slug: x.path.split("/").at(-2)! } : {}),
    }).x!,
    e = await turn(() => send([...waiting(), whole], besides(whole.path, names, pics)));
  return { ...(e ? { at: "failed", id: x.id, error: e } : { at: "saved", id: x.id }), faults: [] };
}
/** More pictures for a record that stands already. */
export async function attach(id: string, pics: readonly Pic[]): Promise<Fate> {
  const c = central.value,
    r = c?.m.records.get(id);
  if (!c || !r || !pics.length) return { at: "saved", id };
  const names = namesFor(r.path, pics, new Set(c.at.keys())),
    had = strings(r.data.pictures),
    x: Change = {
      id,
      type: r.type,
      path: r.path,
      title: `صور: ${r.title}`,
      at: stampNow(),
      set: { pictures: [...had, ...names] },
      was: { pictures: had },
    },
    e = await turn(() => send([...waiting(), x], besides(r.path, names, pics)));
  return e ? { at: "failed", id, error: e } : { at: "saved", id };
}

// ---- what the owner decides

const day = () => isoDay(new Date()),
  /** where the owner said it. Their words are quoted only when they wrote some; a pressed button is no quote */ HERE = "موقع الذاكرة",
  said = (r: Rec | undefined, words: string) => byOwner(r, day(), words.trim() || undefined, HERE);
/** Yes, no, or later: the state of a record in the owner's own words. */
export function decide(id: string, status: string, words = ""): () => void {
  const r = recOf(id);
  if (!r) return () => undefined;
  const s = central.value?.m.schemas.get(r.type),
    word = s?.properties?.status?.["x-names"]?.[status] ?? status;
  return amend(id, ruled(r, status, day(), words, HERE), `${s?.title ?? r.type}، ${word}: ${r.title}`);
}
/** The owner says that something an assistant only understood by itself is so. */
export function confirm(id: string, words = ""): () => void {
  const r = recOf(id);
  return r ? amend(id, { certainty: "confirmed", ...said(r, words) }, `تأكيد: ${r.title}`) : () => undefined;
}
/** An answer to a question: what stood there meanwhile, or the owner's own words. */
export function answer(id: string, words: string, accept = false): () => void {
  const r = recOf(id);
  if (!r) return () => undefined;
  const text = accept ? [str(r.data.interim), words].filter(Boolean).join("\n\n") : words;
  return amend(id, answered(r, text, day(), words, HERE), `جواب: ${r.title}`);
}
/** The owner looked at finished work: it is done, or it goes back with what is still to do. */
export function judge(id: string, good: boolean, words = "", rating = 0): () => void {
  const r = recOf(id),
    c = central.value;
  if (!r || !c) return () => undefined;
  const agent = str(r.data.claimed_by),
    main = bodyField(c.m.schemas.get(r.type)) ?? "text",
    undo = amend(
      id,
      good
        ? { status: "done", done_at: day(), claim_until: "" }
        : {
            status: "open",
            when: "now",
            claimed_by: "",
            claimed_at: "",
            claim_until: "",
            ...(words ? { [main]: `${r.body}\n\n**أعادها صاحب الذاكرة في ${day()}:** ${words}`.trim() } : {}),
          },
      good ? `مهمة، اكتملت: ${r.title}` : `مهمة، أُعيدت: ${r.title}`,
    );
  let review = "";
  if (agent && c.m.records.get(agent)?.type === "agent" && (words || rating || !good))
    review = make(
      "review",
      {
        title: good ? `قبول: ${r.title}` : `إعادة: ${r.title}`,
        agent,
        verdict: good ? "good" : "changes",
        ...(rating ? { rating } : {}),
        text: words,
        about: id,
        date: day(),
        ...said(undefined, words),
      },
      { agent },
    ).id;
  return () => {
    undo();
    if (review) takeBack(review);
  };
}
export const permit = (id: string, yes: boolean): (() => void) => {
  const r = recOf(id);
  return r ? amend(id, permitted(r, yes, day(), "", HERE), `${yes ? "موافقة على" : "رفض"}: ${r.title}`) : () => undefined;
};
/** Ties two records together, or unties them. It is written on one side; the other side finds it by itself. */
export function link(from: string, to: string, on: boolean): () => void {
  const r = recOf(from),
    t = recOf(to);
  if (!r) return () => undefined;
  return amend(from, linked(r, to, on), `${on ? "ربط" : "فك ربط"}: ${r.title} و${t?.title ?? to}`);
}
/** Something from the inbox, or an idea whose time has come, becomes a record of its kind, and the inbox remembers what became of it. */
export function sortOut(id: string, type: string, values: Data, spot: Spot): Made {
  const r = recOf(id);
  if (!r) return { id: "", faults: [] };
  const m = make(type, { source: r.data.source, pictures: undefined, ...values, links: [id] }, spot);
  if (!m.faults.length)
    amend(
      id,
      { status: r.type === "idea" ? "done" : "sorted", became: m.id },
      `${r.type === "idea" ? "بدأ العمل بالفكرة" : "فرز"}: ${r.title}`,
    );
  return m;
}
export const drop = (id: string) => amend(id, { status: "sorted" }, `فرز: ${recOf(id)?.title ?? id}`);

/** The memory is switched to read only by an earlier day, by a key that may not write, or while it is still being read. */
export const why = computed<"" | "past" | "readonly" | "reading">(() =>
  central.value?.past ? "past" : !now.value?.whole ? "reading" : !now.value.repo.canWrite ? "readonly" : "",
);
