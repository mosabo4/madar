export interface Trouble {
  status: number;
  headers?: Record<string, string>;
  message?: string;
}
export interface Commit {
  branch?: string;
  date?: Date;
  author?: string;
}
export type Body = string | Uint8Array | null;
/** See github.mjs: api.github.com on temporary git repositories. */
export class FakeGitHub {
  key: string;
  /** whose key it is */ who: string;
  asked: { method: string; path: string; search: string; headers: Record<string, string> }[];
  trouble: (method: string, path: string) => number | Trouble | "offline" | undefined;
  close(): void;
  add(full: string, o?: { base?: string; secret?: boolean; about?: string; canWrite?: boolean; from?: string; pushedAt?: string }): unknown;
  commit(full: string, message: string, files: Record<string, Body>, o?: Commit): string;
  read(full: string, path: string, branch?: string): string;
  paths(full: string, branch?: string): string[];
  log(full: string, branch?: string): string[];
  /** every word of the last commit */ last(full: string, branch?: string): string;
  drop(full: string, branch: string): void;
  answer(
    method: string,
    url: string,
    headers?: Record<string, string>,
    body?: string,
  ): "offline" | { status: number; headers: Record<string, string>; json: unknown };
  serve(target: unknown): Promise<void>;
}
