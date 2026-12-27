import { inForce, growth, hubs, sourced, type Note } from "../core/health";
import { all, inProject, schemaOf } from "../core/memory";
import { nameOf, titleOf } from "../core/schema";
import { acts, central, config, memory, settings } from "../state/central";
import { pageOf, pageOfPath, recordOf } from "../state/links";
import { network } from "../state/network";
import { toRecord } from "../state/route";
import { notes } from "../state/waits";
import { N, count, countOf, num, toDate } from "../words";
import { Btn, Empty, Row, Rows, useKept } from "../ui/bits";
import { Screen } from "../ui/Screen";

/** What would make the memory better, and what it looks like in numbers. Nothing here waits for an answer. */
const KINDS: [Note["what"][], string, string][] = [
  [["broken"], "مكتوبة بصيغة ناقصة", "ينقصها حقل، أو تشير إلى ما لم يعد موجودًا."],
  [["twin"], "متشابهة", "تقول الشيء نفسه مرتين. أبقِ واحدة."],
  [["old"], "قديمة", "مرّ موعد مراجعتها، أو بقيت مفتوحة طويلًا."],
  [["ended"], "انتهت مدتها", "لم يعد يُعمل بها. مدّدها أو أرشفها."],
  [["stuck"], "توقفت في منتصفها", "حُجزت أو بدأت ولم تُغلق."],
  [["quiet"], "مشاريع هادئة", "لم يُسجل فيها شيء منذ مدة."],
  [["missing"], "مشاريع ينقصها تعريف", "لا أهداف لها، أو لا خطوة تالية."],
  [["applied"], "يُعمل بها قبل أن تعتمدها", "طبّقها وكيل كي لا يتوقف العمل."],
];
export function Review({ part }: { part: string }) {
  if (part === "numbers") return <Numbers />;
  const kind = KINDS.find(([w]) => w.includes(part as Note["what"]));
  if (kind) return <Part kinds={kind[0]} title={kind[1]} say={kind[2]} />;
  const look = notes.value.filter((n) => n.need === "look"),
    list = KINDS.map(([w, title]) => ({ key: w[0]!, title, n: look.filter((x) => w.includes(x.what)).length })).filter((x) => x.n);
  return (
    <Screen title="مراجعة الذاكرة" say={list.length ? "أمور لا تنتظر جوابك، وتستحق نظرة حين تجد وقتًا." : "لا شيء يحتاج إلى مراجعة."}>
      {list.length > 0 && (
        <Rows class="first">
          {list.map((x) => (
            <Row key={x.key} href={`#/review/${x.key}`} value={String(x.n)}>
              {x.title}
            </Row>
          ))}
        </Rows>
      )}
      <div class="act">
        <Btn href="#/review/numbers">الذاكرة في أرقام</Btn>
      </div>
    </Screen>
  );
}
function Part({ kinds, title, say }: { kinds: Note["what"][]; title: string; say: string }) {
  const m = memory.value,
    list = notes.value.filter((n) => n.need === "look" && kinds.includes(n.what)),
    [most, setMost] = useKept("most", 30);
  return (
    <Screen title={title} say={say}>
      <Rows class="plain">
        {list.slice(0, most).map((n) => {
          const [a, b] = n.ids.map((id) => recordOf(id)),
            href = a ? (a.type === "project" && n.what === "missing" ? toRecord(a.id, "edit") : pageOf(a)) : pageOfPath(n.path),
            // a note says its reason after the title of its record; the title stands in the line already
            why = b ? `تشبه: ${b.title}` : n.text.replace(a?.title ?? " ", "").replace(/^[:،\s]+|[:،\s]+$/g, "");
          return (
            <Row
              key={n.what + n.ids.join() + n.text}
              {...(href ? { href } : {})}
              say={why || undefined}
              value={a ? titleOf(schemaOf(m, a)) : ""}
            >
              {a?.title ?? n.path}
            </Row>
          );
        })}
      </Rows>
      {list.length > most && (
        <div class="act">
          <Btn onClick={() => setMost(most + 60)}>{`أظهر الباقي، ${list.length - most}`}</Btn>
        </div>
      )}
      {!list.length && <Empty title="لم يبقَ منها شيء" />}
    </Screen>
  );
}

const MONTH = new Intl.DateTimeFormat("ar-u-ca-gregory-nu-latn", { month: "long", year: "numeric" });
/** Every number is counted from the files and the history when the page opens. */
function Numbers() {
  const m = memory.value,
    c = central.value!,
    { today } = settings(),
    s = sourced(m),
    g = growth(m, today).slice(-12),
    top = Math.max(1, ...g.map((x) => x.all)),
    dated = [...m.records.values()].filter((r) => r.created).length,
    lean = hubs(m, 6),
    since = Date.now() - 30 * 86_400_000,
    month = acts.value.list.filter((x) => toDate(x.date).getTime() > since).length,
    busy = all(m, "project")
      .map((p) => ({ p, n: inProject(m, p.id).length }))
      .sort((a, b) => b.n - a.n),
    whole = !acts.value.more;
  return (
    <Screen title="الذاكرة في أرقام" say="تُعد من الملفات ومن سجل Git لحظة فتح الصفحة.">
      <dl class="facts first">
        <div>
          <dt>السجلات</dt>
          <dd>{num(m.records.size)}</dd>
        </div>
        <div>
          <dt>ملفات أخرى</dt>
          <dd>{num(c.entries.length - m.records.size)}</dd>
        </div>
        <div>
          <dt>قواعد يُعمل بها</dt>
          <dd>{num(inForce(m, today).length)}</dd>
        </div>
        <div>
          <dt>لها مصدر مكتوب</dt>
          <dd>{s.of ? `${num(s.with)} من ${countOf(s.of, N.record)}` : "لا سجلات بعد"}</dd>
        </div>
        <div>
          <dt>تعديلات آخر 30 يومًا</dt>
          <dd>{whole || month < acts.value.list.length ? num(month) : `أكثر من ${num(month)}`}</dd>
        </div>
      </dl>
      {g.length > 1 && (
        <section class="group">
          <h2>نمو السجلات في كل شهر</h2>
          <ul class="bars">
            {g.map((x) => (
              <li key={x.month}>
                <span>{MONTH.format(toDate(`${x.month}-01`))}</span>
                <i style={{ inlineSize: `${(x.all / top) * 100}%` }} aria-hidden />
                <b>{num(x.all)}</b>
              </li>
            ))}
          </ul>
          {dated < m.records.size && <p class="foot">{`${count(m.records.size - dated, N.record)} بلا تاريخ، وتُحسب من البداية.`}</p>}
        </section>
      )}
      {busy.length > 0 && (
        <section class="group">
          <h2>ما في كل مشروع</h2>
          <Rows>
            {busy.map(({ p, n }) => (
              <Row key={p.id} href={pageOf(p)} value={count(n, N.record)}>
                {p.title}
              </Row>
            ))}
          </Rows>
        </section>
      )}
      <section class="group">
        <h2>ما فعله كل وكيل</h2>
        <Rows>
          {network.value.map((a) => (
            <Row
              key={a.rec.id}
              href={pageOf(a.rec)}
              value={a.acts.length ? count(a.acts.length, N.edit) : a.sessions.length ? count(a.sessions.length, N.session) : "لا سجل له"}
            >
              {a.rec.title}
            </Row>
          ))}
        </Rows>
        <p class="foot">
          {`${whole ? "من كل التعديلات" : `من آخر ${countOf(acts.value.list.length, N.edit)}`}. يُعد الوكيل نشطًا إذا اتصل في آخر ${countOf(config.value.active_days, N.day)}.`}
        </p>
      </section>
      {lean.length > 0 && (
        <section class="group">
          <h2>أكثر ما يُرجع إليه</h2>
          <Rows>
            {lean.map(({ rec, ties }) => (
              <Row
                key={rec.id}
                href={pageOf(rec)}
                value={count(ties, N.link)}
                say={nameOf(schemaOf(m, rec), "kind", rec.data.kind) || titleOf(schemaOf(m, rec))}
              >
                {rec.title}
              </Row>
            ))}
          </Rows>
        </section>
      )}
    </Screen>
  );
}
