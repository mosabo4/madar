import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { agentsNow, twinsOf, whoDid, type Act } from "../src/core/agents";
import { FORMAT, MARKER, SCHEMAS, readConfig, type Config } from "../src/core/config";
import { contextFor } from "../src/core/context";
import { find } from "../src/core/find";
import { breaches, type Breach, type Touch } from "../src/core/guard";
import { growth, inForce, notesOn, secretsIn, sourced } from "../src/core/health";
import { changeFront, type Data } from "../src/core/front";
import { answered, carried, draft, edited, permitted, ruled, slugOf } from "../src/core/make";
import { all, buildMemory, folderOf, inProject, lookup, reach, str, strings, type File, type Memory, type Rec } from "../src/core/memory";
import { clashesOf, kindOf, levelOf, rulesFor } from "../src/core/rules";
import { bodyField, faultsOf, nameOf, pluralOf, readSchemas, titleOf } from "../src/core/schema";
import { ACTIVITY, readActivity, writeActivity } from "../src/core/story";
import { answersLeft, claim, moment, notesLeft, openQuestions, queue, refused, settle, waitingHandoffs, type No } from "../src/core/work";
import { Refused, Repo, type Put } from "./git";

/** The command line of the memory, for assistants and for people. One file, no installation: node system/tools/memory.mjs */
const HELP = `ذاكرة مشتركة: أداة واحدة للقراءة والكتابة، بلا تثبيت ولا خدمات مدفوعة.

  node system/tools/memory.mjs <أمر>

ابدأ وانتهِ
  start    --agent <وكيل> --project <مشروع> [--domain design] [--output app] ["المهمة بكلمات"]
           يفتح جلسة، ويعطيك السياق المناسب، وما ينتظرك من أجوبة وتسليمات ومهام
  end      --did "..." [--left "..."] [--next "..."] [--applied rule-x]     يغلق الجلسة ويسجل ما حدث

اقرأ
  context  --project <مشروع> [--domain ..] [--output ..] [--task ..] [--section ..] [--budget 6000] ["كلمات"]
  rules    --project <مشروع> [--domain ..] [--output ..]    التعليمات السارية، وما تغلّب على ماذا ولماذا
  find     "كلمات" [--type rule] [--project ..] [--domain ..] [--status ..] [--who owner]
  show     <معرّف>            السجل وما يشير إليه وما يرتبط به
  list     <نوع> [--project ..] [--status ..]
  kinds    [نوع]              الأنواع، أو حقول نوع واحد
  queue    [--project ..]      ما ينتظر التنفيذ: أجوبة صاحب الذاكرة، ثم المهام المتاحة بالترتيب

اكتب
  new      <نوع> --title "..." [--project ..|--domain ..] [--body "..."] [--set field=value ...] [--slug english-name]
  set      <معرّف> field=value ... [--body "..."]
  claim    <مهمة>              تحجزها لك، ولا يستطيع غيرك حجزها حتى تنتهي المدة
  release  <مهمة>              تعيدها إلى الانتظار
  block    <مهمة> --why "..."
  done     <مهمة> --result "..."      تنتقل إلى مراجعة صاحب الذاكرة
  done     <سؤال|ملاحظة|فكرة> --result "..."   نفّذت ما قاله، وهذا ما فعلته
  handoff  --task <مهمة> [--to <وكيل>] --did "..." --left "..." [--beware "..."]
  accept   <تسليم>

ما قاله صاحب الذاكرة في المحادثة، بكلامه، فلا ينتظره في الموقع
  answer   <سؤال> "..."        جوابه عن سؤال مسجل
  approve  <سجل> "..."         موافقته على مقترح، أو على مهمة حساسة
  reject   <سجل> "..."

افحص
  check                       سلامة البيانات والروابط والقواعد
  guard    [--base ..] [--head ..]   هل بقي كل وكيل داخل صلاحياته
  stats                       أعداد من السجلات والتعديلات الفعلية
  index    [--out <مجلد>]      فهارس مولّدة لمن لا يستطيع تشغيل الأداة، على الفرع index أو في مجلد
  work     --project <مشروع> --code <مجلد>   عدّ أيام العمل على كود المشروع، لخطه الزمني
  export   --out <ملف.json>    الذاكرة كاملة في ملف واحد
  hook                        يفحص تعديلاتك قبل كل push
  migrate                     ينقل ذاكرة قديمة إلى الصيغة الحالية

كل أمر يكتب يحفظ في GitHub على الفرع المشترك مباشرة. أضف --local ليكتب في مجلدك فقط.
--agent و--session يُحفظان بعد start، فلا تكررهما.`;

interface Args {
  _: string[];
  [k: string]: string | string[] | boolean;
}
export function parseArgs(argv: string[]): Args {
  const out: Args = { _: [] },
    flags = new Set(["local", "json", "help", "all", "quiet", "sure"]);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (!a.startsWith("--")) {
      out._.push(a);
      continue;
    }
    const eq = a.indexOf("="),
      k = a.slice(2, eq > 0 ? eq : undefined),
      v = eq > 0 ? a.slice(eq + 1) : flags.has(k) ? true : argv[++i];
    if (v === undefined) throw new Refused(`الخيار --${k} يحتاج قيمة`);
    const had = out[k];
    out[k] = had === undefined || typeof had === "boolean" ? v : [...(Array.isArray(had) ? had : [had]), String(v)];
  }
  return out;
}
const one = (a: Args, k: string): string =>
  Array.isArray(a[k]) ? String((a[k] as string[]).at(-1)) : typeof a[k] === "string" ? (a[k] as string) : "";
const many = (a: Args, k: string): string[] =>
  Array.isArray(a[k]) ? (a[k] as string[]) : typeof a[k] === "string" ? [a[k] as string] : [];

export interface World {
  cwd: string;
  now: Date;
  env: Record<string, string | undefined>;
  out: (s: string) => void;
}
interface Desk extends World {
  a: Args;
  repo: Repo;
  config: Config;
  today: string;
  moment: string;
}
const memoryOf = (files: File[]): Memory => {
  const s = readSchemas(files.filter((f) => f.path.startsWith(SCHEMAS)));
  return buildMemory(
    files.filter((f) => !f.path.startsWith("system/tools/")),
    s,
  );
};
const configOf = (files: File[]) => readConfig(files.find((f) => f.path === MARKER)?.text);
const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function agentId(d: Desk, m: Memory, must = true): string {
  const w = one(d.a, "agent") || d.env.MEMORY_AGENT || d.repo.config("memory.agent");
  if (!w && !must) return "";
  if (!w)
    throw new Refused(
      "من أنت؟ أضف --agent <اسم الوكيل>. الوكلاء المسجلون: " +
        all(m, "agent")
          .map((x) => folderOf(x.path).split("/").at(-1))
          .join("، "),
    );
  const r = lookup(m, w, "agent");
  if (!r)
    throw new Refused(
      `لا يوجد وكيل مسجل باسم ${w}. سجّل نفسك أولًا:\n  node system/tools/memory.mjs new agent --slug ${slugOf(w) || "my-agent"} --title "${w}" --set tool="..." --set connects=git --agent ${slugOf(w) || "my-agent"}`,
    );
  return r.id;
}
/** With two accounts of one tool nobody can tell from outside which one is speaking. It is asked once, and never guessed. */
function surely(d: Desk, m: Memory, id: string): string {
  const mine = twinsOf(m, id)
    .filter((r) => r.status === "registered")
    .sort((a, b) => str(a.data.twin).localeCompare(str(b.data.twin)));
  if (mine.length < 2 || d.a.sure === true) return id;
  const env = d.env.MEMORY_AGENT && lookup(m, d.env.MEMORY_AGENT, "agent");
  if (env && mine.some((r) => r.id === env.id)) return env.id;
  if (d.repo.config("memory.account") === id) return id;
  const slug = (r: Rec) => folderOf(r.path).split("/").at(-1);
  throw new Refused(
    [
      `لصاحب الذاكرة ${mine.length} من الحسابات في هذه الأداة، ولكل حساب سجل:`,
      ...mine.map((r) => `- ${r.title}: --agent ${slug(r)}`),
      "إذا كانت تعليمات حسابك أو رسالته تقول أيها أنت، فأعد الأمر بالاسم الصحيح ومعه --sure.",
      "إذا لم تعرف فاسأله: «من أي حساب أعمل الآن؟». لا تخمّن.",
    ].join("\n"),
  );
}
const sessionId = (d: Desk) => one(d.a, "session") || d.env.MEMORY_SESSION || d.repo.config("memory.session");
/** The names a change is signed with, when the machine has none of its own. */
function author(d: Desk, m: Memory, agent: string): Record<string, string> {
  if (d.repo.config("user.email") && d.repo.config("user.name")) return {};
  const name = m.records.get(agent)?.title ?? "Agent",
    mail = `${agent || "agent"}@agents.invalid`;
  return { GIT_AUTHOR_NAME: name, GIT_AUTHOR_EMAIL: mail, GIT_COMMITTER_NAME: name, GIT_COMMITTER_EMAIL: mail };
}
const signed = (title: string, agent: string, session: string, more = "") =>
  `${title}\n${more ? `\n${more}\n` : ""}\n${agent ? `Agent: ${agent}\n` : ""}${session ? `Session: ${session}\n` : ""}`;

/** Everything that writes goes through here: on the shared branch, or with --local into the folder. */
function write(d: Desk, make: (m: Memory, files: File[]) => (Put & { agent?: string }) | undefined): string {
  const to = line(d);
  if (d.a.local === true || (!d.repo.shared && !d.repo.sha(`refs/heads/${to}`))) {
    const files = d.repo.working(),
      put = make(memoryOf(files), files);
    if (!put) return "";
    for (const [path, text] of Object.entries(put.files)) {
      if (text === null) throw new Refused("لا يحذف --local الملفات");
      mkdirSync(dirname(join(d.repo.dir, path)), { recursive: true });
      writeFileSync(join(d.repo.dir, path), text);
    }
    return "كُتب في مجلدك فقط. لا يراه أحد حتى تحفظه في GitHub (git add ثم commit ثم push).";
  }
  let who = "";
  const res = d.repo.publish(
    to,
    (files) => {
      const m = memoryOf(files),
        put = make(m, files);
      who = put?.agent ?? agentId(d, m, false);
      if (put)
        for (const [p, t] of Object.entries(put.files))
          if (t) for (const x of secretsIn(t)) throw new Refused(`لم يُحفظ: ${p} السطر ${x.line} فيه ما يشبه ${x.kind}`);
      return put;
    },
    author(d, memoryOf(d.repo.working()), who),
  );
  return [
    res.pushed
      ? `حُفظ في GitHub على الفرع ${to} (${res.sha.slice(0, 7)}).`
      : `حُفظ في الفرع ${to} على هذا الجهاز (${res.sha.slice(0, 7)}). لا يوجد مستودع بعيد.`,
    res.note,
  ]
    .filter(Boolean)
    .join("\n");
}
const line = (d: Desk) => one(d.a, "branch") || d.env.MEMORY_BRANCH || d.repo.home(d.config.branch, MARKER);

const label = (m: Memory, r: Rec) => {
  const s = m.schemas.get(r.type),
    status = r.status ? nameOf(s, "status", r.status) : "",
    kind = r.type === "rule" ? nameOf(s, "kind", r.data.kind) : "";
  return `${r.title}  [${[titleOf(s, r.type), kind, status].filter(Boolean).join("، ")}]  ${r.id}`;
};
const say = (x: No): string =>
  x.no === "taken"
    ? `محجوزة. يعمل عليها ${x.by} حتى ${x.until}`
    : x.no === "approval"
      ? "تحتاج موافقة صاحب الذاكرة قبل أن يبدأ بها أحد (sensitive). اطلبها في الجلسة، أو انتظر حتى يوافق من الموقع"
      : x.no === "reserved"
        ? `مخصصة لـ ${x.for}`
        : x.no === "closed"
          ? `لم تعد متاحة، حالتها ${x.status}`
          : x.no === "holder"
            ? `يحجزها ${x.by}`
            : x.why === "paused"
              ? "هذا الوكيل موقوف"
              : x.why === "may"
                ? "صلاحيات هذا الوكيل لا تسمح بذلك"
                : "هذا الوكيل غير مسجل";

const TOOL = "node system/tools/memory.mjs";
/** Where the owner's words were said, as it is written beside them. */
const THERE = "المحادثة";
/** A yes or a no of the owner, given in the conversation. Without his words nothing is decided in his name. */
function decided(d: Desk, yes: boolean): number {
  const text = d.a._.slice(2).join(" ").trim();
  if (!text) throw new Refused(`اكتب كلامه كما قاله: ${yes ? "approve" : "reject"} <سجل> "..."`);
  const saved = write(d, (m, files) => {
    const agent = agentId(d, m),
      r = lookup(m, d.a._[1] ?? "");
    if (!r) throw new Refused(`لا يوجد سجل باسم ${d.a._[1] ?? ""}`);
    const s = m.schemas.get(r.type)!,
      to = (yes ? ["approved", "current"] : ["rejected"]).find(
        (x) => s["x-owner"]?.includes("status") && s.properties?.status?.enum?.includes(x),
      ),
      set = r.type === "task" ? permitted(r, yes, d.today, text, THERE) : to ? ruled(r, to, d.today, text, THERE) : undefined;
    if (!set) throw new Refused(`${titleOf(s, r.type)}: هذا النوع لا يُعتمد ولا يُرفض. عدّل حقوله بالأمر set`);
    return {
      message: signed(`${yes ? "موافقة" : "رفض"}: ${r.title.slice(0, 70)}`, agent, sessionId(d)),
      files: {
        [r.path]: edited(s, files.find((f) => f.path === r.path)!.text, set, d.today),
      },
      agent,
    };
  });
  d.out(saved);
  return 0;
}
/** One question in the words the assistant can ask it with, and how the answer is written down. */
const asking = (q: Rec): string =>
  [
    `- ${q.title}  ${q.id}`,
    str(q.data.interim) ? `  يُعمل الآن بهذا: ${str(q.data.interim).replace(/\s+/g, " ")}` : "",
    strings(q.data.options).length ? `  الخيارات: ${strings(q.data.options).join("، ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
/** What the owner said and nobody has acted on: answers in records, and the older notes with answers to the lines of tables. */
/** Counts the changes to the code of a project by day, for its timeline. Only numbers reach the memory, and no word of the code. */
function counted(d: Desk): string {
  const at = resolve(d.cwd, one(d.a, "code")),
    git = (...a: string[]) => {
      const r = spawnSync("git", ["-C", at, ...a], { encoding: "utf8", maxBuffer: 1 << 28 });
      return r.status === 0 ? r.stdout.trim() : "";
    },
    top = git("rev-parse", "--show-toplevel");
  if (!top) throw new Refused(`لا يوجد مستودع Git في ${at}`);
  const days: Record<string, number> = {};
  for (const x of git("log", "--no-merges", "--format=%ad", "--date=short").split("\n")) if (x) days[x] = (days[x] ?? 0) + 1;
  const name = (git("remote", "get-url", "origin") || top)
    .replace(/\.git$/, "")
    .split(/[/:]/)
    .at(-1)!;
  let same = false;
  const saved = write(d, (m, files) => {
    const session = sessionId(d) ? lookup(m, sessionId(d), "session") : undefined,
      project = target(d, m).project ?? m.records.get(session?.project ?? "");
    if (!project) throw new Refused("لأي مشروع هذا الكود؟ --project <المشروع>");
    const path = `${folderOf(project.path)}/${ACTIVITY}`,
      src = files.find((f) => f.path === path)?.text,
      text = writeActivity(readActivity(src), name, days);
    same = text === src;
    if (same) return undefined;
    const agent = agentId(d, m);
    return { message: signed(`أيام العمل على ${name}`, agent, sessionId(d)), files: { [path]: text }, agent };
  });
  return `أيام العمل المعدودة في ${name}: ${Object.keys(days).length}\n${same ? "لا جديد فيها." : saved}`;
}
function said(m: Memory, project = "", most = 20): string {
  const list = answersLeft(m, project),
    notes = notesLeft(m, project),
    n = list.length + notes.length,
    flat = (s: string, k: number) =>
      s.replace(/\s+/g, " ").length > k ? `${s.replace(/\s+/g, " ").slice(0, k)}…` : s.replace(/\s+/g, " "),
    home = (r: Rec) => (!project && r.project ? ` (${m.records.get(r.project)?.title ?? r.project})` : "");
  if (!n) return "";
  return [
    `قاله صاحب الذاكرة ولم يُنفّذ بعد، ${n}. ابدأ به قبل أي مهمة:`,
    ...list.slice(0, most).map((q) => `- ${q.title}${home(q)}\n  جوابه: «${flat(str(q.data.answer), 300)}»  ${q.id}`),
    ...(list.length > most ? [`- و${list.length - most} غيرها: ${TOOL} list question --status answered`] : []),
    ...notes.slice(0, most).map((f) => `- كلامه في ${f.path}`),
    `بعد كل واحد: ${TOOL} done <المعرّف> --result "ما فعلته وأين"`,
  ].join("\n");
}
/** field=value; a list is written with | between its parts, a group as JSON. */
function values(m: Memory, type: string, pairs: string[]): Data {
  const s = m.schemas.get(type),
    out: Data = {};
  for (const p of pairs) {
    const i = p.indexOf("=");
    if (i < 1) throw new Refused(`اكتب الحقل هكذا: field=value، لا «${p}»`);
    const k = p.slice(0, i).trim(),
      raw = p.slice(i + 1),
      f = s?.properties?.[k];
    if (/^\s*[[{]/.test(raw)) {
      try {
        out[k] = JSON.parse(raw);
        continue;
      } catch {
        /* not JSON after all */
      }
    }
    const v =
      f?.type === "array"
        ? raw.split("|").map((x) => x.trim())
        : f?.type === "integer" || f?.type === "number"
          ? Number(raw)
          : f?.type === "boolean"
            ? raw === "true"
            : raw;
    out[k] = k in out && Array.isArray(out[k]) && Array.isArray(v) ? [...(out[k] as unknown[]), ...v] : v;
  }
  return out;
}
/** Words given with --body; a single - reads them from what is piped in. */
const words = (a: Args): string => (one(a, "body") === "-" ? readFileSync(0, "utf8") : one(a, "body")).replace(/\\n/g, "\n");
const target = (d: Desk, m: Memory) => {
  const p = one(d.a, "project"),
    project = p ? lookup(m, p, "project") : undefined;
  if (p && !project)
    throw new Refused(
      `لا يوجد مشروع باسم ${p}. المشاريع: ${all(m, "project")
        .map((x) => folderOf(x.path).split("/").at(-1))
        .join("، ")}`,
    );
  const domains = many(d.a, "domain").map((x) => {
    const r = lookup(m, x, "domain");
    if (!r)
      throw new Refused(
        `لا يوجد مجال باسم ${x}. المجالات: ${all(m, "domain")
          .map((y) => folderOf(y.path).split("/").at(-1))
          .join("، ")}`,
      );
    return r.id;
  });
  return { project, domains };
};
function context(d: Desk, m: Memory, files: File[], at = d.repo.sha("HEAD")) {
  const { project, domains } = target(d, m),
    by = new Map(files.map((f) => [f.path, f.text]));
  return contextFor(m, {
    today: d.today,
    at,
    ...(project ? { project: project.id } : {}),
    domains,
    ...(one(d.a, "task") ? { task: one(d.a, "task") } : {}),
    ...(one(d.a, "section") ? { section: one(d.a, "section") } : {}),
    outputs: many(d.a, "output"),
    words: d.a._.slice(1).join(" "),
    budget: Number(one(d.a, "budget")) || 6000,
    read: (p) => by.get(p),
  });
}
/** What stands wrong in the files, as lines; the first part must be mended, the second is worth knowing. */
/** A place inside this memory, and not on the web or in another repository. */
const inHere = (s: string) => !!s && !/^[a-z][a-z+.-]*:|^\/\/|@[^/\s]+:/i.test(s);
export function problems(files: File[], names?: ReadonlySet<string>): { bad: string[]; know: string[] } {
  const m = memoryOf(files),
    bad: string[] = [],
    know: string[] = [];
  const marker = files.find((f) => f.path === MARKER);
  if (!marker) bad.push(`${MARKER}: غير موجود، ومن دونه لا يعرف الموقع أن هذا المستودع ذاكرة`);
  else
    try {
      JSON.parse(marker.text);
    } catch {
      bad.push(`${MARKER}: ليس JSON صالحًا`);
    }
  if (configOf(files).format > FORMAT)
    bad.push(`${MARKER}: الصيغة ${configOf(files).format} أحدث من هذه الأداة (${FORMAT}). حدّث system/tools`);
  for (const f of files)
    if (f.path.endsWith(".json") && (f.path.startsWith("system/") || /(?:tokens|activity)\.json$/.test(f.path)))
      try {
        JSON.parse(f.text);
      } catch (e) {
        bad.push(`${f.path}: ليس JSON صالحًا (${e instanceof Error ? e.message.split("\n")[0] : ""})`);
      }
  for (const t of m.troubles) (t.what === "quotes" ? know : bad).push(`${t.path}: ${t.text}`);
  for (const r of m.records.values()) {
    const s = m.schemas.get(r.type);
    if (!s) continue;
    const main = bodyField(s);
    for (const f of faultsOf(s, main && r.body ? { ...r.data, [main]: r.body } : r.data))
      (f.what === "unknown" ? know : bad).push(`${r.path}: ${f.text}`);
  }
  if (names) {
    const folders = new Set<string>();
    for (const n of names) for (let i = n.indexOf("/"); i > 0; i = n.indexOf("/", i + 1)) folders.add(n.slice(0, i));
    const stands = (p: string) => names.has(p) || folders.has(p.replace(/\/$/, ""));
    for (const r of m.records.values()) {
      const beside = [...strings(r.data.pictures), ...strings(r.data.assets), ...(r.type === "identity" ? strings(r.data.tokens) : [])];
      for (const p of beside) if (inHere(p) && !stands(reach(r.path, p))) bad.push(`${r.path}: الملف ${p} غير موجود`);
      for (const o of r.source)
        if (o.where && inHere(o.where) && /^[^\s]+\/[^\s]+\.[a-z0-9]+(#\S*)?$/i.test(o.where) && !names.has(o.where.split("#")[0]!))
          bad.push(`${r.path}: المصدر ${o.where} غير موجود`);
    }
  }
  for (const l of m.lost) bad.push(`${m.records.get(l.from)!.path}: يشير إلى ${l.to} (${l.as}) وهو غير موجود`);
  for (const f of files) for (const x of secretsIn(f.text)) bad.push(`${f.path}:${x.line}: فيه ما يشبه ${x.kind}`);
  for (const c of clashesOf(m, new Date().toISOString().slice(0, 10))) know.push(`قاعدتان متعارضتان في «${c.topic}»: ${c.a.id} و${c.b.id}`);
  return { bad, know };
}
function guard(d: Desk, base: string, head: string): { sha: string; date: string; title: string; who: string; found: Breach[] }[] {
  const out: { sha: string; date: string; title: string; who: string; found: Breach[] }[] = [];
  for (const s of d.repo.steps(base, head)) {
    // a commit is judged by the memory as it stood before it, so that nobody grants himself a right and uses it in one step
    const before = d.repo.sha(`${s.sha}~1`) ? memoryOf(d.repo.files(`${s.sha}~1`)) : memoryOf(d.repo.files(s.sha)),
      after = before.schemas.size ? before : memoryOf(d.repo.files(s.sha)),
      touches: Touch[] = d.repo.touched(s.sha).map((t) => ({
        ...t,
        before: t.kind === "added" ? undefined : d.repo.text(`${s.sha}~1`, t.from ?? t.path),
        after: t.kind === "removed" ? undefined : d.repo.text(s.sha, t.path),
      })),
      who = whoDid(after, s as Act, d.config.owners),
      found = breaches(after, touches, who, `${s.title}\n\n${s.body}`);
    if (found.length) out.push({ sha: s.sha, date: s.date, title: s.title, who, found });
  }
  return out;
}
const breachText = (found: ReturnType<typeof guard>): string =>
  found
    .map((f) =>
      [
        `${f.sha.slice(0, 7)} ${f.title}${f.who ? `  (${f.who})` : ""}`,
        ...f.found.map((b) => `  - ${b.path ? `${b.path}: ` : ""}${b.text}`),
      ].join("\n"),
    )
    .join("\n");
/** Lists that a program or a person can read without running anything. They say from which version they were made. */
export function indexes(m: Memory, at: string, today: string, more: Listed = {}): Record<string, string> {
  const note = `> ملف مولّد آليًا من الإصدار ${at.slice(0, 7)} في ${today}. لا تعدّله: عدّل السجل نفسه.\n`,
    cell = (s: string) => s.replace(/\s+/g, " ").replace(/\|/g, "\\|").trim(),
    out: Record<string, string> = {};
  const projects = all(m, "project");
  out["INDEX.md"] = [
    "# فهرس الذاكرة\n",
    note,
    `${projects.length} مشاريع، ${all(m, "domain").length} مجالات، ${m.records.size} سجلًا. القواعد السارية في [RULES.md](RULES.md).\n`,
    "## المشاريع\n",
    "| المشروع | الحالة | أين وصل | المجلد |\n|---|---|---|---|",
    ...projects.map(
      (p) =>
        `| ${cell(p.title)} | ${nameOf(m.schemas.get("project"), "status", p.status)} | ${cell(str(p.data.stage))} | \`${folderOf(p.path)}\` |`,
    ),
    ...[...m.byType]
      .filter(([t]) => !["project", "rule"].includes(t))
      .sort(([a], [b]) => a.localeCompare(b))
      .flatMap(([t, list]) => [
        `\n## ${pluralOf(m.schemas.get(t), t)}\n`,
        "| العنوان | الحالة | المعرّف | الملف |\n|---|---|---|---|",
        ...[...list]
          .sort((a, b) => a.path.localeCompare(b.path))
          .map(
            (r) => `| ${cell(r.title)} | ${r.status ? nameOf(m.schemas.get(t), "status", r.status) : ""} | \`${r.id}\` | \`${r.path}\` |`,
          ),
      ]),
    "",
  ].join("\n");
  const rules = inForce(m, today);
  out["RULES.md"] = [
    "# القواعد السارية\n",
    note,
    "الإلزامي لا يُتجاوز إلا باستثناء معتمد. الافتراضي يُعمل به ما لم توجد تعليمة أخص. التفضيل يُراعى عند الإمكان. ما لم يُعتمد بعد ليس هنا.\n",
    ...["general", "domain", "project", "section", "task"].flatMap((level) => {
      const here = rules.filter((r) => levelOf(r) === level);
      if (!here.length) return [];
      const groups = new Map<string, Rec[]>();
      for (const r of here) {
        const g = r.project
          ? (m.records.get(r.project)?.title ?? r.project)
          : r.domains.map((x) => m.records.get(x)?.title ?? x).join("، ") || "لكل عمل";
        groups.set(g, [...(groups.get(g) ?? []), r]);
      }
      return [...groups].flatMap(([g, list]) => [
        `## ${g}\n`,
        ...list.map((r) => `- **${nameOf(m.schemas.get("rule"), "kind", kindOf(r))}:** ${cell(r.text)} \`${r.id}\``),
        "",
      ]);
    }),
  ].join("\n");
  out["index.json"] = `${JSON.stringify(
    {
      made_from: at,
      made_on: today,
      ...more,
      records: [...m.records.values()].map((r) => ({
        id: r.id,
        type: r.type,
        title: r.title,
        status: r.status,
        path: r.path,
        project: r.project,
        domains: r.domains,
        links: (m.out.get(r.id) ?? []).map((t) => t.to),
      })),
    },
    null,
    1,
  )}\n`;
  return out;
}

const LISTS = "index";
interface Listed {
  made_from?: string;
  guarded?: string;
  breaches?: { sha: string; date: string; title: string; who: string; found: string[] }[];
}
/**
 * Puts the lists on their own branch, for whoever reads the memory without running anything, and looks at every change since the last
 * time. GitHub does it after each push when its machines may run; the tool does it at the end of a session, so that nothing waits for them.
 */
function publishLists(d: Desk, head: string): { note: string; found: ReturnType<typeof guard> } {
  if (d.repo.shared) d.repo.ask(["fetch", "--quiet", "origin", `+refs/heads/${LISTS}:refs/remotes/origin/${LISTS}`]);
  let last: Listed = {};
  try {
    last = JSON.parse(d.repo.text(d.repo.shared ? `refs/remotes/origin/${LISTS}` : `refs/heads/${LISTS}`, "index.json") ?? "{}") as Listed;
  } catch {
    /* made anew */
  }
  // the first time everything since the memory began is looked at, and nothing from before it
  const known = last.guarded && d.repo.ask(["merge-base", last.guarded, head]) === last.guarded ? last.guarded : "",
    base = known || d.repo.ask(["log", "--diff-filter=A", "--format=%H", head, "--", MARKER]).split("\n").at(-1) || head,
    found = base === head ? [] : guard(d, base, head),
    m = memoryOf(d.repo.files(head)),
    files = indexes(m, head, d.today, {
      guarded: head,
      breaches: [
        ...(last.breaches ?? []),
        ...found.map((f) => ({ sha: f.sha, date: f.date, title: f.title, who: f.who, found: f.found.map((b) => b.text) })),
      ].slice(-50),
    }),
    no = d.repo.output(LISTS, `فهارس الإصدار ${head.slice(0, 7)}`, files, author(d, m, ""));
  return { note: no ? `لم تُحدّث الفهارس: ${no}` : "", found };
}

const COMMANDS: Record<string, (d: Desk) => number> = {
  start(d) {
    // what an assistant is told at the beginning is what stands in GitHub now; its folder may be days old
    const now = d.a.local === true ? undefined : d.repo.newest(line(d)),
      files = now ? d.repo.files(now.sha) : d.repo.working(),
      m = memoryOf(files),
      agent = surely(d, m, agentId(d, m)),
      c = context(d, m, files, now?.sha),
      { project } = target(d, m),
      about = d.a._.slice(1).join(" ") || (one(d.a, "task") ? (lookup(m, one(d.a, "task"), "task")?.title ?? "") : "") || "جلسة عمل";
    const slug = `${agent.replace(/^agent-/, "")}-${d.moment.slice(11, 16).replace(":", "")}-${Math.random().toString(36).slice(2, 5)}`,
      made = draft(
        m,
        "session",
        {
          title: about.slice(0, 90),
          agent,
          started: d.moment,
          status: "open",
          about,
          read: c.given,
          tasks: one(d.a, "task") ? [lookup(m, one(d.a, "task"), "task")?.id ?? ""] : [],
          by: agent,
        },
        {
          today: d.today,
          by: agent,
          id: `session-${d.today.replace(/-/g, "").slice(2)}-${slug}`,
          spot: project ? { project: project.id } : { agent },
        },
      );
    const saved = write(d, () => ({
      message: signed(`جلسة: ${about.slice(0, 60)}`, agent, made.id),
      files: { [made.path]: made.text },
      agent,
    }));
    d.repo.config("memory.agent", agent);
    if (twinsOf(m, agent).length > 1) d.repo.config("memory.account", agent);
    d.repo.config("memory.session", made.id);
    const wait = waitingHandoffs(m, agent).filter((h) => !project || h.project === project.id),
      next = queue(m, d.moment, agent, project?.id).slice(0, 8);
    d.out(c.text);
    d.out(`\n---\n\nالجلسة: ${made.id}\n${saved}`);
    if (now?.note && !saved.includes(now.note)) d.out(now.note);
    const words = said(m, project?.id);
    if (words) d.out(`\n${words}`);
    if (wait.length)
      d.out(
        `\nتسليمات تنتظرك:\n${wait.map((h) => `- ${h.title}  ${h.id}`).join("\n")}\nاستلمها: node system/tools/memory.mjs accept <المعرّف>`,
      );
    if (next.length)
      d.out(
        `\nمهام متاحة:\n${next.map((t) => `- ${t.title}  ${t.id}`).join("\n")}\nاحجزها قبل أن تبدأ: node system/tools/memory.mjs claim <المعرّف>`,
      );
    const asks = openQuestions(m, project?.id);
    if (asks.length)
      d.out(
        `\nأسئلة تنتظر جوابه، ${asks.length}. ما يخص مهمتك منها فاسأله عنه في المحادثة، سؤالًا واحدًا في المرة:\n${asks.slice(0, 3).map(asking).join("\n")}\nإذا أجاب: ${TOOL} answer <السؤال> "كلامه كما قاله"`,
      );
    d.out(`\nفي النهاية: ${TOOL} end --did "..." --left "..." --next "..."`);
    return 0;
  },
  work(d) {
    if (!one(d.a, "code")) throw new Refused("أين كود المشروع؟ --code <مجلد المستودع>");
    d.out(counted(d));
    return 0;
  },
  end(d) {
    const id = sessionId(d);
    if (!id) throw new Refused("لا توجد جلسة مفتوحة. ابدأ بـ start، أو أضف --session <معرّف>");
    const did = many(d.a, "did"),
      left = many(d.a, "left"),
      next = many(d.a, "next");
    if (!did.length) throw new Refused('اكتب ما أُنجز: --did "..."');
    let asks: Rec[] = [],
      offers: Rec[] = [],
      still: Rec[] = [];
    const saved = write(d, (m, files) => {
      const s = lookup(m, id, "session"),
        src = files.find((f) => f.path === s?.path)?.text;
      if (!s || !src) throw new Refused(`لا توجد جلسة باسم ${id} على الفرع المشترك`);
      const applied = many(d.a, "applied").map((x) => {
        const r = lookup(m, x, "rule");
        if (!r) throw new Refused(`لا توجد قاعدة باسم ${x}`);
        return r.id;
      });
      const agent = str(s.data.agent),
        // what this session itself has come upon is what the owner has in mind now
        fresh = (r: Rec) => Number(str(r.data.by) === agent && r.created >= str(s.data.started).slice(0, 10));
      asks = openQuestions(m, s.project).sort((a, b) => fresh(b) - fresh(a));
      still = answersLeft(m, s.project);
      offers = [...m.records.values()].filter((r) => r.status === "proposed" && fresh(r));
      return {
        message: signed(`نهاية جلسة: ${s.title}`, agent, id),
        files: {
          [s.path]: edited(
            m.schemas.get("session"),
            src,
            {
              status: "closed",
              ended: d.moment,
              did: [...strings(s.data.did), ...did],
              left,
              next,
              applied: [...new Set([...strings(s.data.applied), ...applied])],
              ...(one(d.a, "url") ? { url: one(d.a, "url") } : {}),
            },
            d.today,
          ),
        },
        agent,
      };
    });
    if (one(d.a, "code")) d.out(counted(d));
    if (d.repo.config("memory.session") === id) d.repo.config("memory.session", "");
    d.out(`أُغلقت الجلسة ${id}\n${saved}`);
    if (left.length === 0 && still.length)
      d.out(
        `\nبقي مما قاله ${still.length} لم يُنفّذ بعد:\n${still
          .slice(0, 5)
          .map((q) => `- ${q.title}  ${q.id}`)
          .join("\n")}\nنفّذت شيئًا منها؟ ${TOOL} done <المعرّف> --result "..."`,
      );
    if (asks[0])
      d.out(
        `\nاختم ردك عليه بهذا السؤال، في سطر واحد:\n${asking(asks[0])}\nإذا أجاب: ${TOOL} answer ${asks[0].id} "كلامه كما قاله"${asks.length > 1 ? `\nوتنتظره في الموقع أسئلة أخرى، ${asks.length - 1}. اذكر عددها ولا تسردها.` : ""}`,
      );
    if (offers.length)
      d.out(
        `\nمقترحات كتبتها وتنتظر موافقته، ${offers.length}. أخبره بها:\n${offers
          .slice(0, 5)
          .map((r) => `- ${r.title}  ${r.id}`)
          .join("\n")}\nإذا وافق: ${TOOL} approve <السجل> "كلامه كما قاله"`,
      );
    if (d.a.local !== true) {
      const to = line(d),
        head = d.repo.sha(`refs/remotes/origin/${to}`) || d.repo.sha(`refs/heads/${to}`),
        { note, found } = publishLists(d, head);
      if (note) d.out(note);
      if (found.length) d.out(`\nتعديلات خرجت عن الصلاحيات منذ آخر فحص:\n${breachText(found)}`);
    }
    return 0;
  },
  context(d) {
    const files = d.repo.working(),
      m = memoryOf(files),
      c = context(d, m, files);
    if (d.a.json === true)
      d.out(JSON.stringify({ tokens: c.tokens, budget: c.budget, given: c.given, left: c.left.map((x) => x.id), text: c.text }, null, 1));
    else
      d.out(
        `${c.text}\n---\nحوالي ${c.tokens} توكن (تقدير)، ${c.given.length} سجلًا.${c.left.length ? ` لم يتسع لـ ${c.left.length}.` : ""}`,
      );
    return 0;
  },
  rules(d) {
    const m = memoryOf(d.repo.working()),
      { project, domains } = target(d, m),
      t = one(d.a, "task") ? lookup(m, one(d.a, "task"), "task") : undefined,
      r = rulesFor(m, {
        today: d.today,
        ...(project ? { project: project.id } : {}),
        domains,
        outputs: many(d.a, "output"),
        ...(one(d.a, "section") ? { section: one(d.a, "section") } : {}),
        ...(t ? { task: t.id } : {}),
      }),
      s = m.schemas.get("rule"),
      HOW = {
        exception: "استثناء معتمد",
        stronger: "أقوى نوعًا",
        narrower: "أخص",
        priority: "أعلى أولوية",
        newer: "أحدث",
        replaced: "حلّت محلها",
        same: "تقول الشيء نفسه",
      } as const;
    d.out(
      r.holds.length
        ? r.holds.map((h) => `${nameOf(s, "kind", h.kind)}  ${h.rule.text.replace(/\s+/g, " ")}\n    ${h.why}، ${h.rule.id}`).join("\n")
        : "لا توجد تعليمات معتمدة لهذا العمل.",
    );
    if (r.over.length)
      d.out(`\nلم يُعمل بها هنا:\n${r.over.map((o) => `- ${o.rule.title} (${o.rule.id}) بسبب ${o.by.id}: ${HOW[o.how]}`).join("\n")}`);
    if (r.clashes.length) d.out(`\nتحتاج رأي صاحب الذاكرة:\n${r.clashes.map((c) => `- ${c.a.id} و${c.b.id} في «${c.topic}»`).join("\n")}`);
    if (r.offered.length) d.out(`\nمقترحة، ليست أوامر:\n${r.offered.map((o) => `- ${o.title} (${o.id})`).join("\n")}`);
    return 0;
  },
  find(d) {
    const m = memoryOf(d.repo.working()),
      { project, domains } = target(d, m),
      homes = all(m, "project").map((p) => [`${folderOf(p.path)}/`, p.id] as const),
      hits = find(
        m,
        d.a._.slice(1).join(" "),
        {
          ...(many(d.a, "type").length ? { types: many(d.a, "type") } : {}),
          ...(project ? { project: project.id } : {}),
          ...(domains[0] ? { domain: domains[0] } : {}),
          ...(one(d.a, "status") ? { status: one(d.a, "status") } : {}),
          ...(one(d.a, "who") ? { who: one(d.a, "who") } : {}),
          ...(one(d.a, "tag") ? { tag: one(d.a, "tag") } : {}),
        },
        Number(one(d.a, "limit")) || 25,
        (path) => homes.find(([f]) => path.startsWith(f))?.[1] ?? "",
      );
    if (d.a.json === true)
      d.out(
        JSON.stringify(
          hits.map((h) => ({ id: h.rec?.id, path: h.path, line: h.line, title: h.title })),
          null,
          1,
        ),
      );
    else
      d.out(
        hits.length
          ? hits
              .map((h) =>
                h.rec
                  ? `${label(m, h.rec)}\n    ${h.path}`
                  : `${h.title}  [ملف]\n    ${h.path}:${h.line}  ${h.text.replace(/\s+/g, " ").slice(0, 140)}`,
              )
              .join("\n")
          : "لا نتائج.",
      );
    return 0;
  },
  show(d) {
    const files = d.repo.working(),
      m = memoryOf(files),
      r = lookup(m, d.a._[1] ?? "");
    if (!r) throw new Refused(`لا يوجد سجل باسم ${d.a._[1] ?? ""}`);
    d.out(`${r.path}\n\n${files.find((f) => f.path === r.path)!.text.trimEnd()}`);
    const out = m.out.get(r.id) ?? [],
      back = m.back.get(r.id) ?? [];
    if (out.length) d.out(`\nيشير إلى:\n${out.map((t) => `- ${label(m, m.records.get(t.to)!)}`).join("\n")}`);
    if (back.length) d.out(`\nيشير إليه:\n${back.map((t) => `- ${label(m, m.records.get(t.from)!)}`).join("\n")}`);
    return 0;
  },
  list(d) {
    const m = memoryOf(d.repo.working()),
      type = d.a._[1] ?? "",
      { project } = target(d, m);
    if (!m.schemas.has(type)) throw new Refused(`الأنواع: ${[...m.schemas.keys()].filter((k) => k !== "record").join("، ")}`);
    const list = (project ? inProject(m, project.id).filter((r) => r.type === type) : all(m, type)).filter(
      (r) => !one(d.a, "status") || r.status === one(d.a, "status"),
    );
    d.out(list.map((r) => label(m, r)).join("\n") || "لا شيء.");
    return 0;
  },
  kinds(d) {
    const m = memoryOf(d.repo.working()),
      s = m.schemas.get(d.a._[1] ?? "");
    if (!s)
      d.out(
        [...m.schemas]
          .filter(([k]) => k !== "record")
          .map(([k, x]) => `${k.padEnd(10)} ${x.title}: ${x.description ?? ""}`)
          .join("\n"),
      );
    else
      d.out(
        `${s.title}: ${s.description ?? ""}\n\n${Object.entries(s.properties ?? {})
          .map(
            ([k, f]) =>
              `${(s.required ?? []).includes(k) ? "*" : " "} ${k.padEnd(12)} ${f.title ?? ""}${f.enum ? ` (${f.enum.join(" | ")})` : ""}${f["x-body"] ? " [نص الملف، --body]" : ""}${f.description ? `. ${f.description}` : ""}`,
          )
          .join(
            "\n",
          )}\n\n* مطلوب. القائمة تُكتب هكذا: field="أول|ثانٍ"${s["x-owner"]?.length ? `\nلا يقررها إلا صاحب الذاكرة: ${s["x-owner"].join("، ")}` : ""}`,
      );
    return 0;
  },
  queue(d) {
    const m = memoryOf(d.repo.working()),
      { project } = target(d, m),
      list = queue(m, d.moment, agentId(d, m, false), project?.id),
      words = said(m, project?.id);
    if (words) d.out(`${words}\n`);
    d.out(
      list.length
        ? list.map((t) => `${label(m, t)}${t.data.sensitive === true && t.data.ok !== "given" ? "  (تنتظر الموافقة)" : ""}`).join("\n")
        : "لا مهام متاحة.",
    );
    return 0;
  },
  new(d) {
    const type = d.a._[1] ?? "";
    let made = "";
    const saved = write(d, (m) => {
      if (!m.schemas.has(type)) throw new Refused(`الأنواع: ${[...m.schemas.keys()].filter((k) => k !== "record").join("، ")}`);
      const { project, domains } = target(d, m),
        joins = type === "agent",
        agent = joins ? `agent-${one(d.a, "slug")}` : agentId(d, m, false),
        s = m.schemas.get(type)!,
        main = bodyField(s),
        v = values(m, type, many(d.a, "set")),
        x = draft(
          m,
          type,
          {
            title: one(d.a, "title"),
            ...(main && words(d.a) ? { [main]: words(d.a) } : {}),
            ...(joins ? { may: ["read", "write", "propose", "claim"] } : {}),
            ...v,
          },
          {
            today: d.today,
            by: agent,
            spot: {
              ...(project ? { project: project.id } : {}),
              ...(domains[0] ? { domain: domains[0] } : {}),
              ...(one(d.a, "agent") ? { agent } : {}),
            },
            ...(one(d.a, "slug") ? { slug: slugOf(one(d.a, "slug")) } : {}),
          },
        ),
        bad = x.faults.filter((f) => f.what !== "unknown");
      if (one(d.a, "slug") && (m.records.has(x.id) || m.names.has(x.id))) throw new Refused(`المعرّف ${x.id} مستعمل`);
      if (bad.length) throw new Refused(`لم يُكتب:\n${bad.map((f) => `- ${f.text}`).join("\n")}`);
      made = `${x.id}\n${x.path}`;
      return {
        message: signed(`${titleOf(s)}: ${one(d.a, "title").slice(0, 70)}`, agent, sessionId(d)),
        files: { [x.path]: x.text },
        agent,
      };
    });
    d.out(`${made}\n${saved}`);
    return 0;
  },
  set(d) {
    const [, id, ...pairs] = d.a._;
    const saved = write(d, (m, files) => {
      const r = lookup(m, id ?? "");
      if (!r) throw new Refused(`لا يوجد سجل باسم ${id ?? ""}`);
      const s = m.schemas.get(r.type)!,
        main = bodyField(s),
        v = { ...values(m, r.type, [...pairs, ...many(d.a, "set")]), ...(main && words(d.a) ? { [main]: words(d.a) } : {}) },
        text = edited(s, files.find((f) => f.path === r.path)!.text, v, d.today),
        now = memoryOf([...files.filter((f) => f.path !== r.path), { path: r.path, sha: "", text }]).records.get(r.id),
        bad = now ? faultsOf(s, main && now.body ? { ...now.data, [main]: now.body } : now.data).filter((f) => f.what !== "unknown") : [];
      if (!now) throw new Refused("المعرّف والنوع لا يتغيران");
      if (bad.length) throw new Refused(`لم يُكتب:\n${bad.map((f) => `- ${f.text}`).join("\n")}`);
      return { message: signed(`${titleOf(s)}: ${r.title.slice(0, 70)}`, agentId(d, m, false), sessionId(d)), files: { [r.path]: text } };
    });
    d.out(saved || "لا تغيير.");
    return 0;
  },
  claim: (d) =>
    work(d, "حجز", (m, t, agent) =>
      claim(m, t, { agent, now: d.moment, hours: Number(one(d.a, "hours")) || d.config.claim_hours, session: sessionId(d) }),
    ),
  release: (d) => work(d, "إعادة إلى الانتظار", (m, t, agent) => settle(m, t, { agent, now: d.moment }, { to: "open" })),
  block: (d) => work(d, "توقفت", (m, t, agent) => settle(m, t, { agent, now: d.moment }, { to: "blocked", why: one(d.a, "why") })),
  done: (d) =>
    /(?:^|\/)N-\d+(?:\.md)?$/.test(d.a._[1] ?? "") ||
    ["question", "idea"].some((t) => lookup(memoryOf(d.repo.working()), d.a._[1] ?? "", t))
      ? acted(d)
      : work(d, "أُنجزت", (m, t, agent) => settle(m, t, { agent, now: d.moment }, { to: "done", result: one(d.a, "result") })),
  handoff(d) {
    let made = "";
    const saved = write(d, (m, files) => {
      const agent = agentId(d, m),
        t = one(d.a, "task") ? lookup(m, one(d.a, "task"), "task") : undefined,
        { project } = target(d, m),
        home = project?.id ?? t?.project ?? "",
        to = one(d.a, "to") ? (lookup(m, one(d.a, "to"), "agent")?.id ?? "") : "any";
      if (one(d.a, "task") && !t) throw new Refused(`لا توجد مهمة باسم ${one(d.a, "task")}`);
      if (!to) throw new Refused(`لا يوجد وكيل باسم ${one(d.a, "to")}`);
      if (!home) throw new Refused("أضف --project أو --task");
      if (!many(d.a, "left").length) throw new Refused('اكتب ما بقي: --left "..."');
      const x = draft(
          m,
          "handoff",
          {
            title: one(d.a, "title") || `تسليم: ${t?.title ?? m.records.get(home)!.title}`,
            from: agent,
            to,
            task: t?.id ?? "",
            session: sessionId(d),
            did: many(d.a, "did"),
            left: many(d.a, "left"),
            beware: many(d.a, "beware"),
            by: agent,
          },
          { today: d.today, by: agent, spot: { project: home } },
        ),
        put: Put = { message: signed(x.data.title as string, agent, sessionId(d)), files: { [x.path]: x.text } };
      if (t) {
        const free = settle(m, t, { agent, now: d.moment }, { to: "open" });
        if (!refused(free) && t.status === "claimed")
          put.files[t.path] = edited(
            m.schemas.get("task"),
            files.find((f) => f.path === t.path)!.text,
            { ...free, for: to === "any" ? "" : to },
            d.today,
          );
      }
      made = x.id;
      return { ...put, agent };
    });
    d.out(`${made}\n${saved}`);
    return 0;
  },
  accept(d) {
    let text = "";
    const saved = write(d, (m, files) => {
      const agent = agentId(d, m),
        h = lookup(m, d.a._[1] ?? "", "handoff");
      if (!h) throw new Refused(`لا يوجد تسليم باسم ${d.a._[1] ?? ""}`);
      if (h.status !== "waiting") throw new Refused(`استلمه ${str(h.data.accepted_by) || "غيرك"}`);
      if (str(h.data.to) && !["any", agent].includes(str(h.data.to))) throw new Refused(`مخصص لـ ${str(h.data.to)}`);
      const src = (p: string) => files.find((f) => f.path === p)!.text,
        put: Put = {
          message: signed(`استلام: ${h.title}`, agent, sessionId(d)),
          files: {
            [h.path]: edited(
              m.schemas.get("handoff"),
              src(h.path),
              { status: "accepted", accepted_by: agent, accepted_at: d.moment },
              d.today,
            ),
          },
        },
        t = lookup(m, str(h.data.task), "task");
      if (t) {
        const c = claim(m, t, { agent, now: d.moment, hours: d.config.claim_hours, session: sessionId(d) });
        if (refused(c)) throw new Refused(`المهمة ${t.id}: ${say(c)}`);
        put.files[t.path] = edited(m.schemas.get("task"), src(t.path), c, d.today);
      }
      text = src(h.path);
      return { ...put, agent };
    });
    d.out(`${text.trimEnd()}\n\n${saved}`);
    return 0;
  },
  approve: (d) => decided(d, true),
  reject: (d) => decided(d, false),
  answer(d) {
    const text = d.a._.slice(2).join(" ").trim();
    if (!text) throw new Refused('اكتب جوابه كما قاله: answer <سؤال> "..."');
    const saved = write(d, (m, files) => {
      const agent = agentId(d, m),
        q = lookup(m, d.a._[1] ?? "", "question");
      if (!q) throw new Refused(`لا يوجد سؤال باسم ${d.a._[1] ?? ""}`);
      // the first answer stands. Another one is a change of mind, and is written down as a decision of its own
      if (["answered", "done"].includes(q.status)) throw new Refused(`أُجيب من قبل: ${str(q.data.answer) || q.id}`);
      return {
        message: signed(`جواب: ${q.title.slice(0, 70)}`, agent, sessionId(d)),
        files: {
          [q.path]: edited(
            m.schemas.get("question"),
            files.find((f) => f.path === q.path)!.text,
            answered(q, text, d.today, text, THERE),
            d.today,
          ),
        },
        agent,
      };
    });
    d.out(
      `سُجّل جوابه. إذا كان فيه قرار أو قاعدة فاكتبها في سجلها، ومصدرها كلامه.\nوحين تنفذه: ${TOOL} done ${d.a._[1]} --result "ما فعلته وأين"\n${saved}`,
    );
    return 0;
  },
  check(d) {
    const at = one(d.a, "ref") || undefined,
      { bad, know } = problems(at ? d.repo.files(at) : d.repo.working(), d.repo.names(at));
    for (const b of bad) d.out(`خطأ  ${b}`);
    if (d.a.quiet !== true) for (const k of know) d.out(`تنبيه  ${k}`);
    d.out(bad.length ? `\n${bad.length} أخطاء.` : `الذاكرة سليمة.${know.length ? ` ${know.length} تنبيهات.` : ""}`);
    return bad.length ? 1 : 0;
  },
  guard(d) {
    const head = one(d.a, "head") || "HEAD";
    let base = one(d.a, "base");
    if (!base || /^0+$/.test(base) || !d.repo.sha(base)) base = d.repo.sha(`${head}~1`);
    const found = guard(d, base, head);
    if (found.length) d.out(breachText(found));
    d.out(found.length ? `\n${found.length} تعديلات تحتاج نظرًا.` : "كل التعديلات داخل الصلاحيات.");
    return found.length ? 1 : 0;
  },
  stats(d) {
    const m = memoryOf(d.repo.working()),
      acts = d.repo.steps("", "HEAD") as Act[],
      s = sourced(m);
    d.out(`السجلات: ${m.records.size}، والملفات الأخرى: ${m.docs.length}`);
    d.out([...m.byType].map(([t, l]) => `  ${pluralOf(m.schemas.get(t), t)}: ${l.length}`).join("\n"));
    d.out(`لها مصدر مكتوب: ${s.with} من ${s.of}`);
    d.out(`\nالتعديلات: ${acts.length}`);
    for (const g of agentsNow(m, acts, d.config.owners, d.now, d.config.active_days))
      d.out(
        `  ${g.rec.title}: ${g.acts.length} تعديل، آخر اتصال ${g.lastContact ? g.lastContact.slice(0, 10) : "غير مسجل"}، آخر قراءة ${g.lastRead ? g.lastRead.slice(0, 10) : "غير مسجلة"}`,
      );
    d.out(
      `\nالنمو:\n${growth(m, d.today)
        .map((x) => `  ${x.month}: ${x.new} جديد، المجموع ${x.all}`)
        .join("\n")}`,
    );
    const notes = notesOn(m, { today: d.today, now: d.moment, staleDays: d.config.stale_days });
    d.out(
      `\nينتظر صاحب الذاكرة: ${notes.filter((n) => n.need === "you").length}، ويستحق نظرة: ${notes.filter((n) => n.need === "look").length}`,
    );
    return 0;
  },
  index(d) {
    const ref = one(d.a, "ref");
    if (!one(d.a, "out")) {
      const head = d.repo.sha(ref || "HEAD"),
        { note, found } = publishLists(d, head);
      d.out(note || `الفهارس على الفرع ${LISTS} من الإصدار ${head.slice(0, 7)}.`);
      if (found.length) d.out(`\nتعديلات خرجت عن الصلاحيات منذ آخر فحص:\n${breachText(found)}`);
      return note || found.length ? 1 : 0;
    }
    const to = resolve(d.cwd, one(d.a, "out")),
      m = memoryOf(ref ? d.repo.files(ref) : d.repo.working()),
      files = indexes(m, d.repo.sha(ref || "HEAD"), d.today);
    mkdirSync(to, { recursive: true });
    for (const [p, t] of Object.entries(files)) writeFileSync(join(to, p), t);
    d.out(`${Object.keys(files).join("، ")} في ${to}`);
    return 0;
  },
  export(d) {
    const files = d.repo.working(),
      m = memoryOf(files),
      to = resolve(d.cwd, one(d.a, "out") || `memory-${d.today}.json`);
    writeFileSync(
      to,
      `${JSON.stringify({ format: d.config.format, name: d.config.name, made_from: d.repo.sha("HEAD"), made_on: d.today, records: [...m.records.values()].map((r) => ({ ...r.data, body: r.body, path: r.path })), files: files.filter((f) => !m.byPath.has(f.path)).map((f) => ({ path: f.path, text: f.text })) }, null, 1)}\n`,
    );
    d.out(
      `${m.records.size} سجلًا و${files.length - m.records.size} ملفًا في ${to}\nالصور والملفات غير النصية ليست فيه. النسخة الكاملة مع التاريخ: git bundle create memory.bundle --all`,
    );
    return 0;
  },
  hook(d) {
    const at = join(d.repo.dir, d.repo.ask(["rev-parse", "--git-path", "hooks"]) || ".git/hooks", "pre-push");
    if (existsSync(at) && !readFileSync(at, "utf8").includes("memory.mjs"))
      throw new Refused(`يوجد فحص آخر في ${at}. أضف إليه بنفسك: node system/tools/memory.mjs check --quiet`);
    mkdirSync(dirname(at), { recursive: true });
    writeFileSync(
      at,
      `#!/bin/sh\n# written by: node system/tools/memory.mjs hook\ncd "$(git rev-parse --show-toplevel)" || exit 1\nexec 1>&2\nnode system/tools/memory.mjs check --quiet || exit 1\nwhile read -r _ local _ remote; do\n  case "$local" in *[!0]*) node system/tools/memory.mjs guard --base "$remote" --head "$local" || exit 1 ;; esac\ndone\n`,
    );
    chmodSync(at, 0o755);
    d.out("سيُفحص كل push من هذا الجهاز قبل خروجه.");
    return 0;
  },
  migrate(d) {
    const files = d.repo.working(),
      from = configOf(files).format;
    if (from >= FORMAT) d.out(`الصيغة ${from}، وهي الحالية. لا شيء يُنقل.`);
    else throw new Refused(`لا أعرف كيف أنقل من الصيغة ${from}`);
    return 0;
  },
};
/** What the owner said has been done: a question that he answered, or one of his older notes. He reads there what became of it. */
function acted(d: Desk): number {
  const word = d.a._[1] ?? "",
    result = one(d.a, "result").trim();
  if (!result) throw new Refused('اكتب ما فعلته ليقرأه صاحب الذاكرة: --result "ما تغيّر وأين، أو لماذا لم يلزم شيء"');
  let title = "";
  const saved = write(d, (m, files) => {
    const agent = agentId(d, m),
      q = lookup(m, word, "question");
    if (q) {
      if (q.status === "open") throw new Refused(`لم يُجب عنه بعد. إذا أجابك في المحادثة: ${TOOL} answer ${q.id} "كلامه كما قاله"`);
      if (q.status === "done") throw new Refused(`نُفّذ من قبل: ${str(q.data.result) || q.id}`);
      title = q.title;
      return {
        message: signed(`نُفّذ جوابه: ${q.title.slice(0, 70)}`, agent, sessionId(d)),
        files: {
          [q.path]: edited(m.schemas.get("question"), files.find((f) => f.path === q.path)!.text, carried(agent, result, d.today), d.today),
        },
        agent,
      };
    }
    const idea = lookup(m, word, "idea");
    if (idea) {
      if (!["kept", "approved"].includes(idea.status))
        throw new Refused(`حالة هذه الفكرة: ${idea.status}. لا يُنفَّذ إلا ما حفظه صاحب الذاكرة أو اعتمده`);
      title = idea.title;
      return {
        message: signed(`نُفّذت فكرته: ${idea.title.slice(0, 70)}`, agent, sessionId(d)),
        files: {
          [idea.path]: edited(m.schemas.get("idea"), files.find((f) => f.path === idea.path)!.text, { status: "done", result }, d.today),
        },
        agent,
      };
    }
    const { project } = target(d, m),
      name = word.replace(/\.md$/, ""),
      path = name.includes("/") ? `${name}.md` : project ? `${folderOf(project.path)}/notes-to-claude/${name}.md` : "",
      note = files.find((f) => f.path === path);
    if (!note) throw new Refused(path ? `لا يوجد ملف باسم ${path}` : `أضف --project، أو اكتب مسار الملاحظة كاملًا`);
    title = path;
    const told = changeFront(note.text, { status: "done", replied: `${d.today} ${d.now.toTimeString().slice(0, 5)}` }).trimEnd();
    return {
      message: signed(`نُفّذت ملاحظته: ${path}`, agent, sessionId(d)),
      files: { [path]: `${told}\n\n${/^##\s*رد Claude\s*$/m.test(told) ? "" : "## رد Claude\n\n"}${result}\n` },
      agent,
    };
  });
  d.out(`${title}: نُفّذ\n${saved}`);
  return 0;
}
function work(d: Desk, title: string, how: (m: Memory, t: Rec, agent: string) => Data | No): number {
  let after = "";
  const saved = write(d, (m, files) => {
    const t = lookup(m, d.a._[1] ?? "", "task");
    if (!t) throw new Refused(`لا توجد مهمة باسم ${d.a._[1] ?? ""}`);
    const agent = agentId(d, m),
      x = how(m, t, agent);
    if (refused(x)) throw new Refused(say(x));
    const text = edited(m.schemas.get("task"), files.find((f) => f.path === t.path)!.text, x, d.today);
    after = `${t.title}: ${nameOf(m.schemas.get("task"), "status", x.status)}${x.claim_until ? ` حتى ${str(x.claim_until)}` : ""}`;
    return { message: signed(`${title}: ${t.title}`, agent, sessionId(d)), files: { [t.path]: text }, agent };
  });
  d.out(`${after}\n${saved}`);
  return 0;
}

export function run(argv: string[], w: World): number {
  try {
    const a = parseArgs(argv),
      name = a._[0] ?? "";
    if (!name || a.help === true || name === "help") {
      w.out(HELP);
      return name || a.help === true ? 0 : 1;
    }
    const go = COMMANDS[name];
    if (!go) throw new Refused(`لا أعرف الأمر ${name}. اكتب: node system/tools/memory.mjs help`);
    const repo = new Repo(w.cwd),
      d: Desk = {
        ...w,
        a,
        repo,
        config: readConfig(existsSync(join(repo.dir, MARKER)) ? readFileSync(join(repo.dir, MARKER), "utf8") : undefined),
        today: localDay(w.now),
        moment: moment(w.now),
      };
    return go(d);
  } catch (e) {
    if (e instanceof Refused) {
      w.out(e.message);
      return 1;
    }
    throw e;
  }
}
