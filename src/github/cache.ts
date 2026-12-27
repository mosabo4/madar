/**
 * What was read from GitHub, kept in this browser: a file version never changes, so it is downloaded once; a list is asked for again
 * with its mark (ETag) and costs nothing when it is the same. Private windows may refuse storage: then everything works, only slower.
 */
const NAME = "madar",
  VERSION = 1;
type Shelf = "blobs" | "lists" | "bytes";
let opening: Promise<IDBDatabase | null> | undefined;

function open(): Promise<IDBDatabase | null> {
  return (opening ??= new Promise((done) => {
    try {
      const r = indexedDB.open(NAME, VERSION);
      r.onupgradeneeded = () => {
        for (const s of ["blobs", "lists", "bytes"] satisfies Shelf[])
          if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s);
      };
      r.onsuccess = () => {
        r.result.onversionchange = () => r.result.close();
        done(r.result);
      };
      r.onerror = r.onblocked = () => done(null);
    } catch {
      done(null);
    }
  }));
}

/** what this visit read or wrote; the rest may be old */
const used = new Set<string>();
export async function get<T>(shelf: Shelf, key: string): Promise<T | undefined> {
  used.add(`${shelf}:${key}`);
  const db = await open();
  if (!db) return undefined;
  return new Promise((done) => {
    try {
      const r = db.transaction(shelf).objectStore(shelf).get(key);
      r.onsuccess = () => done(r.result as T | undefined);
      r.onerror = () => done(undefined);
    } catch {
      done(undefined);
    }
  });
}
export async function put(shelf: Shelf, key: string, value: unknown): Promise<void> {
  used.add(`${shelf}:${key}`);
  const db = await open();
  if (!db) return;
  await new Promise<void>((done) => {
    try {
      const t = db.transaction(shelf, "readwrite");
      t.objectStore(shelf).put(value, key);
      t.oncomplete = () => done();
      t.onerror = t.onabort = () => done();
    } catch {
      done();
    }
  });
}
/** Many at once, in one go: a memory of a thousand small files opens as fast as one large file. */
export async function getMany<T>(shelf: Shelf, keys: readonly string[]): Promise<Map<string, T>> {
  const out = new Map<string, T>(),
    db = keys.length ? await open() : null;
  for (const k of keys) used.add(`${shelf}:${k}`);
  if (!db) return out;
  await new Promise<void>((done) => {
    try {
      const t = db.transaction(shelf),
        s = t.objectStore(shelf);
      t.oncomplete = () => done();
      t.onerror = t.onabort = () => done();
      for (const k of keys) {
        const r = s.get(k);
        r.onsuccess = () => {
          if (r.result !== undefined) out.set(k, r.result as T);
        };
      }
    } catch {
      done();
    }
  });
  return out;
}
export async function putMany(shelf: Shelf, list: readonly (readonly [string, unknown])[]): Promise<void> {
  const db = list.length ? await open() : null;
  for (const [k] of list) used.add(`${shelf}:${k}`);
  if (!db) return;
  await new Promise<void>((done) => {
    try {
      const t = db.transaction(shelf, "readwrite"),
        s = t.objectStore(shelf);
      for (const [k, v] of list) s.put(v, k);
      t.oncomplete = () => done();
      t.onerror = t.onabort = () => done();
    } catch {
      done();
    }
  });
}
/** Lets go of file versions and lists that nobody reads any more. What a project holds now stays, and so does all that this visit opened. */
export async function sweep(still: ReadonlySet<string>): Promise<number> {
  const db = await open();
  if (!db) return 0;
  let n = 0;
  for (const shelf of ["blobs", "lists", "bytes"] satisfies Shelf[])
    await new Promise<void>((done) => {
      try {
        const t = db.transaction(shelf, "readwrite"),
          s = t.objectStore(shelf),
          all = s.getAllKeys();
        t.oncomplete = () => done();
        t.onerror = t.onabort = () => done();
        all.onsuccess = () => {
          for (const k of all.result)
            if (!used.has(`${shelf}:${String(k)}`) && !still.has(String(k))) {
              s.delete(k);
              n++;
            }
        };
      } catch {
        done();
      }
    });
  return n;
}
/** Signing out takes everything along. */
export async function wipe(): Promise<void> {
  const db = await open();
  db?.close();
  opening = undefined;
  await new Promise<void>((done) => {
    try {
      const r = indexedDB.deleteDatabase(NAME);
      r.onsuccess = r.onerror = r.onblocked = () => done();
    } catch {
      done();
    }
  });
}
