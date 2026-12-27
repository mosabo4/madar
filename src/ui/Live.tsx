import type { ComponentChildren } from "preact";
import { useMemo } from "preact/hooks";
import { codesOf, cutCodes, type Code } from "../memory/codes";
import type { Dossier } from "../memory/dossier";
import { pageOf, recordOf } from "../state/links";
import { hush, peekSoon } from "../state/overlay";
import { toFile, toProject } from "../state/route";

/** Where a code leads inside the site. */
export function placeOf(project: string, c: Code): string {
  if (c.kind === "question") return toProject(project, "questions", { id: c.id });
  if (c.kind === "decision") return toProject(project, "decisions", { id: c.id });
  if (c.kind === "note") return toProject(project, "notes", { id: c.id });
  if (c.kind === "ref") return toProject(project, "refs", { id: c.id });
  return toFile(project, c.place.path, c.place.line);
}
/** A code such as Q-007: the pointer resting on it shows what it stands for, a click goes there. */
export const CodeMark = ({ project, code }: { project: string; code: Code }) => (
  <a
    class="live"
    href={placeOf(project, code)}
    onPointerEnter={(e) => {
      if (e.pointerType === "mouse") peekSoon({ project, code: code.id, box: e.currentTarget.getBoundingClientRect() });
    }}
    onPointerLeave={hush}
    onClick={hush}
  >
    {code.id}
  </a>
);
/** A number such as 4-3 or 12:30, and a code such as Q-061, do not break at the end of a line. */
const PAIR = /(\d+(?:[-–/:]\d+)+|[A-Z]{1,5}\d*-[A-Z]*\d+)/;
export const whole = (t: string) =>
  PAIR.test(t)
    ? t.split(PAIR).map((x, i) =>
        i % 2 ? (
          <span key={i} class="whole">
            {x}
          </span>
        ) : (
          x
        ),
      )
    : t;
/** The name of a record that leads to its page. */
export function RecLink({ id, children }: { id: string; children?: ComponentChildren }) {
  const r = recordOf(id);
  return r ? (
    <a
      class="link"
      href={pageOf(r)}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") peekSoon({ project: "", rec: r.id, box: e.currentTarget.getBoundingClientRect() });
      }}
      onPointerLeave={hush}
      onClick={hush}
    >
      {children ?? r.title}
    </a>
  ) : (
    <span class="lost" title={`لا يوجد سجل بهذا المعرّف: ${id}`}>
      {children ?? id}
    </span>
  );
}
const NAMED = /\[\[([a-z][a-z0-9-]+)(?:\|([^\]\n]*))?\]\]/;
/** Cuts out [[id]] and [[id|words]]; what is left between them is drawn by `rest`. */
export function named(text: string, rest: (s: string) => ComponentChildren): ComponentChildren {
  if (!text.includes("[[")) return rest(text);
  const x = text.split(NAMED),
    out: ComponentChildren[] = [];
  for (let i = 0; i < x.length; i += 3) {
    if (x[i]) out.push(<span key={i}>{rest(x[i]!)}</span>);
    if (x[i + 1])
      out.push(
        <RecLink key={i + 1} id={x[i + 1]!}>
          {x[i + 2] || undefined}
        </RecLink>,
      );
  }
  return out;
}
/** A line of a memory with its codes and its links alive. */
export function Live({ text, d, project, skip }: { text: string; d?: Dossier | undefined; project: string; skip?: string }) {
  const cut = useMemo(() => (d ? codesOf(d) : undefined), [d]);
  return (
    <>
      {named(text, (t) =>
        cut
          ? cutCodes(t, cut).map((p, i) =>
              p.code && p.text !== skip ? <CodeMark key={i} project={project} code={p.code} /> : whole(p.text),
            )
          : whole(t),
      )}
    </>
  );
}
