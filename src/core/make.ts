import { changeFront, readFront, trim, writeFront, type Data } from "./front";
import { folderOf, str, strings, type Memory, type Rec } from "./memory";
import { bodyField, faultsOf, type Fault, type Schema } from "./schema";

/** New records and changes to old ones. Everything here gives back text; saving is somebody else's work. */
export interface Spot {
  /** ids of where the record belongs */ project?: string;
  domain?: string;
  agent?: string;
}
export interface Draft {
  id: string;
  path: string;
  text: string;
  data: Data;
  faults: Fault[];
}
const ROOTS: Record<string, string> = { project: "projects", domain: "knowledge", agent: "agents", inbox: "inbox", resource: "resources" };

/** How an Arabic letter is written in Latin ones. Short vowels are not written in Arabic, so they are missing here too. */
const LATIN: Record<string, string> = Object.fromEntries(
  "ا:a أ:a إ:i آ:a ء: ؤ:u ئ:i ب:b ت:t ث:th ج:j ح:h خ:kh د:d ذ:dh ر:r ز:z س:s ش:sh ص:s ض:d ط:t ظ:z ع:a غ:gh ف:f ق:q ك:k ل:l م:m ن:n ه:h ة:a ى:a"
    .split(" ")
    .map((x) => x.split(":") as [string, string]),
);
const LONG = "اأإآوىية";
/** «سوق الحي» becomes suq al hi: a name that somebody who reads the list of files can still make out. */
function latin(word: string): string {
  const w = word.replace(/^(و|ب|ك|ف)?ال(?=.{2})/, (_, p: string | undefined) => `${p ? `${LATIN[p] ?? "w"}-` : ""}al-`);
  let out = "";
  for (let i = 0; i < w.length; i++) {
    const c = w[i]!;
    if (c !== "و" && c !== "ي") {
      out += LATIN[c] ?? c;
      continue;
    }
    // the same letter is a sound of its own beside a long vowel and at the beginning, and a long vowel anywhere else
    const alone = !/[a-z]$/.test(out) || /[aiu]$/.test(out) || LONG.includes(w[i + 1] ?? "-");
    out += c === "و" ? (alone ? "w" : "u") : alone ? "y" : "i";
  }
  return out;
}
const SLUG = 48;
/** Words of a title that can stand in the name of a file. */
export function slugOf(s: string): string {
  const all = s
    .normalize("NFKD")
    // the hamza and the madda were taken from their letters and are put back; every other mark goes
    .replace(/\p{L}\p{M}+/gu, (x) => x.replace(/[^\p{L}\u0653-\u0655]/gu, "").normalize("NFC"))
    .replace(/[\p{M}ـ]/gu, "")
    .replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 15))
    .toLowerCase()
    .replace(/[ء-ي]+/g, latin)
    .replace(/a{3,}/g, "aa")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (all.length <= SLUG) return all;
  const cut = all.slice(0, SLUG + 1),
    end = cut.lastIndexOf("-");
  return cut.slice(0, end > SLUG / 2 ? end : SLUG);
}
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
export const chance = (n: number, random: () => number = Math.random) =>
  Array.from({ length: n }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join("");
/** A name for what has no words of its own: the day, and four signs by chance. */
export function newId(type: string, today: string, taken: (id: string) => boolean, random?: () => number): string {
  for (;;) {
    const id = `${type}-${today.slice(2, 4)}${today.slice(5, 7)}${today.slice(8, 10)}-${chance(4, random)}`;
    if (!taken(id)) return id;
  }
}
/** The folder in which a record of this kind stands. */
export function placeFor(m: Memory, s: Schema, spot: Spot): string {
  const type = s.$id,
    own = s["x-folder"] ?? `${type}s`,
    home = (id?: string) => (id ? m.records.get(id) : undefined);
  if (s["x-place"] === "root") return own;
  if (s["x-place"] === "agent") return `${folderOf(home(spot.agent)?.path ?? "agents/unknown/README.md")}/${own}`;
  const p = home(spot.project),
    d = home(spot.domain);
  if (p) return `${folderOf(p.path)}/${own}`;
  // a session that touches no single project belongs to the agent who held it
  if (s["x-place"] === "project") return spot.agent && home(spot.agent) ? `${folderOf(home(spot.agent)!.path)}/${own}` : own;
  if (d) return `${folderOf(d.path)}/${own}`;
  return ROOTS[type] ?? (type === "rule" || type === "exception" ? `profile/${own}` : `knowledge/${own}`);
}
export interface MakeWith {
  today: string;
  by: string;
  spot?: Spot;
  /** for kinds that live in a folder with their own name */ slug?: string;
  id?: string;
  random?: () => number;
}
/** Writes a record of any kind from its values. Its main words go to the body of the file. */
export function draft(m: Memory, type: string, values: Data, w: MakeWith): Draft {
  const s = m.schemas.get(type);
  if (!s) throw new Error(`no such kind of record: ${type}`);
  const main = bodyField(s),
    spot = w.spot ?? {},
    taken = (id: string) => m.records.has(id) || m.names.has(id),
    inFolder = !!s["x-file"];
  let id = w.id ?? "";
  if (!id) {
    const slug = w.slug ?? slugOf(str(values.title));
    // a letter or two say nothing, and a name that is taken gets three signs more
    id = w.slug || (slug.length > 2 && slug !== "readme") ? `${type}-${slug}` : newId(type, w.today, taken, w.random);
    if (!w.slug || inFolder) for (const plain = id; taken(id);) id = `${plain}-${chance(3, w.random)}`;
  }
  const name = id.slice(type.length + 1),
    place = placeFor(m, s, spot),
    path = inFolder ? `${place}/${name}/${s["x-file"]}` : `${place}/${type === "session" ? `${w.today}-` : ""}${name}.md`;
  const defaults: Data = {};
  if (type === "project" && (values.status ?? "active") === "active") defaults.started = w.today;
  for (const [k, f] of Object.entries(s.properties ?? {})) if (f.default !== undefined) defaults[k] = f.default;
  const words = main ? str(values[main]) : "",
    area = spot.domain && !spot.project && s["x-place"] !== "root" ? undefined : spot.domain,
    data: Data = {
      id,
      type,
      ...defaults,
      ...values,
      ...(area && !values.domain ? { domain: area } : {}),
      by: values.by ?? w.by,
      created: values.created ?? w.today,
      ...(s["x-place"] === "root" && spot.project && s.properties?.project && !values.project ? { project: spot.project } : {}),
    };
  if (main) delete data[main];
  return {
    id,
    path,
    data: trim(data) as Data,
    text: writeFront(ordered(s, data), words),
    faults: faultsOf(s, { ...(trim(data) as Data), ...(main && words ? { [main]: words } : {}) }),
  };
}
/** The names every record begins with, then those of its kind, then where it came from. */
function ordered(s: Schema, d: Data): Data {
  const last = [
      "certainty",
      "source",
      "by",
      "domain",
      "projects",
      "links",
      "tags",
      "pictures",
      "urls",
      "aliases",
      "created",
      "updated",
      "check_by",
    ],
    own = Object.keys(s.properties ?? {}).filter((k) => !last.includes(k) && !["id", "type", "title"].includes(k)),
    out: Data = {};
  for (const k of ["id", "type", "title", ...own, ...Object.keys(d).filter((k) => !last.includes(k)), ...last])
    if (k in d && !(k in out)) out[k] = d[k];
  return out;
}

/** The file of a record with other values. What was not named stays, also remarks and the order of the names. */
export function edited(s: Schema | undefined, src: string, values: Data, today: string): string {
  const main = bodyField(s),
    { ...change } = values,
    words = main && main in change ? str(change[main]) : undefined;
  if (main) delete change[main];
  if (s?.$id === "project") {
    const had = readFront(src)?.data ?? {};
    // the day on which a project begins or ends is known only now
    if (change.status === "active" && had.status === "idea" && !had.started && !change.started) change.started = today;
    if (change.status === "done" && had.status !== "done" && !change.ended) change.ended = today;
    if (change.status && change.status !== "done" && had.ended && !("ended" in change)) change.ended = "";
  }
  return changeFront(src, { ...change, updated: today }, words);
}
/** An answer, a decision or an approval of the owner is worth something only when it says that it was the owner's. */
export function byOwner(r: Rec | undefined, today: string, quote?: string, where?: string): Data {
  const had = r ? (Array.isArray(r.data.source) ? r.data.source : r.data.source ? [r.data.source] : []) : [];
  return { certainty: "confirmed", source: [...had, trim({ who: "owner", quote, where, date: today })] };
}
/**
 * What a word of the owner changes on a record: the site writes it when a button is pressed, the tool when it was said in a conversation.
 * `where` tells the two apart, and `words` are quoted only when there were some.
 */
export function ruled(r: Rec, status: string, today: string, words: string, where: string): Data {
  const final = ["approved", "current", "liked", "rejected"].includes(status);
  return {
    status,
    ...(final ? byOwner(r, today, words.trim() || undefined, where) : {}),
    ...(r.type === "decision" && final ? { decided: today } : {}),
    ...(r.type === "idea" && status === "rejected" && words ? { why_rejected: words } : {}),
  };
}
/** `text` is what stands as the answer; it may hold more than the owner's words, when they took what was done meanwhile. */
export const answered = (r: Rec, text: string, today: string, words: string, where: string): Data => ({
  status: "answered",
  answer: text,
  answered: today,
  // another answer has to be acted on again
  ...(r.status === "done" ? { result: "", done_by: "", done_at: "" } : {}),
  ...byOwner(r, today, words.trim() || undefined, where),
});
/** What an assistant made of an answer. The answer itself stays as the owner gave it. */
export const carried = (agent: string, result: string, today: string): Data => ({ status: "done", result, done_by: agent, done_at: today });
/** A yes or a no to work that may only begin once the owner agrees. */
export const permitted = (r: Rec, yes: boolean, today: string, words: string, where: string): Data => ({
  ok: yes ? "given" : "refused",
  ...byOwner(r, today, words.trim() || undefined, where),
});
export const owned = (r: Rec): boolean => r.source.some((s) => s.who === "owner");
/** Adds or takes away a link to another record. */
export function linked(r: Rec, to: string, on: boolean): Data {
  const had = strings(r.data.links);
  return { links: on ? [...new Set([...had, to])] : had.filter((x) => x !== to) };
}
