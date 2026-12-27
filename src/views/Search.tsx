import type { ComponentChildren, TargetedKeyboardEvent } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import type { Narrow } from "../core/find";
import { str } from "../core/memory";
import { nameOf, pluralOf } from "../core/schema";
import { looksLikeLink } from "../memory/link";
import { search as find, speaksOf, type Hit, type HitKind } from "../memory/search";
import { whoIs } from "../memory/tell";
import { memory, place, settings } from "../state/central";
import { OTHER, besides, homeOfHit, kindOfHit, pageOfHit, seek, starOfHit, typeOfHit } from "../state/finder";
import { openLibraries } from "../state/library";
import { recordOf, slugFor } from "../state/links";
import { addRef } from "../state/overlay";
import { setQuery, stop, toChange, toFile, toProject, type Query } from "../state/route";
import { lit } from "../state/space";
import { files, openProject, projectOf, projects, readyOnes } from "../state/store";
import { N, ago, clean, clip, count, countObj, day, dirOf, unmark } from "../words";
import { Btn, Empty, Find, Found, Row, Rows, useKept } from "../ui/bits";
import { Catch } from "../ui/Catch";
import { Screen } from "../ui/Screen";
import { projectBy } from "./Form";

const KIND: Record<HitKind, string> = {
  question: "سؤال",
  decision: "قرار",
  note: "ملاحظتك",
  ref: "مرجع",
  file: "ملف",
  commit: "تعديل",
  text: "نص",
};
/** The star a hit belongs to. */
function starOf(h: Hit): string | undefined {
  const d = files.value[h.project]?.d;
  if (!d) return undefined;
  const path =
    h.kind === "file" || h.kind === "text"
      ? h.key
      : h.kind === "question"
        ? d.questions.find((q) => q.id === h.key)?.place.path
        : h.kind === "decision"
          ? d.decisions.find((c) => c.id === h.key)?.place.path
          : h.kind === "ref"
            ? d.cards.find((c) => c.id === h.key)?.path
            : h.kind === "note"
              ? d.notes.find((n) => n.id === h.key)?.path
              : undefined;
  return path && `${h.project}:${path}`;
}
const PAGE = { question: "questions", decision: "decisions", note: "notes", ref: "refs" } as const;
const pageOf = (h: Hit): string =>
  h.kind === "file" || h.kind === "text"
    ? toFile(h.project, h.key, h.line)
    : h.kind === "commit"
      ? toChange(h.project, h.key)
      : toProject(h.project, PAGE[h.kind], { id: h.key });

/** The arrows walk from the field through the list and back, and Enter opens the first line. */
function walk(e: TargetedKeyboardEvent<HTMLDivElement>) {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Enter") return;
  const rows = [...e.currentTarget.querySelectorAll<HTMLElement>("input[type=search], .row")],
    i = rows.indexOf(document.activeElement as HTMLElement);
  if (e.key === "Enter") {
    if (i || !rows[1]) return;
    e.preventDefault();
    rows[1].click();
    return;
  }
  const to = rows[i + (e.key === "ArrowDown" ? 1 : -1)];
  if (i < 0 || !to) return;
  e.preventDefault();
  to.focus();
}

/** One field for everything that is written in the memories. */
export const Search = ({ q }: { q: Query }) => (place.value ? <Everywhere q={q} /> : <InProjects q={q.q ?? ""} project={q.in ?? ""} />);

const PERIODS: [string, string][] = [
    ["7", "آخر أسبوع"],
    ["30", "آخر شهر"],
    ["365", "آخر سنة"],
  ],
  SURE: [string, string][] = [
    ["confirmed", "مؤكد"],
    ["proposed", "مقترح"],
    ["inferred", "مستنتج"],
  ],
  /** no more lines than this are looked through for the filters */ ALL = 2000;
const daysAgo = (today: string, n: number) => new Date(Date.parse(`${today}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
const without = (n: Narrow, k: keyof Narrow): Narrow => {
  const { [k]: _, ...rest } = n;
  return rest;
};
/** What the address says about narrowing: `in` a project, `d` an area, `t` a kind, `s` a state, `c` how sure, `w` who, `f` and `u` when. */
function narrowBy(q: Query, project: string | undefined, today: string): Narrow {
  return {
    ...(q.t ? { types: [q.t] } : {}),
    ...(project ? { project } : {}),
    ...(q.d ? { domain: q.d } : {}),
    ...(q.s ? { status: q.s } : {}),
    ...(q.c ? { certainty: q.c } : {}),
    ...(q.w ? { who: q.w } : {}),
    ...(q.f ? { from: /^\d{1,3}$/.test(q.f) ? daysAgo(today, Number(q.f)) : q.f } : {}),
    ...(q.u ? { to: q.u } : {}),
  };
}
const NONE = { in: "", d: "", t: "", s: "", c: "", w: "", f: "", u: "" };

/** The search of a central memory: every record, every document, the names of all files, references, notes and changes. */
function Everywhere({ q }: { q: Query }) {
  const m = memory.value,
    { today } = settings(),
    [text, setText] = useState(q.q ?? ""),
    [late, setLate] = useState(text),
    [most, setMost] = useState(20),
    [open, setOpen] = useKept("open", false),
    [fresh] = useState(() => !stop().to),
    want = late.trim(),
    here = projectBy(q.in),
    narrow = narrowBy(q, here?.id, today),
    on = Object.keys(narrow).length > 0,
    ready = want.length > 1 || /\d/.test(want),
    link = looksLikeLink(text),
    things = besides.value,
    hits = useMemo(() => (ready || (on && !want) ? seek(want, narrow, ALL) : []), [want, JSON.stringify(narrow), m, things]);
  // the words inside the documents are read when somebody searches, and stay read
  useEffect(() => {
    for (const p of projects.peek()) void openProject(p.id);
    void openLibraries();
  }, []);
  useEffect(() => {
    const t = setTimeout(
      () => {
        setLate(text);
        setMost(20);
        setQuery({ q: text });
      },
      text ? 120 : 0,
    );
    return () => clearTimeout(t);
  }, [text]);
  useEffect(() => {
    lit.value = hits.length ? new Set(hits.slice(0, 200).flatMap((h) => starOfHit(h) ?? [])) : null;
    return () => {
      lit.value = null;
    };
  }, [hits]);
  const reading = !projects.value.every((p) => files.value[p.id]?.d?.whole || files.value[p.id]?.status === "error"),
    kind = (t: string) => OTHER[t]?.[1] ?? pluralOf(m.schemas.get(t), t),
    state = (v: string) => (q.t ? nameOf(m.schemas.get(q.t), "status", v) : v),
    said = [
      q.t && kind(q.t),
      here && `في ${here.title}`,
      q.d && `في ${recordOf(q.d)?.title ?? q.d}`,
      q.s && state(q.s),
      q.c && SURE.find(([k]) => k === q.c)?.[1],
      q.w && `من ${whoIs(m, q.w)}`,
      q.f && !q.u && (PERIODS.find(([k]) => k === q.f)?.[1] ?? `منذ ${day(q.f)}`),
      q.u && (q.f ? `بين ${day(narrow.from!)} و${day(q.u)}` : `حتى ${day(q.u)}`),
    ].filter(Boolean),
    set = (v: Partial<Record<keyof typeof NONE, string>>) => {
      setMost(20);
      setQuery(v);
    };
  return (
    <Screen kind="search" title="البحث" mute>
      <div onKeyDown={walk}>
        <Find big value={text} onInput={(v) => setText(v)} label="عمّ تبحث؟" focus={fresh} />
        <p class="where">
          {said.length
            ? `${said.join("، ")}. `
            : !want
              ? "في السجلات والملفات والمراجع وتاريخ التعديلات. "
              : hits.length
                ? `وُجدت ${count(hits.length, N.result)}. `
                : ""}
          {!open && <Btn onClick={() => setOpen(true)}>{on ? "غيّر التصفية" : "صفِّ النتائج"}</Btn>}{" "}
          {on && <Btn onClick={() => set(NONE)}>أزلها</Btn>}
        </p>
        {open ? (
          <>
            <Filters q={q} want={ready ? want : ""} narrow={narrow} set={set} />
            <div class="act">
              <Btn main onClick={() => setOpen(false)}>
                {!ready && !on ? "أغلق التصفية" : hits.length ? `أظهر ${countObj(hits.length, N.result)}` : "لا توجد نتيجة بهذا الاختيار"}
              </Btn>
            </div>
          </>
        ) : link ? (
          <Empty
            title="هذا رابط."
            act={
              <Btn main href={`#/share?url=${encodeURIComponent(text.trim())}`}>
                احفظه في الذاكرة
              </Btn>
            }
          />
        ) : hits.length ? (
          <>
            <Rows class="plain" label="النتائج">
              {hits.slice(0, most).map((h, i) => {
                const home = homeOfHit(h),
                  // a line of a table is known by its code
                  code = h.more && /^[A-Z]/.test(h.more.words ?? "") ? h.more.words! : "",
                  where = [home !== here?.id && home !== h.rec?.id ? (m.records.get(home)?.title ?? "") : "", code]
                    .filter(Boolean)
                    .join("، "),
                  // the passage is shown only where the title does not say already why it was found
                  inTitle = !want || speaksOf(h.title, want),
                  passage = unmark(!inTitle && speaksOf(h.text, want) ? h.text : !h.rec && !h.more ? h.text : "");
                return (
                  <Row
                    key={`${h.rec?.id ?? h.more?.key ?? h.path}:${h.line}:${i}`}
                    href={pageOfHit(h)}
                    star={starOfHit(h)}
                    value={kindOfHit(h)}
                    say={
                      passage ? (
                        <span dir={dirOf(passage)}>
                          {where && `${where}: `}
                          <Found text={passage} q={late} size={130} />
                        </span>
                      ) : (
                        where || (h.more?.type === "commit" && h.more.day ? ago(h.more.day) : "")
                      )
                    }
                  >
                    <span dir={dirOf(h.title)}>
                      <Found text={h.title} q={late} size={130} />
                    </span>
                  </Row>
                );
              })}
            </Rows>
            {hits.length > most && (
              <div class="act">
                <Btn onClick={() => setMost(most + 30)}>أظهر المزيد</Btn>
              </div>
            )}
          </>
        ) : (ready || on) && want === text.trim() ? (
          <Empty title={reading ? "لا توجد نتيجة حتى الآن" : "لا توجد نتيجة"}>
            {reading ? "ما زالت بعض الملفات تُقرأ." : on ? "جرّب بلا تصفية، أو كلمة أقصر." : "جرّب كلمة أقصر، أو كلمة أخرى بالمعنى نفسه."}
          </Empty>
        ) : null}
      </div>
    </Screen>
  );
}
/** The filters offer only what is there: a kind, a place, a state or a person that would find nothing does not stand here. */
function Filters({
  q,
  want,
  narrow,
  set,
}: {
  q: Query;
  want: string;
  narrow: Narrow;
  set(v: Partial<Record<keyof typeof NONE, string>>): void;
}) {
  const m = memory.value,
    [exact, setExact] = useState(!!q.u || (!!q.f && !PERIODS.some(([k]) => k === q.f))),
    key = JSON.stringify(narrow),
    things = besides.value,
    { types, homes, states, sure, whos } = useMemo(() => {
      const by = (k: keyof Narrow) => seek(want, without(narrow, k), ALL),
        tally = (list: string[]) => {
          const n = new Map<string, number>();
          for (const x of list) if (x) n.set(x, (n.get(x) ?? 0) + 1);
          return [...n].sort((a, b) => b[1] - a[1]).map(([x]) => x);
        },
        places = seek(want, without(without(narrow, "project"), "domain"), ALL);
      return {
        types: tally(by("types").map(typeOfHit)),
        homes: tally(places.map(homeOfHit)),
        states: q.t ? tally(by("status").map((h) => h.rec?.status ?? h.more?.status ?? "")) : [],
        sure: tally(by("certainty").map((h) => h.rec?.certainty ?? "")),
        whos: tally(
          by("who").flatMap((h) => (h.rec ? [...new Set([str(h.rec.data.by), ...h.rec.source.map((s) => s.who)])] : [h.more?.who ?? ""])),
        ),
      };
    }, [want, key, m, things]),
    kept = (list: string[], now: string | undefined) => (now && !list.includes(now) ? [now, ...list] : list),
    pick = (name: string, list: readonly (readonly [string, string])[], now: string | undefined, on: (v: string) => void) =>
      list.length > 0 && (
        <fieldset>
          <legend>{name}</legend>
          <div class="words" role="group" aria-label={name}>
            {list.map(([id, title]) => (
              <button key={id} type="button" aria-pressed={now === id} onClick={() => on(now === id ? "" : id)}>
                {title}
              </button>
            ))}
          </div>
        </fieldset>
      ),
    isProject = (id: string) => m.records.get(id)?.type === "project",
    place = q.in ? projectBy(q.in)?.id : q.d;
  return (
    <div class="fields filters">
      {pick(
        "ما هو؟",
        kept(types, q.t).map((t) => [t, OTHER[t]?.[1] ?? pluralOf(m.schemas.get(t), t)]),
        q.t,
        (t) => set({ t, s: "" }),
      )}
      {pick(
        "أين؟",
        kept(homes, place).map((id) => [id, m.records.get(id)?.title ?? id]),
        place,
        (id) => set(isProject(id) ? { in: slugFor(id), d: "" } : { d: id, in: "" }),
      )}
      {pick(
        "ما حالته؟",
        q.t
          ? kept(states, q.s).map((v) => [v, nameOf(m.schemas.get(q.t!), "status", v)])
          : SURE.filter(([k]) => sure.includes(k) || k === q.c),
        q.t ? q.s : q.c,
        (v) => set(q.t ? { s: v, c: "" } : { c: v, s: "" }),
      )}
      {pick(
        "ممن؟",
        kept(whos, q.w).map((w) => [w, whoIs(m, w)]),
        q.w,
        (w) => set({ w }),
      )}
      {pick("متى؟", [...PERIODS, ["exact", "بين تاريخين"]], exact ? "exact" : q.f, (f) => {
        setExact(f === "exact");
        set({ f: f === "exact" ? "" : f, u: "" });
      })}
      {exact && (
        <div class="pair">
          <label class="label">
            من
            <input
              class="field"
              type="date"
              value={/^\d{4}/.test(q.f ?? "") ? q.f : ""}
              onInput={(e) => set({ f: e.currentTarget.value })}
            />
          </label>
          <label class="label">
            إلى
            <input class="field" type="date" value={q.u ?? ""} onInput={(e) => set({ u: e.currentTarget.value })} />
          </label>
        </div>
      )}
    </div>
  );
}

function InProjects({ q, project }: { q: string; project: string }) {
  const [text, setText] = useState(q),
    [late, setLate] = useState(q),
    [most, setMost] = useState(20),
    [fresh] = useState(() => !stop().to),
    here = projectOf(project),
    all = readyOnes.value,
    many = all.length > 1,
    want = late.trim(),
    link = looksLikeLink(text);
  useEffect(() => {
    const t = setTimeout(
      () => {
        setLate(text);
        setMost(20);
        setQuery({ q: text });
      },
      text ? 120 : 0,
    );
    return () => clearTimeout(t);
  }, [text]);
  const hits = useMemo(
    () =>
      want.length > 1 || /\d/.test(want)
        ? find(
            all.filter((x) => !here || x.id === here.id).map((x) => ({ id: x.id, d: x.d })),
            want,
            80,
          )
        : [],
    [want, all, here?.id],
  );
  const named = here || want.length < 2 ? [] : projects.value.filter((p) => speaksOf(p.name, want));
  useEffect(() => {
    lit.value = hits.length ? new Set(hits.flatMap((h) => starOf(h) ?? [])) : null;
    return () => {
      lit.value = null;
    };
  }, [hits]);
  const reading = !projects.value.every((p) => files.value[p.id]?.d?.whole || files.value[p.id]?.status === "error");
  return (
    <Screen kind="search" title="البحث" mute>
      <Catch take={(list) => (here ? addRef(here.id, { files: list }) : undefined)} />
      <div onKeyDown={walk}>
        <Find big value={text} onInput={(v) => setText(v)} label="عمّ تبحث؟" focus={fresh} />
        <p class="where">
          {here && many ? (
            <>
              {`في ${here.name}. `}
              <Btn onClick={() => setQuery({ in: "" })}>ابحث في كل المشاريع</Btn>
            </>
          ) : !want ? (
            "في الملفات والأسئلة والقرارات وملاحظاتك."
          ) : null}
        </p>
        {link ? (
          <Empty
            title="هذا رابط."
            act={
              <Btn
                main
                {...(here
                  ? { onClick: () => addRef(here.id, { url: text.trim() }) }
                  : { href: `#/share?url=${encodeURIComponent(text.trim())}` })}
              >
                أضفه إلى المراجع البصرية
              </Btn>
            }
          />
        ) : hits.length || named.length ? (
          <>
            <Rows class="plain" label="النتائج">
              {named.map((p) => (
                <Row key={p.id} href={toProject(p.id)} star={p.id} value="مشروع">
                  <Found text={p.name} q={late} />
                </Row>
              ))}
              {hits.slice(0, most).map((h, i) => {
                const words = h.kind === "question" || h.kind === "decision" || h.kind === "text",
                  under: ComponentChildren[] = [!here && many && projectOf(h.project)?.name];
                if (h.kind === "text") under.push(h.title, h.section && h.section !== h.title && clip(h.section, 50));
                else if (h.kind === "commit") under.push(ago(files.value[h.project]?.d?.commits.find((c) => c.sha === h.key)?.date ?? ""));
                return (
                  <Row
                    key={`${h.kind}${h.project}${h.key}${h.line ?? i}`}
                    href={pageOf(h)}
                    star={starOf(h)}
                    value={KIND[h.kind]}
                    say={under.filter(Boolean).join("، ")}
                  >
                    <Found text={words ? h.text : clean(h.title)} q={late} size={130} />
                  </Row>
                );
              })}
            </Rows>
            {hits.length > most && (
              <div class="act">
                <Btn onClick={() => setMost(most + 30)}>أظهر المزيد</Btn>
              </div>
            )}
          </>
        ) : want.length > 1 && want === text.trim() ? (
          <Empty title={reading ? "لا توجد نتيجة حتى الآن" : "لا توجد نتيجة"}>
            {reading ? "ما زالت بعض المشاريع تُقرأ." : "جرّب كلمة أقصر، أو كلمة أخرى بالمعنى نفسه."}
          </Empty>
        ) : null}
      </div>
    </Screen>
  );
}
