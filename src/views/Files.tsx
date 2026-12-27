import { useMemo, useState } from "preact/hooks";
import type { Entry } from "../github/types";
import { placesToStart, type Check, type Doc, type Dossier } from "../memory/dossier";
import type { Project } from "../memory/load";
import { urgency } from "../memory/roles";
import { fileHref } from "../state/links";
import { write } from "../state/overlay";
import { route, setQuery, toFile, toProject } from "../state/route";
import { N, count, countOf, plain } from "../words";
import { Btn, Empty, Find, Found, Row, Rows, useKept } from "../ui/bits";
import { Screen } from "../ui/Screen";
import { ended } from "./Work";

/** the folder that holds everything */ const ROOT = ".";
/** Where a reader begins: the start, the rules and the last hand-over, then the best page of each other kind. */
function firstOf(d: Dossier): Doc[] {
  const first = placesToStart(d).flatMap((x) => d.docs.get(x) ?? []),
    near = [...d.docs.values()].sort((a, b) => urgency(a.path) - urgency(b.path) || b.src.length - a.src.length);
  return [...new Set([...first, ...(["status", "ideas"] as const).flatMap((r) => near.find((x) => x.role === r) ?? [])])].slice(0, 5);
}
/** These few pages carry the same names in every project, whatever their own headings say. */
const called = (x: Doc) =>
  /^readme/i.test(x.path)
    ? "عن المشروع"
    : ({ start: "ابدأ هنا", rules: "تعليمات المساعدين", handoff: "آخر تسليم", status: "حالة المشروع", ideas: "الأفكار" }[
        x.role as string
      ] ?? x.title);
/** What needs a look. The rest is fine and needs no words. */
const looks = (d: Dossier) => d.checks.filter((c) => c.tone === "look" && (c.id !== "handoff" || d.sessions.length > 0));

/** The records by their names first, then the folders for whoever wants them. */
export function Files({ p, d, rest }: { p: Project; d: Dossier; rest: string }) {
  const r = route.value,
    q0 = r.page === "project" ? r.q : {},
    dir = q0.dir ?? "",
    [q, set] = useState(q0.q ?? ""),
    [most, setMost] = useKept("most", 60),
    want = plain(q.trim());
  const hits = useMemo(
    () => (want ? d.entries.filter((e) => plain(`${e.path} ${d.docs.get(e.path)?.title ?? ""}`).includes(want)) : []),
    [d, want],
  );
  if (rest === "check") return <Health p={p} d={d} />;
  const find = (
    <Find
      value={q}
      onInput={(v) => {
        set(v);
        setMost(60);
        setQuery({ q: v });
      }}
      label="ابحث باسم الملف"
    />
  );
  if (want)
    return (
      <Screen title="الملفات">
        {find}
        {hits.length ? (
          <List d={d} p={p} list={hits} q={q} most={most} onMore={() => setMost(most + 150)} />
        ) : (
          <Empty title="لا يوجد ملف بهذا الاسم" />
        )}
      </Screen>
    );
  if (dir) return <Folder d={d} p={p} dir={dir} most={most} onMore={() => setMost(most + 150)} />;
  const left = d.works.filter((w) => !ended(w) && w.state !== "rejected").length,
    n = looks(d).length;
  return (
    <Screen title="الملفات">
      {find}
      <Rows class="plain">
        {!d.root && d.decisions.length > 0 && (
          <Row href={toProject(p.id, "decisions")} value={String(d.decisions.length)}>
            القرارات
          </Row>
        )}
        {!d.root && d.works.length > 0 && (
          <Row href={toProject(p.id, "work")} value={left ? `بقي ${left}` : "اكتملت"}>
            الأعمال
          </Row>
        )}
        {firstOf(d).map((x) => (
          <Row key={x.path} href={fileHref(p.id, d, x.path)} star={`${p.id}:${x.path}`}>
            {called(x)}
          </Row>
        ))}
        {n > 0 && (
          <Row
            href={toProject(p.id, "files", {}, "check")}
            value={n === 1 ? "شيء يحتاج نظرة" : n === 2 ? "شيئان يحتاجان نظرة" : `${n} أشياء تحتاج نظرة`}
          >
            سلامة الملفات
          </Row>
        )}
        <Row href={toProject(p.id, "files", { dir: ROOT })} value={count(d.entries.length, N.file)}>
          كل الملفات
        </Row>
      </Rows>
    </Screen>
  );
}
function Folder({ d, p, dir, most, onMore }: { d: Dossier; p: Project; dir: string; most: number; onMore(): void }) {
  const at = dir === ROOT ? "" : `${dir}/`,
    { folders, here } = useMemo(() => {
      const f = new Map<string, number>(),
        h: Entry[] = [];
      for (const e of d.entries) {
        if (!e.path.startsWith(at)) continue;
        const rest = e.path.slice(at.length),
          i = rest.indexOf("/");
        if (i < 0) h.push(e);
        else f.set(rest.slice(0, i), (f.get(rest.slice(0, i)) ?? 0) + 1);
      }
      return { folders: [...f.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), here: h };
    }, [d, at]);
  return (
    <Screen title={dir === ROOT ? "كل الملفات" : <span class="ltr">{dir.split("/").at(-1)}</span>} name={dir === ROOT ? "كل الملفات" : dir}>
      {folders.length > 0 && (
        <Rows class="plain">
          {folders.map(([name, n]) => (
            <Row key={name} href={toProject(p.id, "files", { dir: `${at}${name}` })} value={count(n, N.file)}>
              {name}
            </Row>
          ))}
        </Rows>
      )}
      {here.length > 0 && (
        <section class={folders.length ? "group" : undefined}>
          {folders.length > 0 && <h2>ملفات هذا المجلد</h2>}
          <List d={d} p={p} list={here} most={most} onMore={onMore} />
        </section>
      )}
      {!folders.length && !here.length && <Empty title="لا يوجد مجلد بهذا الاسم" />}
    </Screen>
  );
}
function List({ d, p, list, q = "", most, onMore }: { d: Dossier; p: Project; list: Entry[]; q?: string; most: number; onMore(): void }) {
  return (
    <>
      <Rows class="plain">
        {list.slice(0, most).map((e) => {
          const name = e.path.split("/").at(-1)!,
            title = d.docs.get(e.path)?.title ?? name;
          return (
            <Row
              key={e.path}
              href={fileHref(p.id, d, e.path)}
              star={`${p.id}:${e.path}`}
              say={q ? e.path : title === name ? undefined : name}
            >
              {q ? <Found text={title} q={q} /> : title}
            </Row>
          );
        })}
      </Rows>
      {list.length > most && (
        <div class="act">
          <Btn onClick={onMore}>{`أظهر البقية، ${count(list.length - most, N.file)}`}</Btn>
        </div>
      )}
    </>
  );
}

/** Only what can be proved, and next to it the one thing that mends it. */
function Health({ p, d }: { p: Project; d: Dossier }) {
  const list = looks(d),
    act = (c: Check) =>
      c.act === "connect" ? (
        <Btn href={toProject(p.id, "notes", {}, "connect")}>عرّف Claude بها</Btn>
      ) : c.id === "gap" ? (
        <Btn
          onClick={() =>
            write(p.id, {
              text: `ادمج الفرع ${d.branch} في ${d.repo.base} بعد التأكد من عدم وجود تعارض، أو اكتب في بداية ملفات ${d.repo.base} أن العمل الأحدث في ${d.branch}.`,
            })
          }
        >
          اطلب دمجه
        </Btn>
      ) : c.id === "handoff" ? (
        <Btn onClick={() => write(p.id, { text: "حدّث ملف التسليم بما أُنجز بعد آخر تسليم، واكتب الخطوة التالية." })}>اطلب تحديثه</Btn>
      ) : null;
  return (
    <Screen
      title="سلامة الملفات"
      say={list.length ? "ما وجده الموقع عند قراءة الملفات، وما يصلحه." : "الروابط بين الملفات سليمة، والتسليم محدّث."}
    >
      {list.map((c) => (
        <section class="group check" key={c.id}>
          <h2>{c.title}</h2>
          <p class="soft">{c.text}</p>
          {act(c)}
          {!!c.places?.length && (
            <Rows>
              {c.places.slice(0, 8).map((x) => (
                <Row key={x.path + x.line + x.text} href={toFile(p.id, x.path, x.line)} say={d.docs.get(x.path)?.title}>
                  {x.text}
                </Row>
              ))}
            </Rows>
          )}
          {(c.places?.length ?? 0) > 8 && <p class="quiet">{`وبقي ${countOf(c.places!.length - 8, N.item)}.`}</p>}
        </section>
      ))}
    </Screen>
  );
}
