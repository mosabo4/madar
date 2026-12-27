import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { File } from "../src/core/memory";

/** The little of git that the tool needs. Nothing here rewrites history: a commit is built on top of the newest one, or not at all. */
export class Refused extends Error {}
const READ = /\.(md|markdown|json|ya?ml|csv|txt)$/i,
  MOST = 1_500_000;
/** What git says when somebody else was faster. */
const RACE = /fetch first|non-fast-forward|cannot lock ref|stale info|failed to update ref|incorrect old value/i,
  wait = (go: number) => void Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 150 + Math.random() * 400 * (go + 1));
export interface Put {
  message: string;
  /** null takes the file away */ files: Record<string, string | null>;
}

export class Repo {
  readonly dir: string;
  constructor(from: string) {
    this.dir = this.at(from, ["rev-parse", "--show-toplevel"]).trim();
  }
  private at(dir: string, args: string[], more: { input?: string | Buffer; env?: Record<string, string> } = {}): string {
    return execFileSync("git", ["-c", "core.quotePath=false", ...args], {
      cwd: dir,
      encoding: "utf8",
      maxBuffer: 1 << 30,
      stdio: ["pipe", "pipe", "pipe"],
      ...(more.input !== undefined ? { input: more.input } : {}),
      env: { ...process.env, ...more.env },
    });
  }
  git(args: string[], more: { input?: string | Buffer; env?: Record<string, string> } = {}): string {
    return this.at(this.dir, args, more);
  }
  /** The answer, or nothing when git says no. */
  ask(args: string[]): string {
    const r = spawnSync("git", ["-c", "core.quotePath=false", ...args], { cwd: this.dir, encoding: "utf8", maxBuffer: 1 << 30 });
    return r.status === 0 ? r.stdout.trim() : "";
  }
  get branch(): string {
    return this.ask(["symbolic-ref", "--short", "HEAD"]);
  }
  get shared(): boolean {
    return !!this.ask(["remote", "get-url", "origin"]);
  }
  config(name: string, value?: string): string {
    if (value === undefined) return this.ask(["config", "--get", name]);
    if (value) this.git(["config", "--local", name, value]);
    else this.ask(["config", "--local", "--unset", name]);
    return value;
  }
  sha(ref: string): string {
    return this.ask(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
  }
  /**
   * The branch everybody shares. It is the one in the settings, except while the memory has not reached that branch yet: then it is the
   * one this folder stands on. GitHub is asked before that is believed, because a fresh copy often holds a single branch.
   */
  home(name: string, marker: string): string {
    const held = (b: string) => ["refs/remotes/origin/", "refs/heads/"].some((at) => this.text(at + b, marker) !== undefined),
      here = this.branch;
    if (!here || here === name || held(name)) return name;
    if (this.shared) {
      const f = spawnSync("git", ["fetch", "--quiet", "origin", `+refs/heads/${name}:refs/remotes/origin/${name}`], { cwd: this.dir });
      if (f.status !== 0 || held(name)) return name;
    }
    return held(here) ? here : name;
  }
  /** The files of the folder as they are now, saved or not. */
  working(): File[] {
    const out: File[] = [];
    for (const path of this.git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"]).split("\0")) {
      if (!path || !READ.test(path)) continue;
      try {
        const full = join(this.dir, path);
        if (statSync(full).size <= MOST) out.push({ path, sha: "", text: readFileSync(full, "utf8") });
      } catch {
        /* deleted here and not yet recorded */
      }
    }
    return out;
  }
  /** The names of all files, also of pictures and whatever else is not read. */
  names(ref?: string): Set<string> {
    const list = ref
      ? this.git(["ls-tree", "-r", "-z", "--name-only", ref])
      : this.git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"]);
    return new Set(list.split("\0").filter(Boolean));
  }
  /** The files of one version. */
  files(ref: string): File[] {
    const want = this.git(["ls-tree", "-r", "-z", "--long", ref])
      .split("\0")
      .map((l) => /^\d+ blob ([0-9a-f]+) +(\d+)\t([\s\S]+)$/.exec(l))
      .filter((x): x is RegExpExecArray => !!x && READ.test(x[3]!) && Number(x[2]) <= MOST);
    if (!want.length) return [];
    const all = execFileSync("git", ["cat-file", "--batch"], {
        cwd: this.dir,
        input: `${want.map((w) => w[1]).join("\n")}\n`,
        maxBuffer: 1 << 30,
      }),
      out: File[] = [];
    let at = 0;
    for (const w of want) {
      const end = all.indexOf(10, at),
        size = Number(all.toString("utf8", at, end).split(" ")[2]);
      out.push({ path: w[3]!, sha: w[1]!, text: all.toString("utf8", end + 1, end + 1 + size) });
      at = end + 1 + size + 1;
    }
    return out;
  }
  text(ref: string, path: string): string | undefined {
    const r = spawnSync("git", ["cat-file", "blob", `${ref}:${path}`], { cwd: this.dir, encoding: "utf8", maxBuffer: 1 << 30 });
    return r.status === 0 ? r.stdout : undefined;
  }
  /** A commit with these changes on top of `base`, without touching the folder. */
  private build(base: string, put: Put, as: Record<string, string>): string {
    const box = mkdtempSync(join(tmpdir(), "memory-")),
      env = { ...as, GIT_INDEX_FILE: join(box, "index") };
    try {
      this.git(["read-tree", base], { env });
      const lines = Object.entries(put.files).map(([path, text]) =>
        text === null
          ? `0 ${"0".repeat(40)}\t${path}`
          : `100644 ${this.git(["hash-object", "-w", "--stdin"], { input: text }).trim()}\t${path}`,
      );
      this.git(["update-index", "-z", "--index-info"], { env, input: `${lines.join("\0")}\0` });
      const tree = this.git(["write-tree"], { env }).trim();
      if (tree === this.ask(["rev-parse", `${base}^{tree}`])) return base;
      return this.git(["commit-tree", tree, "-p", base, "-F", "-"], { env, input: put.message }).trim();
    } finally {
      rmSync(box, { recursive: true, force: true });
    }
  }
  /**
   * Writes on the branch everybody shares. `make` is given the newest files and says what to change; when somebody else was faster the
   * push is refused, and it is asked again with what they wrote. That is why two agents never hold the same task.
   */
  publish(
    line: string,
    make: (files: File[], base: string) => Put | undefined,
    as: Record<string, string>,
  ): { sha: string; pushed: boolean; note: string } {
    const far = this.shared;
    for (let go = 0; go < 8; go++) {
      if (far) {
        const f = spawnSync("git", ["fetch", "--quiet", "origin", `+refs/heads/${line}:refs/remotes/origin/${line}`], {
          cwd: this.dir,
          encoding: "utf8",
        });
        if (f.status !== 0) throw new Refused(`لم نصل إلى الفرع ${line} في GitHub: ${f.stderr.trim().split("\n").at(-1)}`);
      }
      const base = this.sha(far ? `refs/remotes/origin/${line}` : `refs/heads/${line}`);
      if (!base) throw new Refused(`لا يوجد فرع اسمه ${line}`);
      const put = make(this.files(base), base);
      if (!put) return { sha: base, pushed: far, note: "" };
      const made = this.build(base, put, as);
      if (made === base) return { sha: base, pushed: far, note: "" };
      if (far) {
        const p = spawnSync("git", ["push", "--quiet", "origin", `${made}:refs/heads/${line}`], { cwd: this.dir, encoding: "utf8" });
        if (p.status !== 0) {
          if (RACE.test(p.stderr)) {
            wait(go);
            continue;
          }
          throw new Refused(`رفض GitHub الحفظ: ${p.stderr.trim().split("\n").slice(-2).join(" ")}`);
        }
        this.git(["update-ref", `refs/remotes/origin/${line}`, made]);
      }
      return { sha: made, pushed: far, note: this.follow(line, made) };
    }
    throw new Refused("كتب غيرك في اللحظة نفسها مرات متتالية. أعد المحاولة");
  }
  /**
   * The next step of a branch that is only made from others, such as the lists: it holds these files and nothing else. It stands on the
   * step before it, so nobody has to force anything, and starts the branch when there is none. Gives back what git said when it refused.
   */
  output(line: string, message: string, files: Record<string, string>, as: Record<string, string>): string {
    const far = this.shared;
    for (let go = 0; go < 5; go++) {
      if (far) spawnSync("git", ["fetch", "--quiet", "origin", `+refs/heads/${line}:refs/remotes/origin/${line}`], { cwd: this.dir });
      const base = this.sha(far ? `refs/remotes/origin/${line}` : `refs/heads/${line}`),
        box = mkdtempSync(join(tmpdir(), "memory-")),
        env = { ...as, GIT_INDEX_FILE: join(box, "index") };
      let made: string;
      try {
        const rows = Object.entries(files).map(
          ([path, text]) => `100644 ${this.git(["hash-object", "-w", "--stdin"], { input: text }).trim()}\t${path}`,
        );
        this.git(["update-index", "--add", "-z", "--index-info"], { env, input: `${rows.join("\0")}\0` });
        const tree = this.git(["write-tree"], { env }).trim();
        if (base && tree === this.ask(["rev-parse", `${base}^{tree}`])) return "";
        made = this.git(["commit-tree", tree, ...(base ? ["-p", base] : []), "-F", "-"], { env, input: message }).trim();
      } finally {
        rmSync(box, { recursive: true, force: true });
      }
      if (!far) return (this.git(["update-ref", `refs/heads/${line}`, made]), "");
      const p = spawnSync("git", ["push", "--quiet", "origin", `${made}:refs/heads/${line}`], { cwd: this.dir, encoding: "utf8" });
      if (p.status === 0) return (this.git(["update-ref", `refs/remotes/origin/${line}`, made]), "");
      if (!RACE.test(p.stderr)) return p.stderr.trim().split("\n").slice(-2).join(" ");
      wait(go);
    }
    return "كتب غيرك في اللحظة نفسها";
  }
  /** The newest version on the shared branch. The folder is brought along when it stands there and nothing of its own is in the way. */
  newest(line: string): { sha: string; note: string } | undefined {
    const far = this.shared;
    if (far) {
      const f = spawnSync("git", ["fetch", "--quiet", "origin", `+refs/heads/${line}:refs/remotes/origin/${line}`], {
        cwd: this.dir,
        encoding: "utf8",
      });
      if (f.status !== 0) throw new Refused(`لم نصل إلى الفرع ${line} في GitHub: ${f.stderr.trim().split("\n").at(-1)}`);
    }
    const sha = this.sha(far ? `refs/remotes/origin/${line}` : `refs/heads/${line}`);
    // without a shared repository the folder itself is the newest there is
    return sha && far ? { sha, note: this.follow(line, sha) } : undefined;
  }
  /** Brings the folder along when it stands on the same branch. */
  private follow(line: string, made: string): string {
    if (this.branch !== line) return this.shared ? "" : (this.git(["update-ref", `refs/heads/${line}`, made]), "");
    if (spawnSync("git", ["merge", "--ff-only", "--quiet", made], { cwd: this.dir }).status === 0) return "";
    return `مجلدك لم يتحدّث لأن فيه تعديلات غير محفوظة أو لم تُرسل. شغّل: git pull --rebase --autostash origin ${line}`;
  }
  /** The commits from one version to another, oldest first, each with what it changed. */
  steps(base: string, head: string): { sha: string; date: string; author: string; title: string; body: string }[] {
    const range = base ? `${base}..${head}` : head;
    return this.git(["log", "--no-merges", "--reverse", "-z", "--format=%H%x1f%aI%x1f%an%x1f%s%x1f%b", range])
      .split("\0")
      .filter((l) => l.trim())
      .map((l) => {
        const [sha, date, author, title, body] = l.replace(/^\n/, "").split("\x1f") as [string, string, string, string, string];
        return { sha, date, author, title, body: body.trim() };
      });
  }
  touched(sha: string): { path: string; from?: string; kind: "added" | "changed" | "removed" | "renamed" }[] {
    const p = this.git(["diff-tree", "--root", "--no-commit-id", "-r", "-z", "-M", "--name-status", sha]).split("\0"),
      out: { path: string; from?: string; kind: "added" | "changed" | "removed" | "renamed" }[] = [];
    for (let i = 0; i < p.length - 1;) {
      const k = p[i++]!;
      if (k.startsWith("R") || k.startsWith("C")) out.push({ from: p[i++]!, path: p[i++]!, kind: k.startsWith("R") ? "renamed" : "added" });
      else out.push({ path: p[i++]!, kind: k === "A" ? "added" : k === "D" ? "removed" : "changed" });
    }
    return out;
  }
}
