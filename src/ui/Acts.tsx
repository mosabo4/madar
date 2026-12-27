import { useState } from "preact/hooks";
import { schemaOf, str, strings, type Rec } from "../core/memory";
import { isOver } from "../core/rules";
import { bodyField, type Schema } from "../core/schema";
import { tell } from "../core/tokens";
import { asksLeave } from "../memory/tell";
import { central, memory, settings } from "../state/central";
import { slugFor } from "../state/links";
import { amend, answer, confirm, decide, drop, judge, permit, why } from "../state/records";
import { write } from "../state/overlay";
import { toForm, toRecord } from "../state/route";
import { changeKey } from "../state/store";
import { copy, say } from "../state/toast";
import { dirOf, isoDay } from "../words";
import { Area, Btn } from "./bits";
import { Live } from "./Live";
import { useTokens } from "./Rec";

/**
 * What can be done with a record as it stands now. What waits for the owner has one button, and the other answers are words beside it.
 * Everything can be undone from the message at the foot of the page, also after it was saved.
 */
/** Arabic says «اعتمدها» of a rule and «اعتمده» of a decision. The first word of the kind tells which. */
export const isHer = (s: Schema | undefined): boolean => /ة$/.test((s?.title ?? "").split(" ")[0]!);
const form = (her: boolean) => ({ it: her ? "ها" : "ه", t: her ? "ت" : "" });

/** Why nothing can be changed right now, and what helps. A page of an earlier day says it at its top already. */
export function Locked() {
  return why.value === "readonly" ? (
    <p class="foot">
      مفتاحك يقرأ الذاكرة ولا يكتب فيها. <Btn onClick={changeKey}>أدخل مفتاحًا يكتب</Btn>
    </p>
  ) : null;
}

interface Turn {
  r: Rec;
  /** in a row of things that wait: the next one */ next?: (() => void) | undefined;
  /** not now */ later?: (() => void) | undefined;
  /** what was decided was taken back */ undone?: (() => void) | undefined;
}
/** Says what was done, with the way back, and goes on to the next thing. */
function told({ next, undone }: Pick<Turn, "next" | "undone">, word: string, undo: () => void): void {
  say(word, "good", {
    label: "تراجع",
    run: () => {
      undo();
      undone?.();
    },
  });
  next?.();
}
const Later = ({ later }: { later: (() => void) | undefined }) => (later ? <Btn onClick={later}>لاحقًا</Btn> : null);

/** A few words of the owner, where they are asked for. */
export function Reply({
  label,
  act,
  must,
  rate,
  start = "",
  onSay,
  onBack,
}: {
  label: string;
  act: string;
  /** nothing can be sent without words */ must?: boolean;
  /** one to five beside the words */ rate?: boolean;
  start?: string;
  onSay(words: string, rating: number): void;
  onBack?: (() => void) | undefined;
}) {
  const [text, setText] = useState(start),
    [rating, setRating] = useState(0),
    ok = !must || !!text.trim() || rating > 0,
    send = () => ok && onSay(text.trim(), rating);
  return (
    <form
      class="reply"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      {rate && <Rating value={rating} onPick={setRating} />}
      <Area
        value={text}
        onInput={setText}
        focus={!rate}
        rows={2}
        aria-label={label}
        placeholder={label}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            send();
          }
        }}
      />
      <div class="act">
        <Btn main type="submit" disabled={!ok}>
          {act}
        </Btn>
        {onBack && <Btn onClick={onBack}>رجوع</Btn>}
      </div>
    </form>
  );
}
export const Rating = ({ value, onPick, label = "من 5" }: { value: number; onPick(n: number): void; label?: string }) => (
  <div class="words rating" role="radiogroup" aria-label={`التقييم ${label}`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <button key={n} type="button" role="radio" aria-checked={value === n} onClick={() => onPick(value === n ? 0 : n)}>
        {n}
      </button>
    ))}
    <span class="quiet">{label}</span>
  </div>
);

export function Acts({ r, next, later, undone }: Turn) {
  const s = schemaOf(memory.value, r),
    turn = { r, next, later, undone };
  if (why.value) return <Locked />;
  if (r.type === "question") return <Answer key={r.status} {...turn} />;
  if (r.type === "task") return <Task key={r.status} {...turn} />;
  if (r.type === "idea" && r.status !== "new") return <Idea r={r} />;
  if (r.type === "inbox")
    return r.status === "sorted" ? null : (
      <div class="act">
        <Btn main href={toForm("", { from: r.id })}>
          رتّبه
        </Btn>
        <Btn onClick={() => told(turn, "أُبعد من الوارد", drop(r.id))}>لا أحتاجه</Btn>
        <Later later={later} />
      </div>
    );
  if (r.type === "identity") return <Identity key={r.status} {...turn} />;
  if (r.type === "agent") return null;
  if (s?.properties?.status?.enum?.some((v) => v === "approved" || v === "rejected")) return <Verdict key={r.status} {...turn} s={s} />;
  if (r.type === "resource" && (r.data.url || r.data.prompt)) return <Resource r={r} />;
  return ["inferred", "proposed"].includes(r.certainty) ? <Sure {...turn} s={s} /> : null;
}

/** What an assistant understood by itself is not yet the owner's word. */
function Sure({ r, later, s, ...turn }: Turn & { s: Schema | undefined }) {
  const { it, t } = form(isHer(s));
  return (
    <div class="act">
      <Btn main onClick={() => told(turn, `أُكّد${t}`, confirm(r.id))}>{`أكّد${it}`}</Btn>
      {later && <Btn href={toRecord(r.id, "edit")}>{`صحّح${it}`}</Btn>}
      <Later later={later} />
    </div>
  );
}

/** An idea waits for its time. When it has come it turns into a project or into a task, and the idea says what became of it. */
function Idea({ r }: Turn) {
  const set = (status: string, word: string) => {
      const undo = decide(r.id, status);
      say(word, "good", { label: "تراجع", run: undo });
    },
    p = r.project && slugFor(r.project);
  return (
    <div class="act">
      {["kept", "approved"].includes(r.status) ? (
        <>
          <Btn main href={toForm(p ? "task" : "project", { from: r.id, ...(p ? { p } : {}) })}>
            {p ? "اطلب تنفيذها الآن" : "ابدأ المشروع"}
          </Btn>
          {p && <Btn onClick={() => set("done", "نُفّذت")}>نُفّذت</Btn>}
          <Btn onClick={() => set("rejected", "تركتها")}>لم أعد أريدها</Btn>
        </>
      ) : (
        <Btn onClick={() => set("kept", "عادت إلى أفكارك")}>أعدها إلى أفكاري</Btn>
      )}
    </div>
  );
}
/** Yes or no to a rule, a decision, an exception or an idea, and what may follow later. */
function Verdict({ r, next, later, undone, s }: Turn & { s: Schema }) {
  const { it, t } = form(isHer(s)),
    [no, setNo] = useState(false),
    can = (v: string) => s.properties?.status?.enum?.includes(v),
    set = (status: string, word: string, words = "") => {
      const undo = decide(r.id, status, words);
      setNo(false);
      told({ next, undone }, word, undo);
    },
    over = isOver(r, settings().today);
  if (no)
    return (
      <Reply label="لماذا؟ اكتب السبب إن أردت" act={`ارفض${it}`} onSay={(w) => set("rejected", `رُفض${t}`, w)} onBack={() => setNo(false)} />
    );
  if (["proposed", "applied", "new"].includes(r.status))
    return (
      <div class="act">
        <Btn main onClick={() => set("approved", `اعتُمد${t}`)}>{`اعتمد${it}`}</Btn>
        <Btn onClick={() => setNo(true)}>{`ارفض${it}`}</Btn>
        {/* on its own page the word for changing it stands at the foot */}
        {later && <Btn href={toRecord(r.id, "edit")}>{`عدّل${it}`}</Btn>}
        <Later later={later} />
      </div>
    );
  return (
    <div class="act">
      {r.status === "approved" && can("paused") && !over && <Btn onClick={() => set("paused", `أُوقف${t}`)}>{`أوقف${it}`}</Btn>}
      {r.status === "approved" && can("ended") && <Btn onClick={() => set("ended", `انتهى`)}>{`أنهِ${it}`}</Btn>}
      {r.status === "approved" && can("done") && <Btn onClick={() => set("done", `نُفّذ${t}`)}>{`نُفّذ${t}`}</Btn>}
      {["paused", "rejected", "archived", "ended"].includes(r.status) && (
        <Btn main={r.status === "paused"} onClick={() => set("approved", `اعتُمد${t}`)}>
          {r.status === "paused" ? `فعّل${it}` : `اعتمد${it}`}
        </Btn>
      )}
      {r.type === "rule" && kindBinds(r) && r.status === "approved" && (
        <Btn href={toForm("exception", { rule: r.id, p: slugOfRec(r) })}>أضف استثناء</Btn>
      )}
      {r.type === "decision" && r.status === "approved" && (
        <Btn href={toForm("decision", { replaces: r.id, p: slugOfRec(r) })}>غيّرت رأيي</Btn>
      )}
      {later && next && <Btn onClick={next}>التالي</Btn>}
    </div>
  );
}
const kindBinds = (r: Rec) => ["mandatory", "default"].includes(str(r.data.kind));
const slugOfRec = (r: Rec) => (r.project ? slugFor(r.project) : "");

/** A question is answered with what stands there, with one of the answers it names, or in the owner's own words. */
function Answer({ r, next, later, undone }: Turn) {
  const now = str(r.data.interim),
    options = strings(r.data.options),
    had = ["answered", "done"].includes(r.status) ? str(r.data.answer) : "",
    made = r.status === "done" ? str(r.data.result) : "",
    [open, setOpen] = useState(!now && !options.length && r.status === "open"),
    tell = (words: string, accept = false) => {
      const undo = answer(r.id, words, accept);
      setOpen(false);
      told({ next, undone }, "سُجّل جوابك", undo);
    };
  return (
    <>
      {now && r.status === "open" && (
        <p class="say" dir={dirOf(now)}>
          العمل الآن على أساس: <Live text={now} project="" />
        </p>
      )}
      {had && !open && (
        <p class="yours" dir="auto">
          <span>جوابك: </span>
          <Live text={had} project="" />
        </p>
      )}
      {made && !open && (
        <p class="say" dir={dirOf(made)}>
          ما فُعل به: <Live text={made} project="" />
        </p>
      )}
      {open ? (
        <Reply
          label="اكتب جوابك"
          act="سجّل جوابي"
          must
          start={had}
          onSay={(w) => tell(w)}
          onBack={now || options.length || had ? () => setOpen(false) : undefined}
        />
      ) : r.status === "open" ? (
        <>
          {options.length > 0 && (
            <ul class="rows plain">
              {options.map((o) => (
                <li key={o}>
                  <button type="button" class="row" onClick={() => tell(o)}>
                    <span class="row-in">
                      <span class="row-name" dir={dirOf(o)}>
                        {o}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div class="act">
            {now && (
              <Btn main onClick={() => tell("", true)}>
                موافق
              </Btn>
            )}
            <Btn onClick={() => setOpen(true)}>جواب آخر</Btn>
            <Later later={later} />
          </div>
        </>
      ) : (
        <div class="act">
          {next && (
            <Btn main onClick={next}>
              التالي
            </Btn>
          )}
          <Btn onClick={() => setOpen(true)}>{had ? "غيّر جوابك" : "أجب عنه"}</Btn>
        </div>
      )}
      {open && later && (
        <div class="act">
          <Later later={later} />
        </div>
      )}
    </>
  );
}

function Task({ r, next, later, undone }: Turn) {
  const [open, setOpen] = useState<"" | "back" | "rate">(""),
    done = (word: string, undo: () => void) => {
      setOpen("");
      told({ next, undone }, word, undo);
    },
    result = str(r.data.result),
    set = (status: string, word: string) =>
      done(word, amend(r.id, { status, ...(status === "done" ? { done_at: isoDay(new Date()) } : {}) }, `مهمة، ${word}: ${r.title}`));
  if (open === "back")
    return (
      <Reply
        label="ما الذي يحتاج إلى تعديل؟"
        act="أعدها إليه"
        must
        onSay={(w) => done("أُعيدت المهمة", judge(r.id, false, w))}
        onBack={() => setOpen("")}
      />
    );
  if (open === "rate")
    return (
      <Reply
        label="ما رأيك في العمل؟"
        act="سجّل تقييمي"
        must
        rate
        onSay={(w, n) => done("سُجّل تقييمك", judge(r.id, true, w, n))}
        onBack={() => setOpen("")}
      />
    );
  return (
    <>
      {result && (
        <p class="say" dir={dirOf(result)}>
          النتيجة: <Live text={result} project="" />
        </p>
      )}
      <div class="act">
        {asksLeave(r) ? (
          <>
            <Btn main onClick={() => done("سُجّلت موافقتك", permit(r.id, true))}>
              أوافق
            </Btn>
            <Btn onClick={() => done("سُجّل رفضك", permit(r.id, false))}>لا أوافق</Btn>
          </>
        ) : r.status === "review" ? (
          <>
            <Btn main onClick={() => done("أُنجزت المهمة", judge(r.id, true))}>
              العمل جيد
            </Btn>
            <Btn onClick={() => setOpen("back")}>يحتاج إلى تعديل</Btn>
            {str(r.data.claimed_by) && <Btn onClick={() => setOpen("rate")}>قيّمه</Btn>}
          </>
        ) : ["done", "dropped"].includes(r.status) ? (
          <Btn onClick={() => set("open", "أُعيد فتحها")}>أعد فتحها</Btn>
        ) : (
          <>
            {r.status === "blocked" && <Btn onClick={() => set("open", "أُعيد فتحها")}>زال ما أوقفها</Btn>}
            <Btn onClick={() => set("done", "أُنجزت")}>أُنجزت</Btn>
            <Btn onClick={() => set("dropped", "أُلغيت")}>لم تعد مطلوبة</Btn>
          </>
        )}
        <Later later={later} />
      </div>
    </>
  );
}

/** An identity is there to be used again: in a chat with any assistant, or as the ground of a new one. */
function Identity({ r }: Turn) {
  const tokens = useTokens(r),
    c = central.value,
    list = (k: string, title: string) => {
      const x = strings(r.data[k]);
      return x.length ? `\n${title}:\n${x.map((y) => `- ${y}`).join("\n")}\n` : "";
    },
    text = [
      `استخدم هذه الهوية البصرية كما هي: ${r.title}`,
      r.body.trim(),
      tokens.length ? `\nالقيم:\n${tell(tokens).join("\n")}` : "",
      list("good_for", "استعملها في"),
      list("not_for", "لا تستعملها في"),
      list("figma", "ملفات Figma"),
      list("assets", "الأصول"),
      c ? `\nمصدرها: ${c.full}، الفرع ${c.branch}، الملف ${r.path}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  return (
    <div class="act">
      <Btn main onClick={() => void copy(text, "نُسخت الهوية")}>
        انسخها لمساعد
      </Btn>
      <Btn href={toForm("identity", { based_on: r.id })}>ابنِ عليها هوية جديدة</Btn>
      {r.status === "draft" && (
        <Btn
          onClick={() => {
            const undo = decide(r.id, "current");
            say("اعتُمدت", "good", { label: "تراجع", run: undo });
          }}
        >
          اعتمدها
        </Btn>
      )}
    </div>
  );
}
function Resource({ r }: { r: Rec }) {
  const url = str(r.data.url),
    prompt = str(r.data.prompt);
  if (!url && !prompt) return null;
  return (
    <div class="act">
      {prompt ? (
        <Btn main onClick={() => void copy(prompt, "نُسخ النص")}>
          انسخ النص
        </Btn>
      ) : (
        <Btn main href={url} out>
          افتح الرابط
        </Btn>
      )}
      {prompt && url && (
        <Btn href={url} out>
          افتح الرابط
        </Btn>
      )}
    </div>
  );
}
/** The words that change how far a record holds; they stand at the foot of its page. */
export function moreActs(r: Rec, s: Schema | undefined): { label: string; run?: () => void; href?: string }[] {
  if (why.value) return [];
  const { it, t } = form(isHer(s)),
    status = s?.properties?.status?.enum ?? [],
    out: { label: string; run?: () => void; href?: string }[] = [{ label: `عدّل${it}`, href: toRecord(r.id, "edit") }];
  if (r.type === "agent") return out;
  // a task is written to an assistant already
  if (r.project && r.type !== "project" && r.type !== "task")
    out.push({ label: `اكتب لـ Claude عن${it}`, run: () => write(slugFor(r.project), { about: [r.id] }) });
  const old = ["archived", "old", "ended", "dropped", "closed", "sorted", "previous"].find((v) => status.includes(v) && v !== r.status),
    away = status.includes("archived") ? "archived" : status.includes("old") ? "old" : undefined;
  if (away && r.status !== away && old)
    out.push({
      label: `أرشف${it}`,
      run: () => {
        const undo = decide(r.id, away);
        say(`أُرشف${t}`, "good", { label: "تراجع", run: undo });
      },
    });
  // a rule or a decision comes back with «اعتمدها»; everything else goes back to where such a record begins
  if (away && r.status === away && !status.includes("approved"))
    out.push({
      label: `أعد${it} من الأرشيف`,
      run: () => {
        const undo = amend(
          r.id,
          { status: str(s?.properties?.status?.default) || status[0]! },
          `${s?.title ?? r.type}، من الأرشيف: ${r.title}`,
        );
        say(`عاد${t} من الأرشيف`, "good", { label: "تراجع", run: undo });
      },
    });
  return out;
}
export const bodyOf = (r: Rec, s: Schema | undefined): string => r.body.trim() || (bodyField(s) ? str(r.data[bodyField(s)!]) : "");
