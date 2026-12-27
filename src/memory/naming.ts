import { plain } from "../words";

/** What a repository name says when its dashes and joined words are read apart. */
export const readable = (name: string) =>
  name
    .replace(/[-_]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();

const GENERIC =
  /^(readme|index|memory|shared memory|project|docs?|اقراني|الذاكره|ذاكره المشروع|ذاكره المشروع المشتركه|الذاكره المشتركه|المشروع)$/;
const tight = (s: string) => plain(s).replace(/[\s_-]+/g, "");
/** «مرسى الواحة | ذاكرة المشروع» holds a name and what it is; both are kept, the name first, and Arabic before its translation. */
export function namesIn(title: string, repo: string): string[] {
  const parts = title
    .replace(/\p{Extended_Pictographic}|\uFE0F/gu, "")
    .split(/\s*[|｜]\s*|\s+[—–-]\s+|:\s+|\s*[()]\s*/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1 && (s.length <= 30 || tight(s) === tight(repo)) && !GENERIC.test(plain(s)));
  const own = parts.map((s) => (tight(s) === tight(repo) && !/\s/.test(s) ? readable(repo) : s)),
    arabic = (s: string) => /[\u0600-\u06FF]/.test(s);
  return [...own.filter(arabic), ...own.filter((s) => !arabic(s))];
}
/** A project is called what its README calls it. When two begin alike, the later one takes the part that tells it apart. */
export function callAll(list: { id: string; repo: string; title: string }[], taken: string[] = []): Map<string, string> {
  const used = new Set(taken.map(plain)),
    out = new Map<string, string>();
  for (const x of list) {
    const name = [...namesIn(x.title, x.repo), readable(x.repo)].find((s) => !used.has(plain(s))) ?? readable(x.repo);
    used.add(plain(name));
    out.set(x.id, name);
  }
  return out;
}
