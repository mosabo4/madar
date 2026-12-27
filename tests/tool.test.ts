import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { run } from "../tool/cli";
import { agent, app, file, rule, starter, task } from "./core/fix";

/** The tool against real repositories: a shared one, and a folder for each assistant. */
const box = mkdtempSync(join(tmpdir(), "madar-tool-")),
  origin = join(box, "origin.git"),
  git = (dir: string, ...a: string[]) =>
    execFileSync("git", ["-c", "core.quotePath=false", ...a], { cwd: dir, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim();
const TOOL = readFileSync("starter/system/tools/memory.mjs", "utf8");
const put = (dir: string, files: { path: string; text: string }[]) => {
  for (const f of files) {
    mkdirSync(dirname(join(dir, f.path)), { recursive: true });
    writeFileSync(join(dir, f.path), f.text);
  }
};
function desk(name: string): string {
  const dir = join(box, name);
  git(box, "clone", "--quiet", origin, name);
  git(dir, "config", "user.name", name);
  git(dir, "config", "user.email", `${name}@example.invalid`);
  return dir;
}
const NOW = new Date("2026-06-15T10:00:00Z");
function ask(dir: string, argv: string[], now = NOW): { code: number; out: string } {
  const out: string[] = [],
    code = run(argv, { cwd: dir, now, env: {}, out: (s) => out.push(s) });
  return { code, out: out.join("\n") };
}
/** The tool as assistants run it: a program of its own, several at once. */
const spawned = (dir: string, argv: string[]) =>
  new Promise<{ code: number; out: string }>((done) => {
    const p = spawn(process.execPath, ["system/tools/memory.mjs", ...argv], {
      cwd: dir,
      env: { ...process.env, MEMORY_AGENT: "", MEMORY_SESSION: "" },
    });
    let out = "";
    p.stdout.on("data", (d: Buffer) => (out += d.toString()));
    p.stderr.on("data", (d: Buffer) => (out += d.toString()));
    p.on("close", (code) => done({ code: code ?? 1, out }));
  });
const there = (path: string) => git(origin, "show", `main:${path}`);
const last = (n = 1) => git(origin, "log", `-${n}`, "--format=%B", "main");

let claude = "",
  codex = "";
beforeAll(() => {
  mkdirSync(origin);
  git(origin, "init", "--quiet", "--bare", "--initial-branch=main");
  const seed = join(box, "seed");
  mkdirSync(seed);
  git(seed, "init", "--quiet", "--initial-branch=main");
  put(seed, [
    ...starter(),
    { path: "system/tools/memory.mjs", text: TOOL },
    app(),
    agent("claude"),
    agent("codex"),
    ...Array.from({ length: 6 }, (_, i) => agent(`bot${i}`)),
    rule("must", "profile", { kind: "mandatory" }, "لا تحذف بيانات المستخدم"),
    task("pots"),
    task("race"),
    task("publish", { sensitive: true }),
  ]);
  git(seed, "add", "-A");
  git(seed, "-c", "user.name=me", "-c", "user.email=me@example.invalid", "commit", "--quiet", "-m", "البداية");
  git(seed, "push", "--quiet", origin, "main");
  claude = desk("claude");
  codex = desk("codex");
}, 60_000);
afterAll(() => rmSync(box, { recursive: true, force: true }));

describe("an assistant at work", () => {
  let session = "";
  it("opens a session, is told what matters, and leaves a trace that it read it", () => {
    const r = ask(claude, ["start", "--agent", "claude", "--project", "garden", "--domain", "design", "صمم شاشة التنبيهات"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("لا تحذف بيانات المستخدم");
    expect(r.out).toContain("task-pots");
    session = /الجلسة: (session-\S+)/.exec(r.out)![1]!;
    const path = git(origin, "ls-tree", "-r", "--name-only", "main", "projects/garden/sessions/");
    expect(there(path)).toMatch(/read:[\s\S]*rule-must/);
    expect(last()).toMatch(new RegExp(`Agent: agent-claude\nSession: ${session}`));
  });
  it("claims a task, and the next one who asks is told who has it", () => {
    expect(ask(claude, ["claim", "task-pots"]).out).toContain("حتى 2026-06-15T14:00:00Z");
    const no = ask(codex, ["claim", "pots", "--agent", "codex"]);
    expect(no.code).toBe(1);
    expect(no.out).toContain("agent-claude");
    expect(there("projects/garden/tasks/pots.md")).toContain("claimed_by: agent-claude");
  });
  it("cannot start sensitive work before the owner agrees", () => {
    expect(ask(claude, ["claim", "task-publish"]).out).toContain("موافقة");
  });
  it("writes a record on top of what others wrote meanwhile, without touching its own unfinished work", () => {
    put(claude, [{ path: "projects/garden/draft.md", text: "لم يكتمل" }]);
    ask(codex, ["new", "lesson", "--agent", "codex", "--project", "garden", "--title", "درس من الثاني", "--body", "صغّر الصور"]);
    const r = ask(claude, [
      "new",
      "decision",
      "--project",
      "garden",
      "--title",
      "بلا خادم",
      "--body",
      "كل شيء على الجهاز",
      "--set",
      "reason=الخصوصية",
      "--set",
      'source=[{"who":"agent-claude"}]',
    ]);
    expect(r.code).toBe(0);
    const path = r.out.split("\n")[1]!;
    expect(there(path)).toMatch(/status: proposed[\s\S]*كل شيء على الجهاز/);
    expect(git(origin, "log", "-2", "--format=%s", "main")).toBe("قرار: بلا خادم\nدرس: درس من الثاني");
    expect(readFileSync(join(claude, "projects/garden/draft.md"), "utf8")).toBe("لم يكتمل");
    expect(existsSync(join(claude, path))).toBe(true);
  });
  it("is stopped before it writes something broken or a key", () => {
    const head = git(origin, "rev-parse", "main");
    expect(ask(claude, ["new", "rule", "--project", "garden", "--title", "ناقصة"]).out).toContain("ينقصه: النوع");
    expect(ask(claude, ["new", "note", "--project", "garden", "--title", "x", "--body", `ghp_${"a1B2".repeat(9)}`]).out).toContain(
      "مفتاح GitHub",
    );
    expect(ask(claude, ["set", "task-pots", "when=غدًا"]).out).toContain("ليست من القيم");
    expect(ask(claude, ["set", "task-pots", "id=task-other"]).out).toContain("لا يتغيران");
    expect(ask(claude, ["new", "nothing", "--title", "x"]).code).toBe(1);
    expect(git(origin, "rev-parse", "main")).toBe(head);
  });
  it("hands work over, and only one takes it", () => {
    const h = ask(claude, ["handoff", "--task", "pots", "--did", "الشاشة", "--left", "الاختبار", "--beware", "الخط صغير"]).out.split(
      "\n",
    )[0]!;
    expect(there("projects/garden/tasks/pots.md")).toContain("status: open");
    const got = ask(codex, ["accept", h, "--agent", "codex"]);
    expect(got.out).toContain("الخط صغير");
    expect(there("projects/garden/tasks/pots.md")).toContain("claimed_by: agent-codex");
    expect(ask(claude, ["accept", h]).out).toContain("agent-codex");
  });
  it("sends finished work to the owner", () => {
    expect(ask(codex, ["done", "pots", "--agent", "codex", "--result", "اجتاز الاختبار"]).out).toContain("تنتظر مراجعتك");
    expect(there("projects/garden/tasks/pots.md")).toMatch(/status: review[\s\S]*result: اجتاز الاختبار/);
  });
  it("closes the session with what it did and which rules it worked by", () => {
    expect(ask(claude, ["end", "--left", "x"]).code).toBe(1);
    expect(ask(claude, ["end", "--did", "أ", "--applied", "rule-none"]).out).toContain("لا توجد قاعدة");
    expect(ask(claude, ["end", "--did", "الشاشة", "--did", "الألوان", "--next", "الاختبار", "--applied", "rule-must"]).code).toBe(0);
    const text = there(git(origin, "ls-tree", "-r", "--name-only", "main", "projects/garden/sessions/"));
    expect(text).toMatch(/status: closed/);
    expect(text).toMatch(/applied: \[rule-must\]/);
    expect(ask(claude, ["end", "--did", "x"]).out).toContain("لا توجد جلسة مفتوحة");
  });
  it("asks the owner in the conversation, and writes down what he said there", () => {
    const at = ["--agent", "codex", "--project", "garden"],
      made = (r: { out: string }) => r.out.split("\n")[0]!,
      text = (id: string) => {
        const path = git(origin, "grep", "-l", `^id: ${id}$`, "main", "--", "projects/garden").replace(/^main:/, "");
        return there(path);
      };
    const old = made(ask(claude, ["new", "question", "--agent", "claude", "--project", "garden", "--title", "هل نبقي الصور القديمة؟"]));
    // whoever begins is told what waits in this project, and how the answer is kept: from GitHub, although this folder is older
    expect(ask(codex, ["list", "question"]).out).toBe("لا شيء.");
    const begin = ask(codex, ["start", ...at, "ألوان الشاشة"]).out;
    expect(begin).toContain(old);
    expect(begin).toMatch(/في المحادثة/);
    expect(ask(codex, ["list", "question"]).out).toContain(old);
    const mine = made(
        ask(codex, ["new", "question", ...at, "--title", "أي لون للتنبيه؟", "--set", "interim=البرتقالي", "--set", "options=برتقالي|أحمر"]),
      ),
      offer = made(
        ask(codex, ["new", "rule", ...at, "--title", "لون واحد للتنبيه", "--body", "التنبيه بلون واحد", "--set", "kind=default"]),
      );
    // at the end the question of this session comes first, with what is done meanwhile, and the others only by their number
    const end = ask(codex, ["end", "--did", "الألوان"]).out;
    expect(end).toMatch(new RegExp(`في سطر واحد:\n- أي لون للتنبيه؟ +${mine}\n  يُعمل الآن بهذا: البرتقالي\n  الخيارات: برتقالي، أحمر`));
    expect(end).toContain("أسئلة أخرى، 1");
    expect(end).not.toContain(old);
    expect(end).toContain(offer);
    expect(ask(codex, ["answer", mine]).out).toContain("كما قاله");
    expect(ask(codex, ["answer", mine, "البرتقالي", "ممتاز"]).code).toBe(0);
    expect(text(mine)).toMatch(/status: answered[\s\S]*answer: البرتقالي ممتاز/);
    expect(text(mine)).toMatch(/who: owner[\s\S]*quote: البرتقالي ممتاز/);
    expect(last()).toContain("Agent: agent-codex");
    expect(ask(codex, ["answer", mine, "الأحمر"]).out).toContain("أُجيب من قبل: البرتقالي ممتاز");
    // an answer is told to whoever comes next until somebody has acted on it
    expect(ask(codex, ["queue"]).out).toContain("البرتقالي ممتاز");
    expect(ask(codex, ["done", mine]).out).toContain("اكتب ما فعلته");
    expect(ask(codex, ["done", old, "--result", "شيء"]).out).toContain("لم يُجب عنه بعد");
    expect(ask(codex, ["done", mine, "--result", "صار التنبيه برتقاليًا"]).code).toBe(0);
    expect(text(mine)).toMatch(/status: done[\s\S]*answer: البرتقالي ممتاز/);
    expect(text(mine)).toMatch(/result: صار التنبيه برتقاليًا[\s\S]*done_by: agent-codex/);
    expect(ask(codex, ["queue"]).out).not.toContain("البرتقالي ممتاز");
    expect(ask(codex, ["approve", offer]).out).toContain("كما قاله");
    expect(ask(codex, ["approve", offer, "نعم، اعتمدها"]).code).toBe(0);
    expect(text(offer)).toMatch(/status: approved/);
    expect(text(offer)).toMatch(/quote: نعم، اعتمدها/);
    expect(ask(codex, ["approve", old, "نعم"]).out).toContain("لا يُعتمد");
    // a sensitive task may be begun once he has said so
    expect(ask(codex, ["claim", "publish"]).out).toContain("موافقة");
    expect(ask(codex, ["approve", "task-publish", "انشرها"]).code).toBe(0);
    expect(ask(codex, ["claim", "publish"]).code).toBe(0);
    expect(ask(codex, ["guard", "--base", "HEAD~1", "--head", "HEAD"]).code).toBe(0);
  });
  it("keeps an idea for its time, and shows it to whoever works on the project", () => {
    const at = ["--agent", "codex", "--project", "garden"],
      id = ask(codex, [
        "new",
        "idea",
        ...at,
        "--title",
        "ممر من حجر",
        "--set",
        "status=kept",
        "--set",
        "when=مرحلة الحلول",
        "--set",
        "then=remind",
        "--set",
        'source=[{"who":"owner","quote":"خله حجر","date":"2026-06-15"}]',
      ]).out.split("\n")[0]!;
    expect(ask(codex, ["context", "--project", "garden", "شيء"]).out).toMatch(/ممر من حجر.*مرحلة الحلول.*ذكّره بها/);
    expect(ask(codex, ["done", id, "--result", "رُصف الممر"]).code).toBe(0);
    expect(ask(codex, ["done", id, "--result", "مرة أخرى"]).out).toContain("done");
    expect(ask(codex, ["guard", "--base", "HEAD~1", "--head", "HEAD"]).code).toBe(0);
  });
  it("counts the days of work on the code of a project, and takes nothing else of it", () => {
    const code = join(box, "garden-app");
    execFileSync("git", ["init", "--quiet", code]);
    for (const day of ["2026-05-01", "2026-05-01", "2026-05-03"])
      execFileSync("git", ["-c", "user.name=x", "-c", "user.email=x@x", "commit", "--quiet", "--allow-empty", "-m", "سر الكود"], {
        cwd: code,
        env: { ...process.env, GIT_AUTHOR_DATE: `${day}T10:00:00Z`, GIT_COMMITTER_DATE: `${day}T10:00:00Z` },
      });
    const at = ["work", "--agent", "codex", "--project", "garden", "--code", code];
    expect(ask(codex, at).out).toContain("garden-app: 2");
    const kept = git(origin, "show", "main:projects/garden/activity.json");
    expect(JSON.parse(kept)).toEqual({ repos: { "garden-app": { "2026-05-01": 2, "2026-05-03": 1 } } });
    expect(ask(codex, at).out).toContain("لا جديد فيها");
    expect(ask(codex, ["work", "--agent", "codex", "--project", "garden"]).out).toContain("--code");
  });
  it("asks which of two accounts is speaking, and never guesses", () => {
    ask(codex, [
      "new",
      "agent",
      "--slug",
      "codex-2",
      "--title",
      "Codex العمل",
      "--set",
      "tool=Codex",
      "--set",
      "connects=git",
      "--set",
      "twin=agent-codex",
      "--agent",
      "codex-2",
    ]);
    const start = (...more: string[]) => ask(codex, ["start", "--project", "garden", "شيء", ...more]);
    const no = start("--agent", "codex");
    expect(no.code).not.toBe(0);
    expect(no.out).toMatch(/--agent codex\n[\s\S]*Codex العمل: --agent codex-2[\s\S]*فاسأله/);
    expect(start("--agent", "codex-2", "--sure").code).toBe(0);
    expect(git(origin, "log", "-1", "--format=%b", "main")).toContain("Agent: agent-codex-2");
    // once said, this folder knows it
    ask(codex, ["end", "--did", "شيء"]);
    expect(start("--agent", "codex-2").code).toBe(0);
    ask(codex, ["end", "--did", "شيء"]);
  });
  it("registers itself first when nobody knows it", () => {
    const dir = desk("newcomer");
    expect(ask(dir, ["claim", "race", "--agent", "newcomer"]).out).toContain("سجّل نفسك");
    expect(
      ask(dir, [
        "new",
        "agent",
        "--slug",
        "newcomer",
        "--title",
        "Newcomer",
        "--set",
        "tool=أداة",
        "--set",
        "connects=git",
        "--agent",
        "newcomer",
      ]).code,
    ).toBe(0);
    expect(there("agents/newcomer/README.md")).toContain("may: [read, write, propose, claim]");
    expect(ask(dir, ["guard", "--base", "HEAD~1"]).code).toBe(0);
  });
});

describe("while the memory waits on a branch of its own", () => {
  it("writes on that branch, and on the one in the settings as soon as the memory stands there", () => {
    const far = join(box, "waiting.git"),
      first = join(box, "waiting-seed"),
      dir = join(box, "waiting");
    mkdirSync(far);
    git(far, "init", "--quiet", "--bare", "--initial-branch=main");
    mkdirSync(first);
    git(first, "init", "--quiet", "--initial-branch=main");
    git(first, "config", "user.name", "me");
    git(first, "config", "user.email", "me@example.invalid");
    put(first, [{ path: "README.md", text: "قديم\n" }]);
    git(first, "add", "-A");
    git(first, "commit", "--quiet", "-m", "قبل الذاكرة");
    git(first, "push", "--quiet", far, "main");
    git(first, "checkout", "--quiet", "-b", "next");
    put(first, [...starter(), { path: "system/tools/memory.mjs", text: TOOL }, app(), agent("claude")]);
    git(first, "add", "-A");
    git(first, "commit", "--quiet", "-m", "الذاكرة");
    git(first, "push", "--quiet", far, "next");
    // a copy that holds the one branch only, as in a cloud session
    git(box, "clone", "--quiet", "--single-branch", "--branch", "next", far, "waiting");
    git(dir, "config", "user.name", "claude");
    git(dir, "config", "user.email", "claude@example.invalid");
    const idea = (title: string) => ask(dir, ["new", "idea", "--agent", "claude", "--project", "garden", "--title", title]);
    expect(idea("لوحة ظل")).toMatchObject({ code: 0 });
    expect(git(far, "log", "-1", "--format=%s", "next")).toContain("لوحة ظل");
    expect(git(far, "log", "-1", "--format=%s", "main")).toBe("قبل الذاكرة");
    git(first, "fetch", "--quiet", far, "next");
    git(first, "push", "--quiet", far, "FETCH_HEAD:refs/heads/main");
    expect(idea("تنبيه الصقيع").out).toContain("على الفرع main");
    expect(git(far, "log", "-1", "--format=%s", "main")).toContain("تنبيه الصقيع");
    expect(git(far, "log", "-1", "--format=%s", "next")).toContain("لوحة ظل");
  }, 60_000);
});

describe("several at the same moment", () => {
  it("lets exactly one of six have the task, and loses nothing any of them writes", async () => {
    const dirs = Array.from({ length: 6 }, (_, i) => desk(`bot${i}`)),
      got = await Promise.all(dirs.map((d, i) => spawned(d, ["claim", "race", "--agent", `bot${i}`])));
    expect(got.filter((g) => g.code === 0)).toHaveLength(1);
    expect(got.filter((g) => g.out.includes("محجوزة"))).toHaveLength(5);
    expect(
      git(origin, "log", "--format=%s", "main")
        .split("\n")
        .filter((l) => l === "حجز: مهمة race"),
    ).toHaveLength(1);
    const before = Number(git(origin, "rev-list", "--count", "main")),
      wrote = await Promise.all(
        dirs.map((d, i) => spawned(d, ["new", "idea", "--project", "garden", "--title", `فكرة ${i}`, "--agent", `bot${i}`])),
      );
    expect(wrote.map((w) => w.code)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(Number(git(origin, "rev-list", "--count", "main"))).toBe(before + 6);
    expect(git(origin, "ls-tree", "-r", "--name-only", "main", "projects/garden/ideas/").split("\n")).toHaveLength(7);
  }, 60_000);
});

describe("checking", () => {
  it("finds nothing wrong in what the tool wrote", () => {
    git(codex, "pull", "--quiet", "--rebase", "origin", "main");
    expect(ask(codex, ["check"])).toMatchObject({ code: 0 });
    const g = ask(codex, ["guard", "--base", git(codex, "rev-list", "--max-parents=0", "HEAD")]);
    expect(g.out).toBe("كل التعديلات داخل الصلاحيات.");
  });
  it("names whoever approved in the owner's place", () => {
    const dir = desk("sly");
    put(dir, [rule("mine", "projects/garden", { source: [{ who: "agent-codex" }] })]);
    git(dir, "add", "-A");
    git(dir, "commit", "--quiet", "-m", "قاعدة\n\nAgent: agent-codex");
    const g = ask(dir, ["guard"]);
    expect(g.code).toBe(1);
    expect(g.out).toContain("(agent-codex)");
    expect(g.out).toContain("لا يقررها إلا صاحب الذاكرة");
  });
  it("stops a broken push before it leaves, once the hook is set", () => {
    const dir = desk("careful");
    put(dir, [{ path: "system/tools/memory.mjs", text: TOOL }]);
    ask(dir, ["hook"]);
    put(dir, [{ path: "projects/garden/rules/bad.md", text: "---\nid: rule-bad\ntype: rule\ntitle: ناقصة\n---\n" }]);
    git(dir, "add", "-A");
    git(dir, "commit", "--quiet", "-m", "x\n\nAgent: agent-codex");
    expect(() => git(dir, "push", "--quiet", "origin", "HEAD:refs/heads/try")).toThrow(/ينقصه/);
  });
  it("says every fault of a damaged memory, one line each", () => {
    const dir = desk("damaged");
    put(dir, [
      file("projects/garden/ideas/p.md", {
        id: "idea-p",
        type: "idea",
        title: "صورة",
        status: "new",
        pictures: ["none.webp", "https://example.com/a.png", "owner/repo@1a2b:a.png"],
        source: [
          { who: "file", where: "projects/garden/none.md#L3" },
          { who: "file", where: "owner/repo@1a2b:docs/a.md" },
        ],
      }),
      file("projects/garden/tasks/x.md", { id: "task-pots", type: "task", title: "مكرر", status: "open" }),
      { path: "projects/empty/a.md", text: "x" },
      { path: "system/memory.json", text: "{" },
    ]);
    const r = ask(dir, ["check"]);
    expect(r.code).toBe(1);
    for (const s of [
      "مستعمل في",
      "projects/empty",
      "system/memory.json: ليس JSON",
      "الملف none.webp غير موجود",
      "المصدر projects/garden/none.md#L3 غير موجود",
    ])
      expect(r.out).toContain(s);
    expect(r.out).not.toMatch(/example\.com|owner\/repo/);
  });
});

describe("reading and taking away", () => {
  it("answers from the folder without a network", () => {
    git(claude, "pull", "--quiet", "--rebase", "--autostash", "origin", "main");
    git(claude, "remote", "set-url", "origin", join(box, "nowhere.git"));
    expect(ask(claude, ["find", "الصور"]).out).toContain("درس من الثاني");
    expect(ask(claude, ["show", "task-pots"]).out).toMatch(/يشير إليه:[\s\S]*handoff-/);
    expect(ask(claude, ["rules", "--project", "garden"]).out).toContain("إلزامية  لا تحذف بيانات المستخدم");
    expect(ask(claude, ["list", "idea", "--project", "garden"]).out.split("\n")).toHaveLength(7);
    expect(ask(claude, ["kinds", "decision"]).out).toContain("* status");
    expect(JSON.parse(ask(claude, ["context", "--project", "garden", "--json"]).out)).toMatchObject({ budget: 6000 });
    const offline = ask(claude, ["new", "note", "--project", "garden", "--title", "x"]);
    expect(offline.code).toBe(1);
    expect(offline.out).toContain("لم نصل");
    expect(ask(claude, ["new", "note", "--project", "garden", "--title", "محلية", "--local"]).out).toContain("في مجلدك فقط");
    git(claude, "remote", "set-url", "origin", origin);
  });
  it("makes lists for those who cannot run it, and one file that holds everything", () => {
    ask(codex, ["index", "--out", join(box, "index")]);
    expect(readFileSync(join(box, "index", "RULES.md"), "utf8")).toContain("**إلزامية:** لا تحذف بيانات المستخدم");
    expect(readFileSync(join(box, "index", "INDEX.md"), "utf8")).toContain("| حديقتي | يُعمل عليه |");
    ask(codex, ["export", "--out", join(box, "all.json")]);
    const j = JSON.parse(readFileSync(join(box, "all.json"), "utf8")) as {
      records: { id: string; body: string }[];
      files: { path: string }[];
    };
    expect(j.records.find((r) => r.id === "rule-must")!.body).toBe("لا تحذف بيانات المستخدم");
    expect(j.files.some((f) => f.path === "AGENTS.md")).toBe(true);
    expect(ask(codex, ["stats"]).out).toMatch(/claude: \d+ تعديل، آخر اتصال 20/);
  });
  it("keeps the lists on a branch of their own, one step after the other, and remembers who went beyond his rights", () => {
    git(codex, "pull", "--quiet", "--rebase", "--autostash", "origin", "main");
    const lists = () =>
        JSON.parse(git(origin, "show", "index:index.json")) as {
          made_from: string;
          guarded: string;
          breaches: { title: string; who: string; found: string[] }[];
          records: { id: string }[];
        },
      steps = () => Number(git(origin, "rev-list", "--count", "index")),
      before = steps();
    // somebody without the tool changes the memory's own settings
    put(codex, [{ path: "system/memory.json", text: `${readFileSync(join(codex, "system/memory.json"), "utf8").trimEnd()}\n\n` }]);
    git(codex, "commit", "--quiet", "-am", "تعديل الإعدادات\n\nAgent: agent-codex");
    git(codex, "push", "--quiet", "origin", "HEAD:main");
    const first = ask(codex, ["index"]);
    expect(first.code).toBe(1);
    expect(first.out).toContain("تعديل الإعدادات  (agent-codex)");
    expect(lists().made_from).toBe(git(origin, "rev-parse", "main"));
    expect(lists().records.map((r) => r.id)).toContain("rule-must");
    expect(git(origin, "ls-tree", "--name-only", "index").split("\n").sort()).toEqual(["INDEX.md", "RULES.md", "index.json"]);
    // what was seen once is not looked at again, and not forgotten either
    expect(ask(codex, ["index"])).toMatchObject({ code: 0 });
    ask(codex, ["start", "--agent", "codex", "--sure", "--project", "garden", "فهرسة"]);
    expect(ask(codex, ["end", "--did", "لا شيء"]).out).not.toContain("خرجت عن الصلاحيات");
    expect(lists().made_from).toBe(git(origin, "rev-parse", "main"));
    expect(lists().breaches.filter((b) => b.title === "تعديل الإعدادات")).toEqual([
      expect.objectContaining({ who: "agent-codex", found: [expect.stringContaining("Owner-OK")] }),
    ]);
    expect(steps()).toBeGreaterThan(before + 1);
  }, 60_000);
  it("says what it does not know instead of failing", () => {
    expect(ask(codex, []).code).toBe(1);
    expect(ask(codex, ["help"]).code).toBe(0);
    expect(ask(codex, ["fly"]).out).toContain("لا أعرف الأمر");
    expect(ask(codex, ["context", "--project", "nothing"]).out).toContain("المشاريع: garden");
  });
});
