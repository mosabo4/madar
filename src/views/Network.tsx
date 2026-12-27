import { useEffect, useMemo, useState } from "preact/hooks";
import { twinsOf, type AgentState } from "../core/agents";
import { byOwner } from "../core/make";
import { all, schemaOf, str, strings, type Rec } from "../core/memory";
import { nameOf } from "../core/schema";
import { answersLeft, notesLeft, waitingHandoffs } from "../core/work";
import { tally } from "../memory/tell";
import { acts, central, config, heard, memory, settings } from "../state/central";
import { pageOfPath } from "../state/links";
import { agentState, network } from "../state/network";
import { amend, decide, makeNow, why } from "../state/records";
import { go, toForm, toList, toRecord, toTime } from "../state/route";
import { source } from "../state/store";
import { copy, say } from "../state/toast";
import { N, ago, count, countOf, dirOf, fullDay, num } from "../words";
import type { ApiError } from "../github/types";
import { Btn, Fault, Row, Rows } from "../ui/bits";
import { RecLink } from "../ui/Live";
import { Names } from "../ui/Names";
import { Words } from "../ui/Rec";
import { Screen } from "../ui/Screen";
import { Place } from "./Record";

/** Who works on the memory. What stands here is proven by a change or a session; what cannot be known is said to be unknown. */
const stateNote = (a: AgentState): string =>
  a.rec.status === "paused"
    ? "موقوف"
    : a.rec.status === "retired"
      ? "لم يعد مستعملًا"
      : a.contact === "registered"
        ? heard.value
          ? "لم يثبت اتصاله"
          : ""
        : a.contact === "active"
          ? `نشط، ${ago(a.lastContact)}`
          : ago(a.lastContact);

export function NetworkPage() {
  const list = [...network.value].sort((a, b) => b.lastContact.localeCompare(a.lastContact) || a.rec.title.localeCompare(b.rec.title)),
    m = memory.value,
    at = settings(),
    [how, setHow] = useState(false),
    now = list.filter((a) => a.rec.status !== "retired"),
    proven = list.filter((a) => a.contact !== "registered").length,
    active = list.filter((a) => a.contact === "active").length,
    tasks = tally(m, "task", all(m, "task"), at),
    given = waitingHandoffs(m).length,
    left = answersLeft(m).length + notesLeft(m).length,
    broken = all(m, "issue").filter((r) => r.status === "open").length;
  return (
    <Names
      title={list.length ? "من يعمل على ذاكرتك" : "لم يُسجل أي وكيل بعد"}
      name="الشبكة"
      list={now.map((a) => ({ key: `agent:${a.rec.id}`, name: a.rec.title, href: toRecord(a.rec.id), note: stateNote(a) }))}
    >
      <div class="act">
        {left > 0 && <Btn href="#/todo">{`قلته ولم يُنفّذ بعد، ${left}`}</Btn>}
        {tasks.n > 0 && <Btn href={toList("task")}>{`المهام، ${tasks.n}`}</Btn>}
        {all(m, "handoff").length > 0 && <Btn href={toList("handoff")}>{given ? `التسليمات، ${given}` : "التسليمات"}</Btn>}
        <Btn href={toList("session")}>الجلسات</Btn>
        {all(m, "issue").length > 0 && <Btn href={toList("issue")}>{broken ? `المشاكل، ${broken}` : "المشاكل"}</Btn>}
      </div>
      <p class="foot">
        {!why.value && <Btn href={toForm("agent")}>أضف وكيلًا</Btn>}{" "}
        <Btn onClick={() => setHow(!how)} expanded={how}>
          كم وكيلًا متصل؟
        </Btn>
      </p>
      {how && (
        <dl class="facts">
          <div>
            <dt>مسجل</dt>
            <dd>{num(list.length)}</dd>
          </div>
          <div>
            <dt>ثبت أنه اتصل</dt>
            <dd>{`${num(proven)}، وله تعديل أو جلسة مسجلة`}</dd>
          </div>
          <div>
            <dt>نشط مؤخرًا</dt>
            <dd>{`${num(active)} في آخر ${countOf(config.value.active_days, N.day)}`}</dd>
          </div>
          <div>
            <dt>متصل الآن</dt>
            <dd>لا يمكن قياسه. الوكيل يقرأ الذاكرة ويكتب فيها ثم ينصرف، ولا يبقى له خط مفتوح.</dd>
          </div>
        </dl>
      )}
    </Names>
  );
}

const lost = "غير متوفر";
/** The lists that belong to an assistant, by what it has to do with them. */
export const OF_AGENT: Record<string, { title: string; type: string; of(a: AgentState): Rec[] }> = {
  doing: { title: "يعمل عليها الآن", type: "task", of: (a) => a.doing },
  done: { title: "أنجزها", type: "task", of: (a) => a.done },
  sessions: { title: "جلساته", type: "session", of: (a) => a.sessions },
  gave: { title: "سلّمها لغيره", type: "handoff", of: (a) => a.gave },
  took: { title: "استلمها من غيره", type: "handoff", of: (a) => a.took },
  issues: { title: "مشاكل سُجلت له", type: "issue", of: (a) => a.issues },
  reviews: { title: "تقييماتك", type: "review", of: (a) => a.reviews },
};
export function AgentPage({ r, part }: { r: Rec; part: string }) {
  const a = agentState(r.id);
  if (!a) return <main id="main" />;
  if (part === "connect") return <Connect r={r} />;
  if (part === "account") return <Account key={r.id} r={r} />;
  if (part === "files") return <Files a={a} />;
  return <Agent a={a} />;
}
function Agent({ a }: { a: AgentState }) {
  const { rec: r } = a,
    m = memory.value,
    s = schemaOf(m, r),
    [more, setMore] = useState(false),
    names = (k: string) =>
      strings(r.data[k])
        .map((v) => s?.properties?.[k]?.items?.["x-names"]?.[v] ?? v)
        .join("، "),
    lists = Object.entries(OF_AGENT).map(([key, x]) => ({ key, title: x.title, type: x.type, list: x.of(a) })),
    allow = strings(r.data.may),
    paused = r.status === "paused" || r.status === "retired",
    known = !!(a.lastContact || a.lastRead || a.lastWrite || a.acts.length || a.sessions.length),
    rate = !why.value && (
      <Btn key="rate" main={known} href={toForm("review", { agent: r.id })}>
        قيّم عمله
      </Btn>
    ),
    meet = (
      <Btn key="meet" main={!known} href={toRecord(r.id, "connect")}>
        {a.contact === "registered" ? "اربطه بالذاكرة" : "رسالة الاتصال"}
      </Btn>
    );
  return (
    <Screen title={r.title} say={[str(r.data.tool), str(r.data.maker) && `من ${str(r.data.maker)}`].filter(Boolean).join(" ")}>
      {/* the buttons keep their places: until the changes are read nobody knows which of the two comes first */}
      <div class="act keep">{known ? [rate, meet] : heard.value ? [meet, rate] : null}</div>
      <dl class="facts">
        <div>
          <dt>الحالة</dt>
          <dd>
            {r.status === "paused"
              ? "أوقفته أنت"
              : r.status === "retired"
                ? "لم يعد مستعملًا"
                : a.contact === "registered"
                  ? heard.value
                    ? "مسجل، ولم يثبت أنه اتصل بالذاكرة"
                    : "مسجل"
                  : a.contact === "active"
                    ? `نشط في آخر ${countOf(config.value.active_days, N.day)}`
                    : "اتصل من قبل، وليس نشطًا الآن"}
          </dd>
        </div>
        {known ? (
          <>
            <div>
              <dt>آخر اتصال</dt>
              <dd>
                {a.lastContact ? fullDay(a.lastContact) : lost}
                {a.proof[0] &&
                  (a.proof[0].kind === "change" ? (
                    <>
                      {"، والدليل "}
                      <a class="link" href={toTime(a.proof[0].ref)}>
                        تعديل
                      </a>
                    </>
                  ) : (
                    <>
                      {"، والدليل "}
                      <RecLink id={a.proof[0].ref}>جلسة</RecLink>
                    </>
                  ))}
              </dd>
            </div>
            <div>
              <dt>آخر قراءة مسجلة</dt>
              <dd>{a.lastRead ? fullDay(a.lastRead) : lost}</dd>
            </div>
            <div>
              <dt>آخر تعديل</dt>
              <dd>{a.lastWrite ? fullDay(a.lastWrite) : lost}</dd>
            </div>
            <div>
              <dt>مساهماته</dt>
              <dd>
                {a.acts.length ? (
                  <>
                    {`${count(a.acts.length, N.edit)}${acts.value.more ? ` في آخر ${countOf(acts.value.list.length, N.edit)}` : ""}. `}
                    <a class="link" href={toTime("", { who: r.id })}>
                      اعرضها
                    </a>
                    {"، أو "}
                    <a class="link" href={toRecord(r.id, "files")}>
                      الملفات التي عدّلها
                    </a>
                  </>
                ) : a.sessions.length ? (
                  "لا تعديل موقّع باسمه. ما نعرفه عنه من سجلات الجلسات"
                ) : (
                  lost
                )}
              </dd>
            </div>
          </>
        ) : !heard.value ? (
          <div>
            <dt>نشاطه</dt>
            <dd>يُقرأ سجل التعديلات</dd>
          </div>
        ) : (
          <div>
            <dt>نشاطه</dt>
            <dd>{`${lost}. ${allow.some((x) => x !== "read") ? "يظهر هنا بعد أول جلسة يكتبها" : "لا يكتب في الذاكرة، فلا يُقاس نشاطه"}`}</dd>
          </div>
        )}
        <div>
          <dt>يستطيع</dt>
          <dd>{names("may") || "القراءة فقط"}</dd>
        </div>
        <div>
          <dt>مشاريعه</dt>
          <dd>
            {strings(r.data.projects).length
              ? strings(r.data.projects).map((id, i) => (
                  <span key={id}>
                    {i > 0 && "، "}
                    <RecLink id={id} />
                  </span>
                ))
              : "كل المشاريع"}
          </dd>
        </div>
        {a.rating !== undefined && (
          <div>
            <dt>متوسط تقييمك</dt>
            <dd>{`${num(Math.round(a.rating * 10) / 10)} من 5`}</dd>
          </div>
        )}
      </dl>
      {r.body.trim() && <Words r={r} />}
      {lists.some((x) => x.list.length) && (
        <Rows class="first">
          {lists
            .filter((x) => x.list.length)
            .map((x) => (
              <Row key={x.key} href={toList(x.type, { a: r.id, as: x.key })} value={String(x.list.length)}>
                {x.title}
              </Row>
            ))}
        </Rows>
      )}
      <div class="act tail">
        {!why.value && <Btn href={toRecord(r.id, "edit")}>{allow.length ? "غيّر صلاحياته" : "عدّله"}</Btn>}
        {!why.value && (
          <Btn
            onClick={() => {
              const undo = decide(r.id, paused ? "registered" : "paused");
              say(paused ? "عاد إلى العمل" : "أُوقف. الأداة ترفض عمله حتى تعيده", "good", { label: "تراجع", run: undo });
            }}
          >
            {paused ? "أعده إلى العمل" : "أوقفه"}
          </Btn>
        )}
        {!why.value && r.status === "registered" && <Btn href={toRecord(r.id, "account")}>عندي حساب آخر فيه</Btn>}
        <Btn onClick={() => setMore(!more)} expanded={more}>
          التفاصيل
        </Btn>
      </div>
      {more && (
        <div class="rest">
          <dl class="facts">
            {[
              ["طريقة الارتباط", nameOf(s, "connects", r.data.connects)],
              ["النموذج", str(r.data.model)],
              ["أسماؤه في السجلات", names("names")],
              ["توقيعه في التعديلات", names("signs")],
              ["يكتب في", names("paths") || "كل المجلدات ما عدا المحمية"],
            ]
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd dir={dirOf(v!)}>{v}</dd>
                </div>
              ))}
          </dl>
          <Place r={r} />
        </div>
      )}
    </Screen>
  );
}

/** Which files an assistant changed: read from its newest changes, one by one, and only when somebody asks. */
const NEWEST = 20;
function Files({ a }: { a: AgentState }) {
  const c = central.value,
    list = useMemo(() => a.acts.slice(0, NEWEST), [a.acts.length]),
    [files, set] = useState<Map<string, number> | null>(null),
    [err, setErr] = useState("");
  useEffect(() => {
    let on = true;
    const s = source.value;
    if (!s || !c) return;
    Promise.all(list.map((x) => s.change(c.full, x.sha))).then(
      (all) => {
        if (!on) return;
        const n = new Map<string, number>();
        for (const x of all) for (const f of x.files) n.set(f.path, (n.get(f.path) ?? 0) + 1);
        set(n);
      },
      (e: unknown) => on && setErr(e instanceof Error ? e.message : "تعذرت القراءة"),
    );
    return () => {
      on = false;
    };
  }, [list]);
  const rows = [...(files ?? [])].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])),
    [most, setMost] = useState(40);
  return (
    <Screen
      title="الملفات التي عدّلها"
      say={
        files
          ? `${count(files.size, N.file)} في ${a.acts.length > NEWEST ? `آخر ${countOf(NEWEST, N.edit)}` : countOf(list.length, N.edit)} ${a.rec.title}`
          : a.rec.title
      }
    >
      {err ? (
        <p class="err">{`${err}.`}</p>
      ) : !files ? (
        <p class="soft first" role="status">
          تُقرأ من GitHub
        </p>
      ) : (
        <Rows class="plain">
          {rows.slice(0, most).map(([path, n]) => {
            const href = pageOfPath(path),
              rec = memory.value.byPath.get(path);
            return (
              <Row
                key={path}
                {...(href ? { href } : {})}
                {...(rec ? { say: <span class="ltr">{path}</span> } : {})}
                value={n > 1 ? count(n, N.edit) : ""}
              >
                {rec?.title ?? path}
              </Row>
            );
          })}
        </Rows>
      )}
      {rows.length > most && (
        <div class="act">
          <Btn onClick={() => setMost(most + 80)}>اعرض المزيد</Btn>
        </div>
      )}
    </Screen>
  );
}

/** What to say to an assistant once, so that it works on this memory as it should. */
export function messageFor(r: Rec, full: string, branch: string, twins = 1): string {
  const slug = r.id.replace(/^agent-/, ""),
    way = str(r.data.connects);
  if (way === "copy" || way === "none")
    return [
      `عندي ذاكرة مشتركة في مستودع GitHub خاص، ولا تستطيع الوصول إليها مباشرة.`,
      `سألصق لك في كل محادثة ما تحتاجه منها. التزم بالقواعد الإلزامية فيه، ولا تفترض ما لم يُكتب.`,
      `ما يحتاج جوابي اسألني عنه هنا، سؤالًا واحدًا في المرة.`,
      `في آخر المحادثة اكتب لي ملخصًا فيه: ما أُنجز، وما بقي، وأي قرار اتخذناه، بصيغة Markdown، لأضيفه إلى الذاكرة.`,
    ].join("\n");
  return [
    `ذاكرتي المشتركة في المستودع ${full}، الفرع ${branch}.`,
    `اقرأ AGENTS.md فيه أولًا، ثم START_HERE.md، واعمل بما فيهما.`,
    twins > 1
      ? `عندي ${twins === 2 ? "حسابان" : "أكثر من حساب"} في هذه الأداة. أنت الحساب «${r.title}»، ومعرّفك فيها ${r.id}. اكتب به وحده، وتذكّره في كل محادثة من هذا الحساب.`
      : `أنت مسجل فيها بالمعرّف ${r.id}.`,
    way === "git"
      ? `ابدأ كل عمل بهذا الأمر، ففيه يفتح لك جلسة ويعطيك ما يخص المهمة فقط:\nnode system/tools/memory.mjs start --agent ${slug}${twins > 1 ? " --sure" : ""} --project <المشروع> "المهمة"`
      : `لا تستطيع تشغيل الأوامر، فاتبع system/PROTOCOL.md: ملف جلسة في بداية العمل، وسجل مستقل لكل معلومة، وملف الجلسة في آخره.`,
    `وقّع كل تعديل بهذا السطر في آخر رسالته:\nAgent: ${r.id}`,
    `ما يحتاج جوابي اسألني عنه في المحادثة أولًا، سؤالًا واحدًا في المرة. ما لم أجب عنه سجّله سؤالًا، فأجيب عنه من الموقع.`,
    `ما تقترحه يُكتب status: proposed، ولا تعتمد شيئًا نيابة عني.`,
  ].join("\n\n");
}
function Connect({ r }: { r: Rec }) {
  const c = central.value!,
    others = twinsOf(memory.value, r.id).filter((x) => x.status === "registered"),
    text = messageFor(r, c.full, c.branch, others.length),
    way = str(r.data.connects),
    hand = way === "copy" || way === "none";
  return (
    <Screen
      title={`عرّف ${r.title} بالذاكرة`}
      say={
        hand
          ? "لا يصل هذا الوكيل إلى GitHub. ألصق له الرسالة، ثم انسخ له السياق من صفحة المشروع في كل محادثة."
          : others.length > 1
            ? "افتح هذا الحساب نفسه، وألصق فيه هذه الرسالة. لكل حساب رسالته، فلا يختلط عمل أحدهما بالآخر."
            : "ألصق هذه الرسالة في أول محادثة معه، أو ضعها في تعليماته الثابتة. يثبت اتصاله هنا بعد أول جلسة يكتبها."
      }
    >
      <div class="act">
        <Btn main onClick={() => void copy(text, "نُسخت الرسالة")}>
          انسخ الرسالة
        </Btn>
        {!why.value && <Btn href={toRecord(r.id, "edit")}>غيّر طريقة ارتباطه</Btn>}
      </div>
      <div class="raw" dir="auto">
        {text}
      </div>
      {!hand && others.length > 1 && (
        <Rows class="first">
          {others
            .filter((x) => x.id !== r.id)
            .map((x) => (
              <Row key={x.id} href={toRecord(x.id, "connect")}>{`رسالة ${x.title}`}</Row>
            ))}
        </Rows>
      )}
      {!hand && <p class="foot">يحتاج إلى حساب أو مفتاح GitHub يصل إلى هذا المستودع. لا تلصق مفتاحًا في المحادثة ولا في الذاكرة.</p>}
    </Screen>
  );
}

/** A second account of the same tool. Both get a name that tells them apart, because the tool signs alike in both. */
function Account({ r }: { r: Rec }) {
  const list = twinsOf(memory.value, r.id),
    first = list.length < 2,
    [mine, setMine] = useState(first ? "" : r.title),
    [other, setOther] = useState(""),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState<ApiError | null>(null),
    names = [mine, other].map((x) => x.trim()),
    same = !!names[1] && (names[0] === names[1] || all(memory.value, "agent").some((x) => x.id !== r.id && x.title.trim() === names[1])),
    ready = !!names[0] && !!names[1] && !same;
  const send = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setErr(null);
    const root = str(r.data.twin) || r.id,
      base = root.replace(/^agent-/, ""),
      taken = memory.value.records;
    let n = 2;
    while (taken.has(`agent-${base}-${n}`)) n++;
    const pick = (k: string) => (r.data[k] === undefined ? {} : { [k]: r.data[k] }),
      fate = await makeNow(
        "agent",
        {
          title: names[1],
          names: [names[1]],
          status: "registered",
          twin: root,
          ...pick("tool"),
          ...pick("maker"),
          ...pick("connects"),
          ...pick("may"),
          ...pick("paths"),
          ...pick("projects"),
          ...pick("signs"),
          ...byOwner(undefined, settings().today, undefined, "موقع الذاكرة"),
        },
        {},
        [],
        { slug: `${base}-${n}` },
      );
    setBusy(false);
    if (fate.at === "failed") {
      setErr(fate.error);
      return;
    }
    if (names[0] !== r.title)
      amend(r.id, { title: names[0], names: [...new Set([...strings(r.data.names), names[0]!])] }, `اسم الحساب: ${names[0]}`);
    say(fate.at === "kept" ? "يُحفظ حين يعود الاتصال" : "سُجّل الحساب", "good");
    go(toRecord(fate.id, "connect"), "replace");
  };
  return (
    <Screen kind="form" title="سمّ كل حساب" say="يظهر كل حساب وحده في الشبكة، بجلساته وتعديلاته ومهامه. الأسماء لك، فلا تكتب فيها بريدًا.">
      <form
        class="fields"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <label>
          {first ? "الحساب الذي تستعمله الآن" : "هذا الحساب"}
          <input class="field" value={mine} placeholder={`${r.title} الشخصي`} onInput={(e) => setMine(e.currentTarget.value)} />
        </label>
        <label>
          الحساب الآخر
          <input class="field" value={other} placeholder={`${r.title} العمل`} onInput={(e) => setOther(e.currentTarget.value)} />
        </label>
        {same && <p class="err">هذا الاسم مستعمل. اختر اسمًا يفرّق بينهما.</p>}
        {first && <p class="soft">ما سُجّل حتى الآن يبقى للحساب الأول، لأن السجلات القديمة لا تقول من أي حساب كُتبت.</p>}
        <Fault e={err} project="" />
        <div class="act">
          <Btn main type="submit" busy={busy} disabled={!ready}>
            سجّل الحساب
          </Btn>
        </div>
      </form>
    </Screen>
  );
}
