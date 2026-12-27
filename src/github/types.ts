/** What the site needs from the place where a memory lives. GitHub answers it for real; the sample answers it from made-up projects. */
export interface Me {
  login: string;
  name: string;
  picture?: string;
}
export interface Repo {
  full: string;
  owner: string;
  name: string;
  secret: boolean;
  base: string;
  pushedAt: string;
  about: string;
  canWrite: boolean;
  url: string;
  /** in kilobytes, as GitHub last counted it; nothing or next to nothing in a new one */ size?: number;
}
export interface Branch {
  name: string;
  sha: string;
}
export interface Commit {
  sha: string;
  date: string;
  author: string;
  /** the account behind that name, when GitHub knows one */ login?: string;
  title: string;
  body: string;
  url: string;
  parents: number;
}
export interface Entry {
  path: string;
  sha: string;
  size: number;
}
export interface Change {
  path: string;
  from?: string;
  kind: "added" | "changed" | "removed" | "renamed";
  plus: number;
  minus: number;
  patch?: string;
}
/** A file to write: its text, its bytes, or a version GitHub already has. */
export interface Written {
  path: string;
  text?: string;
  bytes?: Uint8Array;
  sha?: string;
}
/** One branch on which a file stands, and what the file says there. */
export interface Held {
  full: string;
  branch: string;
  head: string;
  /** the day the branch last moved */ date: string;
  text: string;
}
/** What stands on the branch at the moment of writing. */
export interface Now {
  entries: Entry[];
  text(path: string): Promise<string | undefined>;
}
/** One commit. Without files and removals nothing is written. */
export interface Work {
  message: string;
  files: Written[];
  remove?: string[];
}

export interface Source {
  kind: "github" | "sample";
  me(): Promise<Me>;
  repos(): Promise<Repo[]>;
  repo(full: string): Promise<Repo>;
  branches(full: string): Promise<Branch[]>;
  /** newest first. `until`: only what was made up to that moment */
  commits(full: string, q: { ref: string; page?: number; path?: string; size?: number; until?: string }): Promise<Commit[]>;
  tree(full: string, sha: string): Promise<{ entries: Entry[]; cut: boolean }>;
  text(full: string, sha: string): Promise<string>;
  /** Many small files at once, by their versions. `step` hears how many have arrived. */
  texts(
    full: string,
    files: readonly { sha: string; size: number }[],
    step?: (done: number, all: number) => void,
  ): Promise<ReadonlyMap<string, string>>;
  /** On which branches of these repositories a file stands; of each repository the branch that moved last comes first. */
  holders(fulls: readonly string[], path: string): Promise<Held[]>;
  bytes(full: string, sha: string): Promise<Uint8Array>;
  change(full: string, sha: string): Promise<{ commit: Commit; files: Change[] }>;
  /** how far two exact commits are apart */ compare(full: string, base: string, head: string): Promise<{ ahead: number; behind: number }>;
  /** The same memory as it was read last time, without asking anybody: it puts a page on screen at once. */
  cached?(): Source;
  /** Why the last list came from what was read before instead of from GitHub; undefined when it is fresh. */
  lag?: ApiError | undefined;
  /**
   * One commit with everything in it. `make` sees the branch as it is at that moment and says what to write; when somebody else was
   * faster it is asked again, so nothing is ever built on an old version. History is never rewritten.
   */
  save(full: string, branch: string, make: (now: Now) => Work | Promise<Work>): Promise<{ sha: string }>;
}

export type Trouble = "auth" | "readonly" | "guarded" | "missing" | "limit" | "conflict" | "offline" | "server";
export class ApiError extends Error {
  constructor(
    public kind: Trouble,
    message: string,
    public status = 0,
    public until?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
