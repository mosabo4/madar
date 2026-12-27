import { useEffect, useState } from "preact/hooks";
import { X } from "lucide-preact";
import { byOwner } from "../core/make";
import { all } from "../core/memory";
import type { ApiError } from "../github/types";
import { aboutOf, linkTo, type Dossier } from "../memory/dossier";
import type { Project } from "../memory/load";
import { noteMessage } from "../memory/message";
import { titleFrom, type Draft } from "../memory/notes";
import { memory } from "../state/central";
import { recordOf } from "../state/links";
import { forget, keep, recall } from "../state/local";
import { pen } from "../state/overlay";
import { makeNow, takeBack, why } from "../state/records";
import { back, toContext, toProject, toRecord, toSettings } from "../state/route";
import { stay } from "../state/stay";
import { busy, canWrite, editNote, sendNote, type Sent } from "../state/save";
import { copy, say } from "../state/toast";
import { isoDay } from "../words";
import { Locked } from "../ui/Acts";
import { Area, Btn, Fault, useKept } from "../ui/bits";
import { Catch } from "../ui/Catch";
import { Screen } from "../ui/Screen";
import { usePics } from "../ui/usePics";

/** What a note speaks of, in words. */
export const namesOf = (d: Dossier, about: string[]) =>
  about.map((m) => {
    const n = d.notes.find((x) => x.id === m),
      r = d.root ? recordOf(m) : undefined;
    return n ? `ملاحظتك «${n.title}»` : r ? `«${r.title}»` : aboutOf(d, m).label;
  });

/** What it is about stands above the field, and can be taken off. */
function Topic({ d, about, quote, onClear }: { d: Dossier; about: string[]; quote: string; onClear?: () => void }) {
  return about.length || quote ? (
    <div class="about">
      <p dir="auto">
        {about.length ? `عن ${namesOf(d, about).join("، و")}` : "عن هذا النص"}
        {onClear && <Btn icon={X} label="أزل الموضوع" onClick={onClear} />}
      </p>
      {quote && <blockquote dir="auto">{quote}</blockquote>}
    </div>
  ) : null;
}
/** The one field. The keyboard sends as well: Ctrl or Command with Enter. */
function Paper({ value, label, onInput, onSend }: { value: string; label: string; onInput(v: string): void; onSend(): void }) {
  return (
    <Area
      class="paper"
      value={value}
      onInput={onInput}
      focus
      rows={4}
      aria-label={label}
      placeholder="اكتب طلبك أو ملاحظتك"
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          onSend();
        }
      }}
    />
  );
}

/** In a central memory what is written is a task, whose way can be followed. A note from before stays a note, also while it is changed. */
export function Write({ p, d }: { p: Project; d: Dossier }) {
  const [old] = useKept("old", () => !p.rec || (pen.peek()?.project === p.id && !!pen.peek()?.edit));
  return old ? <Note p={p} d={d} /> : <Task p={p} d={d} project={p.rec!} />;
}

/** the assistant that is written to unless another is chosen */ const CLAUDE = "agent-claude";
/** The task as it is written down: the words quoted, what was asked, and links to what it is about. */
export function taskText(d: Dossier, title: string, words: string, about: string[], quote: string): string {
  return [
    quote.trim() &&
      quote
        .trim()
        .split("\n")
        .map((l) => `> ${l}`.trimEnd())
        .join("\n"),
    words === title ? "" : words,
    about.length ? `عن: ${about.map((m) => (recordOf(m) ? `[[${recordOf(m)!.id}]]` : linkTo(d, m))).join("، و")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}
function Task({ p, d, project }: { p: Project; d: Dossier; project: string }) {
  const m = memory.value,
    [from] = useKept("pen", () => (pen.peek()?.project === p.id ? pen.peek() : null)),
    place = `draft:${p.id}`,
    [text, setText] = useKept("text", () => from?.text || recall<{ text: string } | null>(place, null)?.text || ""),
    [about, setAbout] = useKept("about", () => from?.about ?? []),
    [quote, setQuote] = useKept("quote", () => from?.quote ?? ""),
    [who, setWho] = useKept("who", () => (m.records.has(CLAUDE) ? CLAUDE : "")),
    [pick, setPick] = useKept("pick", false),
    shots = usePics(from?.files),
    [sent, setSent] = useKept<{ id: string; kept: boolean } | null>("sent", null),
    [err, setErr] = useState<ApiError | null>(null),
    [wait, setWait] = useState(false),
    agents = all(m, "agent").filter((a) => a.status !== "retired"),
    name = m.records.get(who)?.title ?? "أي مساعد";
  useEffect(() => {
    pen.value = null;
  }, []);
  useEffect(() => {
    if (sent) return;
    if (text.trim()) keep(place, { text, kind: "do" });
    else forget(place);
  }, [text, sent]);
  const send = async () => {
    const words = text.trim(),
      title = titleFrom(words);
    if (!words || wait) return;
    setWait(true);
    setErr(null);
    const page = stay(),
      fate = await makeNow(
        "task",
        {
          title,
          text: taskText(d, title, words, about, quote),
          status: "open",
          when: "now",
          ...(who ? { for: who } : {}),
          ...byOwner(undefined, isoDay(new Date()), undefined, "موقع الذاكرة"),
        },
        { project },
        shots.pics,
      );
    setWait(false);
    if (fate.at === "failed") {
      if (!shots.pics.length && fate.id) takeBack(fate.id);
      setErr(fate.error);
      page.failed(fate.error.message);
      return;
    }
    forget(place);
    setSent({ id: fate.id, kept: fate.at === "kept" });
  };
  if (sent)
    return (
      <Screen
        kind="end"
        title={sent.kept ? "تنتظر مهمتك الاتصال" : "حُفظت المهمة"}
        say={
          sent.kept
            ? "لا يوجد اتصال الآن. تُحفظ في GitHub حين يعود."
            : `يجدها ${name} في قائمة المهام حين يبدأ جلسته القادمة، وترى هنا ما صار فيها.`
        }
      >
        <div class="act">
          <Btn main onClick={back}>
            تم
          </Btn>
          {/* whoever does not want to wait takes her along into a chat now */}
          <Btn href={toContext({ p: p.id, t: sent.id })}>جهّز محادثة بها الآن</Btn>
          <Btn href={toRecord(sent.id)}>افتح المهمة</Btn>
          <Btn
            onClick={() => {
              setText("");
              setAbout([]);
              setQuote("");
              shots.clear();
              setSent(null);
            }}
          >
            اكتب غيرها
          </Btn>
        </div>
      </Screen>
    );
  if (why.value)
    return (
      <Screen title="لا يمكن الحفظ الآن" say="تقدر أن تجهّز محادثة بالمهمة، وتلصقها لأي مساعد.">
        <div class="act">
          <Btn main href={toContext({ p: p.id, ...(text.trim() ? { w: text.trim().slice(0, 300) } : {}) })}>
            جهّز محادثة
          </Btn>
        </div>
        <Locked />
      </Screen>
    );
  return (
    <Screen kind="write" title={who === CLAUDE ? "ماذا تريد من Claude؟" : who ? `ماذا تريد من ${name}؟` : "ما المهمة؟"}>
      <Catch take={(f) => void shots.add(f)} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <Topic
          d={d}
          about={about}
          quote={quote}
          onClear={() => {
            setAbout([]);
            setQuote("");
          }}
        />
        <Paper
          value={text}
          label="نص المهمة"
          onInput={(v) => {
            setText(v);
            setErr(null);
          }}
          onSend={() => void send()}
        />
        {shots.list}
        <Fault e={err} project={p.id} />
        <div class="act">
          <Btn main type="submit" busy={wait} disabled={!text.trim()}>
            أرسل
          </Btn>
          {shots.button}
          {agents.length > 1 && (
            <Btn onClick={() => setPick(!pick)} expanded={pick}>
              غيّر المساعد
            </Btn>
          )}
        </div>
        {pick && (
          <div class="words" role="radiogroup" aria-label="المساعد">
            {[...agents.map((a) => [a.id, a.title] as const), ["", "أي مساعد"] as const].map(([id, title]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={who === id}
                onClick={() => {
                  setWho(id);
                  setPick(false);
                }}
              >
                {title}
              </button>
            ))}
          </div>
        )}
        <p class="foot">{`تُسجَّل مهمة في المشروع، ويجدها ${name} في بداية جلسته القادمة.`}</p>
      </form>
    </Screen>
  );
}

/** A note in the project's own folder. What is written stays there until it is sent, even when the window is closed. */
function Note({ p, d }: { p: Project; d: Dossier }) {
  const [from] = useKept("pen", () => (pen.peek()?.project === p.id ? pen.peek() : null)),
    edit = from?.edit,
    place = `draft:${p.id}`,
    [text, setText] = useKept(
      "text",
      () => edit?.text || edit?.title || from?.text || (edit ? "" : recall<{ text: string } | null>(place, null)?.text) || "",
    ),
    [about, setAbout] = useKept("about", () => edit?.about ?? from?.about ?? []),
    [quote, setQuote] = useKept("quote", () => edit?.quote ?? from?.quote ?? ""),
    shots = usePics(from?.files),
    { pics } = shots,
    [sent, setSent] = useKept<Sent | null>("sent", null),
    [err, setErr] = useState<ApiError | null>(null),
    can = canWrite(d),
    wait = !!busy.value[p.id];
  useEffect(() => {
    pen.value = null;
  }, []);
  useEffect(() => {
    if (edit || sent) return;
    if (text.trim()) keep(place, { text, kind: "do" });
    else forget(place);
  }, [text, sent]);
  const note: Draft = {
    kind: "do",
    when: "normal",
    title: titleFrom(text),
    text,
    about,
    refs: [],
    answers: [],
    ...(quote ? { quote } : {}),
  };
  const send = async () => {
    if (!text.trim() || wait) return;
    setErr(null);
    const page = stay();
    if (!can) {
      await copy(noteMessage(note, p.name, d.repo.full, d.branch), "نُسخت الرسالة");
      return;
    }
    if (edit) {
      const bad = await editNote(p.id, edit, { text });
      if (bad) {
        setErr(bad);
        page.failed(bad.message);
      } else {
        say("حُفظ التعديل", "good");
        if (page.here()) back();
      }
      return;
    }
    const r = await sendNote(p.id, note, pics);
    if (r.state === "failed") {
      setErr(r.error);
      page.failed(r.error.message);
    } else {
      forget(place);
      setSent(r);
    }
  };
  if (sent) {
    const known = d.connected || d.desk.away;
    return (
      <Screen
        kind="end"
        title={sent.state === "kept" ? "تنتظر ملاحظتك الاتصال" : "حُفظت ملاحظتك"}
        say={
          sent.state === "kept"
            ? "لا يوجد اتصال الآن. تُحفظ في المشروع حين يعود."
            : known
              ? "يقرؤها Claude في بداية جلسته القادمة في هذا المشروع، ثم يرد عليها هنا."
              : "بقيت خطوة واحدة، مرة واحدة لهذا المشروع: عرّف Claude بمكان ملاحظاتك ليقرأها."
        }
      >
        <div class="act">
          {known || sent.state === "kept" ? (
            <Btn main onClick={back}>
              تم
            </Btn>
          ) : (
            <Btn main href={toProject(p.id, "notes", {}, "connect")}>
              عرّف Claude بها
            </Btn>
          )}
          <Btn
            onClick={() => {
              setText("");
              setAbout([]);
              setQuote("");
              shots.clear();
              setSent(null);
            }}
          >
            اكتب ملاحظة أخرى
          </Btn>
          {sent.state === "saved" && known && <Btn href={toProject(p.id, "notes", {}, "start")}>ابدأ جلسة بها الآن</Btn>}
        </div>
      </Screen>
    );
  }
  return (
    <Screen kind="write" title={edit ? "عدّل ملاحظتك" : "ماذا تريد من Claude؟"}>
      {!edit && can && <Catch take={(f) => void shots.add(f)} />}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <Topic
          d={d}
          about={about}
          quote={quote}
          {...(edit
            ? {}
            : {
                onClear: () => {
                  setAbout([]);
                  setQuote("");
                },
              })}
        />
        <Paper
          value={text}
          label="نص الملاحظة"
          onInput={(v) => {
            setText(v);
            setErr(null);
          }}
          onSend={() => void send()}
        />
        {shots.list}
        <Fault e={err} project={p.id} />
        <div class="act">
          <Btn main type="submit" busy={wait} disabled={!text.trim()}>
            {!can ? "انسخها رسالة" : edit ? "احفظ التعديل" : "أرسل"}
          </Btn>
          {!edit && can && shots.button}
        </div>
        <p class="foot">
          {!can ? (
            "مفتاحك يقرأ هذا المشروع ولا يكتب فيه، ولذلك تُنسخ الملاحظة رسالة تلصقها لـ Claude."
          ) : !d.desk.secret ? (
            <>
              هذا المستودع عام، ويقرأ أي شخص ما تكتبه هنا. <Btn href={toSettings(p.id)}>اختر مكانًا خاصًا لملاحظاتك</Btn>
            </>
          ) : (
            "يقرؤها Claude في بداية جلسته القادمة."
          )}
        </p>
      </form>
    </Screen>
  );
}
