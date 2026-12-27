import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

/**
 * A stand-in for api.github.com. Every repository is a real git repository in a temporary folder,
 * so reading, saving and conflicts behave as they do on GitHub, without a network and without anybody's files.
 */
const EMPTY = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";

export class FakeGitHub {
  constructor() {
    this.dir = mkdtempSync(join(tmpdir(), "fake-github-"));
    this.repos = new Map();
    this.key = "github_pat_test";
    this.who = "tester";
    /** every request, so that a test can see what was asked and with which headers */
    this.asked = [];
    /** return a status to answer with it, "offline" to drop the connection, or nothing */
    this.trouble = () => undefined;
    /** how many milliseconds an answer takes on its way to the browser */
    this.slow = () => 0;
  }
  close() {
    rmSync(this.dir, { recursive: true, force: true });
  }

  /** The same repositories once more, or some of them. Nothing that is written to the copy reaches this one. */
  copy(take = () => true) {
    const g = new FakeGitHub();
    for (const r of this.repos.values()) {
      if (!take(r.full)) continue;
      const path = join(g.dir, basename(r.path));
      cpSync(r.path, path, { recursive: true });
      g.repos.set(r.full, { ...r, path });
    }
    return g;
  }

  git(repo, args, input, env = {}) {
    return execFileSync("git", ["-C", repo.path, ...args], {
      input,
      maxBuffer: 1 << 28,
      stdio: ["pipe", "pipe", "pipe"],
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: "Tester",
        GIT_AUTHOR_EMAIL: "tester@example.com",
        GIT_COMMITTER_NAME: "Tester",
        GIT_COMMITTER_EMAIL: "tester@example.com",
        ...env,
      },
    });
  }
  out(repo, args, input, env) {
    return this.git(repo, args, input, env).toString("utf8").trim();
  }

  /** Adds a repository. `from` copies one that exists on this computer; the copy is all that is ever written to. */
  add(full, { base = "main", secret = true, about = "", canWrite = true, from, pushedAt } = {}) {
    const path = join(this.dir, full.replace("/", "__") + ".git");
    execFileSync("git", ["init", "-q", "--bare", "-b", base, path]);
    const repo = { full, path, base, secret, about, canWrite, pushedAt };
    if (from) {
      const far = execFileSync("git", ["-C", from, "for-each-ref", "--format=%(refname)", "refs/remotes/origin"])
        .toString()
        .split("\n")
        .filter((x) => x && !x.endsWith("/HEAD"));
      this.git(repo, [
        "fetch",
        "-q",
        "--update-shallow",
        from,
        ...(far.length ? far.map((x) => `${x}:refs/heads/${x.slice(20)}`) : ["refs/heads/*:refs/heads/*"]),
      ]);
    }
    this.repos.set(full, repo);
    return repo;
  }
  /** One commit. `files` maps a path to its text, to bytes, or to null when it goes. */
  commit(full, message, files, { branch, date, author = "Claude" } = {}) {
    const repo = this.repos.get(full),
      ref = `refs/heads/${branch ?? repo.base}`,
      when = (date ?? new Date()).toISOString();
    let parent = "";
    try {
      parent = this.out(repo, ["rev-parse", "--verify", "-q", ref]);
    } catch {
      /* the first one */
    }
    const start = parent || (branch && branch !== repo.base ? this.out(repo, ["rev-parse", `refs/heads/${repo.base}`]) : "");
    const tree = this.tree(
      repo,
      start ? this.out(repo, ["rev-parse", `${start}^{tree}`]) : EMPTY,
      Object.entries(files).map(([path, body]) => ({
        path,
        sha: body === null ? null : this.out(repo, ["hash-object", "-w", "--stdin"], body),
      })),
    );
    const sha = this.out(repo, ["commit-tree", tree, ...(start ? ["-p", start] : []), "-m", message], undefined, {
      GIT_AUTHOR_NAME: author,
      GIT_AUTHOR_DATE: when,
      GIT_COMMITTER_DATE: when,
    });
    this.git(repo, ["update-ref", ref, sha]);
    return sha;
  }
  read(full, path, branch) {
    const repo = this.repos.get(full);
    return this.git(repo, ["show", `${branch ?? repo.base}:${path}`]).toString("utf8");
  }
  paths(full, branch) {
    const repo = this.repos.get(full);
    return this.out(repo, ["ls-tree", "-r", "--name-only", branch ?? repo.base])
      .split("\n")
      .filter(Boolean);
  }
  drop(full, branch) {
    this.git(this.repos.get(full), ["update-ref", "-d", `refs/heads/${branch}`]);
  }
  log(full, branch) {
    const repo = this.repos.get(full);
    return this.out(repo, ["log", "--format=%s", branch ?? repo.base]).split("\n");
  }
  last(full, branch) {
    const repo = this.repos.get(full);
    return this.out(repo, ["log", "-1", "--format=%B", branch ?? repo.base]);
  }

  tree(repo, base, changes) {
    const env = { GIT_INDEX_FILE: join(repo.path, `index-${Math.random().toString(36).slice(2)}`) };
    this.git(repo, base === EMPTY ? ["read-tree", "--empty"] : ["read-tree", base], undefined, env);
    // a mode of zero takes a path out; this also works where there is no working folder
    this.git(
      repo,
      ["update-index", "--index-info"],
      changes.map((c) => (c.sha === null ? `0 ${"0".repeat(40)}\t${c.path}\n` : `100644 ${c.sha}\t${c.path}\n`)).join(""),
      env,
    );
    const sha = this.out(repo, ["write-tree"], undefined, env);
    rmSync(env.GIT_INDEX_FILE, { force: true });
    return sha;
  }

  repoJson(r) {
    return {
      full_name: r.full,
      name: r.full.split("/")[1],
      owner: { login: r.full.split("/")[0] },
      private: r.secret,
      default_branch: r.base,
      pushed_at: r.pushedAt ?? this.lastDate(r),
      description: r.about || null,
      permissions: { push: r.canWrite },
      html_url: `https://github.com/${r.full}`,
      size: this.sizeOf(r),
    };
  }
  /** kilobytes, roughly: a repository with only its first file counts as nothing, as it does on GitHub */
  sizeOf(r) {
    try {
      const n = this.out(r, ["ls-tree", "-r", "--name-only", r.base]).split("\n").length;
      return n > 3 ? n * 4 : 0;
    } catch {
      return 0;
    }
  }
  lastDate(r) {
    try {
      return (
        this.out(r, ["for-each-ref", "--sort=-committerdate", "--count=1", "--format=%(committerdate:iso-strict)", "refs/heads"]) ||
        "2026-01-01T00:00:00Z"
      );
    } catch {
      return "2026-01-01T00:00:00Z";
    }
  }
  commitsJson(r, args) {
    return this.out(r, ["log", "--format=%H%x00%an%x00%aI%x00%cI%x00%P%x00%B%x1e", ...args])
      .split("\x1e")
      .map((x) => x.trim())
      .filter(Boolean)
      .map((x) => {
        const [sha, name, made, date, parents, message] = x.split("\0");
        return {
          sha,
          html_url: `https://github.com/${r.full}/commit/${sha}`,
          parents: parents
            .split(" ")
            .filter(Boolean)
            .map((p) => ({ sha: p })),
          commit: { message: message.trim(), author: { name, date: made }, committer: { date } },
        };
      });
  }
  filesJson(r, sha) {
    const kinds = new Map(
      this.out(r, ["show", "--format=", "--name-status", "-M", sha])
        .split("\n")
        .filter(Boolean)
        .map((l) => {
          const [k, a, b] = l.split("\t");
          return [b ?? a, { k: k[0], from: b ? a : undefined }];
        }),
    );
    const parts = this.git(r, ["-c", "core.quotepath=false", "show", "--format=", "-p", "-M", sha])
      .toString("utf8")
      .split(/^diff --git /m)
      .slice(1);
    return parts.map((p) => {
      const name = /^\+\+\+ b\/(.*)$/m.exec(p)?.[1] ?? /^--- a\/(.*)$/m.exec(p)?.[1] ?? /^a\/(.*) b\//.exec(p)?.[1],
        at = p.indexOf("\n@@"),
        patch = at >= 0 ? p.slice(at + 1).replace(/\n$/, "") : undefined,
        lines = patch?.split("\n") ?? [],
        how = kinds.get(name) ?? { k: "M" };
      return {
        filename: name,
        ...(how.from ? { previous_filename: how.from } : {}),
        status: { A: "added", D: "removed", R: "renamed" }[how.k] ?? "modified",
        additions: lines.filter((l) => l[0] === "+").length,
        deletions: lines.filter((l) => l[0] === "-").length,
        ...(patch ? { patch } : {}),
      };
    });
  }

  /** Answers one request the way GitHub does. */
  answer(method, url, headers = {}, body) {
    const u = new URL(url),
      path = u.pathname,
      q = u.searchParams;
    this.asked.push({ method, path, search: u.search, headers });
    const bad = this.trouble(method, path);
    if (bad === "offline") return "offline";
    if (bad) return { status: bad.status ?? bad, headers: bad.headers ?? {}, json: { message: bad.message ?? "trouble" } };
    if (headers.authorization !== `Bearer ${this.key}`) return { status: 401, headers: {}, json: { message: "Bad credentials" } };
    let a;
    try {
      a = this.route(method, path, q, body ? JSON.parse(body) : {});
    } catch (e) {
      a = { status: e.said ? e.status : 404, json: { message: e.said ?? "Not Found" } };
      if (!e.said && !/unknown revision|Needed a single|bad object|not a valid/i.test(String(e)))
        console.error("the stand-in failed", method, path, String(e));
    }
    const text = JSON.stringify(a.json),
      etag = `W/"${createHash("sha1").update(text).digest("hex")}"`;
    if (method === "GET" && headers["if-none-match"] === etag) return { status: 304, headers: { etag }, json: null };
    return { status: a.status ?? 200, headers: { etag }, json: a.json };
  }
  route(method, path, q, body) {
    const ok = (json, status = 200) => ({ status, json }),
      no = (status, said) => {
        throw Object.assign(new Error(said), { status, said });
      };
    if (path === "/graphql") return ok(this.graph(body.query));
    if (path === "/user") return ok({ login: this.who, name: "Tester", avatar_url: "" });
    if (path === "/user/repos")
      return ok(
        Number(q.get("page") ?? 1) > 1
          ? []
          : [...this.repos.values()].map((r) => this.repoJson(r)).sort((a, b) => b.pushed_at.localeCompare(a.pushed_at)),
      );
    const m = /^\/repos\/([^/]+\/[^/]+)(?:\/(.*))?$/.exec(path),
      r = m && [...this.repos.values()].find((x) => [x.full, x.was].some((n) => n?.toLowerCase() === m[1].toLowerCase())),
      rest = m?.[2] ? decodeURIComponent(m[2]) : "";
    if (!r) no(404, "Not Found");
    if (method !== "GET" && !r.canWrite) no(403, "Resource not accessible by personal access token");
    if (!rest) return ok(this.repoJson(r));
    if (rest === "branches")
      return ok(
        this.out(r, ["for-each-ref", "--format=%(refname:lstrip=2) %(objectname)", "refs/heads"])
          .split("\n")
          .filter(Boolean)
          .map((l) => ({ name: l.split(" ")[0], commit: { sha: l.split(" ")[1] } })),
      );
    if (rest === "commits") {
      const n = Number(q.get("per_page") ?? 30),
        p = Number(q.get("page") ?? 1);
      if (!this.out(r, ["for-each-ref", "--count=1", "refs/heads"])) no(409, "Git Repository is empty.");
      return ok(
        this.commitsJson(r, [
          `--max-count=${n}`,
          `--skip=${n * (p - 1)}`,
          ...(q.get("until") ? [`--until=${q.get("until")}`] : []),
          q.get("sha") ?? r.base,
          ...(q.get("path") ? ["--", q.get("path")] : []),
        ]),
      );
    }
    let x;
    if ((x = /^commits\/(\w+)$/.exec(rest)))
      return ok({ ...this.commitsJson(r, ["--max-count=1", x[1]])[0], files: this.filesJson(r, x[1]) });
    if ((x = /^compare\/(.+)\.\.\.(.+)$/.exec(rest))) {
      const [behind, ahead] = this.out(r, ["rev-list", "--left-right", "--count", `${x[1]}...${x[2]}`])
        .split(/\s+/)
        .map(Number);
      return ok({ ahead_by: ahead, behind_by: behind });
    }
    if ((x = /^git\/trees\/(\w+)$/.exec(rest)))
      return ok({
        sha: x[1],
        truncated: false,
        tree: this.out(r, ["ls-tree", "-r", "-l", "-z", x[1]])
          .split("\0")
          .filter(Boolean)
          .map((l) => {
            const [meta, name] = l.split("\t"),
              [, type, sha, size] = meta.split(/\s+/);
            return { path: name, type, sha, size: Number(size) || 0 };
          }),
      });
    if ((x = /^git\/blobs\/(\w+)$/.exec(rest)))
      return ok({
        sha: x[1],
        encoding: "base64",
        content: this.git(r, ["cat-file", "blob", x[1]])
          .toString("base64")
          .replace(/(.{60})/g, "$1\n"),
      });
    if ((x = /^git\/ref\/heads\/(.+)$/.exec(rest)) && !this.out(r, ["for-each-ref", "--count=1", "refs/heads"]))
      no(409, "Git Repository is empty.");
    if (x) return ok({ ref: `refs/heads/${x[1]}`, object: { sha: this.out(r, ["rev-parse", "--verify", `refs/heads/${x[1]}`]) } });
    if ((x = /^git\/commits\/(\w+)$/.exec(rest))) return ok({ sha: x[1], tree: { sha: this.out(r, ["rev-parse", `${x[1]}^{tree}`]) } });
    if (rest === "git/blobs" && method === "POST")
      return ok(
        {
          sha: this.out(
            r,
            ["hash-object", "-w", "--stdin"],
            body.encoding === "base64" ? Buffer.from(body.content, "base64") : body.content,
          ),
        },
        201,
      );
    if (rest === "git/trees" && method === "POST")
      return ok(
        {
          sha: this.tree(
            r,
            body.base_tree ?? EMPTY,
            body.tree.map((e) =>
              e.content === undefined ? e : { path: e.path, sha: this.out(r, ["hash-object", "-w", "--stdin"], e.content) },
            ),
          ),
        },
        201,
      );
    if (rest === "git/commits" && method === "POST")
      return ok({ sha: this.out(r, ["commit-tree", body.tree, ...body.parents.flatMap((p) => ["-p", p]), "-m", body.message]) }, 201);
    if ((x = /^git\/refs\/heads\/(.+)$/.exec(rest)) && method === "PATCH") {
      const ref = `refs/heads/${x[1]}`,
        now = this.out(r, ["rev-parse", ref]);
      try {
        this.git(r, ["merge-base", "--is-ancestor", now, body.sha]);
      } catch {
        no(422, "Update is not a fast forward");
      }
      this.git(r, ["update-ref", ref, body.sha, now]);
      return ok({ object: { sha: body.sha } });
    }
    if ((x = /^contents\/(.+)$/.exec(rest)) && method === "PUT")
      return ok(
        {
          commit: {
            sha: this.commit(
              r.full,
              body.message,
              { [x[1]]: Buffer.from(body.content, "base64") },
              { branch: body.branch, author: "Tester" },
            ),
          },
        },
        201,
      );
    return no(404, "Not Found");
  }

  /** The two questions the site asks at the other address: many files by their versions, and the branches on which a file stands. */
  graph(query) {
    const data = {},
      repo = (owner, name) => [...this.repos.values()].find((x) => x.full.toLowerCase() === `${owner}/${name}`.toLowerCase());
    const files = /^query\{repository\(owner:"([^"]*)",name:"([^"]*)"\)\{(f0.*)\}\}$/s.exec(query);
    if (files) {
      const r = repo(files[1], files[2]);
      if (!r) return { data: { repository: null }, errors: [{ message: "Could not resolve to a Repository" }] };
      data.repository = {};
      for (const [, key, sha] of files[3].matchAll(/(f\d+):object\(oid:"(\w+)"\)/g))
        try {
          const b = this.git(r, ["cat-file", "blob", sha]),
            binary = b.includes(0);
          data.repository[key] = { text: binary ? null : b.toString("utf8"), isTruncated: false };
        } catch {
          data.repository[key] = null;
        }
      return { data };
    }
    for (const [, key, owner, name, path] of query.matchAll(
      /(r\d+):repository\(owner:"([^"]*)",name:"([^"]*)"\)\{refs\(.*?file\(path:"([^"]+)"\)/gs,
    )) {
      const r = repo(owner, name);
      if (!r) {
        data[key] = null;
        continue;
      }
      const nodes = this.out(r, [
        "for-each-ref",
        "--sort=-committerdate",
        "--format=%(refname:lstrip=2) %(objectname) %(committerdate:iso-strict)",
        "refs/heads",
      ])
        .split("\n")
        .filter(Boolean)
        .map((l) => {
          const [branch, oid, committedDate] = l.split(" ");
          let file = null;
          try {
            file = { object: { text: this.git(r, ["show", `${oid}:${path}`]).toString("utf8") } };
          } catch {
            /* not on this branch */
          }
          return { name: branch, target: { oid, committedDate, file } };
        });
      data[key] = { refs: { nodes } };
    }
    if (!Object.keys(data).length) return { data: null, errors: [{ message: "Parse error" }] };
    return { data };
  }

  /** Lets a Playwright page talk to this instead of GitHub. */
  async serve(target) {
    await target.route("https://api.github.com/**", async (route) => {
      const q = route.request(),
        cors = {
          "access-control-allow-origin": "*",
          "access-control-expose-headers": "etag, x-ratelimit-remaining, x-ratelimit-reset",
          "access-control-allow-headers": "*",
          "access-control-allow-methods": "*",
        };
      if (q.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      const a = this.answer(q.method(), q.url(), q.headers(), q.postData() ?? undefined);
      if (a === "offline") return route.abort("internetdisconnected");
      const wait = this.slow(q.method(), new URL(q.url()).pathname);
      if (wait) await new Promise((ok) => setTimeout(ok, wait));
      return route.fulfill({
        status: a.status,
        headers: { ...cors, ...a.headers, "content-type": "application/json" },
        body: a.json === null ? "" : JSON.stringify(a.json),
      });
    });
  }
}
