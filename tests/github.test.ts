import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { answerFrom, openSite, until } from "./device";
import { FakeGitHub } from "./github.mjs";
import { newShelf } from "./setup";

const A = "tester/marsa";
let gh: FakeGitHub;
beforeEach(() => {
  gh = new FakeGitHub();
  gh.add(A);
  gh.commit(
    A,
    "بداية\n\nتفصيل",
    { "README.md": "# مرسى\n", "START_HERE.md": "# ابدأ هنا\n", "deep/er/x.md": "# عميق\n", "a.png": new Uint8Array([1, 2, 3]) },
    { date: new Date("2026-01-10T08:00:00Z") },
  );
});
afterEach(() => gh.close());
const source = async () => {
  globalThis.indexedDB = new IDBFactory();
  globalThis.localStorage = newShelf();
  answerFrom(gh);
  const { GitHub } = await import("../src/github/live");
  return new GitHub(gh.key);
};

describe("reading from GitHub", () => {
  test("sends the key to one address only, and never in it", async () => {
    const seen: [string, RequestInit][] = [],
      s = await source(),
      real = globalThis.fetch;
    globalThis.fetch = ((u: string, o: RequestInit) => {
      seen.push([u, o]);
      return real(u, o);
    }) as typeof fetch;
    await s.me();
    await s.repos();
    await s.tree(A, (await s.branches(A))[0]!.sha);
    expect(seen.length).toBeGreaterThan(2);
    for (const [u, o] of seen) {
      expect(new URL(u).origin).toBe("https://api.github.com");
      expect(u).not.toContain(gh.key);
      expect((o.headers as Record<string, string>).authorization).toBe(`Bearer ${gh.key}`);
      expect(o.credentials).toBe("omit");
      expect(o.referrerPolicy).toBe("no-referrer");
    }
  });
  test("asks for a list again with its mark, and for a file only once", async () => {
    const s = await source(),
      [b] = await s.branches(A),
      t = await s.tree(A, b!.sha),
      readme = t.entries.find((e) => e.path === "README.md")!;
    expect(await s.text(A, readme.sha)).toBe("# مرسى\n");
    await new Promise((r) => setTimeout(r, 20));
    gh.asked = [];
    await s.branches(A);
    await s.tree(A, b!.sha);
    await s.text(A, readme.sha);
    expect(gh.asked.map((a) => a.path)).toEqual([`/repos/${A}/branches`]);
    expect(gh.asked[0]!.headers["if-none-match"]).toMatch(/^W\//);
  });
  test("reads bytes as they are", async () => {
    const s = await source(),
      t = await s.tree(A, (await s.branches(A))[0]!.sha);
    expect([...(await s.bytes(A, t.entries.find((e) => e.path === "a.png")!.sha))]).toEqual([1, 2, 3]);
  });
  test("tells its troubles apart", async () => {
    const s = await source(),
      kind = async (t: ReturnType<FakeGitHub["trouble"]>) => {
        gh.trouble = () => t;
        return s.tree(A, "0".repeat(40)).then(
          () => "",
          (e: { kind: string }) => e.kind,
        );
      };
    expect(await kind("offline")).toBe("offline");
    expect(await kind(401)).toBe("auth");
    expect(await kind(404)).toBe("missing");
    expect(await kind(500)).toBe("server");
    expect(await kind({ status: 403, headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1800000000" } })).toBe("limit");
    expect(await kind({ status: 403, message: "You have exceeded a secondary rate limit" })).toBe("limit");
    expect(await kind({ status: 403, message: "Resource not accessible" })).toBe("readonly");
  });
  test("shows the last answer when there is no connection, and says so", async () => {
    const s = await source();
    await s.branches(A);
    await new Promise((r) => setTimeout(r, 20));
    gh.trouble = () => "offline";
    expect(await s.branches(A)).toHaveLength(1);
    expect(s.lag?.kind).toBe("offline");
    gh.trouble = () => undefined;
    await s.branches(A);
    expect(s.lag).toBeUndefined();
  });
});

describe("writing to GitHub", () => {
  test("gives up after a few tries when others never stop, without forcing", async () => {
    const s = await source();
    let n = 0;
    gh.trouble = (m) => {
      if (m === "PATCH") gh.commit(A, `سباق ${++n}`, { "race.md": `${n}\n` });
      return undefined;
    };
    await expect(s.save(A, "main", () => ({ message: "لن يصل", files: [{ path: "x.md", text: "x" }] }))).rejects.toMatchObject({
      kind: "conflict",
    });
    expect(gh.log(A)).not.toContain("لن يصل");
    expect(gh.log(A)).toHaveLength(n + 1);
  }, 15000);
  test("starts an empty repository", async () => {
    gh.add("tester/new");
    const s = await source();
    await s.save("tester/new", "main", () => ({
      message: "تجهيز",
      files: [
        { path: "START_HERE.md", text: "# ابدأ\n" },
        { path: "AGENTS.md", text: "# قواعد\n" },
      ],
    }));
    expect(gh.paths("tester/new")).toEqual(["AGENTS.md", "START_HERE.md"]);
  });
  test("writes nothing when there is nothing to write", async () => {
    const s = await source();
    await s.save(A, "main", () => ({ message: "فارغ", files: [], remove: ["ليس هنا.md"] }));
    expect(gh.log(A)).toHaveLength(1);
  });
});

describe("a project", () => {
  const busy = () =>
    gh.commit(
      A,
      "عمل",
      { "START_HERE.md": "# ابدأ هنا\n\nجديد\n", "HANDOFF.md": "# التسليم\n\n## 2026-01-12 | Claude\n\n- **التالي:** الخرائط.\n" },
      { branch: "claude/work", date: new Date("2026-01-12T08:00:00Z") },
    );
  test("is read from the branch where the work is, and says how far the main one is behind", async () => {
    busy();
    const d = (await openSite(gh)).d("marsa");
    expect(d.branch).toBe("claude/work");
    expect(d.gap).toEqual({ ahead: 1, behind: 0 });
    expect(d.checks.find((c) => c.id === "gap")!.tone).toBe("look");
    expect(d.sessions[0]!.next[0]!.text).toBe("الخرائط.");
  });
  test("stays on the main branch when the other one brings nothing new", async () => {
    busy();
    gh.commit(A, "دمج وزيادة", { "START_HERE.md": "# أحدث\n" }, { date: new Date("2026-01-14T08:00:00Z") });
    expect((await openSite(gh)).d("marsa").branch).toBe("main");
  });
  test("shows notes that wait on another branch, with the reply that is further", async () => {
    const n = (s: string, r = "") =>
      `---\nid: N-001\ntype: do\nstatus: ${s}\npriority: normal\ncreated: 2026-01-11 10:00\n---\n\n# قصّر العناوين\n${r}`;
    gh.commit(A, "ملاحظة", { "notes-to-claude/N-001.md": n("new") }, { date: new Date("2026-01-11T08:00:00Z") });
    gh.commit(
      A,
      "رد",
      { "notes-to-claude/N-001.md": n("done", "\n## رد Claude\n\nتم.\n") },
      { branch: "claude/work", date: new Date("2026-01-12T08:00:00Z") },
    );
    gh.commit(A, "عمل", { "x.md": "# x\n" }, { date: new Date("2026-01-13T08:00:00Z") });
    const d = (await openSite(gh)).d("marsa");
    expect(d.branch).toBe("main");
    expect(d.notes).toHaveLength(1);
    expect(d.notes[0]).toMatchObject({ stage: "done", reply: "تم.", branch: "claude/work" });
  });
  test("is called what its README calls it, until the reader gives it a name", async () => {
    const site = await openSite(gh);
    expect(site.projectOf("marsa")!.name).toBe("مرسى");
    site.change("marsa", { name: "مشروعي", auto: false });
    gh.commit(A, "اسم", { "README.md": "# اسم آخر\n" });
    await site.refresh();
    expect(site.projectOf("marsa")!.name).toBe("مشروعي");
  });
  test("finds links that lead nowhere", async () => {
    gh.commit(A, "روابط", {
      "INDEX.md": "# فهرس\n\n[موجود](deep/er/x.md) [مجلد](deep/) [ناقص](deep/no.md) [خارجي](https://example.com)\n",
    });
    const c = (await openSite(gh)).d("marsa").checks.find((x) => x.id === "links")!;
    expect(c.places!.map((x) => x.text)).toEqual(["deep/no.md"]);
  });
  test("opens from what was read before when there is no connection", async () => {
    await openSite(gh);
    await new Promise((r) => setTimeout(r, 60));
    gh.trouble = () => "offline";
    const site = await openSite(gh, { again: true });
    expect(site.phase.value).toBe("in");
    expect(site.d("marsa").docs.size).toBe(3);
    expect(site.stopped.value?.kind).toBe("offline");
  });
  test("opens from what was read before when GitHub itself has trouble", async () => {
    await openSite(gh);
    await new Promise((r) => setTimeout(r, 60));
    gh.trouble = () => ({ status: 503, message: "Unavailable" });
    const site = await openSite(gh, { again: true });
    expect(site.phase.value).toBe("in");
    expect(site.d("marsa").docs.size).toBe(3);
    expect(site.stopped.value?.kind).toBe("server");
  });
  test("keeps what is on screen when the key ends, and says why", async () => {
    const site = await openSite(gh);
    gh.trouble = () => 401;
    await site.refresh();
    expect(site.stopped.value?.kind).toBe("auth");
    expect(site.d("marsa").docs.size).toBe(3);
  });
});

describe("the key", () => {
  test("under a code is never kept in plain words, and opens only with it", async () => {
    let site = await openSite(gh);
    expect(localStorage.getItem("madar:key")).toContain(gh.key);
    await site.setCode("واحة-2026");
    expect(JSON.stringify(Object.entries(localStorage))).not.toContain(gh.key);
    const { unlock, start, phase, coded } = (site = await openSiteLocked());
    expect(phase.value).toBe("locked");
    expect(await unlock("خطأ")).toBe(false);
    expect(phase.value).toBe("locked");
    expect(await unlock("واحة-2026")).toBe(true);
    expect(coded.value).toBe(true);
    void start;
    await site.settled();
    await site.signOut();
    expect(Object.keys(localStorage)).toEqual([]);
    expect(site.phase.value).toBe("out");
  }, 20000);
  test("that ended is replaced without losing anything, and stays under the same code", async () => {
    let site = await openSite(gh);
    await site.setCode("واحة-2026");
    site.change("marsa", { name: "مرساي", auto: false });
    await site.settled();
    gh.key = "github_pat_second";
    site = await openSiteLocked();
    expect(await site.unlock("واحة-2026")).toBe(true);
    expect(site.phase.value).toBe("out");
    await site.signIn(gh.key);
    await site.settled();
    expect(site.phase.value).toBe("in");
    expect(site.projectOf("marsa")!.name).toBe("مرساي");
    expect(site.coded.value).toBe(true);
    expect(JSON.stringify(Object.entries(localStorage))).not.toContain(gh.key);
  }, 20000);
  test("that GitHub has not answered to yet opens nothing and is not kept", async () => {
    const site = await openSite(gh);
    await new Promise((r) => setTimeout(r, 60));
    site.changeKey();
    gh.trouble = () => "offline";
    await expect(site.signIn("github_pat_other")).rejects.toMatchObject({ kind: "offline" });
    expect(site.phase.value).toBe("out");
    expect(localStorage.getItem("madar:key")).toBeNull();
  });
  test("that was kept opens the site without a connection, even when the browser let go of its copies", async () => {
    await openSite(gh);
    await new Promise((r) => setTimeout(r, 60));
    globalThis.indexedDB = new IDBFactory();
    gh.trouble = () => "offline";
    const { vi } = await import("vitest");
    vi.resetModules();
    const store = await import("../src/state/store");
    await store.start();
    expect(store.phase.value).toBe("in");
    expect(store.projects.value.map((p) => p.id)).toEqual(["marsa"]);
    await until(() => store.files.value.marsa?.status === "error");
    expect(store.stopped.value?.kind).toBe("offline");
  });
  test("that ended leads to the door, and says why", async () => {
    await openSite(gh);
    gh.trouble = () => 401;
    const { vi } = await import("vitest");
    vi.resetModules();
    const store = await import("../src/state/store");
    await store.start();
    expect(store.phase.value).toBe("out");
    expect(store.stopped.value?.kind).toBe("auth");
  });
  test("of another person shows nothing of the one before", async () => {
    const site = await openSite(gh);
    await site.settled();
    site.changeKey();
    gh.who = "someone";
    await site.signIn(gh.key);
    expect(site.projects.value).toEqual([]);
    expect(site.phase.value).toBe("choose");
  });
  test("that is wrong is not kept", async () => {
    globalThis.localStorage = newShelf();
    globalThis.indexedDB = new IDBFactory();
    answerFrom(gh);
    const { vi } = await import("vitest");
    vi.resetModules();
    const store = await import("../src/state/store");
    await expect(store.signIn("wrong")).rejects.toMatchObject({ kind: "auth" });
    expect(localStorage.getItem("madar:key")).toBeNull();
  });
  const openSiteLocked = async () => {
    const p = openSite(gh, { again: true });
    return p;
  };
});
void until;

describe("the copy in this browser", () => {
  test("lets go of old versions once a week, and keeps what is in use", async () => {
    let site = await openSite(gh);
    await new Promise((r) => setTimeout(r, 60));
    const { get } = await import("../src/github/cache"),
      old = site.d("marsa").entries.find((e) => e.path === "README.md")!.sha;
    expect(await get<string>("blobs", old)).toBe("# مرسى\n");
    gh.commit(A, "تغيير", { "README.md": "# مرسى\n\nجديد\n" });
    // the visit that finds the change still shows the old copy first; the one after it does not need it any more
    for (let i = 0; i < 2; i++) {
      site = await openSite(gh, { again: true });
      await new Promise((r) => setTimeout(r, 60));
    }
    const cache = await import("../src/github/cache"),
      now = site.d("marsa").entries,
      gone = await cache.sweep(new Set(now.map((e) => e.sha)));
    expect(gone).toBeGreaterThan(0);
    expect(await cache.get("blobs", old)).toBeUndefined();
    expect(await cache.get<string>("blobs", now.find((e) => e.path === "README.md")!.sha)).toContain("جديد");
    gh.trouble = () => "offline";
    expect((await openSite(gh, { again: true })).d("marsa").docs.size).toBe(3);
  });
  test("asks for nothing but the lists of repositories and branches when nothing moved", async () => {
    await openSite(gh);
    await new Promise((r) => setTimeout(r, 60));
    gh.asked = [];
    const site = await openSite(gh, { again: true });
    await site.settled();
    expect([...new Set(gh.asked.map((a) => a.path))].sort()).toEqual(["/repos/tester/marsa", "/repos/tester/marsa/branches", "/user"]);
  });
});
