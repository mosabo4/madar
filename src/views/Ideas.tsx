import { useEffect, useState } from "preact/hooks";
import type { ApiError } from "../github/types";
import { byOwner } from "../core/make";
import { all, str, type Rec } from "../core/memory";
import { ideasKept } from "../core/work";
import { titleFrom } from "../memory/notes";
import { brief } from "../memory/tell";
import { memory } from "../state/central";
import { slugFor } from "../state/links";
import { forget, keep, recall } from "../state/local";
import { makeNow, takeBack, why } from "../state/records";
import { back, toIdeas, toRecord, type Query } from "../state/route";
import { stay } from "../state/stay";
import { isoDay } from "../words";
import { Locked } from "../ui/Acts";
import { Area, Btn, Fault, Row, useKept } from "../ui/bits";
import { Catch } from "../ui/Catch";
import { Part } from "../ui/Part";
import { Screen } from "../ui/Screen";
import { usePics } from "../ui/usePics";
import { projectBy } from "./Form";

/** What happens to an idea when its time has come, in a line. */
export function timeOf(r: Rec): string {
  const when = str(r.data.when);
  return when ? `${r.data.then === "do" ? "ينفذها المساعد" : "يذكّرك بها المساعد"} عند: ${when}` : "";
}
/** Everything that came to the owner's mind and waits for its time. */
export function Ideas() {
  const m = memory.value,
    kept = ideasKept(m),
    every = all(m, "idea"),
    line = (r: Rec) => {
      const about = [timeOf(r), brief(m, r, 110)].filter(Boolean).join(". ");
      return (
        <Row key={r.id} href={toRecord(r.id)} star={`rec:${r.id}`} value={m.records.get(r.project)?.title} say={about || undefined}>
          {r.title}
        </Row>
      );
    },
    parts: [name: string, title: string, note: string, list: Rec[], fold?: true][] = [
      ["timed", "لها وقت في مشروع", "حين يصل العمل إلى وقتها يجدها المساعد أمامه.", kept.filter((r) => r.project && r.data.when)],
      ["fresh", "لمشاريع جديدة", "تبقى كما هي حتى تبدأ بها.", kept.filter((r) => !r.project)],
      ["loose", "داخل مشاريعك", "بلا وقت محدد، فلا ينفذها أحد قبل أن تطلب.", kept.filter((r) => r.project && !r.data.when)],
      ["offered", "اقترحها المساعدون", "لا تنتظر منك شيئًا. اعتمد ما يعجبك منها.", every.filter((r) => r.status === "new")],
      ["chosen", "اعتمدتها", "", every.filter((r) => r.status === "approved")],
      ["done", "بدأت أو نُفّذت", "", every.filter((r) => r.status === "done"), true],
      ["left", "تركتها", "", every.filter((r) => r.status === "rejected"), true],
    ];
  return (
    <Screen title="أفكارك" say={every.length ? undefined : "سجّل أي فكرة تخطر لك، لمشروع قائم أو لمشروع لم يبدأ، وتبقى هنا حتى يأتي وقتها."}>
      {!why.value && (
        <div class="act">
          <Btn main={!every.length} href={toIdeas("new")}>
            سجّل فكرة
          </Btn>
        </div>
      )}
      {parts.map(
        ([name, title, note, list, fold]) =>
          list.length > 0 && (
            <Part key={name} name={name} title={title} note={note || undefined} list={list} {...(fold ? { fold } : {})}>
              {line}
            </Part>
          ),
      )}
    </Screen>
  );
}

const DRAFT = "draft:idea",
  NEW = "";
/** The idea first. Where it belongs and when its time comes are asked below it, and both may stay open. */
export function KeepIdea({ q }: { q: Query }) {
  const [text, setText] = useKept("text", () => recall<string>(DRAFT, "")),
    [project, setProject] = useKept("project", () => projectBy(q.p)?.id ?? NEW),
    [then, setThen] = useKept<"" | "remind" | "do">("then", ""),
    [when, setWhen] = useKept("when", ""),
    shots = usePics(),
    { pics } = shots,
    [sent, setSent] = useKept<{ id: string; kept: boolean } | null>("sent", null),
    [err, setErr] = useState<ApiError | null>(null),
    [busy, setBusy] = useState(false),
    m = memory.value,
    projects = all(m, "project").filter((p) => p.status !== "done"),
    timed = !!project && !!then,
    ready = !!text.trim() && (!timed || !!when.trim());
  useEffect(() => {
    if (sent) return;
    if (text.trim()) keep(DRAFT, text);
    else forget(DRAFT);
  }, [text, sent]);
  if (why.value)
    return (
      <Screen title="لا يمكن التسجيل الآن">
        <Locked />
      </Screen>
    );
  const send = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setErr(null);
    const page = stay(),
      words = text.trim(),
      title = titleFrom(words),
      fate = await makeNow(
        "idea",
        {
          title,
          text: words === title ? "" : words,
          status: "kept",
          ...(timed ? { when: when.trim(), then } : {}),
          ...byOwner(undefined, isoDay(new Date()), undefined, "موقع الذاكرة"),
        },
        project ? { project } : {},
        pics,
      );
    setBusy(false);
    if (fate.at === "failed") {
      if (!pics.length && fate.id) takeBack(fate.id);
      setErr(fate.error);
      page.failed(fate.error.message);
      return;
    }
    forget(DRAFT);
    setSent({ id: fate.id, kept: fate.at === "kept" });
  };
  if (sent)
    return (
      <Screen
        kind="end"
        title={sent.kept ? "تنتظر فكرتك الاتصال" : "حُفظت فكرتك"}
        say={
          sent.kept
            ? "لا يوجد اتصال الآن. تُحفظ في GitHub حين يعود."
            : timed
              ? then === "do"
                ? "ينفذها المساعد حين يصل العمل إلى وقتها."
                : "يذكّرك بها المساعد حين يصل العمل إلى وقتها."
              : "تجدها في أفكارك، ولا يبدأ بها أحد قبل أن تطلب."
        }
      >
        <div class="act">
          <Btn main onClick={back}>
            تم
          </Btn>
          <Btn
            onClick={() => {
              setText("");
              setWhen("");
              setThen("");
              shots.clear();
              setSent(null);
            }}
          >
            سجّل غيرها
          </Btn>
          <Btn href={toIdeas()}>أفكارك</Btn>
        </div>
      </Screen>
    );
  const pick = (on: boolean, words: string, run: () => void) => (
    <button key={words} type="button" role="radio" aria-checked={on} onClick={run}>
      {words}
    </button>
  );
  return (
    <Screen kind="write" title="ما فكرتك؟">
      <Catch take={(f) => void shots.add(f)} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <Area
          class="paper"
          value={text}
          onInput={(v) => {
            setText(v);
            setErr(null);
          }}
          focus
          rows={3}
          aria-label="الفكرة"
          placeholder="اكتبها كما خطرت لك"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void send();
            }
          }}
        />
        {shots.list}
        <fieldset>
          <legend>لأي مشروع؟</legend>
          <div class="words" role="radiogroup" aria-label="لأي مشروع؟">
            {pick(!project, "مشروع جديد", () => setProject(NEW))}
            {projects.map((p) => pick(project === p.id, p.title, () => setProject(p.id)))}
          </div>
        </fieldset>
        {project && (
          <fieldset>
            <legend>ماذا يفعل بها المساعد؟</legend>
            <div class="words" role="radiogroup" aria-label="ماذا يفعل بها المساعد؟">
              {pick(!then, "لا شيء حتى أطلب", () => setThen(""))}
              {pick(then === "remind", "يذكّرني في وقتها", () => setThen("remind"))}
              {pick(then === "do", "ينفذها في وقتها", () => setThen("do"))}
            </div>
          </fieldset>
        )}
        {timed && (
          <Area value={when} onInput={setWhen} rows={1} aria-label="متى يأتي وقتها؟" placeholder="متى يأتي وقتها؟ مثل: مرحلة الحلول" />
        )}
        <Fault e={err} project={project ? slugFor(project) : ""} />
        <div class="act">
          <Btn main type="submit" busy={busy} disabled={!ready}>
            احفظها
          </Btn>
          {shots.button}
        </div>
      </form>
    </Screen>
  );
}
