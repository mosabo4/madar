import { useMemo, useState } from "preact/hooks";
import { inProject, str, type Memory, type Rec } from "../core/memory";
import { linesWith } from "../memory/codes";
import { proposals, type Dossier } from "../memory/dossier";
import type { Project } from "../memory/load";
import { mix, uncovered, type Mixed } from "../memory/mixed";
import { STATE, type Decision, type State } from "../memory/records";
import { NOTES, groupsOf, type Head } from "../memory/tell";
import { inWords, saidOf } from "../state/asks";
import { memory, settings } from "../state/central";
import { recordOf } from "../state/links";
import { write } from "../state/overlay";
import { why } from "../state/records";
import { route, setQuery, toFile, toForm, toProject } from "../state/route";
import { N, clip, count, day, dirOf, offersWait, plain } from "../words";
import { Btn, Empty, Find, Found, Row, Rows, useKept } from "../ui/bits";
import { Live } from "../ui/Live";
import { Part } from "../ui/Part";
import { RecRow } from "../ui/Rec";
import { Screen } from "../ui/Screen";
import { One as Offer } from "./Questions";

const coded = (c: Decision) => /^[A-Z]/.test(c.id),
  keyOf = (c: Decision) => (coded(c) ? c.id : `${c.place.path}:${c.place.line}`);
/** The register: what was decided, when and why. */
export function Decisions({ p, d }: { p: Project; d: Dossier }) {
  const r = route.value,
    q0 = r.page === "project" ? r.q : {},
    [q, set] = useState(q0.q ?? ""),
    [most, setMost] = useKept("most", 40),
    want = plain(q.trim()),
    offers = proposals(d).length,
    one = q0.id ? d.decisions.find((c) => keyOf(c) === q0.id || c.id === q0.id) : undefined,
    all = useMemo(
      () =>
        d.decisions
          .map((c, i) => ({ c, i }))
          .sort((a, b) => (b.c.date ?? "").localeCompare(a.c.date ?? "") || a.i - b.i)
          .map((x) => x.c),
      [d],
    );
  // what is only proposed waits for a yes or a no, so that is what its page offers
  if (one) return one.state === "proposed" && coded(one) ? <Offer key={one.id} p={p} d={d} id={one.id} /> : <One p={p} d={d} c={one} />;
  const own = p.rec ? recordOf(p.rec) : undefined;
  if (own) return <Register p={p} d={d} r={own} />;
  const list = want ? all.filter((c) => plain(`${c.id} ${c.text} ${c.why ?? ""}`).includes(want)) : all;
  return (
    <Screen title="القرارات">
      {offers > 0 && !want && (
        <p class="say">
          {`${offersWait(offers)}. `}
          <Btn href={toProject(p.id, "questions", { offers: "1" })}>راجع المقترحات</Btn>
        </p>
      )}
      {all.length > 8 && (
        <Find
          value={q}
          onInput={(v) => {
            set(v);
            setQuery({ q: v });
          }}
          label="ابحث في القرارات"
        />
      )}
      {list.length ? (
        <Rows class="plain">
          {list.slice(0, most).map((c) => (
            <Row
              key={keyOf(c)}
              href={toProject(p.id, "decisions", { id: keyOf(c) })}
              star={`${p.id}:${c.place.path}`}
              value={c.state === "approved" || c.state === "closed" || c.state === "unclear" ? c.date && day(c.date) : STATE[c.state]}
              say={want && c.why && !plain(c.text).includes(want) ? <Found text={c.why} q={q} size={120} /> : undefined}
            >
              <Found text={c.text} q={q} size={160} />
            </Row>
          ))}
        </Rows>
      ) : (
        <Empty title={want ? "لا يوجد قرار بهذه الكلمات" : "لا يوجد قرار مسجل بعد"} />
      )}
      {list.length > most && (
        <div class="act">
          <Btn onClick={() => setMost(most + 80)}>{`أظهر البقية، ${count(list.length - most, N.decision)}`}</Btn>
        </div>
      )}
    </Screen>
  );
}
const HEADS: Head[] = [
    ["proposed", "تنتظر موافقتك"],
    ["said", "قلت رأيك فيها، ولم تُحدَّث بعد"],
    ["approved", "اعتمدتها"],
    ["applied", "يُعمل بها، ولم تعتمدها بعد"],
    ["offered", "مقترحة في ملفات المشروع"],
    ["other", "حالات أخرى"],
    ["rejected", "مرفوضة", true],
    ["replaced", "حل غيرها محلها", true],
  ],
  // a proposal in an older table asks for nothing: whoever wrote it went on with the work. Only a record that is offered waits for a word
  AS: Partial<Record<State, string>> = { approved: "approved", proposed: "offered", rejected: "rejected" };
/** The decisions of a project of the central memory by what they need: the records, and the lines of its older tables. */
function pilesOf(m: Memory, r: Rec, d: Dossier, id: string) {
  const recs = inProject(m, r.id).filter((x) => x.type === "decision"),
    rows = new Map<string, Decision[]>();
  for (const c of uncovered(d.decisions, recs)) {
    const key = c.state === "proposed" && saidOf(id, d, c.id) ? "said" : (AS[c.state] ?? "other");
    rows.set(key, [...(rows.get(key) ?? []), c]);
  }
  return mix(HEADS, groupsOf(m, "decision", recs, settings()), rows, (x) =>
    x.rec ? str(x.rec.data.decided) || x.rec.created : (x.row.date ?? ""),
  );
}
/** How many decisions stand, and how many of them wait for a yes or a no. */
export function decisionsIn(m: Memory, r: Rec, d: Dossier): { n: number; hot: number } {
  const piles = pilesOf(m, r, d, r.path.split("/").at(-2) ?? "");
  return {
    n: piles.filter((g) => !g.fold).reduce((n, g) => n + g.list.length, 0),
    hot: piles.find((g) => g.key === "proposed")?.list.length ?? 0,
  };
}
function Register({ p, d, r }: { p: Project; d: Dossier; r: Rec }) {
  const m = memory.value,
    at = route.value,
    [q, set] = useState(at.page === "project" ? (at.q.q ?? "") : ""),
    want = plain(q.trim()),
    all = pilesOf(m, r, d, p.id),
    size = all.reduce((n, g) => n + g.list.length, 0),
    many = (key: string) => all.find((g) => g.key === key)?.list.length ?? 0,
    waits = many("proposed"),
    wordsOf = (x: Mixed<Decision>) =>
      x.rec
        ? `${x.rec.title} ${x.rec.text} ${str(x.rec.data.reason)} ${str(x.rec.data.code)}`
        : `${x.row.id} ${x.row.text} ${x.row.why ?? ""}`,
    piles = all.flatMap((g) => {
      const list = want ? g.list.filter((x) => plain(wordsOf(x)).includes(want)) : g.list;
      return list.length ? [{ ...g, list }] : [];
    });
  return (
    <Screen title="القرارات" say="ما اتُفق عليه في المشروع، وسببه.">
      <div class="act">
        {waits + many("offered") > 0 && (
          <Btn main={waits > 0} href={toProject(p.id, "questions", { offers: "1" })}>
            {waits ? "راجع ما ينتظر موافقتك" : "راجع المقترحات"}
          </Btn>
        )}
        {!why.value && <Btn href={toForm("decision", { p: p.id })}>أضف قرارًا</Btn>}
      </div>
      {size > 8 && (
        <Find
          value={q}
          onInput={(v) => {
            set(v);
            setQuery({ q: v });
          }}
          label="ابحث في القرارات"
        />
      )}
      {piles.map((g) => (
        <Part key={g.key} name={g.key} title={g.title} note={NOTES[`decision.${g.key}`]} list={g.list} fold={g.fold} open={!!want}>
          {(x) =>
            x.rec ? (
              <RecRow key={x.rec.id} r={x.rec} q={q} />
            ) : (
              <Line
                key={keyOf(x.row)}
                p={p}
                d={d}
                c={x.row}
                q={q}
                value={g.key === "other" ? clip(x.row.said || STATE[x.row.state], 40) : ""}
              />
            )
          }
        </Part>
      ))}
      {!piles.length && <Empty title={want ? "لا يوجد قرار بهذه الكلمات" : "لا يوجد قرار مسجل بعد"} />}
    </Screen>
  );
}
/** A decision that stands in a table. */
function Line({ p, d, c, q, value }: { p: Project; d: Dossier; c: Decision; q: string; value: string }) {
  const want = plain(q.trim()),
    said = c.state === "proposed" ? saidOf(p.id, d, c.id) : undefined;
  return (
    <Row
      href={toProject(p.id, "decisions", { id: keyOf(c) })}
      star={`${p.id}:${c.place.path}`}
      value={value || (c.date && day(c.date))}
      say={
        said ? (
          `رأيك: ${inWords(said)}`
        ) : want && c.why && !plain(c.text).includes(want) ? (
          <Found text={c.why} q={q} size={120} />
        ) : undefined
      }
    >
      <Found text={c.text} q={q} size={160} />
    </Row>
  );
}

function One({ p, d, c }: { p: Project; d: Dossier; c: Decision }) {
  const near = useMemo(() => (coded(c) ? linesWith(d, c.id, c.place) : []), [d, c]),
    line = (t: string) => <Live text={t} d={d} project={p.id} skip={c.id} />;
  return (
    <Screen kind="ask" title={line(c.text)} name={c.text}>
      {c.why && (
        <p class="say" dir={dirOf(c.why)}>
          السبب: {line(c.why)}
        </p>
      )}
      <dl class="more">
        <dt>حالته</dt>
        <dd>{`${STATE[c.state]}${c.date ? `، ${day(c.date)}` : ""}`}</dd>
        <dt>مكانه</dt>
        <dd>
          <a class="link" href={toFile(p.id, c.place.path, c.place.line)}>
            {d.docs.get(c.place.path)?.title ?? c.place.path}
          </a>
          {coded(c) ? `، ${c.id}` : ""}
        </dd>
      </dl>
      <div class="act">
        <Btn main onClick={() => write(p.id, { about: [coded(c) ? c.id : `${c.place.path}#L${c.place.line}`], quote: c.text })}>
          اكتب لـ Claude عنه
        </Btn>
      </div>
      {near.length > 0 && (
        <section class="group">
          <h2>ذُكر أيضًا في</h2>
          <Rows>
            {near.slice(0, 12).map((m) => (
              <Row key={m.path + m.line} href={toFile(p.id, m.path, m.line)} say={clip(m.text, 160)}>
                {d.docs.get(m.path)?.title}
              </Row>
            ))}
          </Rows>
        </section>
      )}
    </Screen>
  );
}
