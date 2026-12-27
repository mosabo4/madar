import { useMemo, useState } from "preact/hooks";
import type { ApiError } from "../github/types";
import { bare } from "../memory/codes";
import { aboutOf, openNotes, type Dossier } from "../memory/dossier";
import type { Project } from "../memory/load";
import { parse } from "../memory/md";
import { startMessage } from "../memory/message";
import { POINTER, STAGE, rulesWithout, type Note } from "../memory/notes";
import { write } from "../state/overlay";
import { back, route, toChange, toContext, toFile, toProject } from "../state/route";
import { busy, canWrite, connect, dropWaiting, emptyOutbox, withdraw } from "../state/save";
import { outbox } from "../state/store";
import { copy } from "../state/toast";
import { ago, dirOf, listed } from "../words";
import { inWords } from "../state/asks";
import { Btn, Empty, Fault, Row, Rows } from "../ui/bits";
import { Blocks } from "../ui/Prose";
import { Screen } from "../ui/Screen";
import { Join } from "./Questions";

/** What the reader told Claude, and what came back. */
export function Notes({ p, d, rest }: { p: Project; d: Dossier; rest: string }) {
  const r = route.value,
    id = r.page === "project" ? r.q.id : undefined;
  if (rest === "connect") return <Connect p={p} d={d} />;
  if (rest === "start") return <Start p={p} d={d} />;
  if (id) {
    const n = d.notes.find((x) => x.id === id);
    if (n) return <One p={p} d={d} n={n} />;
  }
  const kept = outbox.value.filter((w) => w.project === p.id),
    to = toProject(p.id, "write"),
    begin = p.rec ? toContext({ p: p.id }) : toProject(p.id, "notes", {}, "start");
  if (!d.notes.length && !kept.length)
    return (
      <Screen title="ملاحظاتك">
        <Empty
          title="لم تكتب ملاحظة بعد"
          act={
            <Btn main href={to}>
              اكتب لـ Claude
            </Btn>
          }
        >
          ما تكتبه يُحفظ في المشروع، ويقرؤه Claude في بداية جلسته القادمة، ثم يرد عليك هنا.
        </Empty>
      </Screen>
    );
  return (
    <Screen title={p.rec ? "ملاحظاتك السابقة" : "ملاحظاتك"}>
      <Rows class="first">
        {kept.map((w) => (
          <Row
            key={w.id}
            onClick={() => void emptyOutbox()}
            value="تنتظر الاتصال"
            say={<span class="kept">{`كُتبت ${ago(w.at)}`}</span>}
            label={`احفظ الآن: ${w.draft.title}`}
          >
            {w.draft.title}
          </Row>
        ))}
        {d.notes.map((n) => (
          <Row
            key={n.path}
            href={toProject(p.id, "notes", { id: n.id })}
            value={n.reply ? "رد Claude" : STAGE[n.stage]}
            say={ago(n.created)}
          >
            {n.title}
          </Row>
        ))}
      </Rows>
      <div class="act">
        <Btn main href={to}>
          {p.rec ? "اكتب لـ Claude" : "اكتب ملاحظة"}
        </Btn>
        {openNotes(d).length > 0 && <Btn href={begin}>ابدأ جلسة بها</Btn>}
        {kept.length > 0 && <Btn onClick={() => kept.forEach((w) => dropWaiting(w.id))}>احذف ما ينتظر الاتصال</Btn>}
      </div>
      {!d.connected && !d.desk.away && d.notes.length > 0 && <Join p={p} />}
    </Screen>
  );
}

function One({ p, d, n }: { p: Project; d: Dossier; n: Note }) {
  const ink = { d, project: p.id, path: n.path },
    text = useMemo(() => (n.text && n.text.trim() !== n.title.trim() ? parse(n.text).blocks : []), [n.text]),
    reply = useMemo(() => (n.reply ? parse(n.reply).blocks : []), [n.reply]),
    can = n.stage === "new" && canWrite(d),
    [err, setErr] = useState<ApiError | null>(null),
    where = (m: string): string => {
      const a = aboutOf(d, m);
      return a.place
        ? toFile(p.id, a.place.path, a.place.line)
        : a.question
          ? toProject(p.id, "questions", { id: m })
          : a.decision
            ? toProject(p.id, "decisions", { id: m })
            : a.commit
              ? toChange(p.id, a.commit.sha)
              : a.ref
                ? toProject(p.id, "refs", { id: m })
                : d.notes.some((x) => x.id === m)
                  ? toProject(p.id, "notes", { id: m })
                  : "";
    },
    about = n.kind === "answer" ? [] : n.about;
  return (
    <Screen kind="ask" title={n.title} say={`كتبتها ${ago(n.created)}. ${n.reply ? "" : `${STAGE[n.stage]}.`}`.trim()}>
      {(about.length > 0 || n.quote) && (
        <div class="about">
          {about.map((m) => (
            <p key={m}>
              عن{" "}
              {where(m) ? (
                <a class="link" href={where(m)}>
                  {d.notes.find((x) => x.id === m)?.title ?? aboutOf(d, m).label}
                </a>
              ) : (
                m
              )}
            </p>
          ))}
          {n.quote && <blockquote dir="auto">{n.quote}</blockquote>}
        </div>
      )}
      {text.length > 0 && <Blocks blocks={text} ink={ink} />}
      {n.answers.length > 0 && (
        <Rows class="first">
          {n.answers.map((a) => (
            <Row key={a.id} href={toProject(p.id, "questions", { id: a.id })} say={inWords(a)}>
              {d.questions.find((q) => q.id === a.id)?.text ?? d.decisions.find((c) => c.id === a.id)?.text ?? a.question ?? a.id}
            </Row>
          ))}
        </Rows>
      )}
      {n.reply && (
        <section class="answer">
          <h2>{`رد Claude${n.replied ? `، ${ago(n.replied)}` : ""}`}</h2>
          <Blocks blocks={reply} ink={ink} />
        </section>
      )}
      <Fault e={err} project={p.id} />
      <div class="act">
        {n.reply && (
          <Btn main onClick={() => write(p.id, { about: [n.id] })}>
            رد عليه
          </Btn>
        )}
        {can && n.kind !== "answer" && <Btn onClick={() => write(p.id, { edit: n })}>عدّلها</Btn>}
        {can && (
          <Btn
            bad
            busy={!!busy.value[p.id]}
            onClick={() =>
              void withdraw(p.id, n).then((e) => {
                if (e) setErr(e);
                else back();
              })
            }
          >
            اسحبها
          </Btn>
        )}
      </div>
    </Screen>
  );
}

/** The one change this site ever makes to a file it did not write itself. It is shown word for word first. */
function Connect({ p, d }: { p: Project; d: Dossier }) {
  const need = useMemo(() => rulesWithout((x) => d.docs.get(x)?.src), [d]),
    [err, setErr] = useState<ApiError | null>(null),
    can = canWrite(d);
  if (d.connected)
    return (
      <Screen kind="end" title="يعرف Claude مكان ملاحظاتك" say="يقرؤها في بداية كل جلسة في هذا المشروع، ثم يرد عليها هنا.">
        <div class="act">
          <Btn main href={toProject(p.id)}>
            ارجع إلى المشروع
          </Btn>
          {openNotes(d).length > 0 && <Btn href={toProject(p.id, "notes", {}, "start")}>ابدأ جلسة الآن</Btn>}
        </div>
      </Screen>
    );
  return (
    <Screen
      kind="end"
      title="عرّف Claude بملاحظاتك"
      say={
        need.length
          ? `تُضاف هذه الفقرة في آخر ${need.length > 1 ? "الملفين" : "الملف"} ${listed(need)}، فيقرأ Claude ما تكتبه قبل أن يبدأ. بقية النص لا تتغير.`
          : "لا يوجد ملف تعليمات في هذا المشروع. يُنشأ AGENTS.md وفيه هذه الفقرة، ويحيل إليه CLAUDE.md."
      }
    >
      <blockquote class="raw">
        {POINTER.trim()
          .split("\n")
          .map((x) => (
            <p key={x}>{bare(x)}</p>
          ))}
      </blockquote>
      <Fault e={err} project={p.id}>
        لم يتغير شيء في المشروع.{" "}
      </Fault>
      <div class="act">
        {can ? (
          <Btn main busy={!!busy.value[p.id]} onClick={() => void connect(p.id).then(setErr)}>
            أضف الفقرة
          </Btn>
        ) : (
          <Btn main onClick={() => void copy(POINTER, "نُسخت الفقرة")}>
            انسخ الفقرة
          </Btn>
        )}
        <Btn onClick={back}>ليس الآن</Btn>
      </div>
      {!can && <p class="foot">مفتاحك لا يكتب في هذا المشروع. انسخ الفقرة واطلب من Claude أن يضيفها.</p>}
    </Screen>
  );
}

/** The first message of a session, so that no assistant starts from zero. */
function Start({ p, d }: { p: Project; d: Dossier }) {
  const text = useMemo(() => startMessage(d, p.name), [d, p.name]),
    [done, setDone] = useState(false),
    [see, setSee] = useState(false),
    take = () => void copy(text, "نُسخت الرسالة").then((ok) => setDone(ok));
  return (
    <Screen
      kind="end"
      title="ابدأ جلسة جديدة"
      say={
        done
          ? "افتح Claude، وابدأ جلسة على هذا المشروع، ثم ألصق الرسالة."
          : "انسخ رسالة جاهزة يبدأ بها Claude: أين وصل العمل، وماذا يقرأ أولًا، وملاحظاتك التي لم تُنفذ."
      }
    >
      <div class="act">
        {done ? (
          <Btn main href="https://claude.ai/code" out>
            افتح Claude
          </Btn>
        ) : (
          <Btn main onClick={take}>
            انسخ الرسالة
          </Btn>
        )}
        {done && <Btn onClick={take}>انسخها مرة أخرى</Btn>}
        <Btn expanded={see} onClick={() => setSee(!see)}>
          {see ? "أخفِ الرسالة" : "اقرأ الرسالة"}
        </Btn>
      </div>
      {see && (
        <pre class="raw" dir={dirOf(text)}>
          {text}
        </pre>
      )}
    </Screen>
  );
}
