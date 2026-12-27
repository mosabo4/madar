import { useMemo, useState } from "preact/hooks";
import type { Commit } from "../github/types";
import { inProject, str, strings, type Rec } from "../core/memory";
import { bare } from "../memory/codes";
import { headOf, type Dossier } from "../memory/dossier";
import type { Project } from "../memory/load";
import { isNext, type Session } from "../memory/sessions";
import { whoIs } from "../memory/tell";
import { memory } from "../state/central";
import { toChange, toFile, toList, toRecord } from "../state/route";
import { newsSince, source } from "../state/store";
import { say } from "../state/toast";
import { N, ago, clean, clip, count, dirOf, isoDay, time, toDate } from "../words";
import { Btn, Empty, Row, Rows, useKept } from "../ui/bits";
import { Live } from "../ui/Live";
import { Screen } from "../ui/Screen";

/** What happened: the words the last session left behind, then every change by day. */
export function News({ p, d, before }: { p: Project; d: Dossier; before: string | undefined }) {
  const [more, setMore] = useKept<Commit[]>("more", []),
    [most, setMost] = useKept("most", 20),
    [wait, setWait] = useState(false),
    all = useMemo(() => [...d.commits, ...more].filter((c) => c.parents < 2), [d.commits, more]),
    end = more.length ? more.length % 100 > 0 : d.commits.length < 100,
    fresh = newsSince(d, before).filter((c) => c.parents < 2).length,
    last = d.sessions[0],
    told = newestSession(p, last);
  const days: { key: string; list: Commit[] }[] = [];
  for (const c of all.slice(0, most)) {
    const k = isoDay(toDate(c.date)),
      l = days.at(-1);
    if (l?.key === k) l.list.push(c);
    else days.push({ key: k, list: [c] });
  }
  const older = async () => {
    if (all.length > most || !source.value) {
      setMost(most + 40);
      return;
    }
    setWait(true);
    try {
      const n = Math.floor((d.commits.length + more.length) / 100) + 1,
        l = await source.value.commits(d.repo.full, { ref: headOf(d), page: n, ...(d.root ? { path: d.root } : {}) });
      setMore([...more, ...l]);
      setMost(most + 40);
    } catch (e) {
      say(e instanceof Error ? e.message : "لم تُقرأ التعديلات", "bad");
    } finally {
      setWait(false);
    }
  };
  let line = false;
  return (
    <Screen
      title="ما الجديد"
      say={
        !all.length
          ? undefined
          : fresh
            ? `${count(fresh, N.edit)} منذ زيارتك الأخيرة.`
            : before
              ? "لم يتغير شيء منذ زيارتك الأخيرة."
              : `آخر تعديل ${ago(all[0]!.date)}.`
      }
    >
      {told ? <LastRecord r={told} p={p} /> : last && <Last s={last} p={p} d={d} />}
      {days.map((x) => (
        <section class="group" key={x.key}>
          <h2>{ago(x.key)}</h2>
          <Rows>
            {x.list.map((c) => {
              const cut = !line && !!before && c !== all[0] && toDate(c.date) <= toDate(before);
              if (cut) line = true;
              return (
                <>
                  {cut && (
                    <li key="cut" class="seen">
                      رأيت ما بعد هذا في زيارتك الأخيرة
                    </li>
                  )}
                  <Row key={c.sha} href={toChange(p.id, c.sha)} value={time(c.date)}>
                    {clean(c.title)}
                  </Row>
                </>
              );
            })}
          </Rows>
        </section>
      ))}
      {(all.length > most || !end) && all.length > 0 && (
        <div class="act">
          <Btn busy={wait} onClick={() => void older()}>
            أظهر الأقدم
          </Btn>
        </div>
      )}
      {!all.length && <Empty title="لا توجد تعديلات بعد" />}
    </Screen>
  );
}
const dayOfSession = (r: Rec) => (str(r.data.ended) || str(r.data.started) || r.created).slice(0, 10);
/** The newest session that is written as a record, when no document tells of a later one. */
function newestSession(p: Project, doc: Session | undefined): Rec | undefined {
  const [r] = p.rec
    ? inProject(memory.value, p.rec)
        .filter((x) => x.type === "session" && (strings(x.data.did).length || strings(x.data.next).length))
        .sort((a, b) => dayOfSession(b).localeCompare(dayOfSession(a)))
    : [];
  return r && (!doc?.until || dayOfSession(r) >= isoDay(toDate(doc.until))) ? r : undefined;
}
function LastRecord({ r, p }: { r: Rec; p: Project }) {
  const m = memory.value,
    did = strings(r.data.did).slice(0, 4),
    [next] = strings(r.data.next);
  return (
    <section class="last">
      <h2 dir={dirOf(r.title)}>{r.title}</h2>
      <p class="quiet">{[whoIs(m, str(r.data.agent)), ago(dayOfSession(r))].filter(Boolean).join("، ")}</p>
      {did.length > 0 && (
        <ul>
          {did.map((x) => (
            <li key={x} dir={dirOf(x)}>
              <Live text={clip(x, 260)} project={p.id} />
            </li>
          ))}
        </ul>
      )}
      {next && (
        <p dir={dirOf(next)}>
          <b>الخطوة التالية: </b>
          <Live text={clip(next, 260)} project={p.id} />
        </p>
      )}
      <div class="act">
        <Btn href={toRecord(r.id)}>اقرأ الجلسة كاملة</Btn>
        <Btn href={toList("session", { p: p.id })}>كل الجلسات</Btn>
      </div>
    </section>
  );
}
/** The hand-over in short: what was done, what comes next, and the way to all of it. */
function Last({ s, p, d }: { s: Session; p: Project; d: Dossier }) {
  const did = s.points.filter((x) => !isNext(x.label)).slice(0, 4),
    ink = (t: string) => <Live text={clip(bare(t), 260)} d={d} project={p.id} />;
  return (
    <section class="last">
      <h2 dir={dirOf(s.name)}>{s.name}</h2>
      <p class="quiet">{[s.who, s.until && ago(s.until)].filter(Boolean).join("، ")}</p>
      {did.length > 0 && (
        <ul>
          {did.map((x, i) => (
            <li key={i} dir={dirOf(x.text)}>
              {x.label && <b>{`${bare(x.label)}: `}</b>}
              {ink(x.text)}
            </li>
          ))}
        </ul>
      )}
      {s.next[0] && (
        <p dir={dirOf(s.next[0].text)}>
          <b>الخطوة التالية: </b>
          {ink(s.next[0].text)}
        </p>
      )}
      <Btn href={toFile(p.id, s.place.path, s.place.line)}>اقرأ التسليم كاملًا</Btn>
    </section>
  );
}
