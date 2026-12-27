import { useEffect, useMemo, useState } from "preact/hooks";
import type { Rec } from "../core/memory";
import { reach, str, strings } from "../core/memory";
import { colorsOf, tokensIn, type Token } from "../core/tokens";
import { parse } from "../memory/md";
import { brief, waitsForYou, wordOf } from "../memory/tell";
import { central, memory, settings } from "../state/central";
import { pageOf } from "../state/links";
import { source } from "../state/store";
import { Found, Row } from "./bits";
import { MemoryPicture, typeOf } from "./Picture";
import { Blocks, type Ink } from "./Prose";

/** What every page shows of a record in the same way: its line in a list, its words, its colours, its picture. */
export const picturesOf = (r: Rec): string[] =>
  strings(r.data.pictures)
    .filter((p) => typeOf(p) && !p.includes(":"))
    .map((p) => reach(r.path, p));

export function RecRow({ r, q = "", say, value }: { r: Rec; q?: string; /** another second line */ say?: string; value?: string }) {
  const m = memory.value,
    word = value ?? wordOf(m, r, settings()),
    // an identity is told by its colours and by the project it was made for
    under = say ?? ((r.type === "identity" && m.records.get(r.project)?.title) || brief(m, r)),
    [pic] = picturesOf(r);
  return (
    <Row
      href={pageOf(r)}
      star={`rec:${r.id}`}
      value={word}
      hot={waitsForYou(r) && r.type === "task" && !!word}
      say={under ? <Found text={under} q={q} /> : undefined}
      side={r.type === "identity" ? <Swatches r={r} most={5} /> : pic ? <MemoryPicture path={pic} alt="" class="thumb" /> : undefined}
    >
      {q ? <Found text={r.title} q={q} /> : r.title}
    </Row>
  );
}

/** The words of a file of the memory, read when they are needed. */
export function useText(path: string | undefined): { text?: string; lost: boolean } {
  const c = central.value,
    e = path ? c?.at.get(path) : undefined,
    here = path ? (c?.files.get(path) ?? c?.docs.get(path)) : undefined,
    [s, set] = useState<{ sha: string; text?: string }>({ sha: "" }),
    sha = e?.sha;
  useEffect(() => {
    if (!c || !sha || here?.sha === sha || sha.startsWith("here-") || s.sha === sha) return;
    let on = true;
    source.value?.text(c.full, sha).then(
      (text) => on && set({ sha, text }),
      () => on && set({ sha }),
    );
    return () => {
      on = false;
    };
  }, [sha]);
  const text = here && here.sha === sha ? here.text : s.sha && s.sha === sha ? s.text : undefined;
  return { ...(text !== undefined ? { text } : {}), lost: !!path && (!sha || (s.sha === sha && s.text === undefined && !here)) };
}
/** The file that holds the values of an identity. */
export const tokensPath = (r: Rec): string => reach(r.path, str(r.data.tokens) || "tokens.json");
export function useTokens(r: Rec | undefined) {
  const has = r?.type === "identity" && central.value?.at.has(tokensPath(r)),
    { text } = useText(has ? tokensPath(r) : undefined);
  return useMemo(() => (text ? tokensIn(text) : []), [text]);
}
/** The colours that tell an identity apart: no two that look alike, and the strong ones before the greys. */
function telling(list: readonly Token[], most: number): Token[] {
  const rgb = (t: Token) =>
      /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i
        .exec(t.value)
        ?.slice(1)
        .map((x) => parseInt(x, 16)),
    seen = list.flatMap((t) => {
      const c = rgb(t);
      return c ? [{ t, c, chroma: Math.max(...c) - Math.min(...c) }] : [];
    }),
    out: typeof seen = [];
  for (const x of [...seen].sort((a, b) => b.chroma - a.chroma))
    if (out.length < most && out.every((y) => Math.hypot(...x.c.map((v, i) => v - y.c[i]!)) > 48)) out.push(x);
  return seen.filter((x) => out.includes(x)).map((x) => x.t);
}
export function Swatches({ r, most }: { r: Rec; most: number }) {
  const list = telling(colorsOf(useTokens(r)), most);
  return list.length ? (
    <span class="chips" aria-hidden>
      {list.map((c, i) => (
        <i key={i} style={{ backgroundColor: c.value }} />
      ))}
    </span>
  ) : null;
}

/** The passages of a record. Links in them count from the file it stands in. */
export function Words({ r }: { r: Rec }) {
  const blocks = useMemo(() => parse(r.body).blocks, [r.body]),
    ink: Ink = { project: "", path: r.path };
  return r.body.trim() ? <Blocks blocks={blocks} ink={ink} /> : null;
}
