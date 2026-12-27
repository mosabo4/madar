import { isoMinute } from "../words";
import { readMeta } from "./md";
import { HOME } from "./roles";

/**
 * A note is one small file, so two people (or a person and an assistant) never write in the same place at the same time.
 * The keys are English because assistants of every kind read them; the words are the reader's own.
 */
export const KIND = { do: "طلب", fix: "تصحيح", note: "ملاحظة", ask: "سؤال", idea: "فكرة", answer: "جواب" } as const;
export type Kind = keyof typeof KIND;
export const WHEN = { first: "أول شيء في الجلسة القادمة", normal: "عادية", later: "لاحقًا" } as const;
export type When = keyof typeof WHEN;
export const STAGE = { new: "لم تُقرأ بعد", read: "قرأها Claude", doing: "قيد التنفيذ", done: "تمت", declined: "لم تُنفذ" } as const;
export type Stage = keyof typeof STAGE;

export interface Answer {
  id: string;
  text: string;
  accept?: boolean;
  question?: string;
}
export interface Note {
  id: string;
  kind: Kind;
  when: When;
  stage: Stage;
  created: string;
  title: string;
  text: string;
  /** what it is about: "report/PLAN.md#L12", "Q-007", "a1b2c3d" */ about: string[];
  quote?: string;
  refs: string[];
  answers: Answer[];
  reply?: string;
  replied?: string;
  path: string;
  branch?: string;
  sha?: string;
}
export type Draft = Omit<Note, "id" | "stage" | "created" | "path" | "reply" | "replied">;

const REPLY = "## رد Claude",
  ANSWERS = "## الأجوبة";
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
const pick = <T extends string>(v: string, of: Record<T, unknown>, or: T): T => (v in of ? (v as T) : or);
const flat = (s: string) =>
  s
    .replace(/\s*\n\s*/g, " ")
    .replace(/\|/g, "\\|")
    .trim();

export const noteId = (n: number) => `N-${String(n).padStart(3, "0")}`;
export const nextId = (paths: string[]) => noteId(1 + Math.max(0, ...paths.map((p) => Number(/(?:^|\/)N-(\d+)\.md$/.exec(p)?.[1] ?? 0))));
export const notePath = (id: string, folder = HOME) => `${folder}/${id}.md`;

export function titleFrom(text: string): string {
  const first = text
    .trim()
    .split("\n")[0]!
    .replace(/^[#>\-*\s]+/, "")
    .trim();
  if (first.length <= 70) return first.replace(/[.،:]+$/, "");
  const cut = first.slice(0, 70),
    i = cut.lastIndexOf(" ");
  return `${cut.slice(0, i > 30 ? i : 70)}…`;
}

export function writeNote(n: Omit<Note, "path" | "branch" | "sha">): string {
  const q = (v: string) => (/^[\w#./:+ -]+$/.test(v) ? v : JSON.stringify(v));
  const head = ["---", `id: ${n.id}`, `type: ${n.kind}`, `status: ${n.stage}`, `priority: ${n.when}`, `created: ${n.created}`];
  if (n.about.length) head.push(`about: [${n.about.map(q).join(", ")}]`);
  if (n.refs.length) head.push(`references: [${n.refs.map(q).join(", ")}]`);
  if (n.replied) head.push(`replied: ${n.replied}`);
  const body = [head.join("\n"), "---", "", `# ${n.title}`, ""];
  if (n.quote)
    body.push(
      ...n.quote
        .trim()
        .split("\n")
        .map((l) => `> ${l}`),
      "",
    );
  // the title is the first line of the text; repeating it would only make the file longer
  const rest = n.text.trim(),
    first = rest.split("\n")[0]!.trim();
  const more = first.replace(/[.،:]+$/, "") === n.title ? rest.split("\n").slice(1).join("\n").trim() : rest;
  if (more) body.push(more, "");
  if (n.answers.length)
    body.push(
      ANSWERS,
      "",
      "| السؤال | الجواب |",
      "|---|---|",
      ...n.answers.map((a) => `| ${a.id} | ${a.accept ? `يُعتمد القرار المؤقت${a.text ? `. ${flat(a.text)}` : ""}` : flat(a.text)} |`),
      "",
    );
  if (n.reply) body.push(REPLY, "", n.reply.trim(), "");
  return body.join("\n");
}

export function readNote(path: string, src: string): Note | undefined {
  const name = /(?:^|\/)(N-\d+)\.md$/.exec(path)?.[1];
  if (!name) return undefined;
  const { meta, body } = readMeta(src.replace(/\r\n/g, "\n"));
  const cut = body.search(/^##\s*(رد Claude|رد كلاود|الرد|Reply)\s*$/m),
    mine = cut >= 0 ? body.slice(0, cut) : body,
    reply =
      cut >= 0
        ? body
            .slice(cut)
            .replace(/^.*\n?/, "")
            .trim()
        : "";
  const at = mine.search(/^##\s*الأجوبة\s*$/m),
    text = (at >= 0 ? mine.slice(0, at) : mine).trim(),
    answers: Answer[] = [];
  if (at >= 0)
    for (const l of mine.slice(at).split("\n")) {
      const m = /^\|\s*([A-Z][\w-]*)\s*\|\s*(.*?)\s*\|\s*$/.exec(l);
      if (m) {
        const v = m[2]!.replace(/\\\|/g, "|"),
          ok = /^يُعتمد القرار المؤقت/.test(v);
        answers.push({ id: m[1]!, text: ok ? v.replace(/^يُعتمد القرار المؤقت[.\s]*/, "") : v, ...(ok ? { accept: true } : {}) });
      }
    }
  const lines = text.split("\n"),
    title = /^#\s+(.*)$/.exec(lines[0] ?? "")?.[1]?.trim() ?? titleFrom(text),
    rest = lines[0]?.startsWith("# ") ? lines.slice(1).join("\n").trim() : text;
  const quote = /^(?:>.*(?:\n|$))+/.exec(rest)?.[0];
  return {
    id: one(meta.id) || name,
    kind: pick(one(meta.type), KIND, "note"),
    when: pick(one(meta.priority), WHEN, "normal"),
    stage: pick(one(meta.status), STAGE, reply ? "done" : "new"),
    created: one(meta.created),
    title,
    text: (quote ? rest.slice(quote.length) : rest).trim(),
    about: many(meta.about),
    ...(quote ? { quote: quote.replace(/^> ?/gm, "").trim() } : {}),
    refs: many(meta.references),
    answers,
    ...(reply ? { reply } : {}),
    ...(one(meta.replied) ? { replied: one(meta.replied) } : {}),
    path,
  };
}
export const stamp = (d = new Date()) => isoMinute(d);

/** The same note may stand on two branches at different stages: the furthest one is the truth. */
const RANK: Record<Stage, number> = { new: 0, read: 1, doing: 2, declined: 3, done: 3 };
export function mergeNotes(lists: Note[][]): Note[] {
  const by = new Map<string, Note>();
  for (const n of lists.flat()) {
    const had = by.get(n.path);
    if (!had || RANK[n.stage] > RANK[had.stage] || (RANK[n.stage] === RANK[had.stage] && (n.reply?.length ?? 0) > (had.reply?.length ?? 0)))
      by.set(n.path, n);
  }
  return [...by.values()].sort((a, b) => b.created.localeCompare(a.created) || b.id.localeCompare(a.id));
}

/** What an assistant is told about this folder. Written once, next to the first note. */
export const GUIDE = `# ملاحظات صاحب المشروع

هذا المجلد يكتبه صاحب المشروع من موقع الذاكرة. كل ملف \`N-*.md\` ملاحظة واحدة، وهي توجيه مباشر منه.

## في بداية كل جلسة
1. اقرأ الملاحظات التي حالتها \`status: new\`، وابدأ بما أولويته \`priority: first\`.
2. اقرأ [المراجع البصرية المختارة](references.md) قبل أي عمل بصري.
3. نفّذ ما في كل ملاحظة ضمن قواعد المستودع. إذا تعارضت ملاحظة مع قرار معتمد فاذكر التعارض في ردك ولا تنفذ.

## عند الرد
- غيّر \`status\` إلى \`read\` أو \`doing\` أو \`done\` أو \`declined\`، وأضف \`replied: YYYY-MM-DD HH:MM\`.
- اكتب ردك في آخر الملف تحت العنوان \`## رد Claude\`: ما نفذته، وأين، وما لم تتحقق منه.
- لا تعدّل نص الملاحظة ولا تحذف الملف.

## أنواع الملاحظات
| type | المقصود |
|---|---|
| do | طلب تنفيذ |
| fix | تصحيح خطأ |
| note | معلومة أو توضيح |
| ask | سؤال يحتاج جوابًا في الرد |
| idea | فكرة للدراسة، ولا تُنفذ قبل الاتفاق عليها |
| answer | أجوبة عن أسئلة أو مقترحات مسجلة في الذاكرة. طبّقها وحدّث ملفاتها |

المفتاح \`about\` يدل على موضوع الملاحظة: ملف وسطر، أو رقم سؤال أو قرار، أو رقم تعديل.
`;
/** The lines that make every assistant read the folder. Shown to the reader word for word before anything is written. */
export const POINTER = `## ملاحظات صاحب المشروع
في بداية كل جلسة اقرأ [${HOME}/README.md](${HOME}/README.md)، ثم كل ملاحظة في المجلد حالتها \`new\`، ونفّذها ورُدّ عليها كما يشرح الملف.
`;
const isConnected = (rules: string) => rules.includes(`${HOME}/`);
/** The rules an assistant reads first that do not speak of the folder yet: AGENTS.md, and CLAUDE.md unless it leads there by itself. */
export function rulesWithout(read: (path: string) => string | undefined): string[] {
  const agents = read("AGENTS.md"),
    claude = read("CLAUDE.md"),
    alone = claude !== undefined && !(agents !== undefined && /AGENTS\.md/.test(claude));
  return [...(agents !== undefined && !isConnected(agents) ? ["AGENTS.md"] : []), ...(alone && !isConnected(claude) ? ["CLAUDE.md"] : [])];
}
