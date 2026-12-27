import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Commit } from "../github/types";
import { enc } from "../github/live";
import { bare, mentionsOf } from "../memory/codes";
import { headOf, pathIn, type Dossier } from "../memory/dossier";
import type { Project } from "../memory/load";
import { cardOf } from "../memory/refs";
import { write } from "../state/overlay";
import { go, route, stop, toChange, toFile, toProject } from "../state/route";
import { sample, source } from "../state/store";
import { N, ago, clean, clip, count, countOf, dirOf, size } from "../words";
import { Btn, Empty, Row, Rows, useKept } from "../ui/bits";
import { typeOf, useRepoPicture } from "../ui/Picture";
import { Page, isText, type Spot } from "../ui/Prose";
import { RefPicture } from "../ui/RefPicture";
import { Screen } from "../ui/Screen";

/** Lines of this file that the reader wrote a note about: line → notes. */
const spotsOf = (d: Dossier, path: string): Map<number, string[]> => {
  const m = new Map<number, string[]>();
  for (const n of d.notes)
    for (const a of n.about) {
      const x = /^(.*)#L(\d+)$/.exec(a);
      if (x?.[1] === path) m.set(Number(x[2]), [...(m.get(Number(x[2])) ?? []), n.id]);
    }
  return m;
};

/** One file, read like a page of a book. What can be done with it stands after its last line. */
export function FilePage({ p, d, path }: { p: Project; d: Dossier; path: string }) {
  const r = route.value,
    line = (r.page === "project" && Number(r.q.line)) || undefined,
    doc = d.docs.get(path),
    entry = d.entries.find((e) => e.path === path),
    text = isText(path) && !!entry && entry.size < 900_000,
    body = useRef<HTMLDivElement>(null),
    back = useRef(stop().top > 0).current,
    [src, setSrc] = useState<string | null>(null),
    [lost, setLost] = useState(""),
    [moves, setMoves] = useState<Commit[]>([]),
    [open, setOpen] = useKept<"" | "past" | "near">("open", ""),
    [list, setList] = useState(false);
  const spots = useMemo<Spot>(
      () => ({ at: spotsOf(d, path), open: (ids) => go(toProject(p.id, "notes", { id: ids[0]! })), ...(line ? { target: line } : {}) }),
      [d, path, line],
    ),
    card = useMemo(() => (doc?.role === "card" ? cardOf(path, doc.p) : undefined), [doc]),
    near = useMemo(() => mentionsOf(d, path), [d, path]),
    url = `${d.repo.url}/blob/${enc(d.branch)}/${enc(pathIn(d, path))}`,
    heads = doc?.p.heads.filter((h) => h.depth > 1 && h.depth < 4) ?? [],
    title = doc?.title ?? path.split("/").at(-1)!;
  useEffect(() => {
    let on = true;
    const s = source.value;
    if (!s || !entry) return;
    s.commits(d.repo.full, { ref: headOf(d), path: pathIn(d, path), size: 30 })
      .then((c) => on && setMoves(c))
      .catch(() => undefined);
    if (!doc && text)
      s.text(d.repo.full, entry.sha)
        .then((t) => on && setSrc(t))
        .catch((e: Error) => on && setLost(e.message));
    return () => {
      on = false;
    };
  }, [path, entry?.sha]);
  // the line that was asked for stands in the middle of the window
  useEffect(() => {
    if (!line || back) return;
    const t = setTimeout(() => {
      const all = [...(body.current?.querySelectorAll<HTMLElement>("[data-line]") ?? [])];
      all
        .filter((e) => Number(e.dataset.line) <= line)
        .at(-1)
        ?.scrollIntoView({ block: "center" });
    }, 80);
    return () => clearTimeout(t);
  }, [line, !!doc, src === null]);
  if (!entry)
    return (
      <Screen title="لم يعد هذا الملف موجودًا" say="ربما نُقل أو حُذف في آخر تعديل.">
        <div class="act">
          <Btn main href={toProject(p.id, "files")}>
            افتح الملفات
          </Btn>
        </div>
      </Screen>
    );
  return (
    <Screen kind="read" title={title}>
      {moves[0] && <p class="foot">{`آخر تعديل ${ago(moves[0].date)}${moves[0].author ? `، ${moves[0].author}` : ""}`}</p>}
      {heads.length > 5 && (
        <div class="contents">
          <Btn expanded={list} onClick={() => setList(!list)}>
            {list ? "أخفِ المحتويات" : "المحتويات"}
          </Btn>
          {list && (
            <ul>
              {heads.map((h) => (
                <li key={h.id + h.line} class={h.depth > 2 ? "in" : undefined}>
                  <button
                    type="button"
                    dir={dirOf(h.text)}
                    onClick={() => {
                      setList(false);
                      setTimeout(() => document.getElementById(`${path}#${h.id}`)?.scrollIntoView({ block: "start" }), 30);
                    }}
                  >
                    {h.text}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div class="page" ref={body}>
        {card && (
          <div class="figure">
            <RefPicture d={d} r={card} big />
          </div>
        )}
        {doc ? (
          <Page doc={doc} ink={{ d, project: p.id, path }} notes={spots} />
        ) : typeOf(path) ? (
          <Pic d={d} path={path} />
        ) : lost ? (
          <Empty title={lost} />
        ) : src !== null ? (
          <Source src={src} line={line} />
        ) : text ? (
          <p class="soft" role="status">
            يُقرأ الملف
          </p>
        ) : (
          <Empty title="لا يمكن عرض هذا النوع هنا">{`${size(entry.size)}، ${path.split(".").at(-1)}`}</Empty>
        )}
      </div>
      <div class="act">
        <Btn main onClick={() => write(p.id, { about: [path] })}>
          اكتب لـ Claude عنه
        </Btn>
        {moves.length > 0 && (
          <Btn expanded={open === "past"} onClick={() => setOpen(open === "past" ? "" : "past")}>
            تاريخه
          </Btn>
        )}
        {near.length > 0 && (
          <Btn expanded={open === "near"} onClick={() => setOpen(open === "near" ? "" : "near")}>
            {`مذكور في ${countOf(near.length, N.file)}`}
          </Btn>
        )}
        {!sample.value && (
          <Btn href={url} out>
            افتحه في GitHub
          </Btn>
        )}
      </div>
      {open === "past" && (
        <Rows label="تاريخ الملف" class="plain">
          {moves.map((c) => (
            <Row key={c.sha} href={toChange(p.id, c.sha)} value={ago(c.date)}>
              {clean(c.title)}
            </Row>
          ))}
        </Rows>
      )}
      {open === "near" && (
        <Rows label="مذكور في" class="plain">
          {near.slice(0, 30).map((m) => (
            <Row key={m.path} href={toFile(p.id, m.path, m.line)} say={clip(bare(m.text), 180)}>
              {d.docs.get(m.path)?.title}
            </Row>
          ))}
        </Rows>
      )}
      <QuoteButton body={body} onPick={(at, quote) => write(p.id, { about: [`${path}#L${at}`], quote })} />
    </Screen>
  );
}
function Pic({ d, path }: { d: Dossier; path: string }) {
  const { url, lost } = useRepoPicture(d, path);
  return lost ? <Empty title="تعذر فتح الصورة" /> : url ? <img class="fullpic" src={url} alt={path} /> : <span class="ghost picghost" />;
}
const Source = ({ src, line }: { src: string; line: number | undefined }) => {
  const all = src.split("\n"),
    some = all.slice(0, 1500);
  return (
    <>
      <pre class="source" dir="ltr">
        {some.map((l, i) => (
          <span key={i} data-line={i + 1} class={i + 1 === line ? "target" : undefined}>
            {l || " "}
            {"\n"}
          </span>
        ))}
      </pre>
      {all.length > some.length && <p class="foot">{`يُعرض أول ${count(some.length, N.line)}. تجد الباقي في GitHub.`}</p>}
    </>
  );
};

/** Marked words turn into a note about exactly that place. */
function QuoteButton({ body, onPick }: { body: { current: HTMLDivElement | null }; onPick(line: number, quote: string): void }) {
  const [at, setAt] = useState<{ x: number; y: number; line: number; text: string } | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const look = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const s = getSelection(),
          b = body.current;
        if (!s || s.isCollapsed || !b || !s.anchorNode || !b.contains(s.anchorNode)) {
          setAt(null);
          return;
        }
        const text = s.toString().trim(),
          el = (s.anchorNode.nodeType === 1 ? (s.anchorNode as Element) : s.anchorNode.parentElement)?.closest<HTMLElement>("[data-line]");
        if (text.length < 3 || !el) {
          setAt(null);
          return;
        }
        const r = s.getRangeAt(0).getBoundingClientRect();
        setAt({
          x: Math.min(innerWidth - 120, Math.max(120, r.left + r.width / 2)),
          y: r.bottom + 14 > innerHeight - 80 ? r.top - 62 : r.bottom + 14,
          line: Number(el.dataset.line),
          text: clip(text, 700),
        });
      }, 180);
    };
    const hide = () => setAt(null);
    document.addEventListener("selectionchange", look);
    addEventListener("scroll", hide, { passive: true });
    return () => {
      clearTimeout(t);
      document.removeEventListener("selectionchange", look);
      removeEventListener("scroll", hide);
    };
  }, []);
  return (
    at && (
      <button
        type="button"
        class="main quote-it"
        style={{ left: `${at.x}px`, top: `${at.y}px` }}
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => {
          onPick(at.line, at.text);
          getSelection()?.removeAllRanges();
        }}
      >
        اكتب لـ Claude عن هذا
      </button>
    )
  );
}
