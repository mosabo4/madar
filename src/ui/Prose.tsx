import type { ComponentChildren, VNode } from "preact";
import { Square, SquareCheckBig, StickyNote } from "lucide-preact";
import type { Token, Tokens } from "marked";
import { useMemo } from "preact/hooks";
import { codesOf, cutCodes } from "../memory/codes";
import { outside, pathIn, resolve, type Doc, type Dossier } from "../memory/dossier";
import { decode, levelsOf, slug, textOf, type Block } from "../memory/md";
import { safeUrl } from "../memory/refs";
import { pageOfPath } from "../state/links";
import { hush, peekSoon } from "../state/overlay";
import { toFile, toProject, toRecord } from "../state/route";
import { dirOf, unmark } from "../words";
import { CodeMark, named, whole } from "./Live";
import { MemoryPicture, RepoPicture, typeOf } from "./Picture";

/** Markdown drawn from its tokens. Nothing here turns text into HTML, so a file can only ever be read. */
export interface Ink {
  /** the project whose files the links lead to; a record that belongs to the whole memory has none */ d?: Dossier | undefined;
  project: string;
  /** the file the words stand in, counted from the folder of its project, or from the root of the memory */ path: string;
}
/** Where a link leads that leaves the folder of its project, or that stands in no project at all. */
const far = (ink: Ink, href: string) =>
  !ink.d || (ink.d.root !== undefined && outside(ink.path, href)) ? { from: ink.d ? pathIn(ink.d, ink.path) : ink.path } : undefined;
export const isText = (p: string) =>
  /\.(md|markdown|txt|csv|tsv|json|ya?ml|toml|ts|tsx|js|jsx|mjs|cjs|css|html|py|sh|ps1|sql|xml|ini|cfg|env\.example|geojson|qml|swift|kt|java|go|rs|c|h|cpp|cs|rb|php|vue|svelte)$/i.test(
    p,
  ) || /(^|\/)(LICENSE|Dockerfile|Makefile|\.gitignore|\.editorconfig)$/.test(p);

export const FileLink = ({ ink, path, line, children }: { ink: Ink; path: string; line?: number; children: ComponentChildren }) => (
  <a
    href={ink.d?.docs.get(path)?.rec ? toRecord(ink.d.docs.get(path)!.rec!.id) : toFile(ink.project, path, line)}
    class="link"
    onPointerEnter={(e) => {
      if (e.pointerType === "mouse" && ink.d?.docs.has(path))
        peekSoon({ project: ink.project, file: path, box: e.currentTarget.getBoundingClientRect() });
    }}
    onPointerLeave={hush}
    onClick={hush}
  >
    {children}
  </a>
);
function Link({ t, ink }: { t: Tokens.Link; ink: Ink }) {
  const inner = <Inline ts={t.tokens} ink={ink} flat />,
    away = far(ink, t.href),
    to = resolve(away?.from ?? ink.path, t.href);
  if (!to) {
    const url = safeUrl(t.href);
    return url ? (
      <a href={url} class="link" target="_blank" rel="noreferrer noopener">
        {inner}
      </a>
    ) : (
      <>{inner}</>
    );
  }
  const { d } = ink;
  if (to.path === (away?.from ?? ink.path))
    return (
      <a
        class="link"
        href={`#${to.hash}`}
        onClick={(e) => {
          e.preventDefault();
          document.getElementById(`${ink.path}#${to.hash}`)?.scrollIntoView({ block: "start", behavior: "smooth" });
        }}
      >
        {inner}
      </a>
    );
  const path = to.path.replace(/\/$/, ""),
    line = /^L(\d+)/.exec(to.hash)?.[1],
    page = away && pageOfPath(path, line ? Number(line) : undefined);
  if (page)
    return (
      <a class="link" href={page} {...(page.startsWith("#") ? {} : { target: "_blank", rel: "noreferrer noopener" })}>
        {inner}
      </a>
    );
  if (d && !away && d.entries.some((e) => e.path === path)) {
    const h = to.hash && !line ? d.docs.get(path)?.p.heads.find((x) => x.id === to.hash)?.line : undefined;
    return (
      <FileLink ink={ink} path={path} {...(line ? { line: Number(line) } : h ? { line: h } : {})}>
        {inner}
      </FileLink>
    );
  }
  if (d && !away && d.entries.some((e) => e.path.startsWith(`${path}/`)))
    return (
      <a class="link" href={toProject(ink.project, "files", { dir: path })}>
        {inner}
      </a>
    );
  return (
    <span class="lost" title={`لا يوجد ملف في هذا المسار: ${to.path}`}>
      {inner}
    </span>
  );
}
/** Words with their codes alive. */
const Words = ({ s, ink: { d, project } }: { s: string; ink: Ink }) => (
  <>
    {named(s, (t) =>
      d ? cutCodes(t, codesOf(d)).map((p, i) => (p.code ? <CodeMark key={i} project={project} code={p.code} /> : whole(p.text))) : whole(t),
    )}
  </>
);

export function Inline({ ts, ink, flat }: { ts: Token[]; ink: Ink; flat?: boolean }): VNode {
  return (
    <>
      {ts.map((t, i) => {
        switch (t.type) {
          case "text":
          case "escape": {
            const x = t as Tokens.Text;
            return x.tokens ? (
              <Inline key={i} ts={x.tokens} ink={ink} {...(flat ? { flat } : {})} />
            ) : flat ? (
              decode(x.text)
            ) : (
              <Words key={i} s={decode(x.text)} ink={ink} />
            );
          }
          case "strong":
            return (
              <strong key={i}>
                <Inline ts={(t as Tokens.Strong).tokens} ink={ink} {...(flat ? { flat } : {})} />
              </strong>
            );
          case "em":
            return (
              <em key={i}>
                <Inline ts={(t as Tokens.Em).tokens} ink={ink} {...(flat ? { flat } : {})} />
              </em>
            );
          case "del":
            return (
              <del key={i}>
                <Inline ts={(t as Tokens.Del).tokens} ink={ink} {...(flat ? { flat } : {})} />
              </del>
            );
          case "codespan": {
            const s = decode((t as Tokens.Codespan).text),
              hit = !flat && /[./]/.test(s) ? s.replace(/^\.?\//, "") : "",
              page = hit && !ink.d ? pageOfPath(hit) : undefined;
            return hit && ink.d?.entries.some((e) => e.path === hit) ? (
              <FileLink key={i} ink={ink} path={hit}>
                <code>{s}</code>
              </FileLink>
            ) : page?.startsWith("#") ? (
              <a key={i} class="link" href={page}>
                <code>{s}</code>
              </a>
            ) : (
              <code key={i}>{s}</code>
            );
          }
          case "br":
            return <br key={i} />;
          case "link":
            return <Link key={i} t={t as Tokens.Link} ink={ink} />;
          case "image": {
            const x = t as Tokens.Image,
              away = far(ink, x.href),
              to = resolve(away?.from ?? ink.path, x.href),
              web = safeUrl(x.href);
            return to && typeOf(to.path) ? (
              ink.d && !away ? (
                <RepoPicture key={i} d={ink.d} path={to.path} alt={x.text} />
              ) : (
                <MemoryPicture key={i} path={to.path} alt={x.text} />
              )
            ) : web ? (
              <img key={i} src={web} alt={x.text} loading="lazy" referrerpolicy="no-referrer" />
            ) : (
              <span key={i}>{x.text}</span>
            );
          }
          case "html":
            return /^<br/i.test(t.raw) ? <br key={i} /> : null;
          case "checkbox":
            return null;
          default:
            return <span key={i}>{textOf(t)}</span>;
        }
      })}
    </>
  );
}

function Grid({ t, line, ink, notes }: { t: Tokens.Table; line: number; ink: Ink; notes: Spot }) {
  const heads = t.header.map((c) => textOf(c.tokens).trim()),
    wide = heads.length > 3;
  return (
    <div class={`grid${wide ? " wide" : ""}`} dir={dirOf(heads.join(" "))}>
      <table>
        <thead>
          <tr>
            {t.header.map((c, i) => (
              <th key={i} scope="col">
                <Inline ts={c.tokens} ink={ink} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.rows.map((r, i) => (
            <tr key={i} data-line={line + 2 + i} class={notes.target === line + 2 + i ? "target" : undefined}>
              {r.map((c, j) => {
                const s = textOf(c.tokens);
                return (
                  <td key={j} data-head={heads[j]} dir={dirOf(s)}>
                    {j === 0 && <Flag at={line + 2 + i} notes={notes} />}
                    <Inline ts={c.tokens} ink={ink} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Items({ t, line, ink, notes }: { t: Tokens.List; line: number; ink: Ink; notes: Spot }) {
  let at = line;
  const kids = t.items.map((it, i) => {
    const here = at;
    at += (it.raw.match(/\n/g) ?? []).length;
    const s = textOf(it.tokens);
    return (
      <li
        key={i}
        data-line={here}
        dir={dirOf(s)}
        class={[it.task && "task", it.checked && "done", notes.target === here && "target"].filter(Boolean).join(" ") || undefined}
      >
        {it.task && (it.checked ? <SquareCheckBig size={19} aria-label="منجز" /> : <Square size={19} aria-label="لم ينجز" />)}
        <Flag at={here} notes={notes} />
        {it.tokens.map((k, j) =>
          k.type === "text" ? (
            <span key={j}>
              <Inline ts={(k as Tokens.Text).tokens ?? [k]} ink={ink} />
            </span>
          ) : k.type === "checkbox" ? null : (
            <Piece key={j} b={{ t: k, line: here }} ink={ink} notes={NONE} />
          ),
        )}
      </li>
    );
  });
  return t.ordered ? <ol start={Number(t.start) || 1}>{kids}</ol> : <ul>{kids}</ul>;
}
/** Which lines carry a note of the reader, and which line was asked for. */
export interface Spot {
  target?: number | undefined;
  at: Map<number, string[]>;
  open(ids: string[]): void;
}
const NONE: Spot = { at: new Map(), open: () => undefined };
const Flag = ({ at, notes }: { at: number; notes: Spot }) => {
  const ids = notes.at.get(at);
  return ids ? (
    <button
      type="button"
      class="stick"
      onClick={() => notes.open(ids)}
      aria-label={`ملاحظتك ${ids.join("، ")}`}
      title={`ملاحظتك ${ids.join("، ")}`}
    >
      <StickyNote size={14} aria-hidden />
    </button>
  ) : null;
};

const FLAT: ReadonlyMap<number, number> = new Map();

function Piece({ b, ink, notes, levels = FLAT }: { b: Block; ink: Ink; notes: Spot; levels?: ReadonlyMap<number, number> }): VNode | null {
  const { t, line } = b,
    cls = notes.target === line ? "target" : undefined;
  switch (t.type) {
    case "heading": {
      const x = t as Tokens.Heading,
        s = textOf(x),
        H = `h${levels.get(line) ?? 2}` as "h2";
      return (
        <H id={`${ink.path}#${slug(s)}`} data-line={line} dir={dirOf(s)} class={cls}>
          <Flag at={line} notes={notes} />
          <Inline ts={x.tokens} ink={ink} />
        </H>
      );
    }
    case "paragraph":
    case "text": {
      const ts = (t as Tokens.Paragraph).tokens ?? [t];
      return (
        <p data-line={line} dir={dirOf(textOf(ts))} class={cls}>
          <Flag at={line} notes={notes} />
          <Inline ts={ts} ink={ink} />
        </p>
      );
    }
    case "list":
      return <Items t={t as Tokens.List} line={line} ink={ink} notes={notes} />;
    case "table":
      return <Grid t={t as Tokens.Table} line={line} ink={ink} notes={notes} />;
    case "code": {
      // a chain of steps that is written in Arabic reads from the right, also between ```
      const s = (t as Tokens.Code).text;
      return (
        <pre dir={dirOf(s, "ltr")} data-line={line}>
          <code>{s}</code>
        </pre>
      );
    }
    case "blockquote": {
      const x = t as Tokens.Blockquote;
      return (
        <blockquote data-line={line} dir={dirOf(textOf(x))} class={cls}>
          {x.tokens.map((k, i) => (
            <Piece key={i} b={{ t: k, line }} ink={ink} notes={NONE} />
          ))}
        </blockquote>
      );
    }
    case "hr":
      return <hr />;
    default:
      return null;
  }
}
export function Blocks({ blocks, ink, notes = NONE }: { blocks: Block[]; ink: Ink; notes?: Spot }) {
  const levels = useMemo(() => levelsOf(blocks), [blocks]);
  return (
    <div class="prose">
      {blocks.map((b, i) => (
        <Piece key={i} b={b} ink={ink} notes={notes} levels={levels} />
      ))}
    </div>
  );
}
/** A whole file. Its first heading is the title of the page and is not said twice. */
export function Page({ doc, ink, notes }: { doc: Doc; ink: Ink; notes?: Spot }) {
  const bs = doc.p.blocks,
    first = bs[0],
    skip = first?.t.type === "heading" && unmark(textOf(first.t)).trim() === doc.title;
  return <Blocks blocks={skip ? bs.slice(1) : bs} ink={ink} {...(notes ? { notes } : {})} />;
}
