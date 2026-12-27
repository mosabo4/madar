import { MARKER, readConfig, type Config } from "../core/config";
import { tidyPaths, unzip, zip, type Packed } from "../core/zip";
import { ApiError, type Repo, type Source, type Written } from "../github/types";
import { pickPlace, type Place } from "../memory/central";
import { central, moved, now, openMemory } from "./central";
import { source } from "./base";
import { VIA } from "./records";

/** The memory as a whole: its few settings, a copy of all of it, and a new one. */
const asError = (e: unknown) => {
  if (e instanceof ApiError) return e;
  console.error(e);
  return new ApiError("server", "تعذر الحفظ");
};
/** The file as a person would write it: one line for each setting. */
export const configText = (v: Record<string, unknown>): string =>
  `{\n${Object.entries(v)
    .map(([k, x]) => `  ${JSON.stringify(k)}: ${JSON.stringify(x).replace(/,"/g, ', "')}`)
    .join(",\n")}\n}\n`;
/** Changes a few settings and leaves all others as they stand in GitHub now, also those this program does not know. */
export async function saveConfig(set: Partial<Config>, words: string): Promise<ApiError | null> {
  const s = source.value,
    c = now.value;
  if (!s || !c) return new ApiError("missing", "لم تُقرأ الذاكرة بعد");
  try {
    await s.save(c.full, c.branch, async (at) => {
      const src = await at.text(MARKER),
        was = JSON.parse(src ?? "{}") as Record<string, unknown>,
        text = configText({ ...was, ...set });
      return { message: `إعدادات الذاكرة: ${words}\n\n${VIA}`, files: text === src ? [] : [{ path: MARKER, text }] };
    });
    moved();
    await openMemory(true);
    return null;
  } catch (e) {
    return asError(e);
  }
}

/** Every file of the memory as it stands at one commit, read a few at a time. */
export async function readAll(step: (done: number, all: number) => void): Promise<Packed[]> {
  const s = source.value,
    c = central.value;
  if (!s || !c) throw new ApiError("missing", "لم تُقرأ الذاكرة بعد");
  const have = new Map([...c.files.values(), ...c.docs.values()].map((f) => [f.sha, f.text])),
    enc = new TextEncoder(),
    out: Packed[] = [],
    rest = c.entries.filter((e) => {
      const text = have.get(e.sha);
      // a letter that could not be read as text would be lost on the way back
      if (text === undefined || text.includes("\ufffd")) return true;
      out.push({ path: e.path, bytes: enc.encode(text) });
      return false;
    });
  step(out.length, c.entries.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (next < rest.length) {
        const e = rest[next++]!;
        out.push({ path: e.path, bytes: await s.bytes(c.full, e.sha) });
        step(out.length, c.entries.length);
      }
    }),
  );
  return out.sort((a, b) => a.path.localeCompare(b.path));
}
export async function backup(step: (done: number, all: number) => void): Promise<{ blob: Blob; files: number }> {
  const files = await readAll(step);
  return { blob: new Blob(zip(files), { type: "application/zip" }), files: files.length };
}

/** The files of an empty memory. They are a part of the site, and are fetched only when somebody asks for a new memory. */
export async function starterFiles(repo: Repo, login: string): Promise<Written[]> {
  const found = import.meta.glob("../../starter/**/*", { query: "?raw", import: "default" }) as Record<string, () => Promise<string>>;
  return Promise.all(
    Object.entries(found).map(async ([at, get]) => {
      const path = at.replace("../../starter/", ""),
        text = await get();
      return {
        path,
        text:
          path === MARKER
            ? configText({ ...(JSON.parse(text) as Record<string, unknown>), owners: login ? [login] : [], branch: repo.base })
            : text,
      };
    }),
  );
}
/** What a backup holds, when it is one of a memory. */
export async function openBackup(b: Uint8Array): Promise<{ files: Packed[]; config: Config }> {
  const files = tidyPaths(await unzip(b)),
    marker = files.find((f) => f.path === MARKER);
  if (!marker) throw new Error("لا توجد ذاكرة في هذا الملف");
  return { files, config: readConfig(new TextDecoder().decode(marker.bytes)) };
}
/** The files of a backup, ready to be written. Letters travel as letters, and everything else as it is. */
export function writtenFrom(files: readonly Packed[]): Written[] {
  const read = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  return files.map((f) => {
    try {
      return { path: f.path, text: read.decode(f.bytes) };
    } catch {
      return { path: f.path, bytes: f.bytes };
    }
  });
}
/** what GitHub itself puts into a new repository */ const NEW = new Set(["README.md", "LICENSE", ".gitignore"]);
/** The key of this site may not touch what runs on GitHub by itself, and should not: those files are put there by hand. */
export const isRun = (path: string) => path.startsWith(".github/workflows/");
/** Every memory that this key reaches, each by its own best branch. The one that moved last comes first. */
export async function memories(s: Source): Promise<{ at: Place; name: string; date: string }[]> {
  const held = await s.holders(
      (await s.repos()).map((r) => r.full),
      MARKER,
    ),
    by = new Map<string, typeof held>();
  for (const h of held) by.set(h.full, [...(by.get(h.full) ?? []), h]);
  return [...by.values()]
    .flatMap((l) => {
      const at = pickPlace(l),
        h = l.find((x) => x.branch === at?.branch);
      return at && h ? [{ at, name: readConfig(h.text).name, date: h.date }] : [];
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}
/** Puts a memory into a repository that holds nothing yet. A repository with other files is never written over. */
export async function plant(s: Source, repo: Repo, files: readonly Written[], words: string): Promise<ApiError | null> {
  try {
    await s.save(repo.full, repo.base, (at) => {
      if (at.entries.some((e) => !NEW.has(e.path))) throw new ApiError("conflict", "في هذا المستودع ملفات أخرى. اختر مستودعًا فارغًا");
      return { message: `${words}\n\n${VIA}`, files: files.filter((f) => !isRun(f.path)) };
    });
    return null;
  } catch (e) {
    return asError(e);
  }
}
