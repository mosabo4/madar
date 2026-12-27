import { useEffect, useState } from "preact/hooks";
import type { Dossier } from "../memory/dossier";
import { central } from "../state/central";
import { source } from "../state/store";

const TYPE: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
  avif: "image/avif",
};
export const typeOf = (path: string) => TYPE[path.split(".").at(-1)?.toLowerCase() ?? ""];
const urls = new Map<string, Promise<string>>();
/** A picture of a private project is read with the key and shown from memory; it never gets a public address. */
export function pictureOf(full: string, sha: string, path: string): Promise<string> {
  const key = `${full}:${sha}`,
    had = urls.get(key);
  if (had) return had;
  const s = source.value;
  if (!s) return Promise.reject(new Error("closed"));
  const job = s
    .bytes(full, sha)
    .then((b) => URL.createObjectURL(new Blob([b as Uint8Array<ArrayBuffer>], { type: typeOf(path) ?? "application/octet-stream" })));
  job.catch(() => urls.delete(key));
  urls.set(key, job);
  return job;
}
type Shown = { url?: string; lost: boolean };
/** `sha`: undefined when no such file exists; a mark of this page while the file is still on its way to GitHub. */
function usePicture(full: string | undefined, sha: string | undefined, path: string | undefined): Shown {
  const [s, set] = useState<Shown>({ lost: false });
  useEffect(() => {
    if (!path || !full) return;
    if (!sha) {
      set({ lost: true });
      return;
    }
    if (sha.startsWith("here-")) return;
    let on = true;
    set({ lost: false });
    pictureOf(full, sha, path).then(
      (url) => on && set({ url, lost: false }),
      () => on && set({ lost: true }),
    );
    return () => {
      on = false;
    };
  }, [full, sha, path]);
  return s;
}
export function useRepoPicture(d: Dossier | undefined, path: string | undefined, sha?: string): Shown {
  const e = path ? d?.entries.find((x) => x.path === path) : undefined;
  return usePicture(d?.repo.full, sha ?? e?.sha, path);
}
const Shown = ({ s, path, alt, class: c }: { s: Shown; path: string; alt: string; class?: string | undefined }) =>
  s.lost ? (
    <span class="lostpic">
      لم تُعثر على الصورة <span class="ltr">{path}</span>
    </span>
  ) : s.url ? (
    <img src={s.url} alt={alt} class={c} decoding="async" />
  ) : (
    <span class={`ghost ${c ?? "picghost"}`} aria-hidden />
  );
export const RepoPicture = ({ d, path, alt, class: c }: { d: Dossier; path: string; alt: string; class?: string }) => (
  <Shown s={useRepoPicture(d, path)} path={path} alt={alt} class={c} />
);
/** A picture by its path in the central memory. */
export function MemoryPicture({ path, alt, class: c }: { path: string; alt: string; class?: string }) {
  const m = central.value;
  return <Shown s={usePicture(m?.full, m?.at.get(path)?.sha, path)} path={path} alt={alt} class={c} />;
}
