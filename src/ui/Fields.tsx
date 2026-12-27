import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { Check } from "lucide-preact";
import { find } from "../core/find";
import { all, byDay, schemaOf, str, strings, type Rec } from "../core/memory";
import { titleOf, type Field } from "../core/schema";
import { sayOf } from "../memory/guess";
import { sectionsOf } from "../memory/sections";
import { COLORS } from "../space/tints";
import { memory } from "../state/central";
import { source } from "../state/store";
import { Area, Btn, Find, wayOf } from "./bits";
import { Rating } from "./Acts";

/** One field of a record, drawn from what its schema says about it. A new field in a schema needs nothing here. */
export interface FieldProps {
  name: string;
  field: Field;
  value: unknown;
  set(v: unknown): void;
  type: string;
  fault?: string | undefined;
  focus?: boolean;
  /** the project the record stands in */ project?: string | undefined;
}
const Told = ({ fault, children }: { fault?: string | undefined; children?: ComponentChildren }) =>
  fault ? (
    <p class="err" role="alert">
      {fault}
    </p>
  ) : children ? (
    <p class="foot">{children}</p>
  ) : null;

export function FieldInput(p: FieldProps) {
  const { name, field: f, value, set, type, fault, focus } = p,
    title = f.title ?? name,
    text = str(value);
  if (name === "color") return <Colour title={title} value={text} set={set} />;
  if (name === "for" && type === "task") return <ForWhom title={title} value={text} set={set} />;
  if (name === "section" && p.project) return <InSection title={title} value={text} set={set} project={p.project} />;
  if (name === "hide" && type === "project") return <Hide title={title} value={strings(value)} set={set} />;
  if (f.enum)
    return (
      <Choice title={title} fault={fault} say={sayOf(f.description, f["x-names"]?.[text] ?? text) || (text ? "" : (f.description ?? ""))}>
        <div class="words" role="radiogroup" aria-label={title}>
          {f.enum.map((v) => (
            <button key={v} type="button" role="radio" aria-checked={text === v} onClick={() => set(v)}>
              {f["x-names"]?.[v] ?? v}
            </button>
          ))}
        </div>
      </Choice>
    );
  if (f.type === "boolean")
    return (
      <Choice title={title} fault={fault} say={f.description}>
        <div class="words" role="radiogroup" aria-label={title}>
          {[true, false].map((v) => (
            <button key={String(v)} type="button" role="radio" aria-checked={(value === true) === v} onClick={() => set(v)}>
              {v ? "نعم" : "لا"}
            </button>
          ))}
        </div>
      </Choice>
    );
  if (f.type === "integer" && f.minimum === 1 && f.maximum === 5)
    return (
      <Choice title={title} fault={fault} say={f.description}>
        <Rating value={typeof value === "number" ? value : 0} onPick={(n) => set(n || undefined)} />
      </Choice>
    );
  if (f.type === "array") return <Many {...p} />;
  if (f.type === "object") return <Group {...p} />;
  if (f.format === "id")
    return (
      <Choice title={title} fault={fault} say={f.description}>
        <RecPick to={f["x-to"] ?? []} value={text ? [text] : []} onPick={(ids) => set(ids[0] ?? "")} label={title} />
      </Choice>
    );
  const long = f.format === "long" || f["x-body"],
    common = { value: text, "aria-invalid": fault ? true : undefined };
  return (
    <div class="one">
      <label class="label">
        {title}
        {long ? (
          <Area
            {...common}
            onInput={set}
            rows={f["x-body"] ? 3 : 1}
            {...(focus ? { focus: true } : {})}
            class={f["x-body"] ? "tall" : ""}
          />
        ) : (
          <input
            {...common}
            class={`field${f.format === "uri" ? " ltr" : ""}`}
            type={
              f.format === "date" ? "date" : f.format === "uri" ? "url" : f.type === "number" || f.type === "integer" ? "number" : "text"
            }
            dir={f.format ? undefined : wayOf(text)}
            {...(name === "full" ? { list: "repos-here", spellcheck: false } : {})}
            {...(f.minimum !== undefined ? { min: f.minimum } : {})}
            {...(f.maximum !== undefined ? { max: f.maximum } : {})}
            autoFocus={!!focus}
            autocomplete="off"
            onInput={(e) => {
              const v = e.currentTarget.value;
              set(f.type === "number" || f.type === "integer" ? (v === "" ? undefined : Number(v)) : v);
            }}
          />
        )}
      </label>
      {name === "full" && <Repos />}
      <Told fault={fault}>{long ? "" : f.description}</Told>
    </div>
  );
}
const Choice = ({
  title,
  fault,
  say,
  children,
}: {
  title: string;
  fault?: string | undefined;
  say?: string | undefined;
  children: ComponentChildren;
}) => (
  <fieldset>
    <legend>{title}</legend>
    {children}
    <Told fault={fault}>{say}</Told>
  </fieldset>
);

/** A list: ticks, names of records, small groups, or one thing on every line. */
function Many({ name, field: f, value, set, type, fault }: FieldProps) {
  const title = f.title ?? name,
    it = f.items ?? {},
    list = Array.isArray(value) ? value : value ? [value] : [],
    [lines, setLines] = useState(() => list.map(str).join("\n"));
  if (it.enum)
    return (
      <Choice title={title} fault={fault} say={f.description}>
        <div class="words" role="group" aria-label={title}>
          {it.enum.map((v) => {
            const on = list.includes(v);
            return (
              <button key={v} type="button" aria-pressed={on} onClick={() => set(on ? list.filter((x) => x !== v) : [...list, v])}>
                {on && <Check size={17} strokeWidth={2} aria-hidden />}
                {it["x-names"]?.[v] ?? v}
              </button>
            );
          })}
        </div>
      </Choice>
    );
  if (it.format === "id")
    return (
      <Choice title={title} fault={fault} say={f.description}>
        <RecPick to={it["x-to"] ?? []} value={list.map(str)} many onPick={set} label={title} />
      </Choice>
    );
  if (it.type === "object")
    return (
      <fieldset>
        <legend>{title}</legend>
        {list.map((v, i) => (
          <div class="part" key={i}>
            {Object.entries(it.properties ?? {}).map(([k, x]) => (
              <FieldInput
                key={k}
                name={k}
                field={x}
                type={type}
                value={(v as Record<string, unknown>)[k]}
                set={(n) => set(list.map((y, j) => (j === i ? { ...(y as object), [k]: n } : y)))}
              />
            ))}
            <Btn onClick={() => set(list.filter((_, j) => j !== i))}>{`أزل ${it.title ?? "هذا"}`}</Btn>
          </div>
        ))}
        <Btn onClick={() => set([...list, {}])}>{`أضف ${it.title ?? "سطرًا"}`}</Btn>
        <Told fault={fault}>{f.description}</Told>
      </fieldset>
    );
  return (
    <div class="one">
      <label class="label">
        {title}
        <Area
          value={lines}
          rows={1}
          class={it.format === "uri" ? "ltr" : ""}
          placeholder="كل واحد في سطر"
          onInput={(v) => {
            setLines(v);
            set(
              v
                .split("\n")
                .map((x) => x.replace(/^[-•]\s*/, "").trim())
                .filter(Boolean),
            );
          }}
        />
      </label>
      <Told fault={fault}>{f.description}</Told>
    </div>
  );
}
function Group({ name, field: f, value, set, type, fault }: FieldProps) {
  const had = (value ?? {}) as Record<string, unknown>;
  return (
    <fieldset>
      <legend>{f.title ?? name}</legend>
      <div class="part">
        {Object.entries(f.properties ?? {}).map(([k, x]) => (
          <FieldInput key={k} name={k} field={x} type={type} value={had[k]} set={(n) => set({ ...had, [k]: n })} />
        ))}
      </div>
      <Told fault={fault}>{f.description}</Told>
    </fieldset>
  );
}

const FEW = 13;
/** Names records by their titles. Where there are only a few they stand there to choose from; otherwise they are looked for. */
export function RecPick({
  to,
  value,
  many,
  onPick,
  label,
}: {
  /** kinds; empty: any */ to: readonly string[];
  value: readonly string[];
  many?: boolean;
  onPick(ids: string[]): void;
  label: string;
}) {
  const m = memory.value,
    [q, setQ] = useState(""),
    pool = to.length ? to.flatMap((t) => all(m, t)).filter((r) => !["archived", "old"].includes(r.status)) : [],
    few = pool.length > 0 && pool.length <= FEW,
    on = (id: string) => value.includes(id),
    flip = (id: string) => onPick(on(id) ? value.filter((x) => x !== id) : many ? [...value, id] : [id]),
    hits: Rec[] = few
      ? []
      : q.trim()
        ? find(m, q, to.length ? { types: [...to] } : {}, 30).flatMap((h) => (h.rec && !on(h.rec.id) ? [h.rec] : []))
        : [...pool].sort(byDay).filter((r) => !on(r.id));
  if (few)
    return (
      <div class="words" role={many ? "group" : "radiogroup"} aria-label={label}>
        {[...pool]
          .sort((a, b) => Number(a.data.order ?? 1e6) - Number(b.data.order ?? 1e6))
          .map((r) =>
            many ? (
              <button key={r.id} type="button" aria-pressed={on(r.id)} onClick={() => flip(r.id)}>
                {on(r.id) && <Check size={17} strokeWidth={2} aria-hidden />}
                {r.title}
              </button>
            ) : (
              <button key={r.id} type="button" role="radio" aria-checked={on(r.id)} onClick={() => flip(r.id)}>
                {r.title}
              </button>
            ),
          )}
      </div>
    );
  return (
    <div class="recpick">
      {value.length > 0 && (
        <ul>
          {value.map((id) => (
            <li key={id}>
              <span>{m.records.get(id)?.title ?? id}</span>
              <Btn onClick={() => flip(id)}>أزله</Btn>
            </li>
          ))}
        </ul>
      )}
      {(many || !value.length) && (
        <>
          <Find value={q} onInput={setQ} label={`ابحث عن ${label}`} />
          {hits.length > 0 && (q.trim() || to.length > 0) && (
            <ul class="hits">
              {hits.slice(0, q.trim() ? 7 : 4).map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => {
                      flip(r.id);
                      setQ("");
                    }}
                  >
                    {r.title}
                    {to.length !== 1 && <small>{titleOf(schemaOf(m, r))}</small>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function ForWhom({ title, value, set }: { title: string; value: string; set(v: string): void }) {
  const list = [["", "أي وكيل"], ["owner", "أنا"], ...all(memory.value, "agent").map((a) => [a.id, a.title])] as [string, string][];
  return (
    <Choice title={title}>
      <div class="words" role="radiogroup" aria-label={title}>
        {list.map(([id, name]) => (
          <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => set(id)}>
            {name}
          </button>
        ))}
      </div>
    </Choice>
  );
}
/** The sections a project has already. A new one is made on the page of its sections. */
function InSection({ title, value, set, project }: { title: string; value: string; set(v: string): void; project: string }) {
  const m = memory.value,
    p = m.records.get(project),
    names = [...new Set([...(p ? sectionsOf(m, p).map((x) => x.title) : []), ...(value ? [value] : [])])];
  return (
    <Choice title={title}>
      <div class="words" role="radiogroup" aria-label={title}>
        {["", ...names].map((x) => (
          <button key={x} type="button" role="radio" aria-checked={value === x} onClick={() => set(x)}>
            {x || "بلا قسم"}
          </button>
        ))}
      </div>
    </Choice>
  );
}
function Hide({ title, value, set }: { title: string; value: string[]; set(v: string[]): void }) {
  const m = memory.value;
  return (
    <Choice title={title} say="أقسام لا يحتاج إليها هذا المشروع. ما كُتب فيها يبقى مكانه.">
      <div class="words" role="group" aria-label={title}>
        {[...m.schemas.values()]
          .filter((s) => s["x-place"] === "project" || s["x-place"] === "any")
          .map((s) => {
            const on = value.includes(s.$id);
            return (
              <button
                key={s.$id}
                type="button"
                aria-pressed={on}
                onClick={() => set(on ? value.filter((x) => x !== s.$id) : [...value, s.$id])}
              >
                {on && <Check size={17} strokeWidth={2} aria-hidden />}
                {s["x-plural"] ?? s.title}
              </button>
            );
          })}
      </div>
    </Choice>
  );
}
function Colour({ title, value, set }: { title: string; value: string; set(v: string): void }) {
  return (
    <fieldset>
      <legend>{title}</legend>
      <div class="swatches" role="radiogroup" aria-label={title}>
        {COLORS.map((c, i) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={value.toLowerCase() === c.toLowerCase()}
            aria-label={`اللون ${i + 1}`}
            onClick={() => set(c)}
          >
            <i style={{ "--tint": c }}>{value.toLowerCase() === c.toLowerCase() && <Check size={18} strokeWidth={2.4} aria-hidden />}</i>
          </button>
        ))}
      </div>
    </fieldset>
  );
}
/** The names of the repositories this key can see, offered while one is typed. */
function Repos() {
  const [list, set] = useState<string[]>([]);
  useEffect(() => {
    source.value
      ?.repos()
      .then((l) => set(l.map((r) => r.full)))
      .catch(() => undefined);
  }, []);
  return (
    <datalist id="repos-here">
      {list.map((x) => (
        <option key={x} value={x} />
      ))}
    </datalist>
  );
}
