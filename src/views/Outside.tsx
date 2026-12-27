import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useState } from "preact/hooks";
import { Check, ChevronRight } from "lucide-preact";
import { ApiError, type Repo } from "../github/types";
import type { Project } from "../memory/load";
import { recall } from "../state/local";
import { wordy } from "../state/space";
import {
  choose,
  enter,
  leaveSample,
  lookAgain,
  missed,
  phase,
  projectFrom,
  signIn,
  signOut,
  source,
  stopped,
  unlock,
} from "../state/store";
import { say as tell } from "../state/toast";
import { N, ago, countObj, plain, toDate } from "../words";
import { Btn, Empty, Find } from "../ui/bits";
import { Free } from "../ui/Space";
import { Start } from "./Setup";

/** Where GitHub makes a key, with its name and what it may do filled in. */
export const keyLink = (write: boolean) =>
  `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: "madar", description: "يقرأ به موقع مدار ذاكرتي ويحفظ ما أكتبه فيها", expires_in: "365", contents: write ? "write" : "read" }).toString()}`;
export const KEYS = "https://github.com/settings/personal-access-tokens";
export async function openSample() {
  const { trial } = await import("../sample/trial");
  await enter(trial(new Date(), 60));
}

/** Before the memory is open: the sky is there already, the key opens it. */
export function Outside() {
  const p = phase.value;
  return p === "choose" ? <NoMemory /> : p === "locked" ? <Locked /> : <SignIn />;
}
const Back = ({ onClick }: { onClick(): void }) => (
  <button type="button" class="back" onClick={onClick}>
    <ChevronRight size={22} strokeWidth={1.6} aria-hidden />
    رجوع
  </button>
);
/** One step at the door. The way back is where it is on every other page. */
function Door({
  title,
  say,
  back,
  children,
  kind = "",
  first = "h1",
}: {
  title: string;
  say?: string;
  back?(): void;
  children: ComponentChildren;
  kind?: string;
  /** what the keyboard begins at */ first?: "h1" | "input";
}) {
  useEffect(() => {
    document.title = title === "مدار" ? title : `${title} | مدار`;
    document.querySelector<HTMLElement>(`#main ${first}`)?.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: "instant" });
  }, [title]);
  return (
    <>
      <header class="top">{back ? <Back onClick={back} /> : <span />}</header>
      <main class={`front door ${kind}`} id="main">
        <Free />
        <div class="col">
          <h1 tabIndex={-1}>{title}</h1>
          {say && <p class="say">{say}</p>}
          {children}
        </div>
      </main>
    </>
  );
}

type Step = "" | "make" | "paste" | "start" | "pick";
/** The steps at the door are steps of the browser too, so its own way back works here as well. */
function useSteps(): [Step, (s: Step) => void] {
  const [at, setAt] = useState<Step>(""),
    of = () => ((history.state as { door?: Step } | null)?.door ?? "") as Step;
  useEffect(() => {
    const moved = () => setAt(of());
    addEventListener("popstate", moved);
    return () => removeEventListener("popstate", moved);
  }, []);
  return [
    at,
    (s) => {
      history.pushState({ ...(history.state as object | null), door: s }, "");
      setAt(s);
    },
  ];
}
function SignIn() {
  const [step, setStep] = useSteps(),
    [demo, setDemo] = useState(false),
    [sure, setSure] = useState(false),
    back = useMemo(() => recall<Project[]>("projects", []).length, []),
    why = stopped.value?.text;
  if (step === "make")
    return (
      <Door
        key="make"
        title="أنشئ مفتاحك في GitHub"
        say="تُفتح صفحة في GitHub وفيها الاسم والصلاحية جاهزان. بقي عليك أمران:"
        back={() => history.back()}
      >
        <ol class="steps">
          <li>
            اختر <b class="ltr">Only select repositories</b>، ثم حدد المستودع الذي فيه ذاكرتك.
          </li>
          <li>
            اضغط <b class="ltr">Generate token</b> في آخر الصفحة، وانسخ المفتاح.
          </li>
        </ol>
        <div class="act">
          <Btn main href={keyLink(true)} out onClick={() => setStep("paste")}>
            افتح صفحة GitHub
          </Btn>
          <Btn onClick={() => setStep("paste")}>عندي مفتاح</Btn>
        </div>
        <p class="foot">
          يحفظ الموقع بهذا المفتاح ما تكتبه في ذاكرتك. إن أردت القراءة وحدها{" "}
          <Btn href={keyLink(false)} out onClick={() => setStep("paste")}>
            فأنشئ مفتاحًا للقراءة فقط
          </Btn>
        </p>
      </Door>
    );
  if (step === "paste") return <Paste key="paste" />;
  if (sure)
    return (
      <Door
        key="sure"
        title="امسح بيانات الموقع"
        say="تُمسح من هذا المتصفح أسماء مشاريعك وما كتبته ولم يُحفظ بعد. ملفاتك في GitHub لا تتأثر."
        back={() => setSure(false)}
      >
        <div class="act">
          <Btn main onClick={() => void signOut().then(() => setSure(false))}>
            امسحها
          </Btn>
        </div>
      </Door>
    );
  return (
    <Door
      key="first"
      kind="hello"
      title="مدار"
      say={
        back
          ? `${why ? `${why}. ` : ""}بعد الدخول بمفتاح جديد تجد ${back === 1 ? "مشروعك كما تركته" : back === 2 ? "مشروعيك كما تركتهما" : "مشاريعك كما تركتها"}.`
          : "ذاكرة مشاريعك مع Claude في مكان واحد: أين وصل كل مشروع، وما الذي ينتظر جوابك."
      }
    >
      <div class="act">
        <Btn main onClick={() => setStep("make")}>
          ادخل بمفتاح GitHub
        </Btn>
        {back ? (
          <Btn onClick={() => setSure(true)}>امسح بيانات الموقع</Btn>
        ) : (
          <Btn
            busy={demo}
            onClick={() => {
              setDemo(true);
              void openSample().finally(() => setDemo(false));
            }}
          >
            جرّبه بمشاريع متخيلة
          </Btn>
        )}
      </div>
    </Door>
  );
}
function Paste() {
  const [key, setKey] = useState(""),
    [wait, setWait] = useState(false),
    [err, setErr] = useState("");
  const go = async () => {
    const k = key.trim();
    if (!k || wait) return;
    if (!/^(github_pat_|gh[a-z]_)/.test(k)) {
      setErr("هذا ليس مفتاح GitHub. يبدأ المفتاح بـ github_pat_\u200e");
      return;
    }
    setWait(true);
    setErr("");
    try {
      await signIn(k);
      // the steps at the door are behind the reader now
      history.go(-2);
    } catch (e) {
      setErr(
        e instanceof ApiError
          ? e.kind === "auth"
            ? "لم يقبل GitHub هذا المفتاح. تأكد أنك نسخته كاملًا ولم تنتهِ مدته."
            : `${e.message}.`
          : "تعذر الدخول. جرّب مرة أخرى.",
      );
      setWait(false);
    }
  };
  return (
    <Door title="ألصق المفتاح هنا" first="input" back={() => history.back()}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void go();
        }}
      >
        <input
          class="field ltr"
          type="password"
          name="key"
          autocomplete="off"
          spellcheck={false}
          autocapitalize="off"
          aria-label="مفتاح GitHub"
          aria-invalid={!!err}
          placeholder="github_pat_"
          value={key}
          onInput={(e) => {
            setKey(e.currentTarget.value);
            setErr("");
          }}
        />
        {err && (
          <p class="err" role="alert">
            {err}
          </p>
        )}
        <div class="act">
          <Btn main type="submit" busy={wait} disabled={!key.trim()}>
            ادخل
          </Btn>
        </div>
      </form>
      <p class="foot">يبقى المفتاح في هذا المتصفح، ولا يُرسل إلا إلى GitHub.</p>
    </Door>
  );
}

function Locked() {
  const [code, setCode] = useState(""),
    [wait, setWait] = useState(false),
    [err, setErr] = useState(""),
    [lost, setLost] = useState(false);
  const go = async () => {
    if (!code || wait) return;
    setWait(true);
    setErr("");
    try {
      if (!(await unlock(code))) setErr("الرمز غير صحيح.");
    } catch (e) {
      setErr(e instanceof Error ? `${e.message}.` : "تعذر الدخول.");
    } finally {
      setWait(false);
    }
  };
  if (lost)
    return (
      <Door
        key="lost"
        title="ادخل من جديد"
        say="يُمسح المفتاح وما حُفظ في هذا المتصفح، ثم تدخل بمفتاح جديد. ملفاتك في GitHub لا تتأثر."
        back={() => setLost(false)}
      >
        <div class="act">
          <Btn main onClick={() => void signOut()}>
            امسح وابدأ من جديد
          </Btn>
        </div>
      </Door>
    );
  return (
    <Door key="code" title="اكتب رمز الدخول" first="input">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void go();
        }}
      >
        <input
          class="field ltr"
          type="password"
          autocomplete="current-password"
          aria-label="رمز الدخول"
          value={code}
          aria-invalid={!!err}
          onInput={(e) => {
            setCode(e.currentTarget.value);
            setErr("");
          }}
        />
        {err && (
          <p class="err" role="alert">
            {err}
          </p>
        )}
        <div class="act">
          <Btn main type="submit" busy={wait} disabled={!code}>
            افتح
          </Btn>
          <Btn onClick={() => setLost(true)}>نسيت الرمز</Btn>
        </div>
      </form>
    </Door>
  );
}

/** After the key, when none of its repositories holds a memory. Most often the right one was not given to the key. */
function NoMemory() {
  const [step, setStep] = useSteps(),
    [wait, setWait] = useState(false),
    [tried, setTried] = useState(false),
    trouble = missed.value,
    look = async () => {
      setWait(true);
      // when it is there now, the site opens on it and this page is gone
      await lookAgain();
      setTried(true);
      setWait(false);
    };
  useLayoutEffect(() => {
    wordy.value = step === "pick" || step === "start";
    return () => {
      wordy.value = false;
    };
  }, [step]);
  if (step === "pick") return <Pick />;
  if (step === "start")
    return (
      <>
        <header class="top">
          <Back onClick={() => history.back()} />
        </header>
        <Start
          from=""
          onDone={(words) => {
            history.back();
            tell(words, "good");
          }}
        />
      </>
    );
  return (
    <Door
      key="none"
      title={trouble ? "لم يكتمل البحث عن ذاكرتك" : "لم نجد ذاكرتك"}
      say={
        trouble
          ? `${trouble}.`
          : "هذا المفتاح لا يصل إلى المستودع الذي فيه ذاكرتك. أضف المستودع في صفحة المفتاح، ثم عد إلى هنا وابحث من جديد."
      }
      back={() => {
        if (source.value?.kind === "github") void signOut();
        else leaveSample();
      }}
    >
      <div class="act">
        {!trouble && (
          <Btn main href={KEYS} out>
            افتح صفحة المفتاح
          </Btn>
        )}
        <Btn main={!!trouble} busy={wait} onClick={() => void look()}>
          ابحث من جديد
        </Btn>
      </div>
      {tried && !wait && !trouble && (
        <p class="err" role="alert">
          لم نجدها بعد. تأكد أنك حفظت التغيير في GitHub.
        </p>
      )}
      <p class="foot">
        ليست عندك ذاكرة؟ <Btn onClick={() => setStep("start")}>ابدأ ذاكرة جديدة</Btn> أو{" "}
        <Btn onClick={() => setStep("pick")}>افتح مستودعاتك كما هي</Btn>
      </p>
    </Door>
  );
}
/** Without a memory every repository can be a project of its own. */
function Pick() {
  const [all, setAll] = useState<Repo[] | null>(null),
    [on, setOn] = useState<Set<string>>(new Set()),
    [lost, setLost] = useState(""),
    [q, setQ] = useState("");
  const look = () => {
    setLost("");
    source.value
      ?.repos()
      .then((r) => {
        const l = [...r].sort((a, b) => b.pushedAt.localeCompare(a.pushedAt));
        setAll(l);
        // what was worked on lately is most likely what they came for
        setOn(
          new Set(
            l
              .filter((x) => Date.now() - toDate(x.pushedAt).getTime() < 60 * 86_400_000)
              .slice(0, 8)
              .map((x) => x.full),
          ),
        );
      })
      .catch((e: Error) => setLost(e.message));
  };
  useEffect(look, []);
  const list = (all ?? []).filter((r) => !q || plain(`${r.name} ${r.about}`).includes(plain(q))),
    open = () => {
      const out: Project[] = [];
      for (const r of all ?? []) if (on.has(r.full)) out.push(projectFrom(r, out));
      choose(out);
      history.back();
    };
  return (
    <Door
      kind="choose"
      title={all && !all.length ? "لا يرى هذا المفتاح أي مستودع" : "اختر مشاريعك"}
      say={
        all && !all.length
          ? "أضف مستودعات مشاريعك إلى المفتاح من صفحته في GitHub، ثم حدّث القائمة."
          : "كل مستودع تختاره يصبح مشروعًا هنا. يمكنك أن تغيّر ذلك متى أردت."
      }
      back={() => history.back()}
    >
      {lost ? (
        <Empty title={`${lost}.`} act={<Btn onClick={look}>أعد المحاولة</Btn>} />
      ) : !all ? (
        <p class="soft" role="status">
          تُقرأ قائمة مستودعاتك.
        </p>
      ) : !all.length ? (
        <div class="act">
          <Btn main href={KEYS} out>
            افتح مفاتيحك
          </Btn>
          <Btn onClick={look}>حدّث القائمة</Btn>
        </div>
      ) : (
        <>
          {all.length > 8 && <Find value={q} onInput={(v) => setQ(v)} label="ابحث باسم المستودع" />}
          <ul class="rows picks">
            {list.map((r) => (
              <li key={r.full}>
                <label class="row">
                  <input
                    type="checkbox"
                    checked={on.has(r.full)}
                    onChange={() => {
                      const s = new Set(on);
                      if (!s.delete(r.full)) s.add(r.full);
                      setOn(s);
                    }}
                  />
                  <i class="box" aria-hidden>
                    {on.has(r.full) && <Check size={17} strokeWidth={2.6} />}
                  </i>
                  <span class="row-in">
                    <span class="row-name" dir="ltr">
                      {r.name}
                    </span>
                  </span>
                  <span class="row-value">{ago(r.pushedAt)}</span>
                </label>
              </li>
            ))}
          </ul>
          <div class="act stay">
            <Btn main disabled={!on.size} onClick={open}>
              {on.size ? `افتح ${countObj(on.size, N.project)}` : "اختر مشروعًا"}
            </Btn>
          </div>
        </>
      )}
    </Door>
  );
}
