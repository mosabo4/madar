import { useEffect, useState } from "preact/hooks";
import type { ApiError } from "../github/types";
import type { Data } from "../core/front";
import { byOwner, type Spot } from "../core/make";
import { all, folderOf, reach, schemaOf, str, strings, type Rec } from "../core/memory";
import { bodyField, faultsOf, leadOf, titleOf, type Fault as Wrong, type Schema } from "../core/schema";
import { guess } from "../memory/guess";
import { titleFrom } from "../memory/notes";
import { sectionsOf } from "../memory/sections";
import { memory } from "../state/central";
import { pageOf, recordOf, slugFor } from "../state/links";
import { forget, keep, recall } from "../state/local";
import { amend, keepNow, makeNow, sortOut, takeBack, why, type Fate } from "../state/records";
import { setQuery, toForm, toRecord, type Query } from "../state/route";
import { stay } from "../state/stay";
import { say } from "../state/toast";
import { isoDay } from "../words";
import { Locked, isHer } from "../ui/Acts";
import { Btn, Fault, Row, Rows, still, useKept } from "../ui/bits";
import { Catch } from "../ui/Catch";
import { FieldInput } from "../ui/Fields";
import { Screen } from "../ui/Screen";
import { usePics } from "../ui/usePics";

/** Adding something to the memory: what kind of thing it is, and then only the fields that kind asks for. */
const ORDER = [
    "idea",
    "task",
    "rule",
    "decision",
    "note",
    "lesson",
    "resource",
    "showcase",
    "issue",
    "question",
    "identity",
    "pattern",
    "exception",
    "project",
    "domain",
    "agent",
  ],
  /** written by assistants, or made in a page of their own */ OTHERS = new Set([
    "session",
    "handoff",
    "review",
    "inbox",
    "profile",
    "record",
  ]);
/** The kinds that can stand in this place: anywhere, in one project, or in one area. */
export function kindsFor(at: { project?: Rec | undefined; domain?: Rec | undefined }): Schema[] {
  const place = (s: Schema) =>
    at.project
      ? s["x-place"] === "any" || s["x-place"] === "project" || (s["x-place"] === "root" && !!s.properties?.project)
      : at.domain
        ? s["x-place"] === "any" || (s["x-folder"] ?? "").startsWith(`${folderOf(at.domain.path)}/`)
        : true;
  return [...memory.value.schemas.values()]
    .filter((s) => !OTHERS.has(s.$id) && place(s))
    .sort((a, b) => (ORDER.indexOf(a.$id) + 1 || 99) - (ORDER.indexOf(b.$id) + 1 || 99));
}
export const sectionNames = (project: string): string[] => {
  const m = memory.value,
    p = m.records.get(project);
  return p ? sectionsOf(m, p).map((x) => x.title) : [];
};
export const projectBy = (slug: string | undefined) =>
  slug ? all(memory.value, "project").find((r) => slugFor(r.id) === slug || r.id === slug) : undefined;

export function Form({ type, q }: { type: string; q: Query }) {
  const from = q.from ? recordOf(q.from) : undefined,
    s = memory.value.schemas.get(type);
  if (why.value)
    return (
      <Screen
        title="لا يمكن الإضافة الآن"
        say={why.value === "past" ? "تقرأ الذاكرة كما كانت في يوم سابق." : why.value === "reading" ? "ما زالت الذاكرة تُقرأ." : undefined}
      >
        <Locked />
      </Screen>
    );
  if (!type || !s) return <Kinds q={q} from={from} />;
  return <New key={type} s={s} q={q} from={from} />;
}

function Kinds({ q, from }: { q: Query; from: Rec | undefined }) {
  const project = projectBy(q.p),
    domain = q.d ? recordOf(q.d) : undefined,
    likely = from ? guess(memory.value, `${from.title}\n${from.body}`).types : [],
    list = kindsFor({ project, domain }).sort((a, b) => (likely.indexOf(a.$id) + 1 || 99) - (likely.indexOf(b.$id) + 1 || 99)),
    where = project ?? domain;
  return (
    <Screen
      title={from ? "ما هذا؟" : "ماذا تضيف؟"}
      say={from ? <span dir="auto">{from.text || from.title}</span> : where ? `إلى ${where.title}` : undefined}
    >
      <Rows class="plain">
        {list.map((s) => (
          <Row key={s.$id} href={toForm(s.$id, q)} say={leadOf(s)} value={from && s.$id === likely[0] ? "الأقرب" : undefined}>
            {s.title ?? s.$id}
          </Row>
        ))}
      </Rows>
    </Screen>
  );
}

/** what the page or the memory itself takes care of */
const SILENT = new Set([
    "id",
    "type",
    "certainty",
    "source",
    "by",
    "created",
    "updated",
    "links",
    "aliases",
    "pictures",
    "claimed_by",
    "claimed_at",
    "claim_until",
    "done_at",
    "session",
    "decided",
    "answered",
    "answer",
    "why_rejected",
    "ok",
    "result",
    "became",
    "read",
    "applied",
    "done_by",
    "ended",
    "trace",
  ]),
  /** what the owner adds is approved by that alone */ OWN: Record<string, Data> = {
    rule: { status: "approved", kind: "default" },
    decision: { status: "approved" },
    idea: { status: "kept" },
    exception: { status: "approved" },
    identity: { status: "current" },
  };
const day = () => isoDay(new Date()),
  HERE = "موقع الذاكرة";

function New({ s, q, from }: { s: Schema; q: Query; from: Rec | undefined }) {
  const type = s.$id,
    main = bodyField(s),
    her = isHer(s),
    given = projectBy(q.p),
    fresh = !from && !Object.keys(q).length,
    place = `new:${type}`,
    [values, setValues] = useKept<Data>("values", () => {
      const v: Data = {};
      for (const [k, f] of Object.entries(s.properties ?? {})) if (f.default !== undefined) v[k] = f.default;
      Object.assign(v, OWN[type]);
      for (const [k, x] of Object.entries(q))
        if (!["p", "d", "from"].includes(k) && s.properties?.[k]) v[k] = s.properties[k]!.type === "array" ? [x] : x;
      if (given && s["x-place"] === "root" && s.properties?.project) v.project = given.id;
      if (from) {
        const text = from.body.trim() || from.title,
          link = /https?:\/\/\S+/.exec(text)?.[0];
        v.title = from.title;
        if (main) v[main] = text === from.title ? "" : text;
        if (type === "project") v.about = text;
        if (link && s.properties?.url) v.url = link;
      }
      return { ...v, ...(fresh ? recall<Data>(place, {}) : {}) };
    }),
    [spot, setSpot] = useKept<Spot>("spot", () => {
      if (q.agent) return { agent: q.agent };
      if (given) return { project: given.id };
      if (q.d) return { domain: q.d };
      if (!from) return {};
      const g = guess(memory.value, `${from.title}\n${from.body}`),
        project = from.project || g.project;
      return project ? { project } : g.domain ? { domain: g.domain } : {};
    }),
    shots = usePics(),
    { pics } = shots,
    [faults, setFaults] = useState<Wrong[]>([]),
    [err, setErr] = useState<ApiError | null>(null),
    [busy, setBusy] = useState(false),
    must = s["x-place"] === "project" && !spot.project,
    // a judgement is called after the one it is about
    judged = type === "review" ? recordOf(str(values.agent)) : undefined,
    title = str(values.title).trim() || (judged ? `تقييم: ${judged.title}` : main ? titleFrom(str(values[main])) : "");
  const set = (k: string, v: unknown) => {
    const next = { ...values, [k]: v };
    setValues(next);
    setErr(null);
    setFaults(faults.filter((f) => f.field !== k));
    if (fresh) keep(place, next);
  };
  const save = async () => {
    if (busy) return;
    if (must) {
      setFaults([{ field: "project", what: "missing", text: "اختر المشروع" }]);
      toFault();
      return;
    }
    setBusy(true);
    setErr(null);
    const page = stay();
    const v: Data = {
      ...values,
      title,
      // a section belongs to the project it was chosen in
      ...(spot.project ? {} : { section: undefined }),
      ...(type === "decision" ? { decided: day() } : {}),
      ...(judged ? { date: day() } : {}),
      ...(from ? {} : byOwner(undefined, day(), undefined, HERE)),
    };
    let fate: Fate & { faults: Wrong[] };
    if (from) {
      const had = strings(from.data.pictures).map((p) => `/${reach(from.path, p)}`),
        made = sortOut(
          from.id,
          type,
          { ...v, certainty: "confirmed", ...(had.length ? { pictures: had } : {}) },
          s["x-place"] === "root" ? {} : spot,
        );
      fate = made.faults.length
        ? ({ at: "failed", id: "", faults: made.faults } as unknown as typeof fate)
        : { ...(await keepNow(made.id)), faults: [] };
    } else fate = await makeNow(type, v, s["x-place"] === "root" ? {} : spot, pics);
    setBusy(false);
    if (fate.faults.length) {
      setFaults(fate.faults);
      toFault();
      return;
    }
    if (fate.at === "failed") {
      // the form still holds everything, so nothing of it waits behind the reader's back
      if (!from && !pics.length) takeBack(fate.id);
      setErr(fate.error);
      page.failed(fate.error.message);
      return;
    }
    forget(place);
    say(fate.at === "kept" ? "لا يوجد اتصال. تُحفظ في GitHub حين يعود" : `حُفظ${her ? "ت" : ""} في GitHub`, "good");
    const r = recordOf(fate.id);
    // whoever judged an assistant wants to be back with the assistant, and a new one has to be told of the memory
    page.go(judged ? toRecord(judged.id) : r ? (type === "agent" ? toRecord(r.id, "connect") : pageOf(r)) : "#/", "replace");
  };
  const root = s["x-place"] === "root",
    // a file in the folder of an area belongs to that area already
    skip = new Set([
      ...SILENT,
      ...(root ? [] : ["project"]),
      ...(root || spot.project ? [] : ["domain"]),
      // only a project that has sections of its own asks for one
      ...(!spot.project || !sectionNames(spot.project).length ? ["section"] : []),
      ...(judged ? ["title", "agent", "date", "about"] : []),
    ]);
  return (
    <Screen kind="form" title={`${titleOf(s)} ${her ? "جديدة" : "جديد"}`} say={leadOf(s)}>
      <Catch take={(f) => void shots.add(f)} />
      <form
        class="fields"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Place s={s} spot={spot} set={setSpot} fault={faults.find((f) => f.field === "project" && must)?.text} />
        <Fields s={s} values={values} set={set} faults={faults} skip={skip} project={spot.project} given={Object.keys(q)} />
        {shots.list}
        <Fault e={err} project="" />
        <div class="act">
          <Btn main type="submit" busy={busy} disabled={!title}>
            {her ? "احفظها" : "احفظه"}
          </Btn>
          {!from && s.properties?.pictures && shots.button}
        </div>
      </form>
    </Screen>
  );
}

/** Other values for a record that stands already. */
export function Edit({ r }: { r: Rec }) {
  const s = schemaOf(memory.value, r),
    main = bodyField(s),
    first = (k: string) => (k === main ? r.body.trim() || str(r.data[k]) : r.data[k]),
    [set, setSet] = useKept<Data>("set", {}),
    [faults, setFaults] = useState<Wrong[]>([]),
    [err, setErr] = useState<ApiError | null>(null),
    [busy, setBusy] = useState(false),
    values: Data = { ...r.data, ...(main ? { [main]: first(main) } : {}), ...set };
  if (!s || why.value)
    return (
      <Screen title="لا يمكن التعديل الآن" say={r.title}>
        <Locked />
      </Screen>
    );
  const save = async () => {
    const bad = faultsOf(s, values);
    if (bad.length) {
      setFaults(bad);
      toFault();
      return;
    }
    setBusy(true);
    setErr(null);
    // words that only the owner may change say from then on that they are the owner's
    const page = stay(),
      undo = amend(r.id, {
        ...set,
        ...(Object.keys(set).some((k) => s["x-owner"]?.includes(k)) ? byOwner(r, day(), undefined, HERE) : {}),
      }),
      fate = await keepNow(r.id);
    setBusy(false);
    if (fate.at === "failed") {
      undo();
      setErr(fate.error);
      page.failed(fate.error.message);
      return;
    }
    // somebody else changed the same field in the same moment: both are shown, and nothing says that it was saved
    if (fate.at === "held") {
      page.held();
      return;
    }
    say(fate.at === "kept" ? "لا يوجد اتصال. يُحفظ في GitHub حين يعود" : "حُفظ التعديل في GitHub", "good", { label: "تراجع", run: undo });
    page.go(pageOf(recordOf(r.id) ?? r));
  };
  return (
    <Screen kind="form" title={`عدّل ${titleOf(s)}`} say={r.title}>
      <form
        class="fields"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Fields
          s={s}
          values={values}
          faults={faults}
          set={(k, v) => {
            setSet({ ...set, [k]: v });
            setFaults(faults.filter((f) => f.field !== k));
            setErr(null);
          }}
          skip={
            new Set([
              ...SILENT,
              ...(r.project && s["x-place"] !== "root" ? ["project"] : []),
              ...(r.type === "project" || !r.project || !sectionNames(r.project).length ? ["section"] : []),
            ])
          }
          project={r.project}
        />
        <Fault e={err} project="" />
        <div class="act">
          <Btn main type="submit" busy={busy} disabled={!Object.keys(set).length}>
            احفظ التعديل
          </Btn>
        </div>
      </form>
    </Screen>
  );
}

const filled = (v: unknown) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length);
/** The button that saves stands below, and what is missing may stand far above it. */
function toFault() {
  setTimeout(() => {
    const at = document.querySelector(".fields .err")?.closest(".one, fieldset");
    at?.scrollIntoView({ block: "center", behavior: still() ? "auto" : "smooth" });
    at?.querySelector<HTMLElement>("input, textarea, button")?.focus({ preventScroll: true });
  }, 60);
}
function Fields({
  s,
  values,
  set,
  faults,
  skip,
  project,
  given = [],
}: {
  s: Schema;
  values: Data;
  set(k: string, v: unknown): void;
  faults: readonly Wrong[];
  skip: ReadonlySet<string>;
  /** the project it stands in, by its id */ project: string | undefined;
  /** what the link to this page already said is asked for at once */ given?: readonly string[];
}) {
  const props = s.properties ?? {},
    /** the other field without which this one means nothing */ needs = (k: string) => props[k]!["x-with"] ?? "",
    first = [...(s["x-ask"] ?? ["title"]), ...given],
    asked = Object.keys(props).filter((k) => !skip.has(k) && (!needs(k) || filled(values[k]) || filled(values[needs(k)]))),
    place = (k: string) => first.indexOf(k) + 1 || first.indexOf(needs(k)) + 1.5,
    ask = asked.filter((k) => place(k) > 0.5).sort((a, b) => place(a) - place(b)),
    rest = asked.filter((k) => !ask.includes(k)),
    [more, setMore] = useKept("more", false),
    wrong = (k: string) => {
      const f = faults.find((f) => f.field === k || f.field.startsWith(`${k}.`) || f.field.startsWith(`${k}[`));
      return f && (f.what !== "missing" ? f.text : props[k]!.enum ? "اختر واحدًا منها" : "هذا مطلوب");
    },
    one = (k: string, i?: number) => (
      <FieldInput
        key={k}
        name={k}
        field={props[k]!}
        type={s.$id}
        value={values[k]}
        set={(v) => set(k, v)}
        fault={wrong(k)}
        project={project}
        {...(i === 0 ? { focus: true } : {})}
      />
    ),
    hidden = rest.some((k) => wrong(k));
  useEffect(() => {
    if (hidden) setMore(true);
  }, [hidden]);
  return (
    <>
      {ask.map(one)}
      {more && rest.map((k) => one(k))}
      {!more && rest.length > 0 && (
        <div>
          <Btn onClick={() => setMore(true)}>تفاصيل أكثر</Btn>
        </div>
      )}
    </>
  );
}

/** Where the new record will stand: in one project, in one area, or for everything. */
function Place({ s, spot, set, fault }: { s: Schema; spot: Spot; set(v: Spot): void; fault: string | undefined }) {
  const m = memory.value,
    any = s["x-place"] === "any",
    [open, setOpen] = useState(false);
  if (!any && s["x-place"] !== "project") return null;
  const free = s.$id === "rule" || s.$id === "exception" ? "لكل المشاريع" : "بلا مكان محدد",
    home = m.records.get(spot.project ?? spot.domain ?? ""),
    here = home ? `في ${home.title}` : any ? free : "",
    pick = (v: Spot) => {
      set(v);
      setOpen(false);
      setQuery({ p: "", d: "" });
    },
    word = (r: Rec, v: Spot, on: boolean) => (
      <button key={r.id} type="button" role="radio" aria-checked={on} onClick={() => pick(v)}>
        {r.title}
      </button>
    ),
    order = (a: Rec, b: Rec) => Number(a.data.order ?? 1e6) - Number(b.data.order ?? 1e6);
  if (!open && here)
    return (
      <p class="soft">
        {`${here}. `}
        <Btn onClick={() => setOpen(true)}>غيّر المكان</Btn>
      </p>
    );
  return (
    <fieldset>
      <legend>{any ? "أين يُحفظ؟" : "لأي مشروع؟"}</legend>
      <div class="words" role="radiogroup" aria-label="المكان">
        {any && (
          <button type="button" role="radio" aria-checked={!home} onClick={() => pick({})}>
            {free}
          </button>
        )}
        {[...all(m, "project")].sort(order).map((r) => word(r, { project: r.id }, spot.project === r.id))}
      </div>
      {any && (
        <div class="words" role="radiogroup" aria-label="أو في مجال">
          {[...all(m, "domain")].sort(order).map((r) => word(r, { domain: r.id }, !spot.project && spot.domain === r.id))}
        </div>
      )}
      {fault && (
        <p class="err" role="alert">
          {fault}
        </p>
      )}
    </fieldset>
  );
}
