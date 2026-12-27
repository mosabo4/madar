/** The same numbers every time, so the sky does not jump when the page is opened again. */
export function seeded(from: string | number): () => number {
  let h = typeof from === "number" ? from >>> 0 : 2166136261;
  if (typeof from === "string") for (let i = 0; i < from.length; i++) h = Math.imul(h ^ from.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Most values near zero, a few far away. */
export const bell = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r() * 0.9999)) * Math.cos(6.28318 * r());
