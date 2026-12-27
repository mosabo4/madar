import { IDBFactory } from "fake-indexeddb";
import { vi } from "vitest";
import type { FakeGitHub } from "./github.mjs";
import { newShelf } from "./setup";

/** Every request of the page is answered by the stand-in, and nothing can leave this computer. */
export function answerFrom(gh: FakeGitHub) {
  globalThis.fetch = (async (to: string, init: RequestInit = {}) => {
    const headers = Object.fromEntries(
      Object.entries((init.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v]),
    );
    await new Promise((r) => setTimeout(r, 0));
    const a = gh.answer(init.method ?? "GET", String(to), headers, init.body as string | undefined);
    if (a === "offline") throw new TypeError("Failed to fetch");
    return new Response(a.json === null ? null : JSON.stringify(a.json), { status: a.status, headers: a.headers });
  }) as typeof fetch;
}
export async function until(ok: () => unknown, ms = 8000): Promise<void> {
  const end = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > end) throw new Error(`waited too long for ${ok}`);
    await new Promise((r) => setTimeout(r, 5));
  }
}

/** The site on a central memory, which it finds by itself. `again`: the same browser on a later visit. */
export async function openCentral(gh: FakeGitHub, o: { again?: boolean; key?: string } = {}) {
  if (!o.again) {
    globalThis.indexedDB = new IDBFactory();
    globalThis.localStorage = newShelf();
  }
  answerFrom(gh);
  vi.resetModules();
  const [store, central, changes, records, save, core, links] = await Promise.all([
    import("../src/state/store"),
    import("../src/state/central"),
    import("../src/state/changes"),
    import("../src/state/records"),
    import("../src/state/save"),
    import("../src/core/memory"),
    import("../src/state/links"),
  ]);
  const settled = () =>
    until(
      () =>
        store.asking.value === 0 &&
        !records.pushing.value &&
        (!!central.now.value?.whole || !!central.lost.value || store.phase.value !== "in") &&
        store.projects.value.every((p) => ["ready", "error"].includes(store.files.value[p.id]?.status ?? "")),
    );
  if (o.again) await store.start();
  else await store.signIn(o.key ?? gh.key);
  await settled();
  const rec = (id: string) => central.memory.value.records.get(id);
  return {
    ...store,
    ...central,
    ...changes,
    ...records,
    saveNote: save.saveNote,
    recordOf: links.recordOf,
    settled,
    rec,
    m: () => central.memory.value,
    all: (type: string) => core.all(central.memory.value, type),
    d: (id: string) => store.files.value[id]!.d!,
    refresh: async () => {
      await store.refresh();
      await settled();
    },
  };
}

/** A browser that has the site open. With `again` it is the same browser on a later visit: what it kept is still there. */
export async function openSite(gh: FakeGitHub, o: { again?: boolean; only?: string[] } = {}) {
  if (!o.again) {
    globalThis.indexedDB = new IDBFactory();
    globalThis.localStorage = newShelf();
  }
  answerFrom(gh);
  vi.resetModules();
  const [store, save, picks, toast, dossier] = await Promise.all([
    import("../src/state/store"),
    import("../src/state/save"),
    import("../src/state/picks"),
    import("../src/state/toast"),
    import("../src/memory/dossier"),
  ]);
  const settled = () =>
    until(() => store.asking.value === 0 && store.projects.value.every((p) => store.files.value[p.id]?.status === "ready"));
  if (o.again) await store.start();
  else {
    await store.signIn(gh.key);
    const all = await store.source.value!.repos(),
      list = o.only ? all.filter((r) => o.only!.includes(r.full)) : all,
      made: Parameters<typeof store.choose>[0] = [];
    for (const r of list) made.push(store.projectFrom(r, made));
    store.choose(made);
  }
  await settled();
  return {
    ...store,
    ...save,
    ...picks,
    ...toast,
    ...dossier,
    settled,
    d: (id: string) => store.files.value[id]!.d!,
    refresh: async () => {
      await store.refresh();
      await settled();
    },
    said: () => toast.toasts.value.at(-1)?.text ?? "",
  };
}
