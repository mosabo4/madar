import { isPicture, safeUrl, siteOf, type Ref } from "./refs";
import { HOME } from "./roles";

/** The references chosen for one project, written so that an assistant reads them as easily as this page does. */
export const RANKS = { lead: "نعتمد عليها", hint: "نستلهم منها", avoid: "نتجنبها" } as const;
export type Rank = keyof typeof RANKS;
export const LIKES = ["الألوان", "التخطيط", "الخط", "الحركة", "الفكرة", "الرسم", "ترتيب المعلومات", "الأسلوب العام"] as const;
export interface Pick {
  id: string;
  title: string;
  rank: Rank;
  likes: string[];
  say: string;
  url: string;
  picture?: string;
  /** picture kept in this project */ file?: string;
  card?: string;
  added: string;
}
export const BOARD = `${HOME}/references.md`;
export const PICTURES = `${HOME}/pictures`;
export const own = (id: string) => /^R-\d+$/.test(id);
export const nextOwn = (picks: Pick[]) =>
  `R-${String(1 + Math.max(0, ...picks.map((p) => Number(/^R-(\d+)$/.exec(p.id)?.[1] ?? 0)))).padStart(3, "0")}`;

const WHAT: Record<Rank, string> = {
  lead: "هذه المراجع هي الأساس. طبّق ما يعجب صاحب المشروع في كل واحد منها.",
  hint: "تُؤخذ منها أفكار، دون الالتزام بشكلها.",
  avoid: "لا تستخدم هذا الأسلوب.",
};
const line = (s: string) => s.replace(/\s*\n\s*/g, " ").trim();

export function writeBoard(picks: Pick[], day: string): string {
  const out = ["# المراجع البصرية المختارة", "", `اختارها صاحب المشروع من موقع الذاكرة. آخر تحديث ${day}. اقرأها قبل أي عمل بصري.`, ""];
  for (const rank of Object.keys(RANKS) as Rank[]) {
    const of = picks.filter((p) => p.rank === rank);
    if (!of.length) continue;
    out.push(`## ${RANKS[rank]}`, "", WHAT[rank], "");
    for (const p of of) {
      out.push(`### ${p.id} | ${line(p.title)}`, "");
      if (p.likes.length) out.push(`- ${rank === "avoid" ? "لا يعجبني" : "يعجبني"}: ${p.likes.join("، ")}`);
      if (p.say) out.push(`- قال: ${line(p.say)}`);
      if (p.file) out.push(`- الصورة: [${p.file.split("/").at(-1)}](${p.file.replace(`${HOME}/`, "")})`);
      if (p.url) out.push(`- المصدر: <${p.url}>`);
      if (p.card) out.push(`- البطاقة: <${p.card}>`);
      if (p.picture) out.push(`- معاينة: <${p.picture}>`);
      out.push(`- أضيف: ${p.added}`, "");
    }
  }
  if (!picks.length) out.push("لا توجد مراجع مختارة الآن.", "");
  return out.join("\n");
}

export function readBoard(src: string): Pick[] {
  const out: Pick[] = [];
  let rank: Rank | undefined, p: Pick | undefined;
  for (const l of src.replace(/\r\n/g, "\n").split("\n")) {
    const h2 = /^##\s+(.*?)\s*$/.exec(l);
    if (h2) {
      rank = (Object.keys(RANKS) as Rank[]).find((r) => RANKS[r] === h2[1]);
      p = undefined;
      continue;
    }
    const h3 = /^###\s+(\S+)\s*\|\s*(.*?)\s*$/.exec(l);
    if (h3 && rank) {
      p = { id: h3[1]!, title: h3[2]!, rank, likes: [], say: "", url: "", added: "" };
      out.push(p);
      continue;
    }
    const kv = /^-\s+(يعجبني|لا يعجبني|قال|الصورة|المصدر|البطاقة|معاينة|أضيف)\s*:\s*(.*)$/.exec(l);
    if (!kv || !p) continue;
    const v = kv[2]!.trim(),
      link = /<([^>]+)>/.exec(v)?.[1] ?? v;
    if (kv[1]!.endsWith("يعجبني"))
      p.likes = v
        .split("،")
        .map((x) => x.trim())
        .filter(Boolean);
    else if (kv[1] === "قال") p.say = v;
    else if (kv[1] === "الصورة") {
      const f = /\]\(([^)]+)\)/.exec(v)?.[1];
      if (f) p.file = `${HOME}/${f}`;
    } else if (kv[1] === "المصدر") p.url = safeUrl(link);
    else if (kv[1] === "البطاقة") p.card = safeUrl(link);
    else if (kv[1] === "معاينة") {
      const u = safeUrl(link);
      if (isPicture(u)) p.picture = u;
    } else if (kv[1] === "أضيف") p.added = v;
  }
  return out;
}

const said = (p: Pick) => [p.id, p.title, p.rank, p.likes.join("،"), p.say, p.url, p.picture ?? "", p.file ?? "", p.card ?? ""].join("\n");
export const samePick = (a: Pick | undefined, b: Pick | undefined) => (a && b ? said(a) === said(b) : a === b);
/** Which choices differ between two lists, counting those that were let go. */
export const changedPicks = (was: Pick[], now: Pick[]) =>
  now.filter(
    (x) =>
      !samePick(
        x,
        was.find((y) => y.id === x.id),
      ),
  ).length + was.filter((x) => !now.some((y) => y.id === x.id)).length;
/**
 * The same board changed in two places: here, from `was` to `mine`, and on another device, where it is `theirs` by now.
 * What was touched here counts; everything else stays as the other device left it.
 */
export function mergePicks(was: Pick[], mine: Pick[], theirs: Pick[]): Pick[] {
  const of = (l: Pick[], id: string) => l.find((p) => p.id === id);
  const kept = theirs.flatMap((t) => {
    const m = of(mine, t.id),
      w = of(was, t.id);
    return m ? [samePick(m, w) ? t : m] : w ? [] : [t];
  });
  return [...kept, ...mine.filter((m) => !of(theirs, m.id) && !samePick(m, of(was, m.id)))];
}

/** A pick the reader brought along, as a reference like any other. */
export const refOfPick = (p: Pick): Ref => ({
  id: p.id,
  title: p.title,
  source: siteOf(p.url),
  url: p.url,
  preview: p.picture ?? p.url,
  ...(p.picture ? { picture: p.picture } : {}),
  ...(p.file ? { file: p.file } : {}),
  place: "",
  kind: "",
  form: "",
  technique: "",
  group: "أضفتها أنت",
  weight: "",
  words: [],
  rights: "",
  fit: "",
  date: p.added,
  parts: [],
});

/** The choice in a few sentences: what to take from which reference. */
export function brief(picks: Pick[]): string[] {
  const out: string[] = [],
    use = picks.filter((p) => p.rank !== "avoid");
  for (const like of LIKES) {
    const of = use.filter((p) => p.likes.includes(like));
    if (of.length) out.push(`${like} من ${of.map((p) => p.title).join(" و")}`);
  }
  const no = picks.filter((p) => p.rank === "avoid");
  if (no.length) out.push(`دون أسلوب ${no.map((p) => p.title).join(" و")}`);
  return out;
}
