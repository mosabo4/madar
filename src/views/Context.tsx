import { useEffect, useMemo, useState } from "preact/hooks";
import { Check } from "lucide-preact";
import { contextFor, type Ask } from "../core/context";
import { all, reach, str } from "../core/memory";
import { central, memory, settings } from "../state/central";
import { recordOf, slugFor } from "../state/links";
import { guess } from "../memory/guess";
import { setQuery, type Query } from "../state/route";
import { copy } from "../state/toast";
import { num } from "../words";
import { Area, Btn, Row, Rows, useKept } from "../ui/bits";
import { useText } from "../ui/Rec";
import { Screen } from "../ui/Screen";
import { projectBy } from "./Form";

/** What an assistant needs to know for one task, gathered from the memory by plain counting, ready to be pasted into any chat. */
const SIZES: [string, number, string][] = [
  ["مختصر", 3000, "الضروري وحده"],
  ["متوسط", 6000, "يكفي لأغلب المهام"],
  ["موسع", 12000, "لعمل كبير أو محادثة طويلة"],
];
export function ContextPage({ q }: { q: Query }) {
  const m = memory.value,
    c = central.value!,
    [words, setWords] = useKept("words", q.w ?? ""),
    [late, setLate] = useState(words),
    [project, setProject] = useKept("project", () => projectBy(q.p)?.id ?? ""),
    [areas, setAreas] = useKept<string[] | null>("areas", () => (q.d ? q.d.split(",").filter((d) => recordOf(d)) : null)),
    [size, setSize] = useKept("size", 1),
    [open, setOpen] = useState(""),
    task = q.t ? recordOf(q.t) : undefined,
    order = (a: { data: Record<string, unknown> }, b: { data: Record<string, unknown> }) =>
      Number(a.data.order ?? 1e6) - Number(b.data.order ?? 1e6);
  useEffect(() => {
    const t = setTimeout(() => {
      setLate(words);
      setQuery({ w: words.slice(0, 300) });
    }, 250);
    return () => clearTimeout(t);
  }, [words]);
  // the words of the task name its areas until the reader chooses them by hand
  const told = useMemo(() => guess(m, late).domain, [m, late]),
    chosen = areas ?? (told ? [told] : []),
    p = project ? m.records.get(project) : undefined,
    identity = p ? m.records.get(str(p.data.identity)) : undefined,
    file = identity ? reach(identity.path, str(identity.data.tokens) || "tokens.json") : "",
    { text: values } = useText(file && c.at.has(file) ? file : undefined),
    x = useMemo(() => {
      const ask: Ask = {
        today: settings().today,
        budget: SIZES[size]![1],
        at: `${c.full}@${c.head.slice(0, 10)}`,
        ...(project ? { project } : {}),
        ...(task ? { task: task.id } : {}),
        ...(chosen.length ? { domains: chosen } : {}),
        ...(late.trim() ? { words: late } : {}),
        ...(values ? { read: (path: string) => (path === file ? values : undefined) } : {}),
      };
      return contextFor(m, ask);
    }, [m, project, size, late, chosen.join(), values, task?.id]),
    left = x.left.filter((i) => i.rec);
  return (
    <Screen title="جهّز محادثة" say="يجمع الموقع من ذاكرتك ما تحتاجه المهمة وحده، وتلصقه في أول المحادثة مع أي مساعد.">
      <div class="fields">
        <label class="label">
          ما المهمة؟
          <Area value={words} onInput={setWords} rows={1} placeholder={task?.title ?? "مثال: صمم صفحة الإعدادات"} />
        </label>
        <fieldset>
          <legend>في أي مشروع؟</legend>
          <div class="words" role="radiogroup" aria-label="المشروع">
            {[...all(m, "project")].sort(order).map((r) => (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={project === r.id}
                onClick={() => {
                  const v = project === r.id ? "" : r.id;
                  setProject(v);
                  setQuery({ p: v ? slugFor(v) : "" });
                }}
              >
                {r.title}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>بماذا تتعلق؟</legend>
          <div class="words" role="group" aria-label="المجالات">
            {[...all(m, "domain")]
              .filter((d) => !d.data.hide)
              .sort(order)
              .map((d) => {
                const on = chosen.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setAreas(on ? chosen.filter((y) => y !== d.id) : [...chosen, d.id])}
                  >
                    {on && <Check size={17} strokeWidth={2} aria-hidden />}
                    {d.title}
                  </button>
                );
              })}
          </div>
        </fieldset>
        <fieldset>
          <legend>بأي حجم؟</legend>
          <div class="words" role="radiogroup" aria-label="الحجم">
            {SIZES.map(([name], i) => (
              <button key={name} type="button" role="radio" aria-checked={size === i} onClick={() => setSize(i)}>
                {name}
              </button>
            ))}
          </div>
          <p class="foot">{SIZES[size]![2]}</p>
        </fieldset>
        <div class="act">
          <Btn main onClick={() => void copy(x.text, "نُسخ السياق. ألصقه في أول المحادثة")}>
            انسخ السياق
          </Btn>
          <Btn onClick={() => setOpen(open === "text" ? "" : "text")} expanded={open === "text"}>
            اقرأه قبل النسخ
          </Btn>
        </div>
      </div>
      {open === "text" ? (
        <pre class="raw" dir="auto">
          {x.text}
        </pre>
      ) : (
        <section class="group">
          <h2>{`ما سيُنسخ، نحو ${num(Math.round(x.tokens / 100) * 100 || x.tokens)} token من ${num(x.budget)}`}</h2>
          <Rows>
            {x.parts
              .filter((y) => y.items.length)
              .map((y) => (
                <Row
                  key={y.key}
                  value={y.key === "project" || y.key === "identity" || y.key === "back" ? "" : String(y.items.length)}
                  onClick={() => setOpen(open === y.key ? "" : y.key)}
                  say={
                    open === y.key
                      ? y.items
                          .flatMap((i) => i.rec?.title ?? [])
                          .slice(0, 30)
                          .join("، ") || undefined
                      : undefined
                  }
                >
                  {y.title}
                </Row>
              ))}
          </Rows>
          {left.length > 0 && (
            <p class="foot">
              {`لم يتسع الحجم لـ ${left.length} مما له علاقة. ذُكر ذلك في آخر النص ليطلبه المساعد. `}
              {size < 2 && <Btn onClick={() => setSize(size + 1)}>وسّعه</Btn>}
            </p>
          )}
        </section>
      )}
    </Screen>
  );
}
