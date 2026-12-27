import { useState } from "preact/hooks";
import { all, inDomain, str, strings, type Memory, type Rec } from "../core/memory";
import { LEVELS, rulesFor, type Holds } from "../core/rules";
import { leadOf, pluralOf, titleOf } from "../core/schema";
import { groupsOf, inArea, inLine, NOTES, ofProject, TO_DECIDE } from "../memory/tell";
import { memory, settings } from "../state/central";
import { pageOf, recordOf } from "../state/links";
import { agentState } from "../state/network";
import { why } from "../state/records";
import { setQuery, toForm, toList, type Query } from "../state/route";
import { clip, dirOf, objOf, plain } from "../words";
import { Acts, isHer } from "../ui/Acts";
import { Btn, Empty, Find, Row, Rows } from "../ui/bits";
import { Part } from "../ui/Part";
import { MemoryPicture } from "../ui/Picture";
import { RecRow, Words, picturesOf } from "../ui/Rec";
import { Screen } from "../ui/Screen";
import { projectBy } from "./Form";
import { OF_AGENT } from "./Network";

/** All records of one kind, of the whole memory or of one place in it, parted by what they need from the reader. */
const RULES: Record<string, { title: string; say: string; kinds: string[] }> = {
  binding: { title: "القواعد", say: "ما يلتزم به المساعدون", kinds: ["mandatory", "default"] },
  preference: { title: "التفضيلات", say: "ما تفضله، وليس إلزاميًا", kinds: ["preference"] },
  reference: { title: "للاستئناس", say: "معلومات وأمثلة، وليست أوامر", kinds: ["reference"] },
};

export function ListPage({ type, q }: { type: string; q: Query }) {
  const m = memory.value,
    s = m.schemas.get(type),
    project = projectBy(q.p),
    domain = q.d ? recordOf(q.d) : undefined,
    agent = q.a ? agentState(q.a) : undefined,
    own = agent && q.as ? OF_AGENT[q.as] : undefined,
    part = type === "rule" && q.k ? RULES[q.k] : undefined,
    [words, setWords] = useState(q.q ?? "");
  if (!s)
    return (
      <Screen title="لا توجد قائمة بهذا الاسم">
        <div class="act">
          <Btn main href="#/">
            ارجع إلى البداية
          </Btn>
        </div>
      </Screen>
    );
  if (type === "rule" && project && q.all) return <Inherited p={project} />;
  const near = project && domain ? new Set(inDomain(m, domain.id)) : undefined,
    list = (
      own && agent
        ? own.of(agent)
        : project
          ? ofProject(m, project.id).filter((r) => r.type === type && (!domain || near!.has(r)))
          : domain
            ? inArea(m, domain.id).filter((r) => r.type === type)
            : all(m, type)
    ).filter((r) => !part || part.kinds.includes(str(r.data.kind))),
    want = plain(words.trim()),
    hits = !want ? list : list.filter((r) => plain(`${r.title} ${r.text} ${r.id} ${r.tags.join(" ")}`).includes(want)),
    groups = groupsOf(m, type, hits, settings()),
    title = own?.title ?? part?.title ?? pluralOf(s),
    where = agent?.rec.title ?? [domain && project ? domain.title : "", project?.title ?? domain?.title].filter(Boolean).join("، "),
    at = { ...(q.p ? { p: q.p } : {}), ...(q.d ? { d: q.d } : {}) },
    canAdd = !why.value && !own && !["session", "handoff", "review", "inbox"].includes(type),
    wall = type === "showcase",
    lead = part?.say ?? leadOf(s).replace(/\.$/, ""),
    ask = why.value || own || want ? undefined : groups.find((g) => TO_DECIDE.includes(`${type}.${g.key}`)),
    rest = groups.filter((g) => g !== ask);
  return (
    <Screen {...(wall ? { wide: true } : {})} title={title} say={own ? where : where ? `${where}: ${lead}.` : `${lead}.`}>
      {ask && <Decide list={ask.list} />}
      <div class="act">
        {canAdd && (
          <Btn main={!list.length} href={toForm(type, { ...at, ...(q.k === "preference" || q.k === "reference" ? { kind: q.k } : {}) })}>
            {`أضف ${objOf(titleOf(s))}`}
          </Btn>
        )}
        {type === "rule" && project && <Btn href={toList("rule", { p: q.p!, all: "1" })}>كل ما يسري عليه</Btn>}
      </div>
      {list.length > 8 && (
        <Find
          value={words}
          onInput={(v) => {
            setWords(v);
            setQuery({ q: v });
          }}
          label={`ابحث في ${title}`}
        />
      )}
      {rest.map((g) => (
        <Part
          key={g.key}
          name={g.key}
          title={g.title}
          note={NOTES[`${type}.${g.key}`]}
          list={g.list}
          fold={g.fold}
          open={!!want}
          bare={!g.title}
          wall={wall}
        >
          {(r) => (wall ? <Seen key={r.id} r={r} /> : <RecRow key={r.id} r={r} q={words} />)}
        </Part>
      ))}
      {!groups.length && <Empty title={want ? "لا شيء بهذه الكلمات" : `لم ${isHer(s) ? "تُكتب" : "يُكتب"} ${titleOf(s)} هنا بعد`} />}
    </Screen>
  );
}

/** What waits for a yes or a no: the first one whole, with its buttons. When it is decided the next one takes its place. */
function Decide({ list }: { list: readonly Rec[] }) {
  const [every, setEvery] = useState(false),
    [r, ...others] = list;
  if (!r) return null;
  return (
    <section class="decide">
      <h2>{list.length > 1 ? `تنتظر موافقتك، ${list.length}` : "تنتظر موافقتك"}</h2>
      <h3 dir={dirOf(r.title)}>
        <a href={pageOf(r)}>{r.title}</a>
      </h3>
      <Words r={r} />
      <Acts key={r.id} r={r} />
      {others.length > 0 &&
        (every ? (
          <Rows>
            {others.map((x) => (
              <RecRow key={x.id} r={x} />
            ))}
          </Rows>
        ) : (
          <p class="fold">
            <Btn onClick={() => setEvery(true)}>{`اعرض البقية، ${others.length}`}</Btn>
          </p>
        ))}
    </section>
  );
}
/** A design that was liked or not: its picture, and the words the owner said about it. */
function Seen({ r }: { r: Rec }) {
  const [pic] = picturesOf(r),
    words = str(r.data.words) || strings(r.data.reasons)[0] || strings(r.data.problems)[0] || "";
  return (
    <a class={`tile${pic ? "" : " bare"}`} href={pageOf(r)}>
      {pic && <MemoryPicture path={pic} alt="" class="pic" />}
      <span class="tile-name" dir={dirOf(r.title)}>
        {r.title}
      </span>
      {words && (
        <span class="tile-say" dir={dirOf(words)}>
          {clip(inLine(memory.value, words), 160)}
        </span>
      )}
    </a>
  );
}

const LEVEL: Record<(typeof LEVELS)[number], string> = {
  general: "من القواعد العامة",
  domain: "من المجالات",
  project: "من المشروع نفسه",
  section: "من أقسام المشروع",
  task: "من مهمة بعينها",
};
/** Everything that holds in one project, and from where it comes down to it. The wider a rule is, the higher it stands. */
function Inherited({ p }: { p: Rec }) {
  const m = memory.value,
    ruling = rulesFor(m, { project: p.id, domains: p.domains, today: settings().today }),
    by = (level: string): Holds[] => ruling.holds.filter((h) => h.level === level);
  return (
    <Screen title="كل ما يسري على المشروع" say={p.title}>
      {LEVELS.filter((l) => by(l).length).map((l) => (
        <section class="group" key={l}>
          <h2>{LEVEL[l]}</h2>
          <Rows>
            {by(l).map((h) => (
              <Row key={h.rule.id} href={pageOf(h.rule)} value={kindWord(m, h.rule)}>
                {h.rule.title}
              </Row>
            ))}
          </Rows>
        </section>
      ))}
      {ruling.over.length > 0 && (
        <section class="group">
          <h2>لا تسري هنا</h2>
          <Rows>
            {ruling.over.map((o) => (
              <Row key={o.rule.id} href={pageOf(o.rule)} say={`${OVER[o.how] ?? "حل محلها"}: ${o.by.title}`}>
                {o.rule.title}
              </Row>
            ))}
          </Rows>
        </section>
      )}
      {!ruling.holds.length && <Empty title="لا قاعدة معتمدة تسري على هذا المشروع" />}
    </Screen>
  );
}
const kindWord = (m: Memory, r: Rec) => m.schemas.get("rule")?.properties?.kind?.["x-names"]?.[str(r.data.kind)] ?? "";
const OVER: Record<string, string> = {
  exception: "استثناء معتمد",
  stronger: "تغلبها قاعدة أقوى",
  narrower: "تغلبها قاعدة أخص",
  priority: "تغلبها قاعدة أولى منها",
  newer: "تغلبها قاعدة أحدث",
  replaced: "حلت محلها",
  same: "هي نفسها",
};
