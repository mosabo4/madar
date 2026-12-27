/** Small things this browser remembers. A private window may refuse; then they last as long as the page. */
const held = new Map<string, string>(),
  ROOT = "madar:";
export function keep(name: string, value: unknown): void {
  const s = JSON.stringify(value);
  held.set(name, s);
  try {
    localStorage.setItem(ROOT + name, s);
  } catch {
    /* the copy in memory serves this visit */
  }
}
export function recall<T>(name: string, or: T): T {
  let s = held.get(name) ?? null;
  try {
    s = localStorage.getItem(ROOT + name) ?? s;
  } catch {
    /* the same */
  }
  if (s === null) return or;
  try {
    return JSON.parse(s) as T;
  } catch {
    return or;
  }
}
export function forget(name: string): void {
  held.delete(name);
  try {
    localStorage.removeItem(ROOT + name);
  } catch {
    /* the same */
  }
}
export function forgetAll(but: string[] = []): void {
  for (const k of [...held.keys()]) if (!but.includes(k)) held.delete(k);
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(ROOT) && !but.includes(k.slice(ROOT.length))) localStorage.removeItem(k);
  } catch {
    /* the same */
  }
}
/** Tells which of them another tab of this browser has just changed. */
export function onElsewhere(tell: (name: string) => void): void {
  addEventListener("storage", (e) => {
    if (e.key?.startsWith(ROOT)) {
      held.delete(e.key.slice(ROOT.length));
      tell(e.key.slice(ROOT.length));
    }
  });
}
