import "fake-indexeddb/auto";

/** What a browser keeps between visits, as plain as it gets. */
export function newShelf(): Storage {
  const m = new Map<string, string>(),
    api = {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, String(v)),
      removeItem: (k: string) => void m.delete(k),
      clear: () => m.clear(),
      key: (i: number) => [...m.keys()][i] ?? null,
    };
  return new Proxy(api, {
    get: (t, k) => (k === "length" ? m.size : k in t ? t[k as keyof typeof t] : m.get(String(k))),
    ownKeys: () => [...m.keys()],
    getOwnPropertyDescriptor: (_, k) => (m.has(String(k)) ? { value: m.get(String(k)), enumerable: true, configurable: true } : undefined),
  }) as unknown as Storage;
}
Object.defineProperty(globalThis, "localStorage", { value: newShelf(), configurable: true, writable: true });
