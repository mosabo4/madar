import { useEffect, useState } from "preact/hooks";
import type { ApiError } from "../github/types";
import { byOwner } from "../core/make";
import { all } from "../core/memory";
import { titleFrom } from "../memory/notes";
import { memory } from "../state/central";
import { forget, keep, recall } from "../state/local";
import { pocket } from "../state/overlay";
import { makeNow, takeBack, why } from "../state/records";
import { back, toForm, toRecord, type Query } from "../state/route";
import { stay } from "../state/stay";
import { ago, isoDay } from "../words";
import { Locked } from "../ui/Acts";
import { Area, Btn, Fault, Row, Rows, useKept } from "../ui/bits";
import { Catch } from "../ui/Catch";
import { Screen } from "../ui/Screen";
import { usePics } from "../ui/usePics";
import { brief } from "../memory/tell";

/** Thoughts that are written down now and put in order later. */
export function Inbox({ part, q }: { part: string; q: Query }) {
  return part === "new" ? <Capture q={q} /> : <Pile />;
}
function Pile() {
  const m = memory.value,
    list = all(m, "inbox").filter((r) => r.status !== "sorted"),
    done = all(m, "inbox").length - list.length;
  return (
    <Screen title="الوارد" say={list.length ? "اختر واحدة لترتبها في مكانها." : "سجّل هنا أي فكرة أو ملاحظة بسرعة، ورتّبها متى أردت."}>
      {list.length > 0 && (
        <Rows class="plain">
          {list.map((r) => (
            <Row key={r.id} href={toRecord(r.id)} value={r.created ? ago(r.created) : ""} say={brief(m, r)} star={`rec:${r.id}`}>
              {r.title}
            </Row>
          ))}
        </Rows>
      )}
      <div class="act">
        {!why.value && (
          <Btn main href="#/inbox/new">
            سجّل ملاحظة
          </Btn>
        )}
        {list.length > 1 && <Btn href="#/waiting/inbox">رتّبها واحدة واحدة</Btn>}
        {done > 0 && <Btn href="#/l/inbox">{`ما رُتّب من قبل، ${done}`}</Btn>}
      </div>
    </Screen>
  );
}

const DRAFT = "draft:inbox";
/** One field. Nothing is asked about it now: not what it is, and not where it belongs. */
function Capture({ q }: { q: Query }) {
  const [came] = useKept("came", () => pocket.peek()),
    [text, setText] = useKept("text", () => came?.text || q.text || recall<string>(DRAFT, "")),
    [project, setProject] = useKept("project", ""),
    [pick, setPick] = useKept("pick", false),
    shots = usePics(came?.files),
    { pics } = shots,
    [sent, setSent] = useKept<{ id: string; kept: boolean } | null>("sent", null),
    [err, setErr] = useState<ApiError | null>(null),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    pocket.value = null;
  }, []);
  if (why.value)
    return (
      <Screen title="لا يمكن التسجيل الآن">
        <Locked />
      </Screen>
    );
  const send = async () => {
    if ((!text.trim() && !pics.length) || busy) return;
    setBusy(true);
    setErr(null);
    const page = stay(),
      words = text.trim(),
      title = titleFrom(words) || "صورة بلا وصف",
      day = isoDay(new Date()),
      fate = await makeNow(
        "inbox",
        {
          title,
          text: words === title ? "" : words,
          status: "new",
          ...(project ? { project } : {}),
          ...byOwner(undefined, day, undefined, "موقع الذاكرة"),
        },
        {},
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
        title={sent.kept ? "تنتظر فكرتك الاتصال" : "حُفظت في الوارد"}
        say={sent.kept ? "لا يوجد اتصال الآن. تُحفظ في GitHub حين يعود." : "رتّبها متى أردت، وتجدها في الوارد حتى ذلك الحين."}
      >
        <div class="act">
          <Btn main onClick={back}>
            تم
          </Btn>
          <Btn
            onClick={() => {
              setText("");
              shots.clear();
              setSent(null);
            }}
          >
            سجّل غيرها
          </Btn>
          <Btn href={toForm("", { from: sent.id })}>رتّبها الآن</Btn>
        </div>
      </Screen>
    );
  const projects = all(memory.value, "project").filter((p) => p.status !== "done");
  return (
    <Screen kind="write" title="ما الذي في بالك؟">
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
            if (v.trim()) keep(DRAFT, v);
            else forget(DRAFT);
          }}
          focus
          rows={4}
          aria-label="الفكرة أو الملاحظة"
          placeholder="فكرة أو تعليمات أو رابط"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void send();
            }
          }}
        />
        {shots.list}
        {(pick || project) && (
          <fieldset>
            <legend>لأي مشروع؟</legend>
            <div class="words" role="radiogroup" aria-label="لأي مشروع؟">
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={project === p.id}
                  onClick={() => setProject(project === p.id ? "" : p.id)}
                >
                  {p.title}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <Fault e={err} project="" />
        <div class="act">
          <Btn main type="submit" busy={busy} disabled={!text.trim() && !pics.length}>
            احفظها
          </Btn>
          {shots.button}
          {!pick && !project && projects.length > 0 && <Btn onClick={() => setPick(true)}>اربطها بمشروع</Btn>}
        </div>
      </form>
    </Screen>
  );
}
