import { useEffect, useState } from "preact/hooks";
import { Check } from "lucide-preact";
import type { Repo } from "../github/types";
import { changedPicks } from "../memory/board";
import type { Project } from "../memory/load";
import { COLORS, TINTS, tintOf, wear } from "../space/tints";
import { config, isOn, place } from "../state/central";
import { changes } from "../state/changes";
import { back, go, toSettings, type Query } from "../state/route";
import {
  answers,
  change,
  changeKey,
  coded,
  dropCode,
  files,
  leaveSample,
  me,
  moveProject,
  outbox,
  picking,
  projectOf,
  projects,
  removeProject,
  sample,
  setCode,
  signOut,
  source,
} from "../state/store";
import { say } from "../state/toast";
import { notes } from "../state/waits";
import { N, count, listed } from "../words";
import { Btn, Row, Rows, wayOf } from "../ui/bits";
import { Screen } from "../ui/Screen";
import { KEYS } from "./Outside";
import { Backup, Memories, MemoryPage, Parts, Start } from "./Setup";

/** What is seldom needed. Each thing has a page of its own, so that this one stays a short list. */
export function Settings({ part, id, q, solo }: { part: string; id: string; q: Query; solo?: boolean }) {
  const p = part === "project" ? projectOf(id) : undefined;
  if (place.value) {
    if (part === "parts") return <Parts />;
    if (part === "memory") return <MemoryPage />;
    if (part === "backup") return <Backup />;
    if (part === "memories") return <Memories />;
  }
  if (part === "start") return <Start from={q.from ?? ""} />;
  if (p) return <One key={p.id} p={p} />;
  if (part === "projects" || part === "project") return <Projects />;
  if (!sample.value) {
    if (part === "key") return <Key />;
    if (part === "code") return <Code />;
    if (part === "out") return <Leave />;
  }
  if (part === "phone") return <Phone />;
  const looks = place.value ? notes.value.filter((n) => n.need === "look").length : 0;
  return (
    <Screen title="الإعدادات">
      <Rows class="first">
        {place.value ? (
          <>
            <Row href="#/settings/memory" value={config.value.name}>
              الذاكرة
            </Row>
            <Row href="#/settings/parts">أقسام الموقع</Row>
            {isOn("review") && (
              <Row href="#/review" value={looks ? String(looks) : ""}>
                مراجعة الذاكرة
              </Row>
            )}
            {/* a page inside another one may not hand over files */}
            {!solo && <Row href="#/settings/backup">نسخة احتياطية</Row>}
          </>
        ) : (
          <>
            <Row href="#/new">أضف مشروعًا</Row>
            <Row href="#/settings/projects" value={count(projects.value.length, N.project)}>
              إدارة المشاريع
            </Row>
            <Row href="#/settings/start">ابدأ ذاكرة مشتركة</Row>
          </>
        )}
        {!sample.value && (
          <>
            <Row href="#/settings/key" value={<span dir="ltr">{me.value?.login}</span>}>
              مفتاح GitHub
            </Row>
            <Row href="#/settings/code" value={coded.value ? "مفعّل" : "غير مفعّل"}>
              رمز الدخول
            </Row>
          </>
        )}
        {!solo && <Row href="#/settings/phone">الموقع على جوالك</Row>}
        {!sample.value && <Row href="#/settings/out">سجّل الخروج</Row>}
      </Rows>
      {sample.value && !solo && (
        <div class="act">
          <Btn
            main
            onClick={() => {
              leaveSample();
              go("#/", "replace");
            }}
          >
            ادخل بمشاريعك
          </Btn>
        </div>
      )}
    </Screen>
  );
}

function Projects() {
  return (
    <Screen title="إدارة المشاريع">
      <Rows class="first">
        {projects.value.map((p) => (
          <Row key={p.id} href={toSettings(p.id)} value={p.done ? "منتهٍ" : ""} star={p.id}>
            {p.name}
          </Row>
        ))}
      </Rows>
      <div class="act">
        <Btn main href="#/new">
          أضف مشروعًا
        </Btn>
      </div>
    </Screen>
  );
}

function One({ p }: { p: Project }) {
  const d = files.value[p.id]?.d,
    [typed, setTyped] = useState<string | null>(null),
    name = typed ?? p.name,
    [repos, setRepos] = useState<Repo[]>([]),
    [more, setMore] = useState(false),
    at = projects.value.findIndex((x) => x.id === p.id),
    all = projects.value.length,
    open = (d && !d.repo.secret) || !!p.desk;
  useEffect(() => {
    if (!open) return;
    let on = true;
    source.value
      ?.repos()
      .then((r) => on && setRepos(r))
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, [open]);
  return (
    <Screen title={p.name}>
      <div class="fields">
        <label class="label">
          الاسم
          <input
            class="field"
            dir={wayOf(name)}
            value={name}
            maxLength={60}
            onInput={(e) => {
              const v = e.currentTarget.value;
              setTyped(v);
              if (v.trim()) change(p.id, { name: v.trim(), auto: false });
            }}
          />
        </label>
        <fieldset>
          <legend>لونه في المجرة</legend>
          <div class="swatches" role="radiogroup" aria-label="لونه في المجرة">
            {COLORS.map((c) => {
              const on = tintOf(p.color) === TINTS[c];
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  style={wear(c)}
                  aria-checked={on}
                  aria-label={TINTS[c].name}
                  title={TINTS[c].name}
                  onClick={() => change(p.id, { color: c })}
                >
                  <i>{on && <Check size={18} strokeWidth={2.6} aria-hidden />}</i>
                </button>
              );
            })}
          </div>
        </fieldset>
        {all > 1 && (
          <fieldset>
            <legend>{`مكانه في القائمة: ${at + 1} من ${all}`}</legend>
            <div class="act">
              <Btn disabled={!at} onClick={() => moveProject(p.id, -1)}>
                ارفعه
              </Btn>
              <Btn disabled={at === all - 1} onClick={() => moveProject(p.id, 1)}>
                أنزله
              </Btn>
            </div>
          </fieldset>
        )}
        {open && (
          <label class="label">
            أين تُحفظ ملاحظاتك
            <select class="field" value={p.desk ?? ""} onChange={(e) => change(p.id, { desk: e.currentTarget.value || undefined })}>
              <option value="">في المستودع نفسه، وهو عام</option>
              {repos
                .filter((r) => r.secret && r.canWrite && r.full !== p.full)
                .map((r) => (
                  <option key={r.full} value={r.full}>{`في ${r.name}، وهو خاص`}</option>
                ))}
            </select>
            {!p.desk && <span class="foot">هذا المستودع عام، ويقرأ أي شخص ما تكتبه فيه.</span>}
          </label>
        )}
        {more && (
          <label class="label">
            الفرع الذي يُقرأ
            <select class="field" value={p.branch ?? ""} onChange={(e) => change(p.id, { branch: e.currentTarget.value || undefined })}>
              <option value="">{`الأحدث دائمًا${d && !p.branch ? `، وهو الآن ${d.branch}` : ""}`}</option>
              {(d?.branches ?? []).map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div class="act">
        <Btn onClick={() => change(p.id, { done: !p.done })}>{p.done ? "أعده إلى المشاريع الجارية" : "انتهى هذا المشروع"}</Btn>
        {!more && (d?.branches.length ?? 0) > 1 && <Btn onClick={() => setMore(true)}>اختر الفرع</Btn>}
        <Btn
          bad
          onClick={() => {
            const had = projects.value;
            back();
            removeProject(p.id);
            say(`أُزيل ${p.name} من الموقع`, "good", {
              label: "تراجع",
              run: () => {
                projects.value = had;
              },
            });
          }}
        >
          أزله من الموقع
        </Btn>
      </div>
      <p class="foot">ما تغيّره هنا يبقى في هذا المتصفح، ولا يتغير شيء في GitHub.</p>
    </Screen>
  );
}

const Key = () => (
  <Screen title="مفتاح GitHub" say={`تدخل به باسم ${me.value?.login ?? ""}. يبقى في هذا المتصفح، ولا يُرسل إلا إلى GitHub.`}>
    <div class="act">
      <Btn
        main
        onClick={() => {
          changeKey();
          go("#/", "replace");
        }}
      >
        غيّر المفتاح
      </Btn>
      <Btn href={KEYS} out>
        مفاتيحك في GitHub
      </Btn>
    </div>
  </Screen>
);

function Code() {
  const [code, setNew] = useState(""),
    [again, setAgain] = useState(false),
    [err, setErr] = useState(""),
    [wait, setWait] = useState(false),
    had = coded.value;
  if (had && !again)
    return (
      <Screen title="رمز الدخول" say="الرمز مفعّل. يُطلب منك عند كل زيارة، ومفتاحك محفوظ مشفرًا به.">
        <div class="act">
          <Btn main onClick={() => setAgain(true)}>
            غيّر الرمز
          </Btn>
          <Btn
            onClick={() => {
              dropCode();
              say("أُلغي رمز الدخول", "good");
            }}
          >
            ألغِ الرمز
          </Btn>
        </div>
      </Screen>
    );
  return (
    <Screen title={had ? "اكتب الرمز الجديد" : "رمز الدخول"} say="يُطلب منك عند كل زيارة، ويُحفظ مفتاحك مشفرًا به.">
      <form
        class="fields"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length < 6) {
            setErr("اختر رمزًا من 6 خانات أو أكثر.");
            return;
          }
          setWait(true);
          void setCode(code)
            .then(() => {
              say("حُفظ الرمز", "good");
              setNew("");
              setAgain(false);
            })
            .finally(() => setWait(false));
        }}
      >
        <input
          class="field"
          dir={wayOf(code)}
          type="password"
          autocomplete="new-password"
          placeholder="6 خانات أو أكثر"
          aria-label="رمز الدخول الجديد"
          aria-invalid={!!err}
          value={code}
          onInput={(e) => {
            setNew(e.currentTarget.value);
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
            احفظ الرمز
          </Btn>
        </div>
      </form>
    </Screen>
  );
}

/** Each phone does it in its own way, so only the one in the hand is told about. */
function Phone() {
  const apple = /iPhone|iPad/.test(navigator.userAgent),
    here = matchMedia("(display-mode: standalone)").matches;
  return (
    <Screen
      title="الموقع على جوالك"
      say={
        here
          ? "الموقع مثبّت على هذا الجهاز."
          : apple
            ? "في Safari اضغط زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية»."
            : "افتح الموقع في متصفح جوالك، ثم اختر من قائمته «إضافة إلى الشاشة الرئيسية»."
      }
    >
      <p class="first soft">
        {apple
          ? "وحين يعجبك شيء في تطبيق آخر، انسخ رابطه أو صورته وألصقه في صفحة المراجع البصرية."
          : "وعلى Android يظهر «مدار» بعدها في قائمة المشاركة، فترسل إليه صورة أو رابطًا من أي تطبيق."}
      </p>
    </Screen>
  );
}

function Leave() {
  const sum = (o: Record<string, object>) => Object.values(o).reduce((a, x) => a + Object.keys(x).length, 0),
    // what the reader made here and has not been saved yet: leaving loses it
    lost = (
      [
        [changes.value.length, N.edit],
        [outbox.value.length, N.note],
        [sum(answers.value), N.answer],
        [Object.values(picking.value).reduce((a, x) => a + changedPicks(x.was, x.now), 0), N.pick],
      ] as const
    )
      .filter(([n]) => n)
      .map(([n, noun]) => count(n, noun));
  return (
    <Screen title="سجّل الخروج" say="يُمسح من هذا المتصفح المفتاح والنسخة المحفوظة من مشاريعك. ملفاتك وملاحظاتك في GitHub لا تتأثر.">
      {lost.length > 0 && <p class="err first">{`لم يصل إلى GitHub بعد: ${listed(lost)}. إن خرجت الآن فلن تجده.`}</p>}
      <div class="act">
        <Btn main onClick={() => void signOut().then(() => go("#/", "replace"))}>
          سجّل الخروج
        </Btn>
        <Btn onClick={back}>ليس الآن</Btn>
      </div>
    </Screen>
  );
}
