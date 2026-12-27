import type { ComponentChildren } from "preact";
import { useId, useState } from "preact/hooks";
import { all, str, type Memory, type Rec } from "../core/memory";
import { titleOf } from "../core/schema";
import { editsOf, loadOf, momentsOf, rushOf, spanOf, type Moment, type Span } from "../core/story";
import { inLine } from "../memory/tell";
import { memory, settings } from "../state/central";
import { pageOf, slugFor } from "../state/links";
import { amend, why } from "../state/records";
import { toProject, toTimeline } from "../state/route";
import { projects } from "../state/store";
import { say } from "../state/toast";
import { mark } from "../space/tints";
import { N, count, countOf, day, daysBetween, toDate } from "../words";
import { Btn, Empty } from "../ui/bits";
import { Live } from "../ui/Live";
import { Screen } from "../ui/Screen";
import { projectBy } from "./Form";

/** The projects as threads of light in one picture of time; what each colour means stands outside it. It runs from the right, where the oldest began, to the left, where today is. */
interface Thread {
  r: Rec;
  span: Span;
  moments: Moment[];
  /** changes to its code by day */ edits: Map<string, number>;
  /** all that was written down, by day */ load: Map<string, number>;
  /** the stretch in which most was done */ rush: { from: string; to: string } | undefined;
}
function threadOf(m: Memory, r: Rec, today: string): Thread | undefined {
  const moments = momentsOf(m, r.id).filter((x) => x.day <= today),
    edits = new Map([...editsOf(m, r)].filter(([d]) => d <= today)),
    load = loadOf(moments, edits),
    span = spanOf(m, r, moments);
  return span && span.from <= today ? { r, span, moments, edits, load, rush: rushOf(load, span.from, span.to || today) } : undefined;
}
const between = (x: { from: string; to: string }) => (x.from === x.to ? `في ${day(x.from)}` : `بين ${day(x.from)} و${day(x.to)}`);
const colorOf = (r: Rec) => projects.value.find((p) => p.rec === r.id)?.color;
/** 16 days, 2 months, a year: as exact as the length deserves. */
export function lasted(from: string, to: string): string {
  const n = Math.max(1, daysBetween(toDate(from), toDate(to)));
  return n < 60 ? countOf(n, N.day) : n < 700 ? countOf(Math.round(n / 30.4), N.month) : countOf(Math.round(n / 365), N.year);
}
function wordsFor({ r, span }: Thread, today: string): string {
  const from = `${span.sureFrom ? "بدأ" : "أقدم أثر له"} في ${day(span.from)}`;
  if (span.to) return `${from}، وانتهى في ${day(span.to)} بعد ${lasted(span.from, span.to)}`;
  return `${from}، قبل ${lasted(span.from, today)}${r.status === "paused" ? "، وهو متوقف الآن" : ""}`;
}
/** Where a day stands between the first one and today, as a part of the whole width. */
const placeIn = (from: string, to: string) => {
  const a = toDate(from).getTime(),
    all = Math.max(1, toDate(to).getTime() - a);
  return (d: string) => Math.min(100, Math.max(0, ((toDate(d).getTime() - a) / all) * 100));
};
const month = new Intl.DateTimeFormat("ar-u-nu-latn-ca-gregory", { month: "long" }),
  yearOf = (d: Date) => String(d.getFullYear());
/** The firsts of months or of years, as many as have room. */
function marksOf(from: string, to: string): { day: string; name: string }[] {
  const a = toDate(from),
    b = toDate(to),
    months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(),
    step = [1, 2, 3, 6, 12, 24, 60].find((s) => months / s <= 4) ?? 120,
    out: { day: string; name: string }[] = [];
  for (let i = 1; i <= months; i++) {
    const d = new Date(a.getFullYear(), a.getMonth() + i, 1);
    if (step < 12 ? d.getMonth() % step === 0 : d.getMonth() === 0 && d.getFullYear() % (step / 12) === 0)
      out.push({
        day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`,
        name: step < 12 ? month.format(d) : yearOf(d),
      });
  }
  return out;
}

export function Timeline() {
  const m = memory.value,
    { today } = settings(),
    [lit, setLit] = useState(""),
    // a finger opens the project at once; only a mouse that moves points at it first
    point = (id: string) => ({
      onPointerMove: (e: PointerEvent) => e.pointerType === "mouse" && setLit(id),
      onPointerLeave: () => setLit(""),
    }),
    threads = all(m, "project").flatMap((r) => threadOf(m, r, today) ?? []),
    first = threads.map((t) => t.span.from).sort()[0] ?? today,
    at = placeIn(first, today),
    of = (...status: string[]) => threads.filter((t) => status.includes(t.r.status)).sort((a, b) => b.span.from.localeCompare(a.span.from)),
    groups: [title: string, list: Thread[]][] = [
      ["يُعمل عليها الآن", of("active", "idea")],
      ["متوقفة", of("paused")],
      ["انتهت", of("done").sort((a, b) => b.span.to.localeCompare(a.span.to))],
    ],
    rows = groups.flatMap(([, list]) => list);
  if (!threads.length)
    return (
      <Screen title="الخط الزمني">
        <Empty title="لم يبدأ أي مشروع بعد" />
      </Screen>
    );
  return (
    <Screen kind="times" title="الخط الزمني" say="يعرض الخيط ويضيء حيث كثر العمل.">
      <div class={`chart ${lit ? "picking" : ""}`}>
        <Axis from={first} today={today}>
          {rows.map((t) => (
            // the names below lead to the same places and in the same order, so a reader that listens needs only those
            <a
              key={t.r.id}
              class={`lane ${lit === t.r.id ? "lit" : ""}`}
              href={toTimeline(slugFor(t.r.id))}
              title={t.r.title}
              style={mark(colorOf(t.r))}
              tabIndex={-1}
              aria-hidden
              {...point(t.r.id)}
            >
              <Track t={t} at={at} today={today} />
            </a>
          ))}
        </Axis>
      </div>
      <div class="legend">
        {groups.map(
          ([title, list]) =>
            list.length > 0 && (
              <section key={title}>
                <h2>{title}</h2>
                <ul>
                  {list.map((t) => (
                    <li key={t.r.id} style={mark(colorOf(t.r))}>
                      <a href={toTimeline(slugFor(t.r.id))} {...point(t.r.id)}>
                        <i aria-hidden />
                        <span class="row-name" dir="auto">
                          {t.r.title}
                        </span>
                        <span class="row-say">{wordsFor(t, today)}</span>
                        {t.rush && <span class="row-say">{`أكثر العمل ${between(t.rush)}`}</span>}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ),
        )}
      </div>
    </Screen>
  );
}
/** One thread: thin where little was done and wide and bright where much was, with an end that is closed or still alight. */
const HIGH = 44;
function Track({ t, at, today }: { t: Thread; at: (d: string) => number; today: string }) {
  const id = useId(),
    a = at(t.span.from),
    b = at(t.span.to || today),
    marks = [...t.load].map(([d, n]) => [at(d), n] as const),
    // a day is a soft hill and no needle: about as wide as a finger's breadth of the line
    soft = 1.3,
    points = Array.from({ length: 161 }, (_, i) => a + ((b - a) * i) / 160),
    sums = points.map((x) => marks.reduce((s, [p, n]) => s + n * Math.exp(-((x - p) ** 2) / (2 * soft * soft)), 0)),
    // a day with one or two records is no rush, even where it is the busiest there was
    most = Math.max(...sums, 5),
    share = sums.map((s) => (t.load.size ? Math.sqrt(s / most) : 0)),
    // time runs from the right
    X = (x: number) => (100 - x).toFixed(2),
    // it grows out of its beginning and closes at its end, and a short thread stays a thread
    room = Math.min(1, (b - a) / 14),
    ease = (x: number) => Math.min(1, Math.min(x - a, b - x) / Math.min(3, (b - a) / 3 || 1)),
    half = (v: number, x: number) => 0.9 + v * room * Math.sin((Math.max(0, ease(x)) * Math.PI) / 2) * (HIGH / 2 - 5),
    line = (sign: 1 | -1) => points.map((x, i) => `${X(x)} ${(HIGH / 2 + sign * half(share[i]!, x)).toFixed(2)}`);
  return (
    <span class={`track ${t.r.status}`} aria-hidden>
      {b > a && (
        <svg viewBox={`0 0 100 ${HIGH}`} preserveAspectRatio="none">
          <defs>
            <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={X(a)} x2={X(b)} y1="0" y2="0">
              {points.map(
                (x, i) =>
                  i % 4 === 0 && <stop key={i} offset={(x - a) / (b - a)} stop-color="var(--tint)" stop-opacity={0.3 + 0.7 * share[i]!} />,
              )}
            </linearGradient>
          </defs>
          <path d={`M${line(-1).join("L")}L${line(1).reverse().join("L")}Z`} fill={`url(#${id})`} />
        </svg>
      )}
      <i class="from" style={{ insetInlineStart: `${a}%` }} />
      <i class="to" style={{ insetInlineStart: `${b}%` }} />
    </span>
  );
}
/** A line of time: over it the first day, a small arrow the way the days go, and today; under that the months, each with a line down through the threads. */
function Axis({ from, today, children }: { from: string; today: string; children: ComponentChildren }) {
  const at = placeIn(from, today);
  return (
    <div class="axis">
      <div class="ends" aria-hidden>
        <span>{day(from)}</span>
        <i />
        <span>{`اليوم، ${day(today)}`}</span>
      </div>
      <div class="plot">
        {marksOf(from, today).map((x) => (
          <span class="month" key={x.day} style={{ insetInlineStart: `${at(x.day)}%` }} aria-hidden>
            {at(x.day) < 88 && x.name}
          </span>
        ))}
        {children}
      </div>
    </div>
  );
}

/** The way of one project, day by day, and the two days that only the owner knows for sure. */
export function Story({ id }: { id: string }) {
  const m = memory.value,
    { today } = settings(),
    r = projectBy(id),
    [fix, setFix] = useState(false),
    [most, setMost] = useState(30);
  if (!r)
    return (
      <Screen title="هذا المشروع ليس في الذاكرة">
        <div class="act">
          <Btn main href={toTimeline()}>
            الخط الزمني
          </Btn>
        </div>
      </Screen>
    );
  const t = threadOf(m, r, today),
    span = t?.span,
    days = new Map<string, Rec[]>([...(t?.edits.keys() ?? [])].map((d) => [d, []]));
  for (const x of t?.moments ?? []) days.set(x.day, [...(days.get(x.day) ?? []), x.rec]);
  const top = Math.max(1, ...(t?.load.values() ?? [])),
    list = [...days].sort((a, b) => b[0].localeCompare(a[0])),
    set = (values: Record<string, string>, word: string) => {
      const undo = amend(r.id, values, `${word}: ${r.title}`);
      say(word, "good", { label: "تراجع", run: undo });
      setFix(false);
    },
    stage = inLine(m, str(r.data.stage));
  return (
    <Screen
      kind="times"
      title={r.title}
      say={t ? `${wordsFor(t, today)}.${t.rush ? ` أكثر العمل ${between(t.rush)}.` : ""}` : "لم يبدأ بعد."}
    >
      {fix ? (
        <Dates r={r} span={span} onSay={(v) => set(v, "صُحّحت التواريخ")} onBack={() => setFix(false)} />
      ) : (
        <div class="act">
          <Btn href={toProject(slugFor(r.id))}>افتح المشروع</Btn>
          {!why.value && <Btn onClick={() => setFix(true)}>صحّح التواريخ</Btn>}
          {!why.value &&
            (r.status === "done" ? (
              <Btn onClick={() => set({ status: "active", ended: "" }, "عاد العمل على المشروع")}>أعد فتحه</Btn>
            ) : (
              <Btn onClick={() => set({ status: "done", ended: today }, "انتهى المشروع")}>انتهى المشروع</Btn>
            ))}
        </div>
      )}
      {t && (
        <div class="alone" style={mark(colorOf(r))}>
          <Axis from={t.span.from} today={today}>
            <Track t={t} at={placeIn(t.span.from, today)} today={today} />
          </Axis>
        </div>
      )}
      <ol class="story" style={mark(colorOf(r))}>
        {span && (
          <li class={span.to ? "shut" : "alight"}>
            <b>{span.to ? `انتهى، ${day(span.to)}` : "اليوم"}</b>
            {stage && <p>{stage}</p>}
          </li>
        )}
        {list.slice(0, most).map(([d, recs]) => (
          <li key={d} style={{ "--s": `${Math.round(8 + 14 * Math.sqrt((t?.load.get(d) ?? 0) / top))}px` }}>
            <b>{day(d)}</b>
            {!!t?.edits.get(d) && <p>{`${count(t.edits.get(d)!, N.edit)} على الكود`}</p>}
            <ul>
              {recs.map((x) => (
                <li key={x.id}>
                  <a href={pageOf(x)}>
                    <Live text={x.title} project="" />
                  </a>{" "}
                  <small>{titleOf(m.schemas.get(x.type))}</small>
                </li>
              ))}
            </ul>
          </li>
        ))}
        {span && list.length <= most && (
          <li class="begin">
            <b>{`${span.sureFrom ? "البداية" : "أقدم أثر معروف"}، ${day(span.from)}`}</b>
          </li>
        )}
      </ol>
      {list.length > most && (
        <div class="act">
          <Btn onClick={() => setMost(most + 60)}>أظهر الأقدم</Btn>
        </div>
      )}
    </Screen>
  );
}
function Dates({ r, span, onSay, onBack }: { r: Rec; span: Span | undefined; onSay(v: Record<string, string>): void; onBack(): void }) {
  const [from, setFrom] = useState(span?.from ?? ""),
    [to, setTo] = useState(span?.to ?? ""),
    over = r.status === "done",
    wrong = over && !!to && to < from;
  return (
    <form
      class="fields dates"
      onSubmit={(e) => {
        e.preventDefault();
        if (from && !wrong) onSay({ started: from, ...(over && to ? { ended: to } : {}) });
      }}
    >
      <label>
        بدأ في
        <input class="field" type="date" value={from} onInput={(e) => setFrom(e.currentTarget.value)} />
      </label>
      {over && (
        <label>
          انتهى في
          <input class="field" type="date" value={to} onInput={(e) => setTo(e.currentTarget.value)} />
        </label>
      )}
      {wrong && <p class="err">يوم النهاية قبل يوم البداية.</p>}
      <div class="act">
        <Btn main type="submit" disabled={!from || wrong}>
          احفظ التواريخ
        </Btn>
        <Btn onClick={onBack}>رجوع</Btn>
      </div>
    </form>
  );
}
