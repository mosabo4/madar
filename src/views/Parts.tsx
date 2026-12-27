import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import type { Data } from "../core/front";
import { all, inDomain, inProject, schemaOf, str, strings, type Rec } from "../core/memory";
import { pluralOf } from "../core/schema";
import type { Dossier } from "../memory/dossier";
import type { Rooted } from "../memory/rooted";
import { hides, recordsIn, sectionsOf, toldOf } from "../memory/sections";
import { factsOf, inLine, ofProject, tally, tiesOf } from "../memory/tell";
import { memory, settings } from "../state/central";
import { fileHref, pageOf, recordOf } from "../state/links";
import { doerOf, network } from "../state/network";
import { picksOf } from "../state/picks";
import { amend, keepNow, why } from "../state/records";
import { go, toContext, toForm, toList, toProject, toRecord } from "../state/route";
import { stay } from "../state/stay";
import { newsSince, outbox } from "../state/store";
import { say } from "../state/toast";
import { waitsIn } from "../state/waits";
import { N, ago, clip, count, dirOf, waitWord } from "../words";
import { Btn, Empty, Name, Row, Rows, useKept } from "../ui/bits";
import { Facts, stateOf } from "../ui/Facts";
import { whole } from "../ui/Live";
import { RecRow, Swatches, Words } from "../ui/Rec";
import { Screen } from "../ui/Screen";
import { Free } from "../ui/Space";
import { shelvesFor } from "./Brain";
import { decisionsIn } from "./Decisions";
import { Tail, Ties } from "./Record";
import { ended } from "./Work";

/** A project of the central memory: its first page, everything it is made of, its look, and what it is. */
export interface At {
  p: Rooted;
  d: Dossier;
  /** the record that describes the project */ r: Rec;
}
/** the area of knowledge that is about how things look */ const LOOK = "domain-design";

/** Its name, the next step, one thing to do, and the few places to go from here. */
export function Hub({ p, d, r, before }: At & { before: string | undefined }) {
  const m = memory.value,
    own = inProject(m, r.id),
    of = (type: string) => own.filter((x) => x.type === type),
    shown = (type: string) => !hides(r, type),
    asked = d.questions.length + of("question").length,
    asks = waitsIn(p.id, "questions").length,
    tasks = tally(m, "task", of("task"), settings()),
    chosen = decisionsIn(m, r, d),
    look = recordOf(str(r.data.identity)),
    news = newsSince(d, before).filter((c) => c.parents < 2).length,
    last = d.commits[0],
    next = str(r.data.next),
    words = clip(inLine(m, next || str(r.data.stage) || str(r.data.about)), 190),
    line = next ? `الخطوة التالية: ${words}` : words;
  useEffect(() => {
    document.title = `${p.name} | مدار`;
  }, [p.name]);
  return (
    <main class="front cover" id="main">
      <Free />
      <div class="col">
        <Name>{p.name}</Name>
        {line && (
          <p class="say" dir={dirOf(line)}>
            {whole(line)}
          </p>
        )}
        <div class="act">
          {!why.value && (
            <Btn main href={toProject(p.id, "write")}>
              اكتب لـ Claude
            </Btn>
          )}
          <Btn href={toContext({ p: p.id })}>جهّز محادثة</Btn>
        </div>
        <Rows label="داخل المشروع">
          {asked > 0 && shown("question") && (
            <Row href={toProject(p.id, "questions")} value={asks ? waitWord(asks, false) : "لا شيء ينتظرك"} hot={asks > 0}>
              الأسئلة
            </Row>
          )}
          {shown("task") && (
            <Row
              href={toList("task", { p: p.id })}
              value={tasks.hot ? waitWord(tasks.hot, true) : tasks.n ? count(tasks.n, N.task) : "لا مهام الآن"}
              hot={tasks.hot > 0}
            >
              المهام
            </Row>
          )}
          {chosen.n > 0 && shown("decision") && (
            <Row
              href={toProject(p.id, "decisions")}
              value={chosen.hot ? waitWord(chosen.hot, false) : String(chosen.n)}
              hot={chosen.hot > 0}
            >
              القرارات
            </Row>
          )}
          <Row href={toProject(p.id, "design")} value={look?.title ?? "لم تختر هوية"}>
            التصميم
          </Row>
          <Row href={toProject(p.id, "news")} value={news ? `${count(news, N.edit)} منذ زيارتك` : last ? ago(last.date) : ""}>
            ما الجديد
          </Row>
          <Row href={toProject(p.id, "all")}>كل الأقسام</Row>
        </Rows>
      </div>
    </main>
  );
}

const Group = ({ title, children }: { title: string; children: ComponentChildren[] }) => {
  const some = children.flat(2).filter(Boolean);
  return some.length ? (
    <section class="group">
      <h2>{title}</h2>
      <Rows>{some}</Rows>
    </section>
  ) : null;
};
/** kinds that stand in a place of their own on the page of all sections */
const WORK = ["task", "idea", "issue", "session", "handoff"],
  RULES = ["rule", "exception"],
  PLACED = new Set([...WORK, ...RULES, "question", "decision", "showcase", "identity", "pattern", "project"]);

/** Everything the project is made of. Only what holds something stands here, and a kind that is added to the memory later appears by itself. */
export function AllParts({ p, d, r, rest }: At & { rest: string }) {
  if (rest === "add") return <NewSection p={p} d={d} r={r} />;
  if (rest) return <SectionPage key={rest} p={p} d={d} r={r} title={rest} />;
  const m = memory.value,
    own = inProject(m, r.id).filter((x) => !hides(r, x.type)),
    kinds = (types: readonly string[]) =>
      shelvesFor(
        m,
        own,
        types.flatMap((t) => m.schemas.get(t) ?? []),
        { p: p.id },
      ).map((x) => (
        <Row key={x.key} href={x.href} say={x.say} value={x.value} hot={x.hot}>
          {x.title}
        </Row>
      )),
    known = [...m.schemas.keys()].filter((t) => !PLACED.has(t) && own.some((x) => x.type === t)),
    asks = waitsIn(p.id, "questions").length,
    asked = d.questions.length + own.filter((x) => x.type === "question").length,
    chosen = decisionsIn(m, r, d),
    left = d.works.filter((w) => !ended(w) && w.state !== "rejected").length,
    look = recordOf(str(r.data.identity)),
    shown = own.filter((x) => x.type === "showcase").length,
    picks = picksOf(p.id).length,
    notes = d.notes.length + outbox.value.filter((w) => w.project === p.id).length;
  return (
    <Screen title="كل الأقسام">
      {!why.value && (
        <div class="act">
          <Btn href={toForm("", { p: p.id })}>أضف إلى المشروع</Btn>
          <Btn href={toProject(p.id, "all", {}, "add")}>أضف قسمًا</Btn>
        </div>
      )}
      <Group title="العمل">
        {asked > 0 && !hides(r, "question") && (
          <Row href={toProject(p.id, "questions")} value={asks ? waitWord(asks, false) : String(asked)} hot={asks > 0}>
            الأسئلة
          </Row>
        )}
        {kinds(WORK)}
        {d.works.length > 0 && (
          <Row href={toProject(p.id, "work")} value={left ? `بقي ${left}` : "اكتملت"}>
            قوائم الأعمال في الملفات
          </Row>
        )}
      </Group>
      <Group title="ما يُعمل به">
        {chosen.n > 0 && !hides(r, "decision") && (
          <Row href={toProject(p.id, "decisions")} value={chosen.hot ? waitWord(chosen.hot, false) : String(chosen.n)} hot={chosen.hot > 0}>
            القرارات
          </Row>
        )}
        {kinds(RULES)}
        <Row href={toList("rule", { p: p.id, all: "1" })}>كل ما يسري على المشروع</Row>
      </Group>
      <Group title="المعرفة">{kinds(known)}</Group>
      <Group title="الشكل">
        <Row href={toProject(p.id, "design")} value={look?.title}>
          التصميم
        </Row>
        <Row href={toProject(p.id, "refs")} value={picks ? `اخترت ${picks}` : undefined}>
          المراجع البصرية
        </Row>
        {shown > 0 && !hides(r, "showcase") && (
          <Row href={toList("showcase", { p: p.id })} value={String(shown)}>
            {pluralOf(m.schemas.get("showcase"))}
          </Row>
        )}
      </Group>
      <Group title="أقسام هذا المشروع">
        {sectionsOf(m, r).map((x) => {
          const files = x.folder ? d.entries.filter((e) => e.path.startsWith(`${x.folder}/`)).length : 0,
            n = recordsIn(m, r, x).length;
          return (
            <Row key={x.title} href={toProject(p.id, "all", {}, x.title)} value={files ? count(files, N.file) : n ? String(n) : undefined}>
              {x.title}
            </Row>
          );
        })}
      </Group>
      <Group title="عنه">
        <Row href={toProject(p.id, "about")}>عن المشروع</Row>
        <Row href={toProject(p.id, "about", {}, "workers")}>من عمل عليه</Row>
        {notes > 0 && (
          <Row href={toProject(p.id, "notes")} value={String(notes)}>
            ملاحظاتك السابقة
          </Row>
        )}
        <Row href={toProject(p.id, "files")} value={count(d.entries.length, N.file)}>
          الملفات
        </Row>
      </Group>
    </Screen>
  );
}

const MOST = 12;
/** A section of this project alone: the pages of its folder, and the records that belong to it. */
function SectionPage({ p, d, r, title }: At & { title: string }) {
  const m = memory.value,
    s = sectionsOf(m, r).find((x) => x.title === title);
  if (!s)
    return (
      <Screen title="هذا القسم ليس في المشروع" say="ربما تغيّر اسمه أو أُزيل.">
        <div class="act">
          <Btn main href={toProject(p.id, "all")}>
            كل الأقسام
          </Btn>
        </div>
      </Screen>
    );
  const list = recordsIn(m, r, s),
    kinds = [...new Set(list.map((x) => x.type))],
    inside = s.folder ? d.entries.filter((e) => e.path.startsWith(`${s.folder}/`) && !m.byPath.has(`${p.root}/${e.path}`)) : [],
    pages = inside.filter((e) => d.docs.has(e.path) && !e.path.slice(s.folder!.length + 1).includes("/")),
    drop = () => {
      const undo = amend(r.id, { sections: toldOf(r).filter((x) => str(x.title).trim() !== title) }, `إزالة القسم ${title}: ${r.title}`);
      say("أُزيل القسم، وبقي ما فيه في مكانه", "good", { label: "تراجع", run: undo });
      go(toProject(p.id, "all"));
    };
  return (
    <Screen title={title}>
      {!why.value && (
        <div class="act">
          <Btn main href={toForm(s.type ?? "", { p: p.id, section: title })}>
            أضف إلى القسم
          </Btn>
        </div>
      )}
      {inside.length > 0 && (
        <Rows class="first">
          {pages.slice(0, MOST).map((e) => (
            <Row key={e.path} href={fileHref(p.id, d, e.path)} star={`${p.id}:${e.path}`}>
              {d.docs.get(e.path)!.title}
            </Row>
          ))}
          {inside.length > Math.min(pages.length, MOST) && (
            <Row href={toProject(p.id, "files", { dir: s.folder! })} value={count(inside.length, N.file)}>
              كل ملفات القسم
            </Row>
          )}
        </Rows>
      )}
      {kinds.map((t) => (
        <section class="group" key={t}>
          <h2 class={kinds.length === 1 && !inside.length ? "hide" : undefined}>{pluralOf(m.schemas.get(t), t)}</h2>
          <Rows>
            {list
              .filter((x) => x.type === t)
              .map((x) => (
                <RecRow key={x.id} r={x} />
              ))}
          </Rows>
        </section>
      ))}
      {!list.length && !inside.length && <Empty title={d.whole ? "لا شيء في هذا القسم بعد" : "تُقرأ ملفات القسم"} />}
      {s.told && !why.value && (
        <div class="act tail">
          <Btn onClick={drop}>أزل القسم</Btn>
        </div>
      )}
    </Screen>
  );
}

/** One more section: its name, and what it shows. */
function NewSection({ p, d, r }: At) {
  const m = memory.value,
    [title, setTitle] = useKept("title", ""),
    [what, setWhat] = useKept<"" | "folder" | "type">("what", ""),
    [pick, setPick] = useKept("pick", ""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    had = sectionsOf(m, r),
    folders = useMemo(() => {
      const own = new Set([...m.schemas.values()].map((s) => s["x-folder"])),
        n = new Map<string, number>();
      for (const e of d.entries) {
        const [top, more] = e.path.split("/");
        if (more && !own.has(top!) && top !== "notes-to-claude" && !had.some((x) => x.folder === top)) n.set(top!, (n.get(top!) ?? 0) + 1);
      }
      return [...n];
    }, [d]),
    kinds = [...m.schemas.values()].filter((s) => ["any", "project"].includes(s["x-place"] ?? "") && s.$id !== "record"),
    name = title.trim(),
    ready = !!name && (!what || !!pick),
    save = async () => {
      if (!ready || busy) return;
      if (had.some((x) => x.told && x.title === name) || name === "add") {
        setErr("يوجد قسم بهذا الاسم.");
        return;
      }
      setBusy(true);
      const page = stay(),
        undo = amend(
          r.id,
          { sections: [...toldOf(r), { title: name, ...(what && pick ? { [what]: pick } : {}) }] as unknown as Data[string] },
          `قسم جديد، ${name}: ${r.title}`,
        ),
        fate = await keepNow(r.id);
      setBusy(false);
      if (fate.at === "failed") {
        undo();
        setErr(`${fate.error.message}.`);
        page.failed(fate.error.message);
        return;
      }
      if (fate.at === "held") {
        page.held();
        return;
      }
      say(fate.at === "kept" ? "لا يوجد اتصال. يُحفظ في GitHub حين يعود" : "حُفظ القسم في GitHub", "good", { label: "تراجع", run: undo });
      page.go(toProject(p.id, "all", {}, name), "replace");
    },
    choose = (v: typeof what) => {
      setWhat(v);
      setPick("");
      setErr("");
    };
  return (
    <Screen kind="form" title="قسم جديد" say="لما لا تتسع له الأقسام المعتادة، مثل المقابلات أو التجارب.">
      <form
        class="fields"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label class="label">
          اسم القسم
          <input
            class="field"
            dir="auto"
            value={title}
            maxLength={60}
            autoFocus
            onInput={(e) => {
              setTitle(e.currentTarget.value);
              setErr("");
            }}
          />
        </label>
        <fieldset>
          <legend>ماذا يعرض؟</legend>
          <div class="words" role="radiogroup" aria-label="ماذا يعرض؟">
            {(
              [["", "ما أضيفه إليه"], ...(folders.length ? [["folder", "ملفات مجلد"] as const] : []), ["type", "نوعًا من السجلات"]] as [
                "" | "folder" | "type",
                string,
              ][]
            ).map(([v, t]) => (
              <button key={v} type="button" role="radio" aria-checked={what === v} onClick={() => choose(v)}>
                {t}
              </button>
            ))}
          </div>
        </fieldset>
        {what && (
          <fieldset>
            <legend>{what === "folder" ? "أي مجلد؟" : "أي نوع؟"}</legend>
            <div class="words" role="radiogroup" aria-label={what === "folder" ? "المجلد" : "النوع"}>
              {(what === "folder" ? folders.map(([f, n]) => [f, `${f}، ${count(n, N.file)}`]) : kinds.map((s) => [s.$id, pluralOf(s)])).map(
                ([v, t]) => (
                  <button key={v} type="button" role="radio" aria-checked={pick === v} onClick={() => setPick(v!)}>
                    {t}
                  </button>
                ),
              )}
            </div>
          </fieldset>
        )}
        {err && (
          <p class="err" role="alert">
            {err}
          </p>
        )}
        <div class="act">
          <Btn main type="submit" busy={busy} disabled={!ready}>
            احفظ القسم
          </Btn>
        </div>
      </form>
    </Screen>
  );
}

/** How the project looks: the identity in use, its own rules of design, and what was liked and what was not. */
export function Look({ p, r, rest }: At & { rest: string }) {
  if (rest === "identity") return <PickLook p={p} r={r} />;
  const m = memory.value,
    own = ofProject(m, r.id),
    look = recordOf(str(r.data.identity)),
    near = new Set(inDomain(m, LOOK)),
    rules = own.filter((x) => x.type === "rule" && near.has(x) && !["archived", "rejected"].includes(x.status)),
    of = (type: string) => own.filter((x) => x.type === type && x !== look).length,
    picks = picksOf(p.id).length;
  return (
    <Screen title="التصميم" say={look ? undefined : "لم تُختر هوية لهذا المشروع بعد."}>
      {look ? (
        <Rows class="first">
          <Row href={pageOf(look)} star={`rec:${look.id}`} say="الهوية المستعملة" side={<Swatches r={look} most={6} />}>
            {look.title}
          </Row>
        </Rows>
      ) : (
        !why.value && (
          <div class="act">
            <Btn main href={toProject(p.id, "design", {}, "identity")}>
              اختر هوية محفوظة
            </Btn>
            <Btn href={toForm("identity", { p: p.id })}>أنشئ هوية جديدة</Btn>
          </div>
        )
      )}
      <Rows class="first">
        <Row href={toList("rule", { p: p.id, d: LOOK })} value={rules.length ? String(rules.length) : "لا شيء بعد"}>
          قواعد التصميم في المشروع
        </Row>
        <Row href={toProject(p.id, "refs")} value={picks ? `اخترت ${picks}` : "لم تختر بعد"}>
          المراجع البصرية
        </Row>
        <Row href={toList("showcase", { p: p.id })} value={of("showcase") ? String(of("showcase")) : "لا شيء بعد"}>
          {pluralOf(m.schemas.get("showcase"))}
        </Row>
        {of("pattern") > 0 && (
          <Row href={toList("pattern", { p: p.id })} value={String(of("pattern"))}>
            الأنماط المستعملة
          </Row>
        )}
        {of("identity") > 0 && (
          <Row href={toList("identity", { p: p.id })} value={String(of("identity"))}>
            هويات أخرى للمشروع
          </Row>
        )}
      </Rows>
      {look && !why.value && (
        <div class="act tail">
          <Btn href={toProject(p.id, "design", {}, "identity")}>غيّر الهوية</Btn>
          <Btn href={toForm("identity", { p: p.id, based_on: look.id })}>ابنِ عليها هوية جديدة</Btn>
        </div>
      )}
    </Screen>
  );
}
/** Any identity of the memory can be worn by any project. */
function PickLook({ p, r }: Omit<At, "d">) {
  const m = memory.value,
    now = str(r.data.identity),
    list = all(m, "identity")
      .filter((x) => x.status !== "archived")
      .sort((a, b) => Number(b.id === now) - Number(a.id === now) || Number(b.status === "current") - Number(a.status === "current"));
  return (
    <Screen title="أي هوية لهذا المشروع؟" say="اختر هوية محفوظة، ولو كانت لمشروع آخر. تبقى الهوية الأصلية كما هي.">
      <Rows class="plain">
        {list.map((x) => (
          <Row
            key={x.id}
            value={x.id === now ? "المستعملة الآن" : x.status === "current" ? undefined : stateOf(x).text}
            say={m.records.get(x.project)?.title}
            side={<Swatches r={x} most={5} />}
            onClick={() => {
              const undo = amend(r.id, { identity: x.id }, `هوية المشروع، ${x.title}: ${r.title}`);
              say("تغيّرت هوية المشروع", "good", { label: "تراجع", run: undo });
              go(toProject(p.id, "design"));
            }}
          >
            {x.title}
          </Row>
        ))}
      </Rows>
      {!list.length && (
        <Empty
          title="لا توجد هوية محفوظة بعد"
          act={
            <Btn main href={toForm("identity", { p: p.id })}>
              أنشئ هوية
            </Btn>
          }
        />
      )}
    </Screen>
  );
}

/** What the project is, for whoever opens it for the first time. */
export function About({ p, d, r, rest }: At & { rest: string }) {
  if (rest === "workers") return <Workers p={p} d={d} r={r} />;
  const m = memory.value,
    s = schemaOf(m, r),
    { first, rest: later } = factsOf(m, r, ["about"]),
    state = s?.properties?.status;
  return (
    <Screen kind="rec" title={r.title} name="عن المشروع" say={inLine(m, str(r.data.about))}>
      <Facts list={[...(state && r.status ? [{ key: "status", field: state, value: r.status }] : []), ...first]} r={r} />
      <Words r={r} />
      <Rows class="first">
        <Row href={toProject(p.id, "about", {}, "workers")}>من عمل عليه</Row>
        <Row href={toList("rule", { p: p.id, all: "1" })}>كل ما يسري عليه</Row>
      </Rows>
      <Ties list={tiesOf(m, r, [str(r.data.identity), ...r.domains]).filter((x) => x.project !== r.id && x.type !== "agent")} />
      <Tail r={r} rest={later} />
    </Screen>
  );
}

/** Who worked on the project, as far as the history of its folder and the sessions prove it. */
function Workers({ d, r }: At) {
  const m = memory.value,
    by = new Map<string, { name: string; n: number; last: string }>();
  for (const c of d.commits.filter((x) => x.parents < 2)) {
    const w = doerOf(c),
      key = w.id || w.name,
      had = by.get(key);
    by.set(key, { name: w.name, n: (had?.n ?? 0) + 1, last: had?.last ?? c.date });
  }
  const sessions = (id: string) => inProject(m, r.id).filter((x) => x.type === "session" && str(x.data.agent) === id).length;
  for (const a of network.value)
    if (!by.has(a.rec.id) && (sessions(a.rec.id) || strings(a.rec.data.projects).includes(r.id)))
      by.set(a.rec.id, { name: a.rec.title, n: 0, last: "" });
  const list = [...by].sort(([, a], [, b]) => b.n - a.n);
  return (
    <Screen
      title="من عمل عليه"
      say={
        d.commits.length >= 100
          ? "من آخر 100 تعديل في ملفات المشروع، ومن الجلسات المسجلة."
          : "من التعديلات في ملفات المشروع، ومن الجلسات المسجلة."
      }
    >
      <Rows class="first">
        {list.map(([id, x]) => {
          const n = sessions(id),
            agent = m.records.get(id)?.type === "agent",
            told =
              [x.n > 0 && count(x.n, N.edit), n > 0 && count(n, N.session)].filter(Boolean).join("، ") || "مسجل للمشروع، ولا أثر لعمله بعد",
            value = x.last ? ago(x.last) : undefined;
          return agent ? (
            <Row key={id} href={toRecord(id)} star={`agent:${id}`} say={told} value={value}>
              {x.name}
            </Row>
          ) : (
            <li key={id}>
              <span class="row">
                <span class="row-in">
                  <span class="row-name">{x.name}</span>
                  <span class="row-say">{told}</span>
                </span>
                {value && <span class="row-value">{value}</span>}
              </span>
            </li>
          );
        })}
      </Rows>
      {!list.length && <Empty title={d.whole ? "لا أثر لأحد في هذا المشروع بعد" : "يُقرأ تاريخ المشروع"} />}
    </Screen>
  );
}
