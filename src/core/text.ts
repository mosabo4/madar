import { plain } from "../words";

/** Words as they are compared: spelling without its accidents, and Arabic words without what is glued to them. */
const FRONT = /^(?:وال|بال|كال|فال|ولل|لل|ال)(?=.{2})/,
  BACK = /(?:يه|هما|كما|ها|هم|كم|نا|ات|ين|ون|ان|ه|ي)$/;
export function stem(w: string): string {
  if (!/[\u0600-\u06ff]/.test(w)) return w.length > 4 ? w.replace(/(?:ing|ies|es|ed|s)$/, "") : w;
  let s = w.length > 4 ? w.replace(FRONT, "") : w;
  if (s.length > 4) s = s.replace(/^[وفبل](?=.{4})/, "");
  if (s.length > 4) s = s.replace(BACK, "");
  return s;
}
const SMALL = new Set(
  (
    "من في على الى الي عن مع او ثم ان انه انها هو هي هذا هذه ذلك تلك التي الذي الذين ما لا لم لن قد كل بعد قبل عند اذا كما بين حتى غير اي به بها له لها فيه فيها عليه عليها منه منها كان كانت يكون تكون الا بلا دون " +
    "the a an of to in on for and or is are be with by as at from it its this that not no"
  ).split(" "),
);
export const wordsOf = (s: string): string[] => plain(s).match(/[\p{L}\p{N}][\p{L}\p{N}_.-]*/gu) ?? [];
export const keysOf = (s: string): string[] =>
  wordsOf(s)
    .filter((w) => w.length > 1 && !SMALL.has(w))
    .map(stem);
export const bagOf = (s: string): ReadonlySet<string> => new Set(keysOf(s));
/** How much two passages say the same: 0 nothing, 1 the same words. */
export function alike(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  if (!a.size || !b.size) return 0;
  const [x, y] = a.size < b.size ? [a, b] : [b, a];
  let n = 0;
  for (const w of x) if (y.has(w)) n++;
  return (2 * n) / (a.size + b.size);
}
/** About how many tokens a passage costs an assistant. Every model counts in its own way, so this is said to be an estimate wherever it is shown. */
export function tokensOf(s: string): number {
  let arabic = 0,
    latin = 0,
    other = 0;
  for (const c of s) {
    const n = c.codePointAt(0)!;
    if (n >= 0x600 && n <= 0x6ff) arabic++;
    else if ((n >= 65 && n <= 90) || (n >= 97 && n <= 122)) latin++;
    else if (n > 32) other++;
  }
  return Math.ceil(arabic / 2.5 + latin / 3.8 + other / 1.9);
}
export const fold = (s: string) => s.replace(/\s+/g, " ").trim();
