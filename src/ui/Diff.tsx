import { useMemo, useState } from "preact/hooks";
import type { Change } from "../github/types";
import type { Schema } from "../core/schema";
import { fieldsIn, pairs, readable, rowsOf, words } from "../memory/diff";
import { N, count, dirOf } from "../words";
import { Btn } from "./bits";
import { whole } from "./Live";
import { typeOf } from "./Picture";

/** What one change did to one file, word by word. Fields of a record are told by their names, not by how they are written. */
const DID = { added: "جديد", changed: "", removed: "حُذف", renamed: "نُقل" } as const;
export function FileChange({
  f,
  title,
  href,
  open,
  schema,
  name = (x) => x,
}: {
  f: Change;
  title: string;
  /** the file as it is now, at the first line that changed */ href?: ((line?: number) => string | undefined) | undefined;
  open: boolean;
  schema?: Schema | undefined;
  name?: (id: string) => string;
}) {
  const isMd = /\.(md|markdown)$/i.test(f.path),
    every = useMemo(() => (f.patch ? rowsOf(f.patch) : []), [f]),
    { fields, rest } = useMemo(() => fieldsIn(every, isMd ? schema : undefined, name), [every, schema]),
    rows = useMemo(() => (isMd ? readable(rest) : rest), [rest]),
    said = rows.some((r) => r.kind === "in" || r.kind === "out"),
    mates = useMemo(() => pairs(rows), [rows]),
    [all, setAll] = useState(false),
    some = all ? rows : rows.slice(0, 40),
    to = href?.(rows.find((r) => r.kind === "in")?.line);
  return (
    <details class="fchange" open={open}>
      <summary>
        <span class="row-name" dir={dirOf(title)}>
          {title}
        </span>
        <span class="row-value">
          {DID[f.kind] ||
            [f.plus && `أُضيف ${count(f.plus, N.line)}`, f.minus && `حُذف ${count(f.minus, N.line)}`].filter(Boolean).join("، ")}
        </span>
      </summary>
      {fields.length > 0 && (
        <dl class="facts">
          {fields.map((x) => (
            <div key={x.key}>
              <dt>{x.title}</dt>
              <dd dir={dirOf(x.is || x.was)}>
                {x.was && x.is ? (
                  <>
                    <s>{x.was}</s> {x.is}
                  </>
                ) : x.is ? (
                  x.is
                ) : (
                  <s>{x.was}</s>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {said ? (
        <div class={`diff${isMd ? "" : " code"}`} dir={isMd ? undefined : "ltr"}>
          {some.map((r, i) => {
            if (r.kind === "gap") return <span key={i} class="gap" />;
            const m = mates.get(i),
              w =
                m !== undefined
                  ? words(r.kind === "out" ? r.text : rows[m]!.text, r.kind === "out" ? rows[m]!.text : r.text)[
                      r.kind === "out" ? "old" : "new"
                    ]
                  : null;
            return (
              <p key={i} class={`${r.kind}${r.look ? ` ${r.look}` : ""}`} dir={isMd ? dirOf(r.text) : "ltr"}>
                {r.kind === "in" ? <span class="hide">أُضيف: </span> : r.kind === "out" ? <span class="hide">حُذف: </span> : null}
                {w
                  ? w.map((x, k) =>
                      x.hit ? (
                        <b key={k} class={x.text.length < 20 ? "whole" : undefined}>
                          {x.text}
                        </b>
                      ) : (
                        <span key={k}>{whole(x.text)}</span>
                      ),
                    )
                  : whole(r.text) || " "}
              </p>
            );
          })}
        </div>
      ) : (
        !fields.length && <p class="soft">{typeOf(f.path) ? "صورة، ولا يوجد نص يقارن." : "الفرق كبير أو ليس نصًا، ولا يعرضه GitHub هنا."}</p>
      )}
      <div class="act">
        {said && rows.length > some.length && <Btn onClick={() => setAll(true)}>أظهر كل الأسطر</Btn>}
        {f.kind !== "removed" && to && <Btn href={to}>{schema ? "افتح السجل" : "افتح الملف"}</Btn>}
      </div>
    </details>
  );
}
