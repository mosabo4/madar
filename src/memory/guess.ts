import { all, str, strings, type Memory } from "../core/memory";
import { keysOf, stem, wordsOf } from "../core/text";
import { plain } from "../words";

/** Where a few written words most likely belong, told by the words themselves. It is a first proposal; the reader has the last word. */
export interface Guess {
  /** kinds of records, the likeliest first */ types: string[];
  project?: string;
  domain?: string;
}
const CUES: [string, RegExp][] = [
  ["rule", /(?:^|\s)(?:دائم|ابد|ممنوع|يجب|لازم|لا تستخدم|لا تضف|لا تحذف|لا تكتب|لا تعدل|لا تسوي|تجنب|حافظ على|always|never|must|avoid)/],
  ["decision", /(?:^|\s)(?:قرر|قررت|اعتمد|اعتمدت|اخترت|استقر|decided|decision)/],
  ["task", /(?:^|\s)(?:مهمه|اصلح|صلح|اضف|جهز|ارسل|راجع|انشر|حدث|نفذ|todo|fix|add|update)/],
  ["issue", /(?:^|\s)(?:مشكله|خطا|لا يعمل|ما يشتغل|تعطل|يعلق|bug|error|broken)/],
  ["lesson", /(?:^|\s)(?:تعلمت|الدرس|درس|لاحظت ان|المره الجايه|المره القادمه|lesson)/],
  ["question", /[؟?]\s*$/],
  ["showcase", /(?:^|\s)(?:اعجبني|عجبني|ما عجبني|لم يعجبني|حلو|سيئ|liked|ugly)/],
  ["idea", /(?:^|\s)(?:فكره|ممكن|نقدر|اقترح|لو كان|ليت|ماذا لو|idea|maybe|could)/],
];
const LINK = /https?:\/\/\S+/g;
export function guess(m: Memory, text: string): Guess {
  const t = plain(text),
    words = new Set(keysOf(text)),
    types = CUES.flatMap(([type, cue]) => (cue.test(t) && m.schemas.has(type) ? [type] : [])),
    rest = text.replace(LINK, "").trim();
  // an address with hardly a word beside it is something to keep, not something to do
  if (LINK.test(text) && wordsOf(rest).length < 8) types.unshift("resource");
  LINK.lastIndex = 0;
  const project = all(m, "project").find((p) =>
      [p.title, ...strings(p.data.aliases)].some((n) => plain(n).length > 2 && t.includes(plain(n))),
    )?.id,
    [best] = all(m, "domain")
      .map((d) => ({ id: d.id, n: [d.title, ...strings(d.data.words)].reduce((n, w) => n + (fits(w, words, t) ? 1 : 0), 0) }))
      .filter((d) => d.n > 0)
      .sort((a, b) => b.n - a.n);
  return {
    types: [...new Set(types.length ? types : ["note"])].filter((x) => m.schemas.has(x)),
    ...(project ? { project } : {}),
    ...(best ? { domain: best.id } : {}),
  };
}
const fits = (w: string, words: ReadonlySet<string>, t: string) => {
  const p = plain(w);
  return p.includes(" ") ? t.includes(p) : words.has(stem(p)) || words.has(p);
};
/** What a kind of record says of one of its choices: the schema tells them in one passage, each after its name. */
export function sayOf(description: string | undefined, name: string): string {
  const at = description?.indexOf(`${name}:`) ?? -1;
  if (at < 0) return "";
  const rest = description!.slice(at + name.length + 1),
    end = rest.search(/\.\s|\.$/);
  return str(end < 0 ? rest : rest.slice(0, end)).trim();
}
