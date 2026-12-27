import type { ComponentChildren } from "preact";
import { schemaOf, str, type Origin, type Rec } from "../core/memory";
import { nameOf, type Field } from "../core/schema";
import { farUrl, whoIs, type Fact } from "../memory/tell";
import { central, memory } from "../state/central";
import { pageOfPath, recordOf } from "../state/links";
import { day, dirOf, fullDay } from "../words";
import { Live, RecLink } from "./Live";

/** The fields of a record, each with its own name from its schema and its value in the form a person reads. */
const DAY = /^\d{4}-\d{2}-\d{2}/;
const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
/** An address that leaves the site, or a file of the memory, or simply what stands there. */
export function Where({ at }: { at: string }) {
  const far = farUrl(at),
    path = at.replace(/#.*$/, ""),
    line = /#L(\d+)/.exec(at)?.[1],
    page = !far && !/^https?:/i.test(at) && central.value?.at.has(path) ? pageOfPath(path, line ? Number(line) : undefined) : undefined,
    rec = !far && !page ? recordOf(at) : undefined;
  if (rec) return <RecLink id={rec.id} />;
  if (page)
    return (
      <a class="link" href={page}>
        <span class="ltr">{at}</span>
      </a>
    );
  if (far || /^https?:\/\//i.test(at))
    return (
      <a class="link" href={far ?? at} target="_blank" rel="noreferrer noopener">
        <span class="ltr">{far ? at.replace(/@[0-9a-f]{7,40}(?=:)/, "") : hostOf(at)}</span>
      </a>
    );
  return <span dir={dirOf(at)}>{at}</span>;
}

function One({ field, value, type, name }: { field: Field; value: unknown; type: string; name: string }): ComponentChildren {
  const m = memory.value;
  if (typeof value === "boolean") return value ? "نعم" : "لا";
  if (name === "progress") {
    const { done, of, what } = value as Record<string, unknown>;
    return `${str(done)} من ${str(of)}${what ? ` ${str(what)}` : ""}`;
  }
  if (value && typeof value === "object") {
    const parts = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined && v !== "");
    return parts.map(([k, v], i) => (
      <span key={k}>
        {i > 0 && "، "}
        <One field={field.properties?.[k] ?? {}} value={v} type={type} name={`${name}.${k}`} />
      </span>
    ));
  }
  const s = str(value);
  if (field.enum) return field["x-names"]?.[s] ?? s;
  if (field.format === "id" || recordOf(s)) return <RecLink id={s} />;
  if (field.format === "uri" || name === "assets" || farUrl(s)) return <Where at={s} />;
  if (DAY.test(s) && (field.format === "date" || field.format === "date-time")) return fullDay(s.slice(0, 10));
  if (typeof value === "number") return field.maximum === 5 ? `${s} من 5` : s;
  if (name === "by" || name === "for" || name === "from" || name === "to") return whoIs(m, s);
  if (/^#[0-9a-f]{6}$/i.test(s))
    return (
      <span class="chips">
        <i style={{ backgroundColor: s }} aria-hidden /> <span class="ltr">{s}</span>
      </span>
    );
  return (
    <span dir={dirOf(s)}>
      <Live text={s} project="" />
    </span>
  );
}
export const Facts = ({ list, r }: { list: readonly Fact[]; r: Rec }) => (
  <dl class="facts">
    {list.map(({ key, field, value }) => (
      <div key={key}>
        <dt>{field.title ?? key}</dt>
        {Array.isArray(value) ? (
          value.length > 1 && !field.items?.enum ? (
            <dd>
              <ul>
                {value.map((v, i) => (
                  <li key={i}>
                    <One field={field.items ?? {}} value={v} type={r.type} name={key} />
                  </li>
                ))}
              </ul>
            </dd>
          ) : (
            <dd>
              {value.map((v, i) => (
                <span key={i}>
                  {i > 0 && "، "}
                  <One field={field.items ?? {}} value={v} type={r.type} name={key} />
                </span>
              ))}
            </dd>
          )
        ) : (
          <dd>
            <One field={field} value={value} type={r.type} name={key} />
          </dd>
        )}
      </div>
    ))}
  </dl>
);

/** Who said it, when, and in which words. */
export function Sources({ list }: { list: readonly Origin[] }) {
  const m = memory.value;
  return (
    <ul class="from">
      {list.map((o, i) => (
        <li key={i}>
          {o.quote && <blockquote dir={dirOf(o.quote)}>{o.quote}</blockquote>}
          <p>
            {o.who === "owner" ? "أنت" : o.who === "file" ? "" : whoIs(m, o.who)}
            {o.date && `${o.who === "file" ? "" : "، "}${day(o.date)}`}
            {o.where && (
              <>
                {(o.who !== "file" || o.date) && "، "}
                <Where at={o.where} />
              </>
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}
/** Kind and state in one sentence: «قاعدة إلزامية، معتمدة». */
export function stateOf(r: Rec): { text: string; waits: boolean } {
  const m = memory.value,
    s = schemaOf(m, r);
  return { text: nameOf(s, "status", r.status), waits: s?.properties?.status?.["x-tones"]?.[r.status] === "wait" };
}
