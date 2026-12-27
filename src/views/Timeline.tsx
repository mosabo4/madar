import { useState } from "preact/hooks";
import { all, str, type Rec } from "../core/memory";
import { titleOf } from "../core/schema";
import { momentsOf, spanOf, type Moment, type Span } from "../core/story";
import { inLine } from "../memory/tell";
import { memory, settings } from "../state/central";
import { pageOf, slugFor } from "../state/links";
import { amend, why } from "../state/records";
import { toProject, toTimeline } from "../state/route";
import { projects } from "../state/store";
import { say } from "../state/toast";
import { wear } from "../space/tints";
import { N, countOf, day, daysBetween, toDate } from "../words";
import { Btn, Empty } from "../ui/bits";
import { Live } from "../ui/Live";
import { Screen } from "../ui/Screen";
import { projectBy } from "./Form";

/** The projects as threads of light on one line of time. It runs from the right, where the oldest began, to the left, where today is. */
interface Thread {
  r: Rec;
  span: Span;
  moments: Moment[];
}
const colorOf = (r: Rec) => projects.value.find((p) => p.rec === r.id)?.color;
/** 16 days, 2 months, a year: as exact as the length deserves. */
export function lasted(from: string, to: string): string {
  const n = Math.max(1, daysBetween(toDate(from), toDate(to)));
  return n < 60 ? countOf(n, N.day) : n < 700 ? countOf(Math.round(n / 30.4), N.month) : countOf(Math.round(n / 365), N.year);
}
function wordsFor({ r, span }: Thread, today: string): string {
  const from = `${span.sureFrom ? "بدأ" : "أول ما سُجّل منه"} في ${day(span.from)}`;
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
    threads = all(m, "project").flatMap((r): Thread[] => {
      const moments = momentsOf(m, r.id).filter((x) => x.day <= today),
        span = spanOf(m, r, moments);
      return span && span.from <= today ? [{ r, span, moments }] : [];
    }),
    first = threads.map((t) => t.span.from).sort()[0] ?? today,
    at = placeIn(first, today),
    marks = marksOf(first, today).filter((x) => at(x.day) > 8 && at(x.day) < 74),
    of = (...status: string[]) => threads.filter((t) => status.includes(t.r.status)).sort((a, b) => b.span.from.localeCompare(a.span.from)),
    groups: [title: string, list: Thread[]][] = [
      ["يُعمل عليها الآن", of("active", "idea")],
      ["متوقفة", of("paused")],
      ["انتهت", of("done").sort((a, b) => b.span.to.localeCompare(a.span.to))],
    ];
  if (!threads.length)
    return (
      <Screen title="الخط الزمني">
        <Empty title="لم يبدأ أي مشروع بعد" />
      </Screen>
    );
  return (
    <Screen kind="times" title="الخط الزمني" say="كل خيط مشروع. يبدأ من يوم بدايته، وكل نقطة عليه يوم سُجّل فيه عمل.">
      <div class="scale" aria-hidden>
        {marks.map((x) => (
          <span key={x.day} style={{ insetInlineStart: `${at(x.day)}%` }}>
            {x.name}
          </span>
        ))}
        <span class="now">اليوم</span>
      </div>
      {groups.map(
        ([title, list]) =>
          list.length > 0 && (
            <section class="group" key={title}>
              <div class="head">
                <h2>{title}</h2>
                <span class="head-n">{list.length}</span>
              </div>
              <ul class="threads">
                {list.map((t) => (
                  <li key={t.r.id} style={wear(colorOf(t.r))}>
                    <a href={toTimeline(slugFor(t.r.id))}>
                      <span class="row-name" dir="auto">
                        {t.r.title}
                      </span>
                      <span class="row-say">{wordsFor(t, today)}</span>
                      <Track t={t} at={at} today={today} />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </Screen>
  );
}
/** One thread: where it begins, the days on which something was done, and an end that is closed or still alight. */
function Track({ t, at, today }: { t: Thread; at: (d: string) => number; today: string }) {
  const a = at(t.span.from),
    b = at(t.span.to || today),
    days = new Map<string, number>();
  for (const x of t.moments) days.set(x.day, (days.get(x.day) ?? 0) + 1);
  return (
    <span class={`track ${t.r.status}`} aria-hidden>
      <i class="way" style={{ insetInlineStart: `${a}%`, width: `${b - a}%` }} />
      {[...days].map(([d, n]) => (
        <i key={d} class="dot" style={{ insetInlineStart: `${at(d)}%`, "--s": `${Math.min(9, 4 + n)}px` }} />
      ))}
      <i class="from" style={{ insetInlineStart: `${a}%` }} />
      <i class="to" style={{ insetInlineStart: `${b}%` }} />
    </span>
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
  const moments = momentsOf(m, r.id).filter((x) => x.day <= today),
    span = spanOf(m, r, moments),
    days = new Map<string, Rec[]>();
  for (const x of moments) days.set(x.day, [...(days.get(x.day) ?? []), x.rec]);
  const list = [...days].sort((a, b) => b[0].localeCompare(a[0])),
    set = (values: Record<string, string>, word: string) => {
      const undo = amend(r.id, values, `${word}: ${r.title}`);
      say(word, "good", { label: "تراجع", run: undo });
      setFix(false);
    },
    stage = inLine(m, str(r.data.stage));
  return (
    <Screen kind="times" title={r.title} say={span ? `${wordsFor({ r, span, moments }, today)}.` : "لم يبدأ بعد."}>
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
      <ol class="story" style={wear(colorOf(r))}>
        {span && (
          <li class={span.to ? "shut" : "alight"}>
            <b>{span.to ? `انتهى، ${day(span.to)}` : "اليوم"}</b>
            {stage && <p>{stage}</p>}
          </li>
        )}
        {list.slice(0, most).map(([d, recs]) => (
          <li key={d}>
            <b>{day(d)}</b>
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
            <b>{`${span.sureFrom ? "البداية" : "أول ما سُجّل"}، ${day(span.from)}`}</b>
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
