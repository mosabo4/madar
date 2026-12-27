import type { Branch, Commit, Entry, Repo } from "../github/types";
import { N, count, daysBetween, plain, toDate, unmark } from "../words";
import { readBoard, BOARD, type Pick } from "./board";
import { linksOf, parse, textOf, type Parsed } from "./md";
import { mergeNotes, readNote, rulesWithout, type Note } from "./notes";
import { decisionsOf, questionsOf, worksOf, type Decision, type Place, type Question, type Work } from "./records";
import { cardOf, type Ref } from "./refs";
import { HOME, roleOf, type Role } from "./roles";
import { sessionsOf, type Session } from "./sessions";

/** One file of a memory. Reading it into tokens waits until somebody needs them. */
export class Doc {
  private read?: Parsed;
  readonly role: Role;
  readonly title: string;
  constructor(
    readonly path: string,
    readonly sha: string,
    readonly src: string,
    readonly branch: string,
    /** a record of a central memory: what it says is known already */ readonly rec?: { id: string; title: string },
  ) {
    this.title = rec?.title ?? (unmark(/^#\s+(.+)$/m.exec(src)?.[1] ?? "").trim() || path.split("/").at(-1)!.replace(/\.md$/, ""));
    this.role = rec ? "record" : roleOf(path, this.title);
  }
  get p(): Parsed {
    return (this.read ??= parse(this.src));
  }
}

export interface Check {
  id: string;
  tone: "good" | "look";
  title: string;
  text: string;
  places?: { path: string; line: number; text: string }[];
  act?: "connect" | "handoff" | "files";
}
/** Where the reader's own words for this project are kept. */
export interface Desk {
  full: string;
  branch: string;
  folder: string;
  secret: boolean;
  away: boolean;
}

export interface Parts {
  repo: Repo;
  branch: string;
  branches: Branch[];
  gap?: { ahead: number; behind: number };
  entries: Entry[];
  docs: Doc[];
  commits: Commit[];
  notes: { branch: string; path: string; sha: string; src: string }[];
  board?: string;
  desk: Desk;
  /** the rules on the default branch, when that is not the one shown */ baseRules?: string;
  whole: boolean;
  at: number;
  /** the folder of a central memory this project stands in; every path here is counted from it */ root?: string;
  /** the exact commit, when it is not the newest of its branch */ head?: string;
}
export interface Dossier extends Omit<Parts, "notes" | "board" | "docs"> {
  docs: Map<string, Doc>;
  questions: Question[];
  decisions: Decision[];
  works: Work[];
  sessions: Session[];
  cards: Ref[];
  notes: Note[];
  picks: Pick[];
  /** question → the answer that waits for an assistant */ answered: Map<string, Note>;
  connected: boolean;
  checks: Check[];
}

export function buildDossier(x: Parts, now = new Date()): Dossier {
  const docs = new Map(x.docs.map((d) => [d.path, d])),
    of = (...r: Role[]) => x.docs.filter((d) => r.includes(d.role));
  const questions = questionsOf(of("questions"), of("handoff")),
    decisions = decisionsOf(of("decisions", "status", "ideas", "handoff")),
    works = worksOf(of("work", "ideas")),
    sessions = sessionsOf(of("handoff"), now);
  const cards = of("card")
    .map((d) => cardOf(d.path, d.p))
    .filter((r): r is Ref => !!r)
    .sort((a, b) => a.id.localeCompare(b.id));
  const notes = mergeNotes([
    x.notes
      .map((n) => {
        const r = readNote(n.path, n.src);
        return r && { ...r, branch: n.branch, sha: n.sha };
      })
      .filter((n): n is Note & { branch: string; sha: string } => !!n),
  ]);
  const picks = x.board ? readBoard(x.board) : [];
  const read = (p: string) => docs.get(p)?.src,
    // the rules of a central memory send every assistant to what the owner wrote
    connected = !!x.root || ((docs.has("AGENTS.md") || docs.has("CLAUDE.md")) && !rulesWithout(read).length);
  const d: Dossier = {
    ...x,
    docs,
    questions,
    decisions,
    works,
    sessions,
    cards,
    notes,
    picks,
    answered: answersIn(notes),
    connected,
    checks: [],
  };
  d.checks = checksOf(d);
  return d;
}

/** The exact commit everything here was read from. */
export const headOf = (d: { branch: string; branches: Branch[]; head?: string }): string =>
  d.head ?? d.branches.find((b) => b.name === d.branch)?.sha ?? d.branch;
/** Where a file of this project stands in its repository, and the way back; what stands outside of the project has none. */
export const pathIn = (d: { root?: string }, path: string): string => (d.root ? `${d.root}/${path}`.replace(/\/$/, "") : path);
export const pathOut = (d: { root?: string }, full: string): string | undefined =>
  !d.root ? full : full.startsWith(`${d.root}/`) ? full.slice(d.root.length + 1) : undefined;
const answersIn = (notes: Note[]) => {
  const m = new Map<string, Note>();
  for (const n of [...notes].reverse()) if (n.kind === "answer") for (const a of n.answers) m.set(a.id, n);
  return m;
};
/** The same project with other notes; what they answer follows. */
export const withNotes = (d: Dossier, notes: Note[]): Dossier => ({ ...d, notes, answered: answersIn(notes) });

/** Proposals with a code of their own that the reader has not judged yet. */
export const proposals = (d: Dossier): Decision[] =>
  d.decisions.filter((c) => c.state === "proposed" && /^[A-Z]+[\w]*-/.test(c.id) && !d.answered.has(c.id));
/** A question that still waits for the reader: open, and no answer of theirs is on its way. */
export const waiting = (d: Dossier): Question[] =>
  d.questions
    .filter((q) => q.state === "open" && !fresh(d.answered.get(q.id)))
    .sort((a, b) => b.weight - a.weight || (a.date ?? "").localeCompare(b.date ?? ""));
const fresh = (n?: Note) => !!n && n.stage !== "declined";
export const openNotes = (d: Dossier) => d.notes.filter((n) => n.stage === "new" || n.stage === "read" || n.stage === "doing");
export const placesToStart = (d: Dossier): string[] => {
  const root = [...d.docs.keys()].filter((p) => !p.includes("/"));
  const first =
    root.find((p) => /^start_here\.md$/i.test(p)) ??
    root.find((p) => /^project_memory\.md$/i.test(p)) ??
    root.find((p) => /^readme\.md$/i.test(p));
  const rules = root.find((p) => /^agents\.md$/i.test(p)) ?? root.find((p) => /^claude\.md$/i.test(p));
  return [...new Set([first, rules, d.sessions[0]?.place.path].filter((p): p is string => !!p))];
};

/** The page a project introduces itself with; an Arabic one goes before another. */
export const readmeOf = (d: { docs: ReadonlyMap<string, Doc> }): Doc | undefined => {
  const at = [...d.docs.keys()].filter((x) => /^readme(\.ar)?\.md$/i.test(x)).sort((a, b) => b.length - a.length)[0];
  return at === undefined ? undefined : d.docs.get(at);
};
/** What a project says it is: the first sentence of that page that is one, and not a row of badges. */
export const introOf = (d: { docs: ReadonlyMap<string, Doc> }): string => {
  for (const b of readmeOf(d)?.p.blocks ?? []) {
    if (b.t.type !== "paragraph" && b.t.type !== "blockquote") continue;
    const s = textOf(b.t).replace(/\s+/g, " ").trim();
    if ((s.match(/\p{L}{2,}/gu)?.length ?? 0) > 3) return /^.{30,}?[.؟!](?=\s)/.exec(s)?.[0] ?? s;
  }
  return "";
};

/** Resolves "../report/PLAN.md#part" from the file it stands in. */
export function resolve(from: string, href: string): { path: string; hash: string } | undefined {
  if (/^[a-z][a-z+.-]*:/i.test(href) || href.startsWith("//")) return undefined;
  const [raw = "", hash = ""] = href.split("#");
  let path = raw;
  try {
    path = decodeURIComponent(raw);
  } catch {
    /* a stray % stays as it is */
  }
  if (!path) return { path: from, hash: safeDecode(hash) };
  const at = path.startsWith("/") ? [] : from.split("/").slice(0, -1);
  for (const s of path.split("/")) {
    if (s === "..") at.pop();
    else if (s && s !== ".") at.push(s);
  }
  return { path: at.join("/") + (path.endsWith("/") && at.length ? "/" : ""), hash: safeDecode(hash) };
}
/** A link that climbs out of the folder of its project leads to another part of the same memory. */
export function outside(from: string, href: string): boolean {
  let up = from.split("/").length - 1;
  for (const s of href.split("#")[0]!.split("/")) {
    if (s === "..") up--;
    else if (s && s !== ".") up++;
    if (up < 0) return true;
  }
  return href.startsWith("/");
}
const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/** What can be checked without understanding the project: it only reports what it can prove. */
export function checksOf(d: Dossier): Check[] {
  const out: Check[] = [],
    paths = new Set(d.entries.map((e) => e.path)),
    dirs = new Set<string>();
  for (const p of paths) {
    const s = p.split("/");
    for (let i = 1; i < s.length; i++) dirs.add(s.slice(0, i).join("/"));
  }
  if (d.gap && d.branch !== d.repo.base) {
    out.push(
      d.gap.ahead > 0
        ? {
            id: "gap",
            tone: "look",
            title: `الفرع ${d.repo.base} متأخر`,
            text: `العمل الأحدث في ${d.branch}، وفيه ${count(d.gap.ahead, N.edit)} لم تصل إلى ${d.repo.base}. من يفتح ${d.repo.base} يرى صورة قديمة.${d.gap.behind ? ` وفي ${d.repo.base} أيضًا ما ليس في ${d.branch} (${count(d.gap.behind, N.edit)}).` : ""}`,
          }
        : { id: "gap", tone: "good", title: "الفرعان متطابقان", text: `كل ما في ${d.branch} موجود في ${d.repo.base}.` },
    );
  }
  const last = d.commits[0],
    hand = d.sessions[0];
  if (hand?.until && last) {
    const late = daysBetween(toDate(hand.until), toDate(last.date));
    out.push(
      late > 1
        ? {
            id: "handoff",
            tone: "look",
            title: "آخر تسليم أقدم من العمل",
            text: `بينه وبين آخر تعديل ${count(late, N.day)}، وقد ينقصه ما حدث بعده.`,
            act: "handoff",
          }
        : { id: "handoff", tone: "good", title: "آخر تسليم محدّث", text: "تاريخه قريب من تاريخ آخر تعديل." },
    );
  } else if (last)
    out.push({
      id: "handoff",
      tone: "look",
      title: "لا يوجد تسليم مكتوب",
      text: "لم يُعثر على ملف تسليم أو سجل جلسات، فلا يعرف المساعد التالي أين توقف العمل.",
    });
  if (d.whole) {
    const lost: { path: string; line: number; text: string }[] = [];
    for (const doc of d.docs.values()) {
      if (doc.role === "note" || doc.role === "record" || !doc.src.includes("](")) continue;
      for (const l of linksOf(doc.p)) {
        const to = resolve(doc.path, l.href);
        if (!to || to.path === doc.path || (d.root && outside(doc.path, l.href))) continue;
        const p = to.path.replace(/\/$/, "");
        if (p && !paths.has(p) && !dirs.has(p)) lost.push({ path: doc.path, line: l.line, text: l.href });
      }
    }
    out.push(
      lost.length
        ? {
            id: "links",
            tone: "look",
            title: lost.length === 1 ? "رابط لا يصل إلى ملف" : `روابط لا تصل إلى ملف: ${lost.length}`,
            text: "المساعد الذي يتبعها لن يجد شيئًا.",
            places: lost,
          }
        : { id: "links", tone: "good", title: "كل الروابط بين الملفات سليمة", text: "" },
    );
  }
  const unclear = d.questions.filter((q) => q.state === "unclear");
  if (unclear.length)
    out.push({
      id: "unclear",
      tone: "look",
      title: unclear.length === 1 ? "سؤال حالته غير واضحة" : `أسئلة حالتها غير واضحة: ${unclear.length}`,
      text: "آخر ما كُتب عنها لا يقول إن كانت مفتوحة أو مغلقة.",
      places: unclear.map((q) => ({ path: q.life.at(-1)!.place.path, line: q.life.at(-1)!.place.line, text: q.id })),
    });
  if (!d.desk.away)
    out.push(
      d.connected
        ? {
            id: "connect",
            tone: "good",
            title: "المساعدون يقرؤون ملاحظاتك",
            text: "تعليمات المشروع تطلب منهم قراءة مجلد ملاحظاتك في بداية كل جلسة.",
          }
        : {
            id: "connect",
            tone: "look",
            title: "المساعدون لا يعرفون عن ملاحظاتك",
            text: "تعليمات المشروع لا تذكر مجلد ملاحظاتك بعد.",
            act: "connect",
          },
    );
  return out.sort((a, b) => Number(a.tone === "good") - Number(b.tone === "good"));
}

/** The place in a file that a mark such as "report/PLAN.md#L12", "Q-007" or a commit stands for. */
export function aboutOf(
  d: Dossier,
  mark: string,
): { label: string; place?: Place; question?: Question; decision?: Decision; commit?: Commit; ref?: string } {
  const f = /^(.+\.md)(?:#L(\d+))?$/.exec(mark);
  if (f) return { label: d.docs.get(f[1]!)?.title ?? f[1]!, place: { path: f[1]!, line: Number(f[2] ?? 1), section: "" } };
  const question = d.questions.find((q) => q.id === mark);
  if (question) return { label: `السؤال ${mark}`, question };
  const decision = d.decisions.find((q) => q.id === mark);
  if (decision) return { label: `القرار ${mark}`, decision };
  const commit = /^[0-9a-f]{7,40}$/.test(mark) ? d.commits.find((c) => c.sha.startsWith(mark)) : undefined;
  if (commit) return { label: `التعديل «${commit.title}»`, commit };
  const ref = d.cards.find((r) => r.id === mark)?.title ?? d.picks.find((r) => r.id === mark)?.title;
  if (ref) return { label: ref, ref: mark };
  return { label: mark };
}
/** The same as a link that GitHub and this site both follow. It is written for a record that stands one folder deep in the project. */
export function linkTo(d: Dossier, mark: string): string {
  const a = aboutOf(d, mark),
    at =
      a.place ?? a.question?.place ?? a.decision?.place ?? (d.entries.some((e) => e.path === mark) ? { path: mark, line: 1 } : undefined),
    label = a.label.replace(/[[\]]/g, ""),
    link = (to: string) => `[${label}](${to.replace(/\(/g, "%28").replace(/\)/g, "%29")})`,
    note = d.notes.find((n) => n.id === mark);
  if (note) return `[الملاحظة ${mark}](../${HOME}/${mark}.md)`;
  if (at) return link(`../${at.path.split("/").map(encodeURIComponent).join("/")}${at.line > 1 ? `#L${at.line}` : ""}`);
  return a.commit ? link(a.commit.url) : label;
}
export const inHome = (path: string, folder = HOME) => path.startsWith(`${folder}/`) && !path.slice(folder.length + 1).includes("/");
export const isBoard = (path: string, folder = HOME) => path === BOARD.replace(HOME, folder);
export const says = (s: string, q: string) => plain(s).includes(plain(q));
