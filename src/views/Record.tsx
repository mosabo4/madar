import { useEffect, useRef, useState } from "preact/hooks";
import { ImagePlus } from "lucide-preact";
import { knownBy } from "../core/agents";
import { all, inProject, schemaOf, str, type Rec } from "../core/memory";
import { awake, clashesOf, isOver, reachOf, twinsOf } from "../core/rules";
import { nameOf, pluralOf, titleOf } from "../core/schema";
import { find } from "../core/find";
import type { Commit } from "../github/types";
import { factsOf, inLine, tiesOf, waitsForYou, whoIs, type Fact } from "../memory/tell";
import { central, memory, settings } from "../state/central";
import { pageOf, recordOf } from "../state/links";
import { doerOf } from "../state/network";
import { attach, link, waysOf, why } from "../state/records";
import { go, toRecord, toTime } from "../state/route";
import { source } from "../state/store";
import { say } from "../state/toast";
import { N, ago, clip, countOf, dirOf, listed } from "../words";
import { Acts, Locked, isHer, moreActs } from "../ui/Acts";
import { Btn, Empty, Find, Found, Row, Rows } from "../ui/bits";
import { Facts, Sources } from "../ui/Facts";
import { RecLink } from "../ui/Live";
import { Palette } from "../ui/Palette";
import { MemoryPicture } from "../ui/Picture";
import { RecRow, Words, picturesOf } from "../ui/Rec";
import { Screen } from "../ui/Screen";
import { shrink } from "../ui/shrink";
import { AgentPage } from "./Network";
import { Edit } from "./Form";

/** One record of the memory, whatever it is: what it says, what can be done with it, and what it is tied to. */
export function RecordPage({ id, part }: { id: string; part: string }) {
  const r = recordOf(id),
    there = r && (r.type === "project" || r.type === "domain") && !part ? pageOf(r) : "";
  useEffect(() => {
    if (there) go(there, "replace");
  }, [there]);
  if (!r)
    return (
      <Screen title="هذا السجل ليس في الذاكرة" say="ربما حُذف، أو كُتب معرّفه خطأ.">
        <div class="act">
          <Btn main href="#/search">
            ابحث عنه
          </Btn>
        </div>
      </Screen>
    );
  if (there) return <main id="main" />;
  if (part === "edit") return <Edit r={r} />;
  if (part === "history") return <History r={r} />;
  if (part === "link") return <Tie r={r} />;
  if (r.type === "agent") return <AgentPage r={r} part={part} />;
  return <Show r={r} />;
}

const KIND: Record<string, string> = {
  mandatory: "قاعدة إلزامية",
  default: "قاعدة افتراضية",
  preference: "تفضيل",
  reference: "مرجع، وليس أمرًا",
};
/** What it is, where it belongs and how it stands, in one or two sentences. */
function Say({ r }: { r: Rec }) {
  const m = memory.value,
    s = schemaOf(m, r),
    at = settings(),
    kind = r.type === "rule" ? (KIND[str(r.data.kind)] ?? titleOf(s)) : titleOf(s),
    home = r.project || r.domains[0],
    waits = waitsForYou(r),
    over = (r.type === "rule" || r.type === "exception") && r.status === "approved" && isOver(r, at.today),
    state = over
      ? "انتهت مدتها"
      : r.type === "showcase"
        ? nameOf(s, "verdict", r.data.verdict)
        : waits
          ? ""
          : nameOf(s, "status", r.status),
    ask = !waits
      ? ""
      : r.type === "question"
        ? "ينتظر جوابك"
        : r.type === "inbox"
          ? "ينتظر الترتيب"
          : r.type === "task" && r.status === "review"
            ? "تنتظر مراجعتك"
            : `${isHer(s) ? "تنتظر" : "ينتظر"} موافقتك`;
  return (
    <>
      {kind}
      {home ? (
        <>
          {" في "}
          <RecLink id={home} />
        </>
      ) : r.type === "rule" ? (
        " لكل المشاريع"
      ) : null}
      {state && `، ${state}`}
      {"."}
      {ask && <span class="hot">{` ${ask}.`}</span>}
      {!waits && r.certainty === "inferred" && " استُنتجت من الوقائع، ولم تؤكدها بعد."}
    </>
  );
}
const EARLY = new Set(["identity", "resource"]);
const SKIP: Record<string, string[]> = {
  rule: ["kind", "project"],
  question: ["interim", "options", "answer", "project", "result"],
  task: ["result", "project", "sensitive", "ok"],
  showcase: ["verdict", "words", "project"],
};

function Show({ r }: { r: Rec }) {
  const m = memory.value,
    pics = picturesOf(r),
    { first, rest } = factsOf(m, r, ["domain", ...(SKIP[r.type] ?? ["project"])]),
    ties = tiesOf(m, r, [r.project, ...r.domains]).filter((x) => x.type !== "session" || r.type !== "rule"),
    stuck = waysOf(r.id).some((x) => x.clash || x.gone),
    words = r.type === "showcase" ? str(r.data.words) : "";
  return (
    <Screen
      kind={pics.length ? "ref rec" : "rec"}
      title={r.title}
      say={<Say r={r} />}
      {...(pics.length ? { beside: <MemoryPicture path={pics[0]!} alt={r.title} class="pic" /> } : {})}
    >
      {stuck && (
        <p class="err">
          تغيّر هذا السجل في GitHub وأنت تعدّله. <Btn href="#/waiting/clash">اختر ما يبقى</Btn>
        </p>
      )}
      {EARLY.has(r.type) && <Acts r={r} />}
      {words && (
        <p class="yours" dir={dirOf(words)}>
          <span>قلت عنه: </span>
          {words}
        </p>
      )}
      <Words r={r} />
      {!EARLY.has(r.type) && <Acts r={r} />}
      {r.type === "identity" && <Palette r={r} />}
      {first.length > 0 && <Facts list={first} r={r} />}
      {r.type === "rule" && <Reach r={r} />}
      {pics.slice(1).map((p) => (
        <MemoryPicture key={p} path={p} alt={r.title} class="pic" />
      ))}
      <Ties list={ties} />
      <Tail r={r} rest={rest} />
    </Screen>
  );
}
/** The records it is tied to, a few at first. */
export function Ties({ list }: { list: readonly Rec[] }) {
  const m = memory.value,
    [every, setEvery] = useState(false);
  return list.length ? (
    <section class="group">
      <h2>مرتبط به</h2>
      <Rows>
        {(every ? list : list.slice(0, 6)).map((x) => (
          <RecRow key={x.id} r={x} say={titleOf(schemaOf(m, x))} />
        ))}
      </Rows>
      {list.length > 6 && !every && (
        <div class="act">
          <Btn onClick={() => setEvery(true)}>{`كل المرتبط به، ${list.length}`}</Btn>
        </div>
      )}
    </section>
  ) : null;
}
/** What can be done with any record, and behind one word where it came from. */
export function Tail({ r, rest }: { r: Rec; rest: readonly Fact[] }) {
  const s = schemaOf(memory.value, r),
    [more, setMore] = useState(false);
  return (
    <>
      <div class="act tail">
        {moreActs(r, s).map((x) => (
          <Btn key={x.label} {...(x.href ? { href: x.href } : {})} {...(x.run ? { onClick: x.run } : {})}>
            {x.label}
          </Btn>
        ))}
        {!why.value && <Btn href={toRecord(r.id, "link")}>{`اربط${isHer(s) ? "ها" : "ه"} بسجل آخر`}</Btn>}
        {!why.value && ["showcase", "pattern", "identity"].includes(r.type) && <Attach r={r} />}
        <Btn onClick={() => setMore(!more)} expanded={more}>
          التفاصيل
        </Btn>
      </div>
      {more && (
        <div class="rest">
          {rest.length > 0 && <Facts list={rest} r={r} />}
          {r.source.length > 0 && (
            <section class="group">
              <h2>من أين جاء</h2>
              <Sources list={r.source} />
            </section>
          )}
          <Place r={r} />
        </div>
      )}
    </>
  );
}
/** Where the record is written and what became of it: for whoever wants to see the file itself. */
export function Place({ r }: { r: Rec }) {
  const c = central.value!;
  return (
    <div class="act">
      <Btn href={toRecord(r.id, "history")}>سجل التعديلات</Btn>
      <Btn href={`https://github.com/${c.full}/blob/${c.branch}/${r.path.split("/").map(encodeURIComponent).join("/")}`} out>
        الملف في GitHub
      </Btn>
      <span class="ltr quiet">{r.id}</span>
    </div>
  );
}

/** Where a rule holds, what stands against it, and which assistants are known to have read it. */
function Reach({ r }: { r: Rec }) {
  const m = memory.value,
    { today } = settings(),
    on = awake(r, today) ? reachOf(m, r, today) : [],
    every = all(m, "project").length,
    clash = clashesOf(m, today).filter((c) => c.a.id === r.id || c.b.id === r.id),
    twins = twinsOf(m, ["rule"]).filter((t) => t.a.id === r.id || t.b.id === r.id),
    known = knownBy(m, r.id),
    names = (list: Rec[]) => listed([...new Set(list.map((x) => whoIs(m, str(x.data.agent))))]);
  if (r.status === "rejected") return null;
  return (
    <>
      <dl class="facts">
        {awake(r, today) && (
          <div>
            <dt>تسري على</dt>
            <dd>
              {on.length === every && every > 1
                ? `كل المشاريع، ${every}`
                : on.length
                  ? on.map((p, i) => (
                      <span key={p.id}>
                        {i > 0 && "، "}
                        <RecLink id={p.id} />
                      </span>
                    ))
                  : "لا مشروع الآن"}
            </dd>
          </div>
        )}
        <div>
          <dt>من قرأها</dt>
          <dd>
            {known.read.length || known.applied.length
              ? [
                  known.read.length && `قرأها ${names(known.read)} في ${countOf(known.read.length, N.session)}`,
                  known.applied.length && `وطبقها ${names(known.applied)} في ${countOf(known.applied.length, N.session)}`,
                ]
                  .filter(Boolean)
                  .join("، ")
              : "لم يسجل أي وكيل أنه قرأها"}
          </dd>
        </div>
      </dl>
      {(clash.length > 0 || twins.length > 0) && (
        <section class="group">
          <h2>{clash.length ? "تعارضها" : "تشبهها"}</h2>
          <Rows>
            {clash.map((c) => {
              const o = c.a.id === r.id ? c.b : c.a;
              return (
                <Row
                  key={`c${o.id}`}
                  href={pageOf(o)}
                  say={c.how === "exception" ? "إحداهما إلزامية وأوسع، ويُعمل بها حتى تعتمد استثناء" : "يُعمل بالأحدث حتى تختار"}
                >
                  {o.title}
                </Row>
              );
            })}
            {twins.map((t) => {
              const o = t.a.id === r.id ? t.b : t.a;
              return (
                <Row key={`t${o.id}`} href={pageOf(o)} say="تقولان الشيء نفسه تقريبًا">
                  {o.title}
                </Row>
              );
            })}
          </Rows>
        </section>
      )}
    </>
  );
}

function Attach({ r }: { r: Rec }) {
  const file = useRef<HTMLInputElement>(null),
    [busy, setBusy] = useState(false),
    take = async (list: File[]) => {
      if (!list.length) return;
      setBusy(true);
      try {
        const fate = await attach(r.id, await Promise.all(list.map((f) => shrink(f))));
        if (fate.at === "failed") say(`لم تُحفظ الصورة. ${fate.error.message}`, "bad");
        else say("حُفظت الصورة في GitHub", "good");
      } catch {
        say("لم تُقرأ هذه الصورة", "bad");
      }
      setBusy(false);
    };
  return (
    <>
      <Btn icon={ImagePlus} busy={busy} onClick={() => file.current?.click()}>
        أضف صورة
      </Btn>
      <input
        ref={file}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          void take([...(e.currentTarget.files ?? [])]);
          e.currentTarget.value = "";
        }}
      />
    </>
  );
}

/** Ties one record to others. It is written once, and shown on both sides. */
function Tie({ r }: { r: Rec }) {
  const m = memory.value,
    [q, setQ] = useState(""),
    had = new Set(tiesOf(m, r).map((x) => x.id)),
    own = new Set([...(m.out.get(r.id) ?? [])].filter((t) => t.as === "links").map((t) => t.to)),
    hits = q.trim()
      ? find(m, q, {}, 40)
          .flatMap((h) => (h.rec && h.rec.id !== r.id && !had.has(h.rec.id) ? [h.rec] : []))
          .slice(0, 12)
      : [];
  if (why.value)
    return (
      <Screen title="لا يمكن الربط الآن">
        <Locked />
      </Screen>
    );
  return (
    <Screen title={`بماذا يرتبط «${clip(r.title, 60)}»؟`} name="ربط">
      <Find big value={q} onInput={setQ} label="ابحث في الذاكرة" focus />
      {hits.length > 0 && (
        <Rows class="plain">
          {hits.map((x) => (
            <Row
              key={x.id}
              say={titleOf(schemaOf(m, x))}
              onClick={() => {
                const undo = link(r.id, x.id, true);
                setQ("");
                say("رُبط", "good", { label: "تراجع", run: undo });
              }}
            >
              <Found text={x.title} q={q} />
            </Row>
          ))}
        </Rows>
      )}
      {q.trim() && !hits.length && <Empty title="لا يوجد سجل بهذه الكلمات" />}
      {own.size > 0 && !q.trim() && (
        <section class="group">
          <h2>مرتبط به الآن</h2>
          <Rows>
            {[...own].map((id) => {
              const x = m.records.get(id);
              return (
                <Row
                  key={id}
                  value="فك الربط"
                  onClick={() => {
                    const undo = link(r.id, id, false);
                    say("فُك الربط", "good", { label: "تراجع", run: undo });
                  }}
                >
                  {x?.title ?? id}
                </Row>
              );
            })}
          </Rows>
        </section>
      )}
    </Screen>
  );
}

/** Every version of one record, from the history of Git. */
function History({ r }: { r: Rec }) {
  const c = central.value,
    [list, set] = useState<Commit[] | null>(null),
    [lost, setLost] = useState("");
  useEffect(() => {
    let on = true;
    source.value?.commits(c!.full, { ref: c!.head, path: r.path, size: 50 }).then(
      (l) => on && set(l),
      (e: unknown) => on && setLost(e instanceof Error ? e.message : "تعذرت القراءة"),
    );
    return () => {
      on = false;
    };
  }, [r.path, c?.head]);
  return (
    <Screen title="سجل التعديلات" say={r.title}>
      {lost ? (
        <p class="err">{`${lost}.`}</p>
      ) : !list ? (
        <p class="soft" role="status">
          يُقرأ من GitHub
        </p>
      ) : list.length ? (
        <Rows class="plain">
          {list.map((x) => {
            const by = doerOf(x);
            return (
              <Row key={x.sha} href={toTime(x.sha, { f: r.path })} value={ago(x.date)} say={by.name}>
                {inLine(memory.value, x.title)}
              </Row>
            );
          })}
        </Rows>
      ) : (
        <Empty title="لم يُحفظ في GitHub بعد" />
      )}
    </Screen>
  );
}
/** How much of every kind a project holds; used where its parts are listed. */
export const heldBy = (project: string): Map<string, Rec[]> => {
  const out = new Map<string, Rec[]>();
  for (const r of inProject(memory.value, project)) out.set(r.type, [...(out.get(r.type) ?? []), r]);
  return out;
};
export const pluralNow = (type: string) => pluralOf(memory.value.schemas.get(type));
