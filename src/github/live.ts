import { get, getMany, put, putMany } from "./cache";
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
  type Trouble,
  type Work,
  type Written,
} from "./types";

const ROOT = "https://api.github.com";
/** The key goes to this one address and nowhere else. */
interface Answer {
  status: number;
  json: unknown;
  etag: string | null;
}

function why(status: number, headers: Headers, message: string): { kind: Trouble; until?: number } {
  if (status === 401) return { kind: "auth" };
  if (status === 429 || (status === 403 && (headers.get("x-ratelimit-remaining") === "0" || /rate limit/i.test(message))))
    return { kind: "limit", until: Number(headers.get("x-ratelimit-reset") ?? 0) * 1000 };
  if ((status === 403 || status === 409 || status === 422) && /protected branch|rule violation|through a pull request/i.test(message))
    return { kind: "guarded" };
  if (status === 403) return { kind: "readonly" };
  if (status === 404) return { kind: "missing" };
  if (status === 409 || status === 422) return { kind: "conflict" };
  return { kind: "server" };
}
const TEXT: Record<Trouble, string> = {
  auth: "المفتاح غير صحيح أو انتهت مدته",
  readonly: "المفتاح لا يملك صلاحية الكتابة في هذا المستودع",
  guarded: "هذا الفرع محمي في GitHub ولا يُكتب فيه مباشرة. اختر فرعًا آخر من إعدادات المشروع",
  missing: "لم يُعثر على هذا في GitHub، أو أن المفتاح لا يصل إليه",
  limit: "وصل الموقع إلى حد GitHub في الساعة",
  conflict: "تغيّر المستودع في اللحظة نفسها",
  offline: "لا يوجد اتصال بالإنترنت",
  server: "لم يستجب GitHub",
};

export const enc = (path: string) => path.split("/").map(encodeURIComponent).join("/");
export function toBase64(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}
export function fromBase64(s: string): Uint8Array {
  const b = atob(s.replace(/\s/g, "")),
    out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

/** how much is asked for in one question about many files */ const MANY = 60,
  MUCH = 500_000,
  /** a larger file is read by itself */ LARGE = 300_000;
const str = JSON.stringify;
const isSha = (s: string) => /^[0-9a-f]{40}$/.test(s);
interface RawCommit {
  sha: string;
  html_url: string;
  parents?: unknown[];
  author?: { login?: string } | null;
  commit: { message: string; author: { name: string; date: string } | null; committer: { date: string } | null };
}
const commitOf = (c: RawCommit): Commit => {
  const [title = "", ...rest] = c.commit.message.split("\n");
  return {
    sha: c.sha,
    title,
    body: rest.join("\n").trim(),
    author: c.commit.author?.name ?? "",
    ...(c.author?.login ? { login: c.author.login } : {}),
    date: c.commit.committer?.date ?? c.commit.author?.date ?? "",
    url: c.html_url,
    parents: c.parents?.length ?? 1,
  };
};
interface RawRepo {
  full_name: string;
  name: string;
  owner: { login: string };
  private: boolean;
  default_branch: string;
  pushed_at: string;
  size?: number;
  description: string | null;
  permissions?: { push?: boolean };
  html_url: string;
  archived?: boolean;
}
const repoOf = (r: RawRepo): Repo => ({
  full: r.full_name,
  owner: r.owner.login,
  name: r.name,
  secret: r.private,
  base: r.default_branch,
  pushedAt: r.pushed_at,
  ...(r.size === undefined ? {} : { size: r.size }),
  about: r.description ?? "",
  canWrite: !!r.permissions?.push && !r.archived,
  url: r.html_url,
});

export class GitHub implements Source {
  kind = "github" as const;
  lag: ApiError | undefined;
  private busy = 0;
  private line: (() => void)[] = [];
  /** the quick road does not serve this browser or this key */ private closed = false;
  /** what this page wrote last on each branch, and on top of what */ private wrote = new Map<string, { from: string; to: string }>();
  constructor(
    private key: string,
    private only = false,
  ) {}
  cached(): Source {
    return new GitHub(this.key, true);
  }

  /** At most eight at a time: GitHub slows a visitor down who asks for a hundred files at once. */
  private async turn<T>(work: () => Promise<T>): Promise<T> {
    if (this.busy >= 8) await new Promise<void>((go) => this.line.push(go));
    this.busy++;
    try {
      return await work();
    } finally {
      this.busy--;
      this.line.shift()?.();
    }
  }

  private send(method: string, path: string, body?: unknown, mark?: string): Promise<Answer> {
    if (this.only) return Promise.reject(new ApiError("offline", TEXT.offline));
    return this.turn(async () => {
      let r: Response;
      try {
        r = await fetch(ROOT + path, {
          method,
          cache: "no-store",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          headers: {
            accept: "application/vnd.github+json",
            authorization: `Bearer ${this.key}`,
            ...(body ? { "content-type": "application/json" } : {}),
            ...(mark ? { "if-none-match": mark } : {}),
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        });
      } catch {
        throw new ApiError("offline", TEXT.offline);
      }
      if (r.status === 304) return { status: 304, json: null, etag: mark ?? null };
      const json: unknown = r.status === 204 ? null : await r.json().catch(() => null);
      if (!r.ok) {
        const said = String((json as { message?: string } | null)?.message ?? ""),
          { kind, until } = why(r.status, r.headers, said);
        throw new ApiError(kind, TEXT[kind], r.status, until);
      }
      return { status: r.status, json, etag: r.headers.get("etag") };
    });
  }

  /** A list that may change: ask with the mark of the last answer; without a connection the last answer is still good to read. */
  private async read<T>(path: string): Promise<T> {
    const had = await get<{ etag: string; json: T }>("lists", path);
    if (had && this.only) return had.json;
    try {
      const a = await this.send("GET", path, undefined, had?.etag);
      this.lag = undefined;
      if (a.status === 304 && had) return had.json;
      if (a.etag) void put("lists", path, { etag: a.etag, json: a.json });
      return a.json as T;
    } catch (e) {
      if (had && e instanceof ApiError && (e.kind === "offline" || e.kind === "server" || e.kind === "limit")) {
        this.lag = e;
        return had.json;
      }
      throw e;
    }
  }

  /** What hangs on exact commits never changes: it is asked for once and then read from here. */
  private async fixed<T>(path: string): Promise<T> {
    const had = await get<T>("blobs", path);
    if (had !== undefined) return had;
    const json = (await this.send("GET", path)).json as T;
    void put("blobs", path, json);
    return json;
  }

  async me(): Promise<Me> {
    const u = await this.read<{ login: string; name: string | null; avatar_url: string }>("/user");
    return { login: u.login, name: u.name || u.login, picture: u.avatar_url };
  }
  async repos(): Promise<Repo[]> {
    const all: Repo[] = [];
    for (let page = 1; page <= 5; page++) {
      const part = await this.read<RawRepo[]>(`/user/repos?per_page=100&sort=pushed&page=${page}`);
      all.push(...part.map(repoOf));
      if (part.length < 100) break;
    }
    return all;
  }
  async repo(full: string): Promise<Repo> {
    return repoOf(await this.read<RawRepo>(`/repos/${full}`));
  }
  /** Right after a save GitHub may still answer with the list from before; what was just written is known better here. */
  async branches(full: string): Promise<Branch[]> {
    return (await this.read<{ name: string; commit: { sha: string } }[]>(`/repos/${full}/branches?per_page=100`)).map((b) => {
      const w = this.wrote.get(`${full}#${b.name}`);
      return { name: b.name, sha: w?.from === b.commit.sha ? w.to : b.commit.sha };
    });
  }
  async commits(full: string, q: { ref: string; page?: number; path?: string; size?: number; until?: string }): Promise<Commit[]> {
    const p = new URLSearchParams({ sha: q.ref, per_page: String(q.size ?? 100), page: String(q.page ?? 1) });
    if (q.path) p.set("path", q.path);
    if (q.until) p.set("until", q.until);
    const at = `/repos/${full}/commits?${p}`;
    return (await (isSha(q.ref) ? this.fixed<RawCommit[]>(at) : this.read<RawCommit[]>(at))).map(commitOf);
  }
  async tree(full: string, sha: string): Promise<{ entries: Entry[]; cut: boolean }> {
    const key = `tree:${full}:${sha}`,
      had = await get<{ entries: Entry[]; cut: boolean }>("blobs", key);
    if (had) return had;
    const t = (await this.send("GET", `/repos/${full}/git/trees/${sha}?recursive=1`)).json as {
      tree: { path: string; type: string; sha: string; size?: number }[];
      truncated: boolean;
    };
    const out = {
      entries: t.tree.filter((e) => e.type === "blob").map((e) => ({ path: e.path, sha: e.sha, size: e.size ?? 0 })),
      cut: t.truncated,
    };
    void put("blobs", key, out);
    return out;
  }
  async bytes(full: string, sha: string): Promise<Uint8Array> {
    const had = await get<Uint8Array>("bytes", sha);
    if (had) return had;
    const b = (await this.send("GET", `/repos/${full}/git/blobs/${sha}`)).json as { content: string },
      out = fromBase64(b.content);
    void put("bytes", sha, out);
    return out;
  }
  async text(full: string, sha: string): Promise<string> {
    const had = await get<string>("blobs", sha);
    if (had !== undefined) return had;
    const b = (await this.send("GET", `/repos/${full}/git/blobs/${sha}`)).json as { content: string },
      out = new TextDecoder().decode(fromBase64(b.content));
    void put("blobs", sha, out);
    return out;
  }
  /** One question about many things. GitHub answers it at another address of the same host, with the same key. */
  /**
   * The quick road: many files in one question. It is an address of its own, so it can be closed while the ordinary one is open: to a browser,
   * to a kind of key, or for a while. Then nothing comes back from here, and each file is asked for by the ordinary road.
   */
  private async quick<T>(query: string): Promise<T | null> {
    if (this.closed) return null;
    try {
      return ((await this.send("POST", "/graphql", { query })).json as { data?: T | null } | null)?.data ?? null;
    } catch (e) {
      const kind = e instanceof ApiError ? e.kind : "server";
      if (kind === "limit") throw e;
      if (kind === "offline" || kind === "auth") {
        // the ordinary road says whether the connection is gone or the key is wrong, or whether it is this address alone
        await this.send("GET", "/user");
        this.closed = true;
      }
      return null;
    }
  }
  async texts(
    full: string,
    files: readonly { sha: string; size: number }[],
    step?: (done: number, all: number) => void,
  ): Promise<ReadonlyMap<string, string>> {
    const want = new Map(files.map((f) => [f.sha, f.size])),
      out = await getMany<string>("blobs", [...want.keys()]),
      told = () => step?.(out.size, want.size);
    told();
    const left = [...want].filter(([sha]) => !out.has(sha));
    if (!left.length) return out;
    if (this.only) throw new ApiError("offline", TEXT.offline);
    const alone = left.filter(([, size]) => size > LARGE).map(([sha]) => sha),
      parts: string[][] = [];
    let much = 0;
    for (const [sha, size] of left) {
      if (size > LARGE) continue;
      if (!parts.length || parts.at(-1)!.length >= MANY || much + size > MUCH) {
        parts.push([]);
        much = 0;
      }
      parts.at(-1)!.push(sha);
      much += size;
    }
    const [owner = "", name = ""] = full.split("/");
    await Promise.all(
      parts.map(async (part) => {
        const got = await this.quick<{ repository: Record<string, { text: string | null; isTruncated: boolean } | null> | null }>(
          `query{repository(owner:${str(owner)},name:${str(name)}){${part.map((sha, i) => `f${i}:object(oid:${str(sha)}){...on Blob{text isTruncated}}`).join(" ")}}}`,
        );
        const kept: [string, string][] = [];
        part.forEach((sha, i) => {
          const b = got?.repository?.[`f${i}`];
          if (typeof b?.text !== "string" || b.isTruncated) alone.push(sha);
          else kept.push([sha, b.text.replace(/^\uFEFF/, "")]);
        });
        for (const [sha, text] of kept) out.set(sha, text);
        void putMany("blobs", kept);
        told();
      }),
    );
    await Promise.all(
      alone.map(async (sha) => {
        out.set(sha, await this.text(full, sha));
        told();
      }),
    );
    return out;
  }
  async holders(fulls: readonly string[], path: string): Promise<Held[]> {
    const out: Held[] = [];
    interface Node {
      name: string;
      target: { oid?: string; committedDate?: string; file?: { object?: { text?: string | null } | null } | null } | null;
    }
    for (let i = 0; i < fulls.length; i += 10) {
      const part = fulls.slice(i, i + 10);
      const got = await this.quick<Record<string, { refs: { nodes: Node[] } | null } | null>>(
        `query{${part
          .map((full, k) => {
            const [owner = "", name = ""] = full.split("/");
            return `r${k}:repository(owner:${str(owner)},name:${str(name)}){refs(refPrefix:"refs/heads/",first:60,orderBy:{field:TAG_COMMIT_DATE,direction:DESC}){nodes{name target{...on Commit{oid committedDate file(path:${str(path)}){object{...on Blob{text}}}}}}}}`;
          })
          .join(" ")}}`,
      );
      for (const [k, full] of part.entries()) {
        if (!got) {
          out.push(...(await this.holding(full, path)));
          continue;
        }
        const here = (got[`r${k}`]?.refs?.nodes ?? []).flatMap((n): Held[] => {
          const text = n.target?.file?.object?.text;
          return typeof text === "string" && n.target?.oid
            ? [{ full, branch: n.name, head: n.target.oid, date: n.target.committedDate ?? "", text }]
            : [];
        });
        out.push(...here.sort((a, b) => b.date.localeCompare(a.date)));
      }
    }
    return out;
  }
  /** The same without the other address: the main branch first, and the rest only when it is not there. */
  private async holding(full: string, path: string): Promise<Held[]> {
    const [repo, branches] = await Promise.all([this.repo(full), this.branches(full).catch(() => [])]),
      look = async (b: Branch): Promise<Held[]> => {
        const e = (await this.tree(full, b.sha)).entries.find((x) => x.path === path);
        if (!e) return [];
        const [last] = await this.commits(full, { ref: b.sha, size: 1 });
        return [{ full, branch: b.name, head: b.sha, date: last?.date ?? "", text: await this.text(full, e.sha) }];
      },
      main = branches.find((b) => b.name === repo.base),
      first = main ? await look(main) : [];
    if (first.length) return first;
    const rest = await Promise.all(
      branches
        .filter((b) => b !== main)
        .slice(0, 12)
        .map((b) => look(b).catch(() => [])),
    );
    return rest.flat().sort((a, b) => b.date.localeCompare(a.date));
  }
  async change(full: string, sha: string): Promise<{ commit: Commit; files: Change[] }> {
    const key = `change:${full}:${sha}`,
      had = await get<{ commit: Commit; files: Change[] }>("blobs", key);
    if (had) return had;
    const c = (await this.send("GET", `/repos/${full}/commits/${sha}`)).json as RawCommit & {
      files?: { filename: string; previous_filename?: string; status: string; additions: number; deletions: number; patch?: string }[];
    };
    const out = {
      commit: commitOf(c),
      files: (c.files ?? []).map((f): Change => ({
        path: f.filename,
        ...(f.previous_filename ? { from: f.previous_filename } : {}),
        kind: f.status === "added" ? "added" : f.status === "removed" ? "removed" : f.status === "renamed" ? "renamed" : "changed",
        plus: f.additions,
        minus: f.deletions,
        ...(f.patch ? { patch: f.patch } : {}),
      })),
    };
    void put("blobs", key, out);
    return out;
  }
  async compare(full: string, base: string, head: string): Promise<{ ahead: number; behind: number }> {
    const key = `gap:${full}:${base}:${head}`,
      had = await get<{ ahead: number; behind: number }>("blobs", key);
    if (had) return had;
    const c = (await this.send("GET", `/repos/${full}/compare/${base}...${head}?per_page=1`)).json as {
        ahead_by: number;
        behind_by: number;
      },
      out = { ahead: c.ahead_by, behind: c.behind_by };
    void put("blobs", key, out);
    return out;
  }

  /** Where a branch stands; empty while the repository has no commit at all. */
  private async head(full: string, branch: string): Promise<string> {
    try {
      return ((await this.send("GET", `/repos/${full}/git/ref/heads/${enc(branch)}`)).json as { object: { sha: string } }).object.sha;
    } catch (e) {
      if (
        e instanceof ApiError &&
        (e.kind === "missing" || e.kind === "conflict") &&
        !((await this.send("GET", `/repos/${full}/branches?per_page=1`)).json as unknown[]).length
      )
        return "";
      throw e;
    }
  }
  /** The first file of an empty repository takes another road: there is no branch yet to build on. */
  private async first(full: string, branch: string, message: string, f: Written): Promise<void> {
    await this.send("PUT", `/repos/${full}/contents/${enc(f.path)}`, {
      message,
      branch,
      content: toBase64(f.bytes ?? new TextEncoder().encode(f.text ?? "")),
    });
  }

  async save(full: string, branch: string, make: (now: Now) => Work | Promise<Work>): Promise<{ sha: string }> {
    const at = `/repos/${full}/git`,
      sent = new Map<Uint8Array, string>();
    for (let round = 0; ; round++) {
      let head = await this.head(full, branch);
      const entries = head ? (await this.tree(full, head)).entries : [],
        find = (path: string) => entries.find((e) => e.path === path);
      const work = await make({
          entries,
          text: async (path) => {
            const e = find(path);
            return e && this.text(full, e.sha);
          },
        }),
        gone = (work.remove ?? []).filter(find);
      if (!work.files.length && !gone.length) return { sha: head };
      if (!head) {
        await this.first(full, branch, work.message, work.files[0]!);
        head = await this.head(full, branch);
      }
      // pictures go up once, whatever happens to the branch meanwhile; text travels inside the tree
      for (const f of work.files)
        if (f.bytes && !sent.has(f.bytes))
          sent.set(
            f.bytes,
            ((await this.send("POST", `${at}/blobs`, { content: toBase64(f.bytes), encoding: "base64" })).json as { sha: string }).sha,
          );
      const base = ((await this.send("GET", `${at}/commits/${head}`)).json as { tree: { sha: string } }).tree.sha,
        file = { mode: "100644", type: "blob" };
      const tree = (
        (
          await this.send("POST", `${at}/trees`, {
            base_tree: base,
            tree: [
              ...work.files.map((f) => ({
                path: f.path,
                ...file,
                ...(f.bytes ? { sha: sent.get(f.bytes)! } : f.sha ? { sha: f.sha } : { content: f.text ?? "" }),
              })),
              ...gone.map((path) => ({ path, ...file, sha: null })),
            ],
          })
        ).json as { sha: string }
      ).sha;
      const made = ((await this.send("POST", `${at}/commits`, { message: work.message, tree, parents: [head] })).json as { sha: string })
        .sha;
      try {
        await this.send("PATCH", `${at}/refs/heads/${enc(branch)}`, { sha: made, force: false });
        this.wrote.set(`${full}#${branch}`, { from: head, to: made });
        return { sha: made };
      } catch (e) {
        if (round >= 3 || !(e instanceof ApiError) || e.kind !== "conflict") throw e;
        await new Promise((r) => setTimeout(r, 250 * (round + 1)));
      }
    }
  }
}
