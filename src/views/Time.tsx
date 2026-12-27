import { useEffect, useMemo, useState } from "preact/hooks";
import { schemaOf, type Rec } from "../core/memory";
import { titleOf } from "../core/schema";
import type { Change, Commit, Entry } from "../github/types";
import { inLine } from "../memory/tell";
import { acts, central, commitOf, leavePast, memory, moreActs, now, past, seeDay } from "../state/central";
import { pageOf, pageOfPath, recordOf } from "../state/links";
import { doerOf } from "../state/network";
import { go, setQuery, toRecord, toTime, type Query } from "../state/route";
import { sample, source } from "../state/store";
import { say } from "../state/toast";
import { N, ago, clean, count, day, dirOf, fullDay, isoDay, listed, num, time, toDate } from "../words";
import { Btn, Empty, Row, Rows, useKept } from "../ui/bits";
import { FileChange } from "../ui/Diff";
import { Live } from "../ui/Live";
import { Screen } from "../ui/Screen";

/** The memory over time. All of it is the history of Git, so nothing is counted twice and nothing can fall out of step. */
export function Time({ part, q }: { part: string; q: Query }) {
  if (part === "day") return <Day />;
  if (part === "compare") return <Compare q={q} />;
  if (part) return <One key={part} sha={part} only={q.f ?? ""} />;
  return <Log key={`${q.who ?? ""}${q.f ?? ""}`} q={q} />;
}

function Log({ q }: { q: Query }) {
  const m = memory.value,
    a = acts.value,
    [mine, setMine] = useState<Commit[] | null>(null),
    [lost, setLost] = useState(""),
    [most, setMost] = useKept("most", 30),
    [wait, setWait] = useState(false),
    who = q.who ? (q.who === "owner" ? "ما فعلته أنت" : `ما فعله ${recordOf(q.who)?.title ?? q.who}`) : "";
  useEffect(() => {
    let on = true;
    const c = central.peek();
    if (!q.f || !c) return;
    source.value?.commits(c.full, { ref: c.head, path: q.f, size: 100 }).then(
      (l) => on && setMine(l),
      (e: unknown) => on && setLost(e instanceof Error ? e.message : "تعذرت القراءة"),
    );
    return () => {
      on = false;
    };
  }, [q.f]);
  const list = (q.f ? (mine ?? []) : a.list).filter((c) => c.parents < 2 && (!q.who || doerOf(c).id === q.who)),
    days: { key: string; list: Commit[] }[] = [];
  for (const c of list.slice(0, most)) {
    const k = isoDay(toDate(c.date)),
      l = days.at(-1);
    if (l?.key === k) l.list.push(c);
    else days.push({ key: k, list: [c] });
  }
  const more = list.length > most || (!q.f && a.more),
    older = async () => {
      setWait(true);
      try {
        if (list.length <= most && !q.f) await moreActs();
        setMost(most + 40);
      } catch (e) {
        say(e instanceof Error ? e.message : "لم تُقرأ التعديلات", "bad");
      } finally {
        setWait(false);
      }
    };
  return (
    <Screen title={q.f ? "تاريخ الملف" : who || "ما الجديد"} say={q.f ? <span class="ltr">{q.f}</span> : undefined}>
      {!q.f && !past.value && (
        <div class="act">
          {q.who ? (
            <Btn href={toTime()}>كل التعديلات</Btn>
          ) : (
            <>
              <Btn href={toTime("day")}>ارجع إلى يوم سابق</Btn>
              <Btn href={toTime("compare")}>قارن بين يومين</Btn>
            </>
          )}
        </div>
      )}
      {days.map((x) => (
        <section class="group" key={x.key}>
          <h2>{ago(x.key)}</h2>
          <Rows>
            {x.list.map((c) => {
              const by = doerOf(c);
              return (
                <Row key={c.sha} href={toTime(c.sha, q.f ? { f: q.f } : {})} value={time(c.date)} say={q.who ? undefined : by.name}>
                  {inLine(m, clean(c.title))}
                </Row>
              );
            })}
          </Rows>
        </section>
      ))}
      {more && days.length > 0 && (
        <div class="act">
          <Btn busy={wait} onClick={() => void older()}>
            أظهر الأقدم
          </Btn>
        </div>
      )}
      {lost ? (
        <Empty title={`${lost}.`} />
      ) : !days.length ? (
        q.f && !mine ? (
          <p class="soft first" role="status">
            يُقرأ من GitHub
          </p>
        ) : (
          <Empty title={q.who ? "لا تعديل موقّع باسمه" : "لا توجد تعديلات بعد"} />
        )
      ) : null}
    </Screen>
  );
}

/** One change: who made it, and what it did to every record. */
function One({ sha, only }: { sha: string; only: string }) {
  const c = central.value!,
    m = memory.value,
    known = acts.value.list.find((x) => x.sha.startsWith(sha)),
    [got, setGot] = useState<{ commit: Commit; files: Change[] } | null>(null),
    [lost, setLost] = useState(""),
    [every, setEvery] = useState(!only),
    [most, setMost] = useState(12),
    x = got?.commit ?? known;
  useEffect(() => {
    let on = true;
    source.value?.change(c.full, sha).then(
      (y) => on && setGot(y),
      (e: unknown) => on && setLost(e instanceof Error ? e.message : "تعذرت القراءة"),
    );
    return () => {
      on = false;
    };
  }, [sha]);
  const all = useMemo(
      () =>
        [...(got?.files ?? [])].sort(
          (a, b) => Number(m.byPath.has(b.path)) - Number(m.byPath.has(a.path)) || b.plus + b.minus - a.plus - a.minus,
        ),
      [got],
    ),
    files = every ? all : all.filter((f) => f.path === only),
    title = inLine(m, clean(x?.title ?? "تعديل")),
    body = x?.body.replace(/^(Co-Authored-By|Claude-Session|Agent|Session|Via|Owner-OK):.*$/gim, "").trim(),
    by = x && doerOf(x),
    name = (id: string) => m.records.get(id)?.title ?? id;
  return (
    <Screen kind="ask change" title={title} name={title} say={x && by && `${fullDay(x.date)}، ${time(x.date)}، ${by.name}`}>
      {body && (
        <p class="body" dir={dirOf(body)}>
          <Live text={body} project="" />
        </p>
      )}
      {lost ? (
        <Empty title={`${lost}.`} />
      ) : !got ? (
        <p class="soft body" role="status">
          يُقرأ التعديل
        </p>
      ) : (
        <section class="group">
          <h2>{`تغيّر ${count(all.length, N.file)}`}</h2>
          {files.slice(0, most).map((f, i) => {
            const rec = m.byPath.get(f.path);
            return (
              <FileChange
                key={f.path}
                f={f}
                title={rec?.title ?? f.path}
                schema={rec && schemaOf(m, rec)}
                name={name}
                href={(line) => pageOfPath(f.path, line)}
                open={!i}
              />
            );
          })}
          {!every && all.length > files.length && (
            <div class="act">
              <Btn onClick={() => setEvery(true)}>{`بقية ما تغيّر معه، ${all.length - files.length}`}</Btn>
            </div>
          )}
          {files.length > most && (
            <div class="act">
              <Btn onClick={() => setMost(most + 40)}>{`أظهر البقية، ${files.length - most}`}</Btn>
            </div>
          )}
        </section>
      )}
      {!sample.value && x && (
        <div class="act">
          <Btn href={x.url} out>
            افتحه في GitHub
          </Btn>
        </div>
      )}
    </Screen>
  );
}

const back = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return isoDay(d);
};
/** Goes back to a day: every page then shows the memory of that day, and nothing can be changed. */
function Day() {
  const [pick, setPick] = useKept("day", back(1)),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState(""),
    see = async (d: string) => {
      setBusy(true);
      setErr("");
      try {
        if (await seeDay(d)) go("#/");
        else setErr(`لم تكن هناك ذاكرة في ${day(d)}. اختر يومًا بعده.`);
      } catch (e) {
        setErr(e instanceof Error ? `${e.message}.` : "تعذرت القراءة.");
      }
      setBusy(false);
    };
  if (past.value)
    return (
      <Screen title={`أنت في ${day(past.value.past!)}`} say="تقرأ الذاكرة كما كانت في آخر ذلك اليوم.">
        <div class="act">
          <Btn
            main
            onClick={() => {
              leavePast();
              go("#/");
            }}
          >
            ارجع إلى اليوم
          </Btn>
        </div>
      </Screen>
    );
  return (
    <Screen title="إلى أي يوم ترجع؟" say="تتصفح الذاكرة كما كانت في آخر ذلك اليوم. لا يتغير فيها شيء.">
      <form
        class="fields"
        onSubmit={(e) => {
          e.preventDefault();
          if (pick) void see(pick);
        }}
      >
        <input
          class="field"
          type="date"
          aria-label="اليوم"
          max={isoDay(new Date())}
          value={pick}
          onInput={(e) => {
            setPick(e.currentTarget.value);
            setErr("");
          }}
        />
        {err && (
          <p class="err" role="alert">
            {err}
          </p>
        )}
        <div class="act">
          <Btn main type="submit" busy={busy} disabled={!pick}>
            اعرض الذاكرة
          </Btn>
          {(
            [
              ["قبل أسبوع", 7],
              ["قبل شهر", 30],
            ] as const
          ).map(([name, n]) => (
            <Btn key={n} disabled={busy} onClick={() => void see(back(n))}>
              {name}
            </Btn>
          ))}
        </div>
      </form>
    </Screen>
  );
}

type Diff = { path: string; rec?: Rec | undefined };
interface Both {
  from: Commit | undefined;
  to: Commit | undefined;
  added: Diff[];
  changed: Diff[];
  shelved: Diff[];
  removed: Diff[];
  who: [string, number][];
}
const SHELVED = new Set(["archived", "old", "rejected", "replaced", "dropped", "ended", "previous"]);
/** What two days have apart: two lists of files are enough to tell it. */
async function between(from: string, to: string): Promise<Both | null> {
  const s = source.value,
    c = now.value;
  if (!s || !c) return null;
  const [a, b] = await Promise.all([commitOf(s, c, from), commitOf(s, c, to)]),
    tree = async (x: Commit | undefined) =>
      new Map<string, Entry>((x ? (await s.tree(c.full, x.sha)).entries : []).map((e) => [e.path, e])),
    [was, is] = await Promise.all([tree(a), tree(b)]),
    m = c.m,
    one = (path: string): Diff => ({ path, rec: m.byPath.get(path) }),
    out: Both = { from: a, to: b, added: [], changed: [], shelved: [], removed: [], who: [] };
  for (const [path, e] of is) {
    const old = was.get(path);
    if (!old) out.added.push(one(path));
    else if (old.sha !== e.sha) {
      const x = one(path);
      (x.rec && SHELVED.has(x.rec.status) ? out.shelved : out.changed).push(x);
    }
  }
  for (const path of was.keys()) if (!is.has(path)) out.removed.push({ path });
  const start = a ? toDate(a.date).getTime() : 0,
    end = b ? toDate(b.date).getTime() : 0,
    by = new Map<string, number>();
  for (const x of acts.value.list) {
    const t = toDate(x.date).getTime();
    if (t > start && t <= end) by.set(doerOf(x).name, (by.get(doerOf(x).name) ?? 0) + 1);
  }
  out.who = [...by].sort((x, y) => y[1] - x[1]);
  return out;
}
function Compare({ q }: { q: Query }) {
  const [from, setFrom] = useState(q.from || back(7)),
    [to, setTo] = useState(q.to || isoDay(new Date())),
    [got, setGot] = useKept<Both | null>("got", null),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    look = async () => {
      setBusy(true);
      setErr("");
      setQuery({ from, to });
      try {
        setGot(await between(from, to));
      } catch (e) {
        setErr(e instanceof Error ? `${e.message}.` : "تعذرت القراءة.");
      }
      setBusy(false);
    };
  const field = (name: string, v: string, set: (v: string) => void) => (
    <label class="label">
      {name}
      <input
        class="field"
        type="date"
        value={v}
        max={isoDay(new Date())}
        onInput={(e) => {
          set(e.currentTarget.value);
          setGot(null);
        }}
      />
    </label>
  );
  return (
    <Screen title="قارن بين يومين" say={got ? undefined : "ترى ما أُضيف وما تغيّر وما أُرشف، ومن فعل ذلك."}>
      <form
        class="fields"
        onSubmit={(e) => {
          e.preventDefault();
          void look();
        }}
      >
        <div class="two">
          {field("من آخر يوم", from, setFrom)}
          {field("إلى آخر يوم", to, setTo)}
        </div>
        {err && (
          <p class="err" role="alert">
            {err}
          </p>
        )}
        {!got && (
          <div class="act">
            <Btn main type="submit" busy={busy} disabled={!from || !to || from >= to}>
              قارن
            </Btn>
          </div>
        )}
      </form>
      {got && <Apart x={got} />}
    </Screen>
  );
}
const HEADS: [keyof Pick<Both, "added" | "changed" | "shelved" | "removed">, string][] = [
  ["added", "أُضيف"],
  ["changed", "تغيّر"],
  ["shelved", "أُرشف أو استُبدل"],
  ["removed", "أُزيل من مكانه"],
];
function Apart({ x }: { x: Both }) {
  const m = memory.value,
    [open, setOpen] = useKept<Record<string, number>>("open", {}),
    none = HEADS.every(([k]) => !x[k].length);
  if (none) return <Empty title="لم يتغير شيء بين اليومين" />;
  return (
    <>
      {x.who.length > 0 && <p class="say">{`${listed(x.who.map(([name, n]) => `${name} ${count(n, N.edit)}`))}.`}</p>}
      {HEADS.filter(([k]) => x[k].length).map(([k, title]) => {
        const recs = x[k].filter((y) => y.rec),
          rest = x[k].length - recs.length,
          most = open[k] ?? 6,
          list = [...recs, ...x[k].filter((y) => !y.rec)];
        return (
          <section class="group" key={k}>
            <h2>{`${title}، ${num(x[k].length)}`}</h2>
            <Rows>
              {list.slice(0, most).map((y) => {
                const href = y.rec
                  ? k === "added"
                    ? pageOf(y.rec)
                    : toRecord(y.rec.id, "history")
                  : k === "removed"
                    ? toTime("", { f: y.path })
                    : pageOfPath(y.path);
                return (
                  <Row key={y.path} {...(href ? { href } : {})} value={y.rec ? titleOf(schemaOf(m, y.rec)) : ""}>
                    {y.rec?.title ?? y.path}
                  </Row>
                );
              })}
            </Rows>
            {list.length > most && (
              <div class="act">
                <Btn onClick={() => setOpen({ ...open, [k]: most + 60 })}>{`أظهر الباقي، ${list.length - most}`}</Btn>
              </div>
            )}
            {rest > 0 && recs.length > 0 && most > recs.length && <p class="foot">{`منها ${count(rest, N.file)} ليست سجلات.`}</p>}
          </section>
        );
      })}
    </>
  );
}
