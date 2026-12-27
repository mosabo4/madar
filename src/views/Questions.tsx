import { useEffect, useRef, useState } from "preact/hooks";
import { inProject, str, type Rec } from "../core/memory";
import type { Dossier } from "../memory/dossier";
import type { Project } from "../memory/load";
import { noteMessage } from "../memory/message";
import { mix, uncovered, type Mixed } from "../memory/mixed";
import type { Question } from "../memory/records";
import { groupsOf, type Head } from "../memory/tell";
import { answers, outbox, waitingAll } from "../state/store";
import { findAsk, inWords, putOff, rowOf, saidOf, setAnswer, sorted } from "../state/asks";
import { saveNow, saving, trouble } from "../state/auto";
import { memory, settings } from "../state/central";
import { recordOf } from "../state/links";
import { route, setQuery, toProject } from "../state/route";
import { canWrite, cure } from "../state/save";
import { copy, say } from "../state/toast";
import { offersIn, waitsIn } from "../state/waits";
import { N, count, countOf, countObj, dirOf, offersWait, plain } from "../words";
import { Btn, Empty, Find, Found, Row, Rows, useKept } from "../ui/bits";
import { Details, Hands } from "../ui/Hands";
import { Live } from "../ui/Live";
import { Part } from "../ui/Part";
import { RecRow } from "../ui/Rec";
import { Screen } from "../ui/Screen";
import { Walk as Through } from "./Waiting";

/** The questions of a project, one at a time: that is how they are answered. All of them stand in a plain list behind it. */
export function Questions({ p, d }: { p: Project; d: Dossier }) {
  const r = route.value,
    q = r.page === "project" ? r.q : {};
  if (q.id) return <One key={q.id} p={p} d={d} id={q.id} />;
  const own = p.rec ? recordOf(p.rec) : undefined;
  if (q.all) return own ? <Every p={p} d={d} r={own} /> : <All p={p} d={d} />;
  if (own)
    return q.offers ? (
      <Through key="offers" group="approve" list={() => offersIn(p.id)} project={p.id} />
    ) : (
      <Through
        key="questions"
        group="questions"
        list={() => waitsIn(p.id, "questions")}
        project={p.id}
        every={toProject(p.id, "questions", { all: "1" })}
      />
    );
  return <Walk key={q.offers ?? ""} p={p} d={d} offers={!!q.offers} />;
}

const HEADS: Head[] = [
  ["open", "تنتظرك"],
  ["answered", "أجبت عنها، ولم تُنفّذ بعد"],
  ["done", "نُفّذت"],
  ["unclear", "حالتها غير واضحة"],
  ["shut", "مغلقة"],
  ["dropped", "لم تعد مطلوبة", true],
];
/** Every question of a project of the central memory: the records, and the lines of its older tables. */
function Every({ p, d, r }: { p: Project; d: Dossier; r: Rec }) {
  const m = memory.value,
    at = route.value,
    [q, set] = useState(at.page === "project" ? (at.q.q ?? "") : ""),
    want = plain(q.trim()),
    recs = inProject(m, r.id).filter((x) => x.type === "question"),
    of = sorted(p.id, d),
    all = mix<Question>(
      HEADS,
      groupsOf(m, "question", recs, settings()),
      new Map([
        ["open", uncovered(of.wait, recs)],
        ["answered", uncovered(of.said, recs)],
        ["unclear", uncovered(of.unclear, recs)],
        ["shut", uncovered(of.shut, recs)],
      ]),
    ),
    size = all.reduce((n, g) => n + g.list.length, 0),
    wordsOf = (x: Mixed<Question>) =>
      x.rec
        ? `${x.rec.title} ${x.rec.text} ${str(x.rec.data.answer)} ${str(x.rec.data.code)}`
        : `${x.row.id} ${x.row.text} ${x.row.interim ?? ""} ${x.row.answer ?? ""}`,
    piles = all.flatMap((g) => {
      const list = want ? g.list.filter((x) => plain(wordsOf(x)).includes(want)) : g.list;
      return list.length ? [{ ...g, list }] : [];
    });
  return (
    <Screen title="كل الأسئلة">
      {size > 8 && (
        <Find
          value={q}
          onInput={(v) => {
            set(v);
            setQuery({ q: v });
          }}
          label="ابحث في الأسئلة"
        />
      )}
      {piles.map((g) => (
        <Part key={g.key} name={g.key} title={g.title} list={g.list} fold={g.fold} open={!!want}>
          {(x) => (x.rec ? <RecRow key={x.rec.id} r={x.rec} q={q} /> : <Line key={x.row.id} p={p} d={d} x={x.row} q={q} />)}
        </Part>
      ))}
      {!piles.length && <Empty title={want ? "لا يوجد سؤال بهذه الكلمات" : "لا يوجد سؤال في هذا المشروع"} />}
    </Screen>
  );
}
/** A question that stands in a table. */
function Line({ p, d, x, q }: { p: Project; d: Dossier; x: Question; q: string }) {
  const want = plain(q.trim()),
    said = x.state === "open" ? saidOf(p.id, d, x.id) : undefined,
    has = (s: string | undefined) => !!s && plain(s).includes(want);
  return (
    <Row
      href={toProject(p.id, "questions", { id: x.id })}
      star={`${p.id}:${x.place.path}`}
      say={
        said ? (
          `جوابك: ${inWords(said)}`
        ) : want && !has(x.text) && has(x.answer ?? x.interim) ? (
          <Found text={(x.answer ?? x.interim)!} q={q} size={120} />
        ) : undefined
      }
    >
      <Found text={x.text} q={q} size={160} />
    </Row>
  );
}

function Walk({ p, d, offers }: { p: Project; d: Dossier; offers: boolean }) {
  // the row stays as it was when the reader began, so that nothing jumps while they answer
  const [row] = useKept(offers ? "offers" : "row", () => rowOf(p.id, offers)),
    [at, setAt] = useKept(offers ? "at-offers" : "at", 0),
    first = useRef(true),
    id = row[at],
    ask = id ? findAsk(d, id) : undefined,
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
  if (!row.length) return <Nothing p={p} d={d} offers={offers} />;
  if (at >= row.length || !ask) return <End p={p} d={d} row={row} offers={offers} onBack={() => turn(row.length - 1)} />;
  const next = () => turn(at + 1);
  return (
    <Screen kind="ask" title={<Live text={ask.text} d={d} project={p.id} skip={ask.id} />} name={ask.text} key={ask.id}>
      <p class="count">
        <span>{`${offers ? "المقترح" : "السؤال"} ${at + 1} من ${row.length}`}</span>
        {at > 0 && <Btn onClick={() => turn(at - 1)}>السابق</Btn>}
        {!offers && <Btn href={toProject(p.id, "questions", { all: "1" })}>كل الأسئلة</Btn>}
      </p>
      <Hands
        p={p}
        d={d}
        ask={ask}
        onDone={() => {
          say(offers ? "سُجّل رأيك" : "سُجّل جوابك", "good", {
            label: "تراجع",
            undo: true,
            run: () => {
              setAnswer(p.id, ask.id, null);
              turn(at);
            },
          });
          next();
        }}
        onLater={() => {
          putOff(p.id, ask.id);
          next();
        }}
      />
    </Screen>
  );
}

/** After the last question: what was answered, whether it is saved, and the way on. */
function End({ p, d, row, offers, onBack }: { p: Project; d: Dossier; row: string[]; offers: boolean; onBack(): void }) {
  const said = row.filter((id) => saidOf(p.id, d, id)).length,
    left = row.length - said,
    x = waitingAll.value.find((w) => w.id === p.id),
    more = offers ? 0 : (x?.offers.length ?? 0),
    can = canWrite(d),
    here = Object.entries(answers.value[p.id] ?? {}),
    kept = outbox.value.some((w) => w.project === p.id && w.draft.answers.length),
    stuck = here.length && !saving.value && !kept ? trouble.value : null,
    help = stuck && cure(stuck, p.id),
    take = () =>
      void copy(
        noteMessage(
          {
            kind: "answer",
            text: "",
            about: [],
            refs: [],
            answers: here.map(([id, a]) => ({ id, text: a.text, ...(a.accept ? { accept: true } : {}) })),
          },
          p.name,
          d.repo.full,
          d.branch,
        ),
        "نُسخت الأجوبة",
      );
  useEffect(() => {
    void saveNow();
  }, []);
  const noun = offers ? N.proposal : N.question;
  return (
    <Screen
      kind="end"
      title={said ? `أجبت عن ${countOf(said, noun)}` : offers ? "هذا آخر مقترح" : "هذا آخر سؤال"}
      say={
        !said
          ? `أجّلت ${countObj(left, noun)}، وتجدها هنا متى أردت.`
          : !can
            ? "مفتاحك يقرأ هذا المشروع ولا يكتب فيه. انسخ أجوبتك وألصقها لـ Claude."
            : saving.value
              ? "تُحفظ الآن في المشروع."
              : kept
                ? "لا يوجد اتصال. تُحفظ في المشروع حين يعود."
                : stuck
                  ? `لم تُحفظ بعد. ${stuck.message}.`
                  : `${said === 1 ? "حُفظ جوابك في المشروع، ويجده" : "حُفظت أجوبتك في المشروع، ويجدها"} Claude في بداية جلسته القادمة.${left ? ` وبقي ${count(left, noun)}.` : ""}`
      }
    >
      <div class="act">
        {!can && here.length > 0 ? (
          <Btn main onClick={take}>
            انسخ الأجوبة
          </Btn>
        ) : help ? (
          <>
            <Btn main href={help.href}>
              {help.label}
            </Btn>
            <Btn onClick={take}>انسخ الأجوبة</Btn>
          </>
        ) : stuck ? (
          <Btn main onClick={() => void saveNow(true)}>
            أعد المحاولة
          </Btn>
        ) : (
          <Btn main href={toProject(p.id)}>
            ارجع إلى المشروع
          </Btn>
        )}
        {more > 0 && <Btn href={toProject(p.id, "questions", { offers: "1" })}>{`راجع ${countObj(more, N.proposal)}`}</Btn>}
        <Btn onClick={onBack}>السابق</Btn>
      </div>
      {can && said > 0 && !d.connected && !d.desk.away && <Join p={p} />}
    </Screen>
  );
}
/** Until the rules of a project speak of the reader's words, no assistant looks for them. */
export const Join = ({ p }: { p: Project }) => (
  <p class="join">
    لا يعرف Claude في هذا المشروع مكان ما تكتبه بعد. <Btn href={toProject(p.id, "notes", {}, "connect")}>عرّفه مرة واحدة</Btn>
  </p>
);

function Nothing({ p, d, offers }: { p: Project; d: Dossier; offers: boolean }) {
  const n = offers ? 0 : (waitingAll.value.find((w) => w.id === p.id)?.offers.length ?? 0);
  return (
    <Screen
      title={offers ? "لا مقترح ينتظرك" : "لا سؤال ينتظرك"}
      say={
        n
          ? `${offersWait(n)}.`
          : offers
            ? "حين يقترح مساعد شيئًا تجده هنا."
            : "حين يكتب مساعد سؤالًا في هذا المشروع تجده هنا، وتجيب عنه من مكانك."
      }
    >
      <div class="act">
        {n > 0 ? (
          <Btn main href={toProject(p.id, "questions", { offers: "1" })}>
            راجع المقترحات
          </Btn>
        ) : (
          <Btn main href={toProject(p.id)}>
            ارجع إلى المشروع
          </Btn>
        )}
        {d.questions.length > 0 && <Btn href={toProject(p.id, "questions", { all: "1" })}>كل الأسئلة</Btn>}
      </div>
    </Screen>
  );
}

/** One question or one proposal, wherever it was opened from. */
export function One({ p, d, id }: { p: Project; d: Dossier; id: string }) {
  const q = d.questions.find((x) => x.id === id),
    ask = findAsk(d, id);
  if (!ask)
    return (
      <Screen title="هذا السؤال ليس في المشروع" say="ربما تغيّر رقمه أو أُزيل من ملفه.">
        <div class="act">
          <Btn main href={toProject(p.id, "questions", { all: "1" })}>
            كل الأسئلة
          </Btn>
        </div>
      </Screen>
    );
  const title = <Live text={ask.text} d={d} project={p.id} skip={ask.id} />;
  if (!q || q.state === "open")
    return (
      <Screen kind="ask" title={title} name={ask.text}>
        <Hands p={p} d={d} ask={ask} onDone={() => say("سُجّل جوابك", "good")} />
      </Screen>
    );
  return (
    <Screen kind="ask" title={title} name={ask.text}>
      {q.answer ? (
        <p class="yours" dir={dirOf(q.answer)}>
          <span>الجواب: </span>
          <Live text={q.answer} d={d} project={p.id} skip={q.id} />
        </p>
      ) : (
        <p class="say">{q.state === "unclear" ? "ما كُتب عنه لا يقول إن كان مفتوحًا أو مغلقًا." : "أُغلق هذا السؤال، ولم يُكتب جوابه."}</p>
      )}
      <Details p={p} d={d} ask={ask} open />
    </Screen>
  );
}
function All({ p, d }: { p: Project; d: Dossier }) {
  const r = route.value,
    [q, set] = useState(r.page === "project" ? (r.q.q ?? "") : ""),
    want = plain(q.trim()),
    of = sorted(p.id, d),
    fits = (x: Question) => !want || plain(`${x.id} ${x.text} ${x.interim ?? ""} ${x.answer ?? ""}`).includes(want),
    groups = (
      [
        ["تنتظرك", of.wait],
        ["أجبت عنها", of.said],
        ["حالتها غير واضحة", of.unclear],
        ["مغلقة", of.shut],
      ] as [string, Question[]][]
    )
      .map(([t, l]) => [t, l.filter(fits)] as const)
      .filter(([, l]) => l.length);
  return (
    <Screen title="كل الأسئلة">
      {d.questions.length > 8 && (
        <Find
          value={q}
          onInput={(v) => {
            set(v);
            setQuery({ q: v });
          }}
          label="ابحث في الأسئلة"
        />
      )}
      {groups.map(([t, l]) => (
        <section class="group" key={t}>
          <h2>{t}</h2>
          <Rows>
            {l.map((x) => (
              <Line key={x.id} p={p} d={d} x={x} q={q} />
            ))}
          </Rows>
        </section>
      ))}
      {!groups.length && <Empty title={want ? "لا يوجد سؤال بهذه الكلمات" : "لا يوجد سؤال في هذا المشروع"} />}
    </Screen>
  );
}
