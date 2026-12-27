import { above, all, byDay, inDomain, inProject, schemaOf, str, strings, type Memory, type Rec } from "../core/memory";
import { isOver, kindOf } from "../core/rules";
import { bodyField, nameOf, type Field } from "../core/schema";
import { byTurn, byWeight, holder } from "../core/work";
import { clip, day, unmark } from "../words";

/** How a record is told in a line, in which part of its list it stands, and which of its fields are worth reading first. */
export interface Now {
  /** a day */ today: string;
  /** a moment */ now: string;
}

const NAMED = /\[\[([a-z][a-z0-9-]+)(?:\|([^\]\n]*))?\]\]/g;
/** Links such as [[rule-1]] or [[rule-1|that rule]] in the words a person reads. */
export const unlink = (m: Memory, s: string): string =>
  s.replace(NAMED, (_, id: string, words?: string) => words || (m.records.get(id) ?? m.records.get(m.names.get(id) ?? ""))?.title || id);
/** A passage in one line, without its marks. */
export const inLine = (m: Memory, s: string): string =>
  unmark(
    unlink(m, s)
      .replace(/!?\[([^\]\n]*)\]\([^)\n]*\)/g, "$1")
      .replace(/^[ \t]*(?:#{1,6}|>|[-*+]|\d+[.)])[ \t]+/gm, ""),
  )
    .replace(/\s+/g, " ")
    .trim();
/** What a record says beyond its title: its first passage that is a sentence. */
export function brief(m: Memory, r: Rec, size = 150): string {
  const main = r.type === "project" || r.type === "domain" ? str(r.data.about) : r.text === r.title ? "" : r.text,
    first = main.split(/\n\s*\n/).find((b) => !/^\s*(\||```|#|!\[|---)/.test(b) && /\p{L}{2}/u.test(b)),
    line = inLine(m, first ?? "");
  return line === inLine(m, r.title) ? "" : clip(line, size);
}

/** Only the owner can move it on. */
export function waitsForYou(r: Rec): boolean {
  if (r.type === "rule" || r.type === "exception" || r.type === "decision") return r.status === "proposed";
  if (r.type === "question") return r.status === "open";
  if (r.type === "inbox") return r.status !== "sorted";
  return r.type === "task" && (r.status === "review" || asksLeave(r));
}
/** Work that may not begin before the owner has said yes. */
export const asksLeave = (t: Rec): boolean =>
  t.data.sensitive === true && !["given", "refused"].includes(str(t.data.ok)) && ["open", "blocked"].includes(t.status);
/** Who said or did something, in a word. */
export const whoIs = (m: Memory, who: string): string =>
  who === "owner" ? "أنت" : who === "file" ? "ملف" : (m.records.get(who)?.title ?? who);

/** The word at the end of its line in a list: what is worth knowing and is not said by the heading above. */
export function wordOf(m: Memory, r: Rec, at: Now): string {
  const d = r.data;
  switch (r.type) {
    case "rule":
    case "exception":
      return d.until ? `${isOver(r, at.today) ? "انتهت في" : "حتى"} ${day(str(d.until))}` : "";
    case "task": {
      const who = holder(r, at.now) || (r.status === "review" ? str(d.claimed_by) : "");
      if (asksLeave(r)) return "تنتظر موافقتك";
      if (who) return whoIs(m, who);
      if (r.status === "done") return d.done_at ? day(str(d.done_at)) : "";
      if (d.due) return `حتى ${day(str(d.due))}`;
      return d.for ? whoIs(m, str(d.for)) : d.priority === "high" ? "أولوية عالية" : "";
    }
    case "session":
      return day(str(d.started).slice(0, 10) || r.created || at.today);
    case "decision":
    case "question":
    case "issue":
    case "review":
    case "inbox":
    case "handoff": {
      const on = str(d.decided) || str(d.answered) || str(d.date) || r.created;
      return on ? day(on.slice(0, 10)) : "";
    }
    case "idea":
      return r.status === "kept" ? clip(str(d.when), 40) : "";
    case "showcase":
    case "pattern":
    case "resource":
      return typeof d.rating === "number" ? `${d.rating} من 5` : "";
    default:
      return "";
  }
}

export interface Group {
  key: string;
  title: string;
  list: Rec[];
  /** stands behind a word until somebody asks */ fold: boolean;
}
/** The parts of a list in their order: what waits first, what is over last and folded. */
export type Head = [key: string, title: string, fold?: true];
const HEADS: Record<string, Head[]> = {
  rule: [
    ["offered", "تنتظر موافقتك"],
    ["mandatory", "إلزامية"],
    ["default", "افتراضية"],
    ["preference", "تفضيلات"],
    ["reference", "للاستئناس"],
    ["paused", "موقوفة", true],
    ["over", "انتهت مدتها", true],
    ["rejected", "رفضتها", true],
    ["archived", "مؤرشفة", true],
  ],
  exception: [
    ["proposed", "تنتظر موافقتك"],
    ["approved", "معتمدة"],
    ["over", "انتهت مدتها", true],
    ["ended", "انتهت", true],
    ["rejected", "رفضتها", true],
  ],
  task: [
    ["review", "تنتظر مراجعتك"],
    ["leave", "تنتظر موافقتك"],
    ["busy", "يُعمل عليها"],
    ["now", "الآن"],
    ["next", "بعدها"],
    ["later", "لاحقًا"],
    ["blocked", "متوقفة"],
    ["done", "أُنجزت", true],
    ["dropped", "أُلغيت", true],
  ],
  decision: [
    ["proposed", "تنتظر موافقتك"],
    ["approved", "اعتمدتها"],
    ["applied", "يُعمل بها، ولم تعتمدها بعد"],
    ["rejected", "مرفوضة", true],
    ["replaced", "حل غيرها محلها", true],
  ],
  question: [
    ["open", "تنتظرك"],
    ["answered", "أجبت عنها، ولم تُنفّذ بعد"],
    ["done", "نُفّذت"],
    ["dropped", "لم تعد مطلوبة", true],
  ],
  idea: [
    ["kept", "محفوظة لوقتها"],
    ["new", "اقترحها المساعدون"],
    ["approved", "اعتمدتها"],
    ["done", "نُفذت", true],
    ["rejected", "مرفوضة", true],
  ],
  issue: [
    ["open", "لم تُحل"],
    ["solved", "حُلّت"],
  ],
  showcase: [
    ["liked", "أعجبك"],
    ["mixed", "أعجبك بعضه"],
    ["rejected", "لم يعجبك"],
  ],
  identity: [
    ["current", "مستعملة"],
    ["draft", "مسودات"],
    ["previous", "سابقة"],
    ["archived", "مؤرشفة", true],
  ],
  session: [
    ["open", "مفتوحة الآن"],
    ["closed", "انتهت"],
  ],
  handoff: [
    ["waiting", "تنتظر من يستلمها"],
    ["accepted", "استُلمت"],
    ["done", "انتهت", true],
  ],
  inbox: [
    ["new", "تنتظر الترتيب"],
    ["sorted", "رُتّبت", true],
  ],
};
/** What a part of a list means, where its name alone does not say it. */
export const NOTES: Record<string, string> = {
  "rule.mandatory": "لا يتجاوزها أي مساعد إلا باستثناء توافق عليه.",
  "rule.default": "يُعمل بها ما لم تطلب غيرها.",
  "rule.preference": "ما تفضله، ويمكن تركه عند الحاجة.",
  "rule.reference": "معلومات وأمثلة، وليست أوامر.",
  "decision.applied": "بدأ المساعد العمل بها، وتستطيع تغييرها.",
  "decision.offered": "اقترحها المساعدون وأكملوا العمل. راجعها متى شئت.",
};
/** the parts that wait for a yes or a no of the owner */ export const TO_DECIDE = [
  "rule.offered",
  "exception.proposed",
  "decision.proposed",
];
/** lists that are told apart by their kind, and not by how far they are */ const BY_KIND = ["resource", "note"];
function keyOf(r: Rec, at: Now): string {
  if (r.type === "rule")
    return r.status === "proposed" ? "offered" : r.status !== "approved" ? r.status : isOver(r, at.today) ? "over" : kindOf(r);
  if (r.type === "exception" && r.status === "approved") return isOver(r, at.today) ? "over" : r.status;
  if (r.type === "showcase") return str(r.data.verdict);
  if (BY_KIND.includes(r.type)) return ["old", "archived"].includes(r.status) ? r.status : str(r.data.kind);
  if (r.type !== "task") return r.status;
  if (asksLeave(r)) return "leave";
  if (r.status === "claimed" && holder(r, at.now)) return "busy";
  return ["open", "claimed"].includes(r.status) ? str(r.data.when) || "next" : r.status;
}
const weight = (r: Rec) => (typeof r.data.priority === "number" ? r.data.priority : 3);
function orderOf(type: string): (a: Rec, b: Rec) => number {
  if (type === "task") return byTurn;
  if (type === "rule") return (a, b) => weight(b) - weight(a) || a.title.localeCompare(b.title, "ar");
  if (type === "question") return byWeight;
  if (type === "session") return (a, b) => str(b.data.started).localeCompare(str(a.data.started)) || byDay(a, b);
  if (["resource", "pattern", "domain", "agent"].includes(type))
    return (a, b) =>
      (Number(a.data.order ?? 1e6) || 0) - (Number(b.data.order ?? 1e6) || 0) ||
      Number(b.data.rating ?? 0) - Number(a.data.rating ?? 0) ||
      a.title.localeCompare(b.title, "ar");
  return byDay;
}
/** The parts of a list of one kind. A kind that this program does not know is parted by the states its own description names. */
export function groupsOf(m: Memory, type: string, list: readonly Rec[], at: Now): Group[] {
  const s = m.schemas.get(type),
    field = BY_KIND.includes(type) ? "kind" : "status",
    f = s?.properties?.[field],
    known = HEADS[type],
    heads: Head[] =
      known ??
      (f?.enum ?? []).map((v): Head => (f?.["x-tones"]?.[v] === "off" ? [v, nameOf(s, field, v), true] : [v, nameOf(s, field, v)])),
    by = new Map<string, Rec[]>();
  if (BY_KIND.includes(type)) heads.push(["old", type === "note" ? "قديمة" : "تركتها", true], ["archived", "مؤرشفة", true]);
  for (const r of [...list].sort(orderOf(type))) by.set(keyOf(r, at), [...(by.get(keyOf(r, at)) ?? []), r]);
  const out: Group[] = heads.flatMap(([key, title, fold]) => {
    const l = by.get(key);
    by.delete(key);
    return l ? [{ key, title, list: l, fold: !!fold }] : [];
  });
  // the ordinary ones, of which nothing special is said, come first and need no name; a value that nobody foresaw is still shown
  for (const [key, l] of by) {
    if (key) out.push({ key, title: nameOf(s, field, key), list: l, fold: false });
    else out.unshift({ key, title: "", list: l, fold: false });
  }
  return out;
}
/** How many of them are still in use, and how many wait for the owner. */
export function tally(m: Memory, type: string, list: readonly Rec[], at: Now): { n: number; hot: number } {
  const open = groupsOf(m, type, list, at).filter((g) => !g.fold);
  return { n: open.reduce((n, g) => n + g.list.length, 0), hot: list.filter(waitsForYou).length };
}

/** what the page says elsewhere, or what only a program needs */
const TOLD = new Set(["id", "type", "title", "status", "source", "links", "pictures", "files", "updated", "aliases", "sections", "hide"]),
  /** good to know, and seldom looked for */ LATER = new Set([
    "certainty",
    "by",
    "created",
    "tags",
    "check_by",
    "topic",
    "value",
    "code",
    "priority",
    "order",
    "color",
    "words",
    "names",
    "signs",
    "claimed_at",
    "claim_until",
    "done_at",
    "done_by",
    "decided",
    "answered",
    "session",
    "level",
    "section",
    "parent",
    "license",
    "version",
    "tokens",
    "assets",
    "maker",
    "model",
    "read",
    "applied",
    "date",
    "started",
    "ended",
  ]);
export interface Fact {
  key: string;
  field: Field;
  value: unknown;
}
const filled = (v: unknown) => v !== undefined && v !== null && v !== "" && v !== false && !(Array.isArray(v) && !v.length);
/** The fields that hold something: those that tell what it is about, and the rest. */
export function factsOf(m: Memory, r: Rec, skip: readonly string[] = []): { first: Fact[]; rest: Fact[] } {
  const s = schemaOf(m, r),
    body = bodyField(s),
    ask = s?.["x-ask"] ?? [],
    // first what a form asks for, then what only this kind has, then what all records have
    common = m.schemas.get("record")?.properties ?? {},
    place = (k: string) => ask.indexOf(k) + 1 || (k in common ? 99 : 50),
    keys = Object.keys(s?.properties ?? {}).sort((a, b) => place(a) - place(b)),
    out = { first: [] as Fact[], rest: [] as Fact[] };
  for (const key of keys) {
    const value = r.data[key];
    if (key === body || TOLD.has(key) || skip.includes(key) || !filled(value)) continue;
    (LATER.has(key) ? out.rest : out.first).push({ key, field: s!.properties![key]!, value });
  }
  return out;
}

/**
 * What an area shows. A rule or a decision of one project is read in that project; what a project taught serves everywhere.
 */
const COMMON = new Set(["lesson", "note", "resource", "pattern", "identity", "showcase"]);
export const inArea = (m: Memory, id: string): Rec[] =>
  inDomain(m, id).filter((r) => r.type !== "domain" && r.type !== "project" && (!r.project || COMMON.has(r.type)));

/** The areas that stand under no other, in the order the owner gave them. */
export const inOrder = (a: Rec, b: Rec): number =>
  Number(a.data.order ?? 1e6) - Number(b.data.order ?? 1e6) || a.title.localeCompare(b.title, "ar");
export const topsOf = (m: Memory): Rec[] =>
  all(m, "domain")
    .filter((d) => {
      const up = above(m, d.id);
      // two areas that were put under each other would both vanish, so they stand here until somebody sorts them out
      return !d.data.hide && (!up.length || above(m, up.at(-1)!).length > 0);
    })
    .sort(inOrder);

/** who wrote it stands among its details; it is no tie between two things */ const HAND = "by";
/** Records this one is tied to, each once: what it names, and what names it. */
export function tiesOf(m: Memory, r: Rec, skip: readonly string[] = []): Rec[] {
  const on = (t: { as: string }) => t.as !== HAND,
    ids = [...(m.out.get(r.id) ?? []).filter(on).map((t) => t.to), ...(m.back.get(r.id) ?? []).filter(on).map((t) => t.from)];
  return [...new Set(ids)].flatMap((id) => (skip.includes(id) ? [] : (m.records.get(id) ?? [])));
}
/** The address of a file in another repository, written as owner/repo@commit:path#L10. */
export function farUrl(ref: string): string | undefined {
  const x = /^([\w.-]+\/[\w.-]+)(?:@([\w./-]+))?:([^#\s][^#]*?)(#L\d+)?$/.exec(ref.trim());
  return x
    ? `https://github.com/${x[1]}/blob/${x[2] ?? "HEAD"}/${x[3]!.split("/").map(encodeURIComponent).join("/")}${x[4] ?? ""}`
    : undefined;
}
/** Everything a project uses: its own records, those that name it, and the patterns it was drawn with. */
export const ofProject = (m: Memory, id: string): Rec[] => [
  ...inProject(m, id).filter((r) => r.id !== id),
  ...all(m, "pattern").filter((r) => strings(r.data.used_in).includes(id) && r.project !== id && !strings(r.data.projects).includes(id)),
];
/** What the words of a record name as its own projects and areas. */
export const placesOf = (r: Rec): string[] =>
  [...new Set([r.project, ...strings(r.data.projects), ...r.domains])].filter((x) => x && x !== r.id);
