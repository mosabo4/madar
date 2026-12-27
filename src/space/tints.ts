/** Star colours. Each project keeps one, and it is always shown together with the project's name. */
export const TINTS = {
  violet: { name: "بنفسجي", hex: "#B3A8FF" },
  ice: { name: "جليدي", hex: "#8FD3FF" },
  rose: { name: "وردي", hex: "#FF9FB6" },
  mint: { name: "نعناعي", hex: "#8FEBC4" },
  sand: { name: "رملي", hex: "#F3D9A0" },
  lilac: { name: "ليلكي", hex: "#E3A6FF" },
  sky: { name: "سماوي", hex: "#7FA8FF" },
  coral: { name: "مرجاني", hex: "#FFB08A" },
} as const;
export type Color = keyof typeof TINTS;
export const COLORS = Object.keys(TINTS) as Color[];
export const tintOf = (c?: string) => TINTS[c as Color] ?? TINTS.violet;
/** A page part that belongs to a project carries its colour. */
export const wear = (c?: string) => ({ "--tint": tintOf(c).hex }) as Record<string, string>;
/**
 * The same colours where the colour alone tells one project from another, as in the timeline: further apart than the stars are, also for
 * eyes that see red and green alike. The first five differ most. A new colour is measured before it is added.
 */
const MARKS: Record<Color, string> = {
  violet: "#7F6EAF",
  ice: "#79B8ED",
  rose: "#F18DB5",
  mint: "#43B966",
  sand: "#E5C226",
  lilac: "#C751D9",
  sky: "#058DFA",
  coral: "#AB6646",
};
export const mark = (c?: string) => ({ "--tint": MARKS[c as Color] ?? MARKS.violet }) as Record<string, string>;
export type Rgb = readonly [number, number, number];
export const rgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
export const GOLD = rgb("#FFC24A"),
  HOT = rgb("#FF6B3D"),
  RAY = rgb("#FFDF8E"),
  PALE = rgb("#CFC6FF"),
  EMBER = rgb("#FF5A2E"),
  WHITE: Rgb = [1, 1, 1];
