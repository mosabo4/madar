/** Design tokens in the open format of the W3C community group: groups of names, each with $value, and $type and $description where they help. */
export interface Token {
  /** color.red.dark */ name: string;
  type: string;
  value: string;
  note: string;
}
const word = (v: unknown): string =>
  typeof v === "string"
    ? v
    : typeof v === "number" || typeof v === "boolean"
      ? String(v)
      : Array.isArray(v)
        ? v.map(word).join(", ")
        : v && typeof v === "object"
          ? "value" in v && "unit" in v
            ? `${word((v as { value: unknown }).value)}${word((v as { unit: unknown }).unit)}`
            : Object.entries(v)
                .map(([k, x]) => `${k} ${word(x)}`)
                .join("، ")
          : "";
export function tokensIn(json: string): Token[] {
  let root: unknown;
  try {
    root = JSON.parse(json);
  } catch {
    return [];
  }
  const out: Token[] = [],
    walk = (v: unknown, name: string[], type: string) => {
      if (!v || typeof v !== "object" || Array.isArray(v)) return;
      const g = v as Record<string, unknown>,
        own = typeof g.$type === "string" ? g.$type : type;
      if ("$value" in g) {
        out.push({
          name: name.join("."),
          type: own,
          value: word(g.$value),
          note: typeof g.$description === "string" ? g.$description : "",
        });
        return;
      }
      for (const [k, x] of Object.entries(g)) if (!k.startsWith("$")) walk(x, [...name, k], own);
    };
  walk(root, [], "");
  // an alias such as {color.red} is shown with what it stands for
  const by = new Map(out.map((t) => [t.name, t.value]));
  const real = (v: string, deep = 0): string =>
    deep > 6 ? v : v.replace(/\{([^{}]+)\}/g, (all, n: string) => (by.has(n) ? real(by.get(n)!, deep + 1) : all));
  return out.map((t) => ({ ...t, value: real(t.value) }));
}
export const colorsOf = (ts: Token[]) => ts.filter((t) => t.type === "color" || /^#[0-9a-f]{3,8}$/i.test(t.value));
/** The values of an identity in a few lines, for a context. */
export function tell(ts: Token[]): string[] {
  const groups = new Map<string, Token[]>();
  for (const t of ts) {
    const g = t.name.split(".")[0]!;
    groups.set(g, [...(groups.get(g) ?? []), t]);
  }
  return [...groups].map(
    ([g, list]) =>
      `${g}: ${list.map((t) => `${t.name.split(".").slice(1).join(".") || t.name} ${t.value}${t.note ? ` (${t.note})` : ""}`).join("؛ ")}`,
  );
}
