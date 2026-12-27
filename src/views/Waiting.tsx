import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { byOwner } from "../core/make";
import { all, schemaOf, str, type Rec } from "../core/memory";
import { clashesOf } from "../core/rules";
import { bodyField, nameOf, titleOf } from "../core/schema";
import { factsOf, inLine } from "../memory/tell";
import { findAsk, setAnswer, putOff as putOffAsk } from "../state/asks";
import { saveNow, saving, trouble } from "../state/auto";
import { honest } from "../state/base";
import { memory, settings } from "../state/central";
import { pageOf, pageOfPath, recordOf } from "../state/links";
import { decide, held, make, settle, takeBack, why } from "../state/records";
import { inOne, toProject, toWaiting } from "../state/route";
import { files, openProject, projectOf } from "../state/store";
import { say } from "../state/toast";
import { inTurn, offersIn, putOff, waitsCount, waitsNow, type Group, type Item } from "../state/waits";
import { N, clip, count, countObj, countOf, dirOf, isoDay, waits, type Noun } from "../words";
import { Acts, Locked } from "../ui/Acts";
import { Btn, Row, Rows, useKept } from "../ui/bits";
import { Facts, Sources } from "../ui/Facts";
import { Hands } from "../ui/Hands";
import { Live, RecLink } from "../ui/Live";
import { Words } from "../ui/Rec";
import { Screen } from "../ui/Screen";

/** Everything only the owner can decide, gone through one at a time. */
const GROUPS: Record<Group, { title: string; one: string; noun: Noun; done: string }> = {
  questions: { title: "الأسئلة", one: "السؤال", noun: N.question, done: "أجبت عن" },
  approve: { title: "ما ينتظر موافقتك", one: "المقترح", noun: N.proposal, done: "راجعت" },
  review: { title: "أعمال انتهت وتنتظر رأيك", one: "العمل", noun: N.work, done: "راجعت" },
  inbox: { title: "الوارد", one: "الملاحظة", noun: N.note, done: "رتّبت" },
  clash: {
    title: "ما يتعارض",
    one: "التعارض",
    noun: { one: "تعارض واحد", two: "تعارضان", few: "تعارضات", many: "تعارضًا", other: "تعارض" },
    done: "فصلت في",
  },
  secret: {
    title: "مفاتيح مكتوبة في الملفات",
    one: "المفتاح",
    noun: { one: "مفتاح واحد", two: "مفتاحان", few: "مفاتيح", many: "مفتاحًا", other: "مفتاح" },
    done: "اطلعت على",
  },
};
const ORDER: Group[] = ["secret", "clash", "questions", "review", "approve", "inbox"];

export function Waiting({ part }: { part: string }) {
  const now = waitsNow.value,
    open = ORDER.filter((g) => now.get(g)?.length),
    // one kind of thing needs no list of kinds; the page keeps to it while it is gone through
    [only] = useKept<Group | "">("only", () => (open.length === 1 ? open[0]! : "")),
    group = part in GROUPS ? (part as Group) : only;
  if (group) return <Walk key={group} group={group} list={() => waitsNow.peek().get(group) ?? []} />;
  if (!open.length)
    return (
      <Screen title="لا شيء ينتظرك" say="حين يسأل مساعد أو يقترح شيئًا تجده هنا.">
        <div class="act">
          <Btn main href="#/">
            ارجع إلى البداية
          </Btn>
        </div>
      </Screen>
    );
  const n = waitsCount.value;
  return (
    <Screen title={`${count(n, N.thing)} ${waits(n)}`} say="تمر عليها واحدًا واحدًا، وتؤجل ما تشاء.">
      <Rows class="first">
        {open.map((g) => (
          <Row key={g} href={toWaiting(g)} value={String(now.get(g)!.length)} hot>
            {GROUPS[g].title}
          </Row>
        ))}
      </Rows>
    </Screen>
  );
}

/** A row of things that wait. It stays as it was when the reader began, so that nothing jumps while they decide. */
export function Walk({
  group,
  list,
  project,
  every,
}: {
  group: Group;
  list: () => Item[];
  project?: string;
  /** all of them in a plain list */ every?: string;
}) {
  const [row] = useKept("row", () => inTurn(list())),
    [at, setAt] = useKept("at", 0),
    [seen, setSeen] = useKept<string[]>("seen", []),
    first = useRef(true),
    g = GROUPS[group],
    x = row[at],
    turn = (n: number) => {
      setAt(n);
      scrollTo({ top: 0, behavior: "instant" });
    };
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    document.querySelector<HTMLElement>("#main h1")?.focus({ preventScroll: true });
  }, [at]);
  if (!row.length)
    return (
      <Screen
        title={group === "questions" ? "لا سؤال ينتظرك" : "لا شيء ينتظرك هنا"}
        say={group === "questions" ? "حين يكتب مساعد سؤالًا تجده هنا، وتجيب عنه من مكانك." : undefined}
      >
        <div class="act">
          <Btn main href={project ? toProject(project) : "#/"}>
            {project ? "ارجع إلى المشروع" : "ارجع إلى البداية"}
          </Btn>
          {every && <Btn href={every}>كل الأسئلة</Btn>}
          <Offers group={group} project={project} />
        </div>
      </Screen>
    );
  if (!x)
    return (
      <End
        group={group}
        n={seen.length}
        left={row.length - seen.length}
        {...(project ? { project } : {})}
        onBack={() => turn(row.length - 1)}
      />
    );
  const next = () => {
      setSeen([...new Set([...seen, x.key])]);
      turn(at + 1);
    },
    later = () => {
      putOff(x);
      turn(at + 1);
    },
    undone = () => {
      setSeen(seen.filter((k) => k !== x.key));
      turn(at);
    },
    head = (link?: string) => (
      <p class="count">
        <span>{`${g.one} ${at + 1} من ${row.length}`}</span>
        {at > 0 && <Btn onClick={() => turn(at - 1)}>السابق</Btn>}
        {every ? <Btn href={every}>كل الأسئلة</Btn> : link ? <Btn href={link}>صفحته</Btn> : null}
      </p>
    ),
    step: Step = { x, head, next, later, undone };
  if (x.project) return <Asked key={x.key} {...step} />;
  if (x.key.startsWith("held:")) return <Held key={x.key} {...step} />;
  if (group === "clash") return <Clash key={x.key} {...step} />;
  if (group === "secret") return <Secret key={x.key} {...step} />;
  return <One key={x.key} {...step} />;
}
interface Step {
  x: Item;
  head(link?: string): ComponentChildren;
  next(): void;
  later(): void;
  undone(): void;
}

/** A record: what it says, why, and yes or no. */
function One({ x, head, next, later, undone }: Step) {
  const r = recordOf(x.id ?? ""),
    m = memory.value,
    [more, setMore] = useState(false);
  if (!r) return <Gone head={head()} next={next} />;
  const s = schemaOf(m, r),
    home = r.project || r.domains[0],
    kind = r.type === "rule" ? `${titleOf(s)} ${nameOf(s, "kind", r.data.kind)}` : titleOf(s),
    reason = str(r.data.reason) || (r.type === "question" ? str(r.data.why) : ""),
    { first } = factsOf(m, r, ["kind", "domain", "project", "reason", "why", "interim", "options", "answer", "result"]);
  return (
    <Screen kind="ask" title={inLine(m, r.title)} name={r.title}>
      {head(pageOf(r))}
      <p class="foot where-is">
        {kind}
        {home ? (
          <>
            {" في "}
            <RecLink id={home} />
          </>
        ) : r.type === "rule" ? (
          " لكل المشاريع"
        ) : null}
        {r.type === "task" && str(r.data.claimed_by) && (
          <>
            {"، أنجزها "}
            <RecLink id={str(r.data.claimed_by)} />
          </>
        )}
      </p>
      <Words r={r} />
      {reason && (
        <p class="say" dir={dirOf(reason)}>
          {r.type === "question" ? "لماذا يهم: " : "السبب: "}
          <Live text={reason} project="" />
        </p>
      )}
      <Acts r={r} next={next} later={later} undone={undone} />
      {more ? (
        <div class="rest">
          {first.length > 0 && <Facts list={first} r={r} />}
          {r.source.length > 0 && <Sources list={r.source} />}
        </div>
      ) : (
        (first.length > 0 || r.source.length > 0) && (
          <div class="more">
            <Btn onClick={() => setMore(true)}>التفاصيل</Btn>
          </div>
        )
      )}
    </Screen>
  );
}

/** A question that stands in a table of a project. It is answered like any other. */
function Asked({ x, head, next, later, undone }: Step) {
  const id = x.project!,
    p = projectOf(id),
    d = files.value[id]?.d,
    ask = d && findAsk(d, x.code!);
  useEffect(() => {
    if (p && !d) void openProject(id);
  }, [id]);
  if (!p || !d || !ask) return p && !d ? <Screen title="يُقرأ المشروع">{head()}</Screen> : <Gone head={head()} next={next} />;
  return (
    <Screen kind="ask" title={<Live text={ask.text} d={d} project={id} skip={ask.id} />} name={ask.text}>
      {head(toProject(id, "questions", { id: ask.id }))}
      <p class="foot where-is">{`${ask.kind === "proposal" ? "مقترح" : "سؤال"} في ${p.name}`}</p>
      <Hands
        p={p}
        d={d}
        ask={ask}
        onDone={() => {
          say(ask.kind === "proposal" ? "سُجّل رأيك" : "سُجّل جوابك", "good", {
            label: "تراجع",
            undo: true,
            run: () => {
              setAnswer(id, ask.id, null);
              undone();
            },
          });
          next();
        }}
        onLater={() => {
          putOffAsk(id, ask.id);
          later();
        }}
      />
    </Screen>
  );
}
const Gone = ({ head, next }: { head: ComponentChildren; next(): void }) => (
  <Screen kind="ask" title="لم يعد هذا ينتظرك" say="تغيّر أو حُسم في مكان آخر.">
    {head}
    <div class="act">
      <Btn main onClick={next}>
        التالي
      </Btn>
    </div>
  </Screen>
);

/** Two rules that say different things about one matter: one of them holds from now on. */
function Clash({ x, head, next, later, undone }: Step) {
  const m = memory.value,
    ids = x.note?.ids ?? [],
    c = clashesOf(m, settings().today).find((y) => ids.includes(y.a.id) && ids.includes(y.b.id));
  if (!c) return <Gone head={head()} next={next} />;
  const done = (word: string, undo: () => void) => {
      say(word, "good", {
        label: "تراجع",
        run: () => {
          undo();
          undone();
        },
      });
      next();
    },
    wide = c.how === "exception",
    where = (r: Rec) =>
      r.project ? (m.records.get(r.project)?.title ?? "") : r.domains.length ? (m.records.get(r.domains[0]!)?.title ?? "") : "كل المشاريع",
    line = (r: Rec, act: () => void) => (
      <Row key={r.id} onClick={act} say={clip(inLine(m, r.text === r.title ? "" : r.text), 220)} value={where(r)}>
        {r.title}
      </Row>
    ),
    // somebody may have asked for this very exception already: then that one is approved, and no second is made
    asked = all(m, "exception").find((e) => e.status === "proposed" && str(e.data.rule) === c.a.id && e.project === c.b.project),
    except = () => {
      if (asked) return done("اعتُمد الاستثناء", decide(asked.id, "approved"));
      const { id } = make(
        "exception",
        {
          title: `استثناء: ${c.b.title}`.slice(0, 160),
          rule: c.a.id,
          reason: c.b.text,
          status: "approved",
          ...byOwner(undefined, isoDay(new Date()), undefined, "موقع الذاكرة"),
        },
        c.b.project ? { project: c.b.project } : c.b.domains[0] ? { domain: c.b.domains[0] } : {},
      );
      done("اعتُمد الاستثناء", () => takeBack(id));
    };
  return (
    <Screen kind="ask" title={wide ? "قاعدة تخالف قاعدة إلزامية أوسع منها" : "أي القاعدتين يُعمل بها؟"}>
      {head()}
      <p class="say">
        {wide
          ? "يُعمل الآن بالإلزامية الأوسع. اختر واحدة تبقى، أو اجعل الأخرى استثناء."
          : "يُعمل الآن بالأحدث. اختر التي تبقى، فتُوقف الأخرى ولا تُحذف."}
      </p>
      {why.value ? (
        <Locked />
      ) : (
        <>
          <Rows class="first">
            {line(c.a, () => done("أُوقفت الأخرى", decide(c.b.id, "paused")))}
            {line(c.b, () => done("أُوقفت الأخرى", decide(c.a.id, "paused")))}
          </Rows>
          <div class="act">
            {wide && <Btn onClick={except}>اعتمد الثانية استثناء</Btn>}
            <Btn onClick={later}>لاحقًا</Btn>
          </div>
        </>
      )}
    </Screen>
  );
}

/** The owner and somebody else changed the same words. Neither is written over the other before the owner has seen both. */
function Held({ x, head, next, later }: Step) {
  const c = held.value.find((y) => `held:${y.id}:${y.at}` === x.key),
    m = memory.value;
  if (!c) return <Gone head={head()} next={next} />;
  const s = m.schemas.get(c.type),
    r = m.records.get(c.id),
    title = r?.title ?? c.title,
    keys = Object.keys(c.clash ?? {}),
    word = (k: string, v: unknown): string => {
      const names = s?.properties?.[k]?.["x-names"];
      return (
        (Array.isArray(v)
          ? v.map((y) => (typeof y === "string" ? (m.records.get(y)?.title ?? y) : "")).join("، ")
          : (names?.[str(v)] ?? str(v))) || "فارغ"
      );
    },
    pick = (mine: boolean) => {
      settle(c, mine);
      say(mine ? "بقي ما كتبته أنت" : "بقي ما في GitHub", "good");
      next();
    },
    label = (k: string) => (k === bodyField(s) ? "النص" : (s?.properties?.[k]?.title ?? k));
  return (
    <Screen kind="ask" title="غيّرتما الشيء نفسه" name={title} say={title}>
      {head(r ? pageOf(r) : undefined)}
      {c.gone ? (
        <p class="say">لم يعد هذا السجل في مكانه في GitHub، فلم يُحفظ تعديلك.</p>
      ) : c.drop !== undefined ? (
        <p class="say">أردت أن تتراجع عن هذا السجل، وقد كتب فيه غيرك بعدك. بقي كما هو.</p>
      ) : (
        keys.map((k) => (
          <dl class="facts both" key={k}>
            <dt class="whole">{label(k)}</dt>
            <div>
              <dt>كتبت أنت</dt>
              <dd dir={dirOf(word(k, c.set?.[k]))}>{word(k, c.set?.[k])}</dd>
            </div>
            <div>
              <dt>في GitHub الآن</dt>
              <dd dir={dirOf(word(k, c.clash?.[k]))}>{word(k, c.clash?.[k])}</dd>
            </div>
          </dl>
        ))
      )}
      <div class="act">
        {!c.gone && c.drop === undefined && (
          <Btn main onClick={() => pick(true)}>
            أبقِ ما كتبته
          </Btn>
        )}
        <Btn onClick={() => pick(false)}>{c.gone || c.drop !== undefined ? "اتركه" : "أبقِ ما في GitHub"}</Btn>
        <Btn onClick={later}>لاحقًا</Btn>
      </div>
    </Screen>
  );
}

/** A key in a file is no longer a secret. The site names its kind and its place, never the key. */
function Secret({ x, head, next, later }: Step) {
  const r = x.id ? recordOf(x.id) : undefined,
    path = x.note?.path ?? r?.path ?? "",
    href = r ? pageOf(r) : pageOfPath(path);
  return (
    <Screen kind="ask" title="في الذاكرة ما يشبه مفتاحًا" say={`${x.note?.text ?? ""}.`}>
      {head()}
      <ol class="steps">
        <li>افتح الخدمة التي أصدرت المفتاح وألغِه. حذفه من الملف وحده لا يكفي، لأنه يبقى في سجل Git.</li>
        <li>احذفه من الملف، واكتب مكانه أين يُحفظ المفتاح الجديد.</li>
      </ol>
      <div class="act">
        {href && (
          <Btn main href={href}>
            افتح الملف
          </Btn>
        )}
        <Btn onClick={next}>فعلت ذلك</Btn>
        <Btn onClick={later}>لاحقًا</Btn>
      </div>
    </Screen>
  );
}

/** After the last one: what was decided, whether it is saved, and what waits elsewhere. */
function End({ group, n, left, project, onBack }: { group: Group; n: number; left: number; project?: string; onBack(): void }) {
  const g = GROUPS[group],
    other = project ? undefined : ORDER.find((x) => x !== group && waitsNow.value.get(x)?.length),
    bad = trouble.value;
  useEffect(() => {
    void saveNow();
  }, []);
  return (
    <Screen
      kind="end"
      title={
        n ? `${g.done} ${n === 1 && g.done.endsWith("ت") ? countObj(n, g.noun) : countOf(n, g.noun)}` : `أجّلت ${countObj(left, g.noun)}`
      }
      say={
        !n
          ? "تجدها هنا متى أردت."
          : saving.value
            ? honest("تُحفظ الآن في GitHub.")
            : bad
              ? bad.kind === "offline"
                ? "لا يوجد اتصال. تُحفظ في GitHub حين يعود."
                : `لم تُحفظ بعد. ${bad.message}.`
              : `${honest("حُفظت في GitHub")}.${group === "questions" ? " لا يبدأ Claude وحده. ينفذها حين تطلب منه، أو في أول محادثة عن المشروع." : ""}${left ? ` وأجّلت ${countObj(left, g.noun)}.` : ""}`
      }
    >
      <div class="act">
        {n > 0 && bad && bad.kind !== "offline" && !saving.value ? (
          <Btn main onClick={() => void saveNow(true)}>
            أعد المحاولة
          </Btn>
        ) : other ? (
          <Btn main href={toWaiting(other)}>{`انتقل إلى ${GROUPS[other].title}`}</Btn>
        ) : (
          <Btn main href={project ? toProject(project) : "#/"}>
            {project ? "ارجع إلى المشروع" : "ارجع إلى البداية"}
          </Btn>
        )}
        {n > 0 && group === "questions" && inOne.value && <Btn href="#/todo">اطلب من Claude تنفيذها</Btn>}
        <Offers group={group} project={project} />
        <Btn onClick={onBack}>السابق</Btn>
      </div>
    </Screen>
  );
}
/** After the questions of a project: what was proposed in it. */
const Offers = ({ group, project }: { group: Group; project: string | undefined }) => {
  const n = project && group === "questions" ? offersIn(project).length : 0;
  return n ? <Btn href={toProject(project!, "questions", { offers: "1" })}>{`راجع ${countObj(n, N.proposal)}`}</Btn> : null;
};
