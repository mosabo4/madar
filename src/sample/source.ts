import {
  ApiError,
  type Branch,
  type Change,
  type Commit,
  type Entry,
  type Held,
  type Me,
  type Now,
  type Repo,
  type Source,
  type Work,
} from "../github/types";
import { drawn } from "./pictures";
import type { Made } from "./world";

/**
 * Made-up repositories that answer like GitHub does. Nothing here is real: it lets a visitor try every page without a key,
 * and it gives the tests a memory that is always the same. A moment is told in days before today, so the larger one is the earlier.
 */
interface File {
  path: string;
  size: number;
  born: number;
  edits: number[];
  text?: string;
  bytes?: Uint8Array;
  /** what it said before the change of that moment */ past?: [at: number, text: string][];
}
interface Log extends Commit {
  at: number;
  files: string[];
  branch: string;
}
/** so little that no two changes stand closer together */
const TICK = 1e-5,
  /** the hour by which the work of today is done */ MORNING = 10.5;
/** What a file said right after a moment. */
const textAt = (f: File, at: number) => [...(f.past ?? [])].sort((a, b) => b[0] - a[0]).find(([t]) => t < at - TICK / 2)?.[1] ?? f.text;
/** Two texts as Git would tell them apart: the lines that went, the lines that came, and three around them. */
export function patchOf(before: string, after: string): { patch: string; plus: number; minus: number } {
  const lines = (t: string) => (t ? t.replace(/\n$/, "").split("\n") : []),
    a = lines(before),
    b = lines(after),
    n = a.length,
    m = b.length,
    same = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) same[i]![j] = a[i] === b[j] ? same[i + 1]![j + 1]! + 1 : Math.max(same[i + 1]![j]!, same[i]![j + 1]!);
  const rows: { sign: " " | "-" | "+"; text: string; i: number; j: number }[] = [];
  for (let i = 0, j = 0; i < n || j < m;) {
    if (i < n && j < m && a[i] === b[j]) rows.push({ sign: " ", text: a[i]!, i: i++, j: j++ });
    else if (i < n && (j >= m || same[i + 1]![j]! >= same[i]![j + 1]!)) rows.push({ sign: "-", text: a[i]!, i: i++, j });
    else rows.push({ sign: "+", text: b[j]!, i, j: j++ });
  }
  const keep = rows.map((_, k) => rows.slice(Math.max(0, k - 3), k + 4).some((r) => r.sign !== " ")),
    out: string[] = [];
  for (let k = 0; k < rows.length; k++) {
    if (!keep[k]) continue;
    let end = k;
    while (keep[end + 1]) end++;
    const part = rows.slice(k, end + 1),
      size = (sign: string) => part.filter((r) => r.sign !== sign).length;
    out.push(
      `@@ -${size("+") ? part[0]!.i + 1 : 0},${size("+")} +${size("-") ? part[0]!.j + 1 : 0},${size("-")} @@`,
      ...part.map((r) => r.sign + r.text),
    );
    k = end;
  }
  const many = (sign: string) => rows.filter((r) => r.sign === sign).length;
  return { patch: out.join("\n"), plus: many("+"), minus: many("-") };
}
interface Shop {
  repo: Repo;
  branch: string;
  files: Map<string, File>;
  log: Log[];
  extra: Branch[];
}

export const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const hex = (s: string) => [0, 1, 2, 3, 4].map((i) => hash(`${i}${s}`).toString(16).padStart(8, "0")).join("");
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class Sample implements Source {
  kind = "sample" as const;
  private shops = new Map<string, Shop>();
  /** what was taken back, in case it returns */ private gone = new Map<string, File>();
  private saves = 0;
  constructor(
    world: readonly Made[],
    private now = new Date(),
    private slow = 0,
  ) {
    for (const m of world) this.shops.set(m.full, this.build(m));
  }
  private when = (back: number, hour = 11) => {
    const d = new Date(this.now.getTime() - back * 86_400_000);
    d.setHours(hour, (back * 17) % 60, 0, 0);
    if (back) return d;
    // early in the morning the work of the day is told as done since midnight, in the same order
    const night = new Date(this.now).setHours(0, 0, 0, 0),
      since = this.now.getTime() - night,
      whole = MORNING * 3_600_000;
    return new Date(Math.min(this.now.getTime(), since < whole ? night + (since * hour) / MORNING : d.getTime()));
  };
  private build(m: Made): Shop {
    const files = new Map<string, File>(),
      // {3} is the day three days ago, {3@9} that day at nine
      words = (t: string) =>
        t.replace(/\{(-?\d+)(?:@(\d+))?\}/g, (_, n: string, hour?: string) => {
          const d = this.when(Number(n), hour ? Number(hour) : undefined);
          if (hour) return `${d.toISOString().slice(0, 16)}:00Z`;
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        });
    const span = Math.max(...m.log.map((l) => l[0])),
      /** when a file was changed on that day */ moments = (path: string, day: number | undefined) =>
        m.log.filter((l) => l[0] === day && l.includes(path)).map(([d, hour]) => d - hour / 24);
    for (const [path, text] of Object.entries(m.docs)) {
      const t = words(text).trim() + "\n",
        first = moments(path, m.born?.[path]),
        past = m.past?.[path]?.map(([day, was]): [number, string] => [Math.min(...moments(path, day)), words(was).trim() + "\n"]);
      files.set(path, {
        path,
        size: new TextEncoder().encode(t).length,
        born: first.length ? Math.max(...first) : span,
        edits: [],
        text: t,
        ...(past ? { past } : {}),
      });
    }
    for (const [dir, n, ext, kb] of m.fill)
      for (let i = 0; i < n; i++) {
        const name = `${dir}/${String(i + 1).padStart(3, "0")}.${ext}`,
          h = hash(m.full + name);
        files.set(name, {
          path: name,
          size: Math.round(400 + kb * 1024 * (0.08 + ((h % 1000) / 1000) ** 3)),
          born: span * (((h >>> 9) % 1000) / 1000) ** 0.7,
          edits: [],
        });
      }
    for (const [path, svg] of Object.entries(m.pictures ?? {})) {
      const b = new TextEncoder().encode(svg);
      files.set(path, { path, size: b.length * 9, born: span, edits: [], bytes: b });
    }
    const paths = [...files.keys()],
      log = m.log
        .map(([back, hour, author, title, ...named], i): Log => {
          const h = hash(title + back),
            touched = named.length ? named : Array.from({ length: 1 + (h % 4) }, (_, k) => paths[hash(`${title}${k}`) % paths.length]!);
          const at = back - hour / 24;
          for (const p of touched) files.get(p)?.edits.push(at);
          return {
            sha: hex(`${m.full}${i}`),
            date: this.when(back, hour).toISOString(),
            author,
            title,
            body: "",
            url: `https://github.com/${m.full}`,
            parents: 1,
            at,
            files: touched,
            branch: m.branch,
          };
        })
        .sort((a, b) => a.at - b.at || b.date.localeCompare(a.date));
    const [owner = "", name = ""] = m.full.split("/");
    return {
      repo: {
        full: m.full,
        owner,
        name,
        secret: m.secret,
        base: m.base,
        pushedAt: log[0]!.date,
        about: m.about,
        canWrite: true,
        url: `https://github.com/${m.full}`,
      },
      branch: m.branch,
      files,
      log,
      extra: m.branch === m.base ? [] : [{ name: m.base, sha: hex(`${m.full}base`) }],
    };
  }
  private shop(full: string): Shop {
    const s = this.shops.get(full);
    if (!s) throw new ApiError("missing", "لم يُعثر على هذا المشروع في النسخة التجريبية");
    return s;
  }
  private async pause() {
    if (this.slow) await wait(this.slow * (0.4 + Math.random()));
  }
  async me(): Promise<Me> {
    return { login: "sample", name: "ضيف" };
  }
  async repos() {
    return [...this.shops.values()].map((s) => s.repo);
  }
  async repo(full: string) {
    return this.shop(full).repo;
  }
  async branches(full: string) {
    const s = this.shop(full);
    return [{ name: s.branch, sha: s.log[0]!.sha }, ...s.extra];
  }
  async commits(full: string, q: { ref: string; page?: number; path?: string; size?: number; until?: string }) {
    await this.pause();
    const s = this.shop(full);
    let l = s.log;
    if (s.extra.some((b) => b.name === q.ref || b.sha === q.ref)) l = l.slice(Math.floor(l.length * 0.6));
    else if (l.some((c) => c.sha === q.ref)) l = l.slice(l.findIndex((c) => c.sha === q.ref));
    if (q.path) l = l.filter((c) => c.files.some((f) => f === q.path || f.startsWith(`${q.path}/`)));
    if (q.until) l = l.filter((c) => c.date <= q.until!);
    const n = q.size ?? 100,
      p = (q.page ?? 1) - 1;
    return l.slice(p * n, p * n + n);
  }
  private at(s: Shop, sha: string): number {
    const c = s.log.find((x) => x.sha === sha);
    return c ? c.at : s.extra.some((b) => b.sha === sha) ? s.log[Math.floor(s.log.length * 0.6)]!.at : -Infinity;
  }
  async tree(full: string, sha: string) {
    await this.pause();
    const s = this.shop(full),
      at = this.at(s, sha) - TICK / 2,
      entries: Entry[] = [];
    for (const f of s.files.values()) {
      if (f.born < at) continue;
      entries.push({ path: f.path, sha: `${f.path}@${f.edits.filter((e) => e >= at).length}`, size: f.size });
    }
    return { entries: entries.sort((a, b) => a.path.localeCompare(b.path)), cut: false };
  }
  private file(full: string, sha: string): File {
    const f = this.shop(full).files.get(sha.slice(0, sha.lastIndexOf("@")));
    if (!f) throw new ApiError("missing", "لم يُعثر على الملف");
    return f;
  }
  private kept(f: File | undefined, sha: string): string | undefined {
    if (!f) return undefined;
    const n = Number(sha.slice(sha.lastIndexOf("@") + 1));
    return textAt(f, n ? ([...f.edits].sort((a, b) => b - a)[n - 1] ?? -Infinity) : Infinity);
  }
  /** What a file said after so many changes, which is what its address stands for. */
  private words(full: string, sha: string): string {
    const f = this.file(full, sha);
    return this.kept(f, sha) ?? (f.bytes ? new TextDecoder().decode(f.bytes) : `ملف تجريبي\n${f.path}\n`);
  }
  async text(full: string, sha: string) {
    await this.pause();
    return this.words(full, sha);
  }
  async texts(full: string, files: readonly { sha: string; size: number }[], step?: (done: number, all: number) => void) {
    await this.pause();
    const out = new Map<string, string>();
    for (const { sha } of files) out.set(sha, this.words(full, sha));
    step?.(out.size, files.length);
    return out;
  }
  async holders(fulls: readonly string[], path: string): Promise<Held[]> {
    return fulls.flatMap((full) => {
      const s = this.shop(full),
        f = s.files.get(path);
      return f?.text === undefined ? [] : [{ full, branch: s.branch, head: s.log[0]!.sha, date: s.log[0]!.date, text: f.text }];
    });
  }
  async bytes(full: string, sha: string) {
    const f = this.file(full, sha),
      pictures = Object.values(drawn);
    // a picture nobody drew shows one of those that were
    return f.bytes ?? new TextEncoder().encode(f.text ?? (f.path.endsWith(".svg") ? pictures[hash(f.path) % pictures.length]! : ""));
  }
  async change(full: string, sha: string): Promise<{ commit: Commit; files: Change[] }> {
    await this.pause();
    const s = this.shop(full),
      c = s.log.find((x) => x.sha === sha);
    if (!c) throw new ApiError("missing", "لم يُعثر على التعديل");
    return {
      commit: c,
      files: c.files.map((path): Change => {
        const f = s.files.get(path),
          text = f?.text;
        if (!f) return { path, kind: "removed", plus: 0, minus: 1 };
        if (text && Math.abs(f.born - c.at) < TICK / 2) return { path, kind: "added", ...patchOf("", textAt(f, c.at) ?? "") };
        if (f.past?.some(([t]) => Math.abs(t - c.at) < TICK / 2))
          return { path, kind: "changed", ...patchOf(textAt(f, c.at + TICK) ?? "", textAt(f, c.at) ?? "") };
        if (!text) return { path, kind: "changed", plus: 4 + (hash(path) % 40), minus: hash(path + 1) % 20 };
        const l = text.split("\n"),
          i = Math.max(
            1,
            l.findIndex((x, k) => k > 3 && x.length > 40),
          ),
          a = l.slice(Math.max(0, i - 2), i),
          b = l.slice(i + 1, i + 3),
          had = l[i] ?? "";
        return {
          path,
          kind: "changed",
          plus: 1,
          minus: 1,
          patch: `@@ -${i - a.length + 1},${a.length + b.length + 1} +${i - a.length + 1},${a.length + b.length + 1} @@\n${[...a.map((x) => ` ${x}`), `-${had.replace(/\d+/, (n) => String(Math.max(1, Number(n) - 3))).replace("مكتمل", "قيد العمل")}`, `+${had}`, ...b.map((x) => ` ${x}`)].join("\n")}`,
        };
      }),
    };
  }
  async compare(full: string, _base: string, head: string) {
    const s = this.shop(full);
    return head === s.log[0]!.sha && s.extra.length ? { ahead: Math.floor(s.log.length * 0.6), behind: 1 } : { ahead: 0, behind: 0 };
  }
  async save(full: string, branch: string, make: (now: Now) => Work | Promise<Work>) {
    await wait(this.slow ? 500 : 0);
    const s = this.shop(full),
      {
        message,
        files,
        remove = [],
      } = await make({ entries: (await this.tree(full, s.log[0]!.sha)).entries, text: async (path) => s.files.get(path)?.text }),
      sha = hex(`${full}${message}${s.log.length}`),
      // after everything that happened today
      at = -1 - ++this.saves * TICK * 10;
    for (const f of files) {
      const old = s.files.get(f.path),
        had = f.sha ? (s.files.get(f.sha.slice(0, f.sha.lastIndexOf("@"))) ?? this.gone.get(f.sha)) : old,
        text = f.text ?? (f.sha ? this.kept(had, f.sha) : undefined),
        bytes = f.bytes ?? (f.sha ? had?.bytes : undefined);
      s.files.set(f.path, {
        path: f.path,
        size: bytes?.length ?? (text !== undefined ? new TextEncoder().encode(text).length : (had?.size ?? 0)),
        born: old?.born ?? at,
        edits: [...(old?.edits ?? []), at],
        ...(text !== undefined ? { text } : {}),
        ...(bytes ? { bytes } : {}),
        past: [...(old?.past ?? []), ...(old?.text !== undefined ? [[at, old.text] as [number, string]] : [])],
      });
    }
    for (const p of remove) {
      const f = s.files.get(p);
      if (f) this.gone.set(`${p}@${f.edits.length}`, f);
      s.files.delete(p);
    }
    const [title = "", ...rest] = message.split("\n");
    s.log.unshift({
      sha,
      date: new Date().toISOString(),
      author: "ضيف",
      title,
      body: rest.join("\n").trim(),
      url: s.repo.url,
      parents: 1,
      at,
      files: [...files.map((f) => f.path), ...remove],
      branch,
    });
    return { sha };
  }
}
