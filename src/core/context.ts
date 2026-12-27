import { all, byDay, dayOf, folderOf, inProject, lookup, reach, str, strings, type Memory, type Rec } from "./memory";
import { find } from "./find";
import { areasOf, isOver, kindOf, rulesFor, type Ruling, type Target } from "./rules";
import { nameOf } from "./schema";
import { fold, keysOf, tokensOf } from "./text";
import { answersLeft, ideasKept, notesLeft } from "./work";
import { tell, tokensIn } from "./tokens";

/**
 * Gathers what an assistant needs for one task, and nothing else. It is plain counting, without any service: what binds comes first,
 * then what is closest to the task, until the space that was given is full. What did not fit is named, so nothing is left out in silence.
 */
export interface Ask extends Target {
  /** what the task is about, in the asker's words */ words?: string;
  /** about how many tokens it may take */ budget?: number;
  /** the exact version of the memory */ at?: string;
  /** reads a file that stands beside a record */ read?: (path: string) => string | undefined;
}
export type PartKey = "project" | "rules" | "identity" | "decisions" | "avoid" | "liked" | "state" | "knowledge" | "files" | "back";
export interface Item {
  id: string;
  rec?: Rec;
  text: string;
  tokens: number;
  must: boolean;
  score: number;
}
export interface Part {
  key: PartKey;
  title: string;
  say?: string;
  items: Item[];
}
export interface Context {
  parts: Part[];
  tokens: number;
  budget: number;
  left: Item[];
  ruling: Ruling;
  text: string;
  /** ids of the records that are in it */ given: string[];
}
const TITLES: Record<PartKey, string> = {
  project: "المشروع",
  rules: "التعليمات",
  identity: "الهوية البصرية",
  decisions: "قرارات سابقة",
  avoid: "ما يجب تجنبه",
  liked: "ما أعجب صاحب المشروع",
  state: "أين وصل العمل",
  knowledge: "معرفة تفيد في المهمة",
  files: "ملفات لها علاقة",
  back: "بعد العمل",
};
const list = (label: string, xs: string[]) => (xs.length ? `${label}: ${xs.map(fold).join("؛ ")}` : "");
const lines = (...xs: string[]) => xs.filter(Boolean).join("\n");
const cut = (s: string, n: number) => {
  const t = fold(s);
  return t.length <= n ? t : `${t.slice(0, t.lastIndexOf(" ", n) > n * 0.6 ? t.lastIndexOf(" ", n) : n)}…`;
};
const mark = (r: Rec) => `\`${r.id}\``;
/** One record in one line: its title, what it says when that is more, and the name to ask for it by. */
const line = (r: Rec, more = "") => {
  const t = r.text === r.title || fold(r.text).startsWith(fold(r.title)) ? "" : fold(r.text);
  return `- ${t ? `**${fold(r.title)}.** ${cut(t, 700)}` : cut(r.text, 700)}${more ? ` ${more}` : ""} ${mark(r)}`;
};

export const VISUAL = new Set(["app", "website", "report", "slides", "map", "chart"]);
export function contextFor(m: Memory, ask: Ask): Context {
  const budget = ask.budget ?? 6000,
    project = ask.project ? lookup(m, ask.project, "project") : undefined,
    task = ask.task ? lookup(m, ask.task, "task") : undefined,
    words = [ask.words ?? "", task ? `${task.title} ${task.text}` : ""].join(" "),
    keys = new Set(keysOf(words)),
    given = strings(ask.domains).map((d) => lookup(m, d, "domain")?.id ?? d),
    // words that point to an area of knowledge bring that area along
    guessed = given.length
      ? []
      : all(m, "domain")
          .filter((d) => [d.title, ...strings(d.data.words)].some((w) => keysOf(w).length > 0 && keysOf(w).every((k) => keys.has(k))))
          .map((d) => d.id),
    target: Target = {
      today: ask.today,
      ...(project ? { project: project.id } : {}),
      ...(ask.section ? { section: ask.section } : {}),
      ...(task ? { task: task.id } : {}),
      domains: [...new Set([...given, ...guessed, ...(task?.domains ?? [])])],
      ...(ask.outputs?.length ? { outputs: ask.outputs } : {}),
    },
    areas = areasOf(m, target),
    ruling = rulesFor(m, target),
    own = project ? inProject(m, project.id) : [];
  const parts: Part[] = [],
    ids = new Set<string>();
  const near = (r: Rec): number => {
    let s = 0;
    if (r.domains.some((d) => areas.has(d))) s += 3;
    const outs = [...strings(r.data.outputs), str(r.data.kind)];
    if (ask.outputs?.some((o) => outs.includes(o))) s += 2;
    if (ask.section && str(r.data.section) === ask.section) s += 5;
    if (keys.size) {
      const own = new Set(keysOf(`${r.title} ${r.title} ${r.text} ${r.tags.join(" ")}`));
      let n = 0;
      for (const k of keys) if (own.has(k)) n++;
      s += Math.min(6, (6 * n) / Math.min(keys.size, 6));
    }
    if (task && (m.out.get(task.id) ?? []).some((t) => t.to === r.id)) s += 8;
    const age = dayOf(r) ? (Date.parse(ask.today) - Date.parse(dayOf(r))) / 86_400_000 : 400;
    return s + Math.max(0, 1.5 - age / 120);
  };
  const add = (key: PartKey, items: (Item | undefined)[], say?: string) => {
    const x = items.filter((i): i is Item => !!i && !(i.rec && ids.has(i.rec.id)));
    for (const i of x) if (i.rec) ids.add(i.rec.id);
    if (x.length) parts.push({ key, title: TITLES[key], ...(say ? { say } : {}), items: x });
  };
  const item = (rec: Rec, text: string, must = false, score = near(rec)): Item => ({
    id: rec.id,
    rec,
    text,
    tokens: tokensOf(text),
    must,
    score,
  });
  const plainItem = (id: string, text: string, must = false, score = 1): Item => ({ id, text, tokens: tokensOf(text), must, score });

  if (project) {
    const d = project.data,
      tools = (Array.isArray(d.tools) ? d.tools : []).map((t: { title?: string; url?: string }) => `${str(t.title)} ${str(t.url)}`),
      repos = (Array.isArray(d.repos) ? d.repos : []).map(
        (t: { full?: string; role?: string }) => `${str(t.full)}${t.role ? ` (${str(t.role)})` : ""}`,
      );
    add("project", [
      item(
        project,
        lines(
          `**${project.title}** ${mark(project)}: ${fold(str(d.about))}`,
          list("الأهداف", strings(d.goals)),
          lines(`الحالة: ${nameOf(m.schemas.get("project"), "status", project.status)}${d.stage ? `. ${fold(str(d.stage))}` : ""}`),
          d.next ? `الخطوة التالية: ${fold(str(d.next))}` : "",
          list("المستودعات", repos),
          list("الأدوات", tools),
        ),
        true,
      ),
    ]);
    if (task)
      add("state", [
        item(
          task,
          lines(
            `**المهمة:** ${fold(task.title)} ${mark(task)}`,
            task.text === task.title ? "" : fold(task.text),
            `حالتها: ${nameOf(m.schemas.get("task"), "status", task.status)}`,
          ),
          true,
        ),
      ]);
  }
  const NAMES = { mandatory: "إلزامي", default: "افتراضي", preference: "تفضيل", reference: "مرجع" } as const;
  add(
    "rules",
    [
      ...ruling.holds.map((h) => item(h.rule, line(h.rule, `[${NAMES[h.kind]}، ${h.why}]`), h.kind !== "preference", near(h.rule) + 4)),
      ...ruling.over
        .filter((o) => o.how === "exception")
        .map((o) => item(o.by, `- استثناء معتمد: ${fold(o.by.title)}. لا تعمل هنا بالقاعدة ${mark(o.rule)} ${mark(o.by)}`, true)),
      ...ruling.references.map((r) => item(r, line(r, "[مرجع، ليس أمرًا]"))),
      ...ruling.offered.map((r) => item(r, line(r, "[مقترح لم يعتمده صاحب الذاكرة، ليس أمرًا]"), false, near(r) - 1)),
    ],
    "الإلزامي لا يُتجاوز إلا باستثناء معتمد. الافتراضي يُعمل به ما لم تقل المهمة غيره. التفضيل يُراعى عند الإمكان.",
  );

  const visual = areas.has("domain-design") || !!ask.outputs?.some((o) => VISUAL.has(o)),
    identity = project && lookup(m, str(project.data.identity), "identity");
  if (visual && identity) {
    const file = reach(identity.path, str(identity.data.tokens) || "tokens.json"),
      json = ask.read?.(file),
      told = json ? tell(tokensIn(json)) : [];
    add("identity", [
      item(
        identity,
        lines(
          `**${fold(identity.title)}** ${mark(identity)}: ${cut(identity.text, 900)}`,
          list("تصلح في", strings(identity.data.good_for)),
          list("لا تصلح في", strings(identity.data.not_for)),
          list("Figma", strings(identity.data.figma)),
          json ? `القيم كاملة في ${file}` : "",
        ),
        true,
      ),
      ...told.map((t, i) => plainItem(`${identity.id}#${i}`, `- ${t}`, false, 7 - i * 0.4)),
    ]);
  }

  const live = (r: Rec) => !["archived", "old", "dropped"].includes(r.status) && !isOver(r, ask.today),
    mine = (r: Rec) => !r.project || own.includes(r),
    scoped = (type: string) =>
      all(m, type).filter((r) => live(r) && mine(r) && (r.project ? true : r.domains.some((d) => areas.has(d)) || !r.domains.length));
  add(
    "decisions",
    scoped("decision")
      .filter((r) => r.status === "approved" || r.status === "applied")
      .map((r) =>
        item(
          r,
          line(
            r,
            `${r.status === "applied" ? "[يُعمل به، ولم يعتمده صاحب الذاكرة بعد] " : ""}${r.data.reason ? `السبب: ${cut(str(r.data.reason), 300)}` : ""}`.trim(),
          ),
        ),
      ),
  );
  const show = visual ? all(m, "showcase").filter(live) : [],
    kin = (r: Rec) => near(r) + (project && r.data.project === project.id ? 4 : 0);
  add("avoid", [
    ...scoped("decision")
      .filter((r) => r.status === "rejected")
      .map((r) => item(r, line(r, `[رُفض]${r.data.reason ? ` السبب: ${cut(str(r.data.reason), 260)}` : ""}`), false, near(r) + 1)),
    ...show
      .filter((r) => r.data.verdict === "rejected")
      .map((r) =>
        item(
          r,
          `- لم يعجبه: ${fold(r.title)}.${r.data.words ? ` قال: «${cut(str(r.data.words), 260)}»` : ""} ${list("المشاكل", strings(r.data.problems))} ${mark(r)}`,
          false,
          kin(r) + 1,
        ),
      ),
    ...scoped("lesson").map((r) => item(r, line(r, r.data.avoid ? `تجنّب: ${cut(str(r.data.avoid), 260)}` : ""), false, near(r) + 1)),
    ...scoped("issue")
      .filter((r) => r.status === "open")
      .map((r) => item(r, line(r, "[مشكلة لم تُحل]"))),
    ...scoped("idea")
      .filter((r) => r.status === "rejected")
      .map((r) =>
        item(r, line(r, `[فكرة مرفوضة]${r.data.why_rejected ? ` السبب: ${cut(str(r.data.why_rejected), 200)}` : ""}`), false, near(r) - 1),
      ),
  ]);
  add("liked", [
    ...show
      .filter((r) => r.data.verdict !== "rejected")
      .map((r) =>
        item(
          r,
          `- ${fold(r.title)}.${r.data.words ? ` قال: «${cut(str(r.data.words), 260)}»` : ""} ${list("الأسباب", strings(r.data.reasons))} ${mark(r)}`,
          false,
          kin(r),
        ),
      ),
    ...(visual ? all(m, "pattern").filter((r) => live(r) && Number(r.data.rating ?? 3) >= 3) : []).map((r) =>
      item(r, line(r, list("يُستعمل", strings(r.data.good_for))), false, near(r) - 1),
    ),
  ]);

  if (project) {
    const of = (type: string) => own.filter((r) => r.type === type),
      when = (r: Rec) => str(r.data.ended) || str(r.data.started) || r.created,
      sessions = of("session").sort((a, b) => when(b).localeCompare(when(a))),
      state: Item[] = [
        ...of("handoff")
          .filter((r) => r.status === "waiting")
          .map((r) =>
            item(
              r,
              lines(
                `- تسليم ينتظر من يستلمه: ${fold(r.title)} ${mark(r)}`,
                list("  بقي", strings(r.data.left)),
                list("  انتبه إلى", strings(r.data.beware)),
              ),
              true,
            ),
          ),
        ...sessions
          .slice(0, 3)
          .map((r, i) =>
            item(
              r,
              lines(
                `- جلسة ${when(r).slice(0, 10)}: ${fold(r.title)} ${mark(r)}`,
                list("  أُنجز", strings(r.data.did)),
                list("  بقي", strings(r.data.left)),
                list("  التالي", strings(r.data.next)),
              ),
              i === 0,
              6 - i * 2,
            ),
          ),
        ...of("task")
          .filter((r) => ["open", "claimed", "blocked", "review"].includes(r.status) && r !== task)
          .map((r) =>
            item(
              r,
              line(r, `[مهمة، ${nameOf(m.schemas.get("task"), "status", r.status)}]`),
              false,
              near(r) + (r.data.when === "now" ? 3 : 0),
            ),
          ),
        ...of("question")
          .filter((r) => r.status === "open")
          .map((r) =>
            item(
              r,
              line(r, `[سؤال ينتظر صاحب المشروع]${r.data.interim ? ` يُعمل مؤقتًا بهذا: ${cut(str(r.data.interim), 240)}` : ""}`),
              false,
              near(r) + 1,
            ),
          ),
      ];
    const desk = `${folderOf(project.path)}/notes-to-claude/`,
      told = notesLeft(m, project.id),
      board = m.docs.find((f) => f.path === `${desk}references.md`);
    if (told.length)
      state.unshift(
        plainItem(
          desk,
          lines("- كلام صاحب المشروع الذي لم يُنفذ بعد، ومنه أجوبته عن الأسئلة. اقرأه قبل أن تبدأ:", ...told.map((f) => `  - ${f.path}`)),
          true,
          9,
        ),
      );
    if (board && visual)
      state.unshift(plainItem(board.path, `- المراجع البصرية التي اختارها صاحب المشروع، وكلامه عن كل واحد: ${board.path}`, true, 9));
    state.push(
      ...ideasKept(m, project.id).map((r) => {
        const when = fold(str(r.data.when)),
          words = r.text === r.title ? "" : ` ${cut(r.text, 300)}`;
        return when
          ? item(
              r,
              `- فكرة محفوظة لوقتها: ${fold(r.title)}.${words} وقتها: ${when}. ${r.data.then === "do" ? "حين يصل العمل إليه نفّذها من نفسك، وأخبره بذلك." : "حين يصل العمل إليه ذكّره بها، ولا تنفذها قبل أن يوافق."} ${mark(r)}`,
              true,
            )
          : item(r, `- فكرة يبدأ بها صاحب المشروع حين يريد، فلا تنفذها من نفسك: ${fold(r.title)}.${words} ${mark(r)}`, false, near(r));
      }),
    );
    // his answers come before all else: the work went on without them until now
    state.unshift(
      ...answersLeft(m, project.id).map((r) =>
        item(r, `- أجاب عن «${fold(r.title)}»: «${cut(str(r.data.answer), 400)}». لم يُنفّذ بعد، فابدأ به ${mark(r)}`, true, 10),
      ),
    );
    const had = parts.find((p) => p.key === "state");
    if (had) {
      had.items.push(...state);
      for (const s of state) if (s.rec) ids.add(s.rec.id);
    } else add("state", state);
  }
  add(
    "knowledge",
    [...scoped("note"), ...scoped("resource")]
      .filter((r) => near(r) >= 3 || r.project)
      .map((r) => item(r, line(r, r.data.url ? str(r.data.url) : ""), false, near(r) - 0.5)),
  );
  if (project) {
    const at = `${folderOf(project.path)}/`,
      here = m.docs.filter((f) => f.path.startsWith(at)),
      only = { ...m, docs: here, records: new Map() },
      // a file that speaks of one of the words is worth naming, and of several more so
      told = new Map<string, number>();
    for (const k of [...keys].filter((k) => k.length > 2).slice(0, 8)) {
      const seen = new Set<string>();
      for (const h of find(only, k, {}, 40))
        if (!seen.has(h.path)) {
          seen.add(h.path);
          told.set(h.path, (told.get(h.path) ?? 0) + Math.min(h.score, 10));
        }
    }
    const paths = [...told]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 7)
        .map(([p]) => p),
      first = here
        .filter((f) => /(start_here|handoff|current_status|open_questions|decisions)\.md$/i.test(f.path) && !paths.includes(f.path))
        .sort((a, b) => a.path.split("/").length - b.path.split("/").length)
        .slice(0, 5)
        .map((f) => f.path);
    add(
      "files",
      [...paths, ...first].slice(0, 10).map((p, i) => plainItem(p, `- ${p}`, false, 3 - i * 0.2)),
      "لم يُنقل محتواها إلى هنا. افتح منها ما تحتاج إليه.",
    );
  }
  add("back", [
    plainItem(
      "back",
      lines(
        "- ما يحتاج جواب صاحب الذاكرة اسأله عنه في المحادثة أولًا: سؤال واحد في المرة، والأهم أولًا، ومعه ما ستمضي به إلى أن يجيب. ما لم يجب عنه يُسجَّل سؤالًا.",
        "- اكتب كل قرار أو درس في ملف مستقل كما يصف AGENTS.md، ومعه مصدره.",
        "- ما تستنتجه أنت يُكتب مقترحًا (status: proposed) ولا يُعتمد إلا من صاحب الذاكرة.",
        "- في نهاية العمل اكتب ملف الجلسة: ما أُنجز، وما بقي، والتالي، والقواعد التي عملت بها.",
      ),
      true,
    ),
  ]);

  // what binds always goes in; the rest by how close it is to the task
  let spent = 60 + parts.reduce((n, p) => n + 14 + tokensOf(p.say ?? "") + p.items.reduce((k, i) => k + (i.must ? i.tokens : 0), 0), 0);
  const keep = new Set<Item>(),
    left: Item[] = [],
    // the tenth decision tells less than the first lesson, so every part gets its turn
    turn = parts.flatMap((p) =>
      p.items
        .filter((x) => !x.must)
        .sort((a, b) => b.score - a.score)
        .map((i, n) => ({ i, at: i.score - n * 0.15 })),
    );
  for (const { i } of turn.sort((a, b) => b.at - a.at)) {
    if (spent + i.tokens <= budget) {
      keep.add(i);
      spent += i.tokens;
    } else left.push(i);
  }
  const shown = parts.map((p) => ({ ...p, items: p.items.filter((i) => i.must || keep.has(i)) })).filter((p) => p.items.length);
  const about = [...new Set(target.domains)].map((d) => m.records.get(d)?.title ?? d);
  const text = [
    `# سياق العمل${project ? `: ${project.title}` : ""}`,
    lines(
      `جُمع في ${ask.today}${ask.at ? ` من الإصدار ${ask.at.slice(0, 7)}` : ""} من الذاكرة المشتركة.${about.length ? ` المجالات: ${about.join("، ")}.` : ""}`,
      ask.words?.trim() ? `المطلوب: ${ask.words.trim()}` : "",
    ),
    ...shown.map((p) => `## ${p.title}\n\n${p.say ? `${p.say}\n\n` : ""}${p.items.map((i) => i.text).join("\n")}`),
    left.length
      ? `## لم يتسع له السياق\n\n${left
          .slice(0, 40)
          .map((i) => `- ${i.rec ? `${fold(i.rec.title)} ${mark(i.rec)}` : i.text.replace(/^- /, "")}`)
          .join("\n")}${left.length > 40 ? `\n- و${left.length - 40} غيرها` : ""}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  return {
    parts: shown,
    tokens: tokensOf(text),
    budget,
    left,
    ruling,
    text: `${text}\n`,
    given: shown.flatMap((p) => p.items.flatMap((i) => (i.rec ? [i.rec.id] : []))),
  };
}
export const bindsIn = (c: Context) => c.ruling.holds.filter((h) => kindOf(h.rule) === "mandatory").length;
export const latest = (xs: Rec[]) => [...xs].sort(byDay);
