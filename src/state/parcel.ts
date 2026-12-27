import { parcelOf, type Parcel } from "../memory/link";

/**
 * What the share menu of a phone handed over. The program that keeps the site in the browser (vite.config.ts) puts it into this box,
 * because a site without a server cannot receive anything itself. It stays there until its window is closed, so signing in first loses nothing.
 */
const BOX = "madar-parcel";
export interface Arrival extends Parcel {
  files: File[];
}

/** `#/share?url=…&text=…` hands over as well: that is what a shortcut on an iPhone can open. */
export async function openParcel(q: Record<string, string>): Promise<Arrival | undefined> {
  if (q.url || q.text || q.title) return { ...parcelOf(q), files: [] };
  try {
    const box = await caches.open(BOX),
      at = await box.match("./parcel/words");
    if (!at) return undefined;
    const w = (await at.json()) as Partial<Parcel> & { n?: number },
      files: File[] = [];
    for (let i = 0; i < (w.n ?? 0); i++) {
      const f = await box.match(`./parcel/${i}`);
      if (f) {
        const b = await f.blob();
        files.push(new File([b], decodeURIComponent(f.headers.get("X-Name") ?? "") || "صورة", { type: b.type }));
      }
    }
    const p = parcelOf(w);
    return files.length || p.url || p.text || p.title ? { ...p, files } : undefined;
  } catch {
    return undefined;
  }
}
export async function dropParcel(): Promise<void> {
  try {
    await caches.delete(BOX);
  } catch {
    /* there is none */
  }
}
