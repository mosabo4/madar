import { useEffect, useRef, useState } from "preact/hooks";
import type { ApiError, Repo } from "../github/types";
import type { Config } from "../core/config";
import type { Packed } from "../core/zip";
import { central, config, isOn, memory, place, settings } from "../state/central";
import { why } from "../state/records";
import { go } from "../state/route";
import { changes } from "../state/changes";
import { backup, isRun, memories, openBackup, plant, saveConfig, starterFiles, writtenFrom } from "../state/setup";
import { me, moveTo, sample, source } from "../state/store";
import { say } from "../state/toast";
import { N, ago, count, day, plain, size } from "../words";
import { Locked } from "../ui/Acts";
import { Btn, Empty, Fault, Find, Found, Line, Row, Rows, useKept, wayOf } from "../ui/bits";
import { Screen } from "../ui/Screen";

/** The parts a memory can do without. The projects, the search and what waits are always there. */
const CHOICE: [key: string, name: string, say: string][] = [
  ["brain", "العقل", "ما تعرفه وتفضله، ويفيد في أكثر من مشروع."],
  ["network", "الشبكة", "المساعدون الذين يعملون على ذاكرتك، وما يعمل عليه كل واحد."],
  ["inbox", "الوارد", "ما تسجله بسرعة، وترتبه حين تجد وقتًا."],
  ["context", "جهّز محادثة", "يجمع ما تحتاجه المهمة لتلصقه لأي مساعد."],
  ["time", "ما الجديد", "تاريخ التعديلات، والذاكرة كما كانت في يوم سابق."],
  ["review", "مراجعة الذاكرة", "القديم والمتشابه والناقص."],
];
export function Parts() {
  const [busy, setBusy] = useState(""),
    [err, setErr] = useState<ApiError | null>(null),
    set = async (key: string, name: string, on: boolean, quiet = false) => {
      setBusy(key);
      setErr(null);
      const off = config.peek().off.filter((x) => x !== key),
        e = await saveConfig({ off: on ? off : [...off, key] }, `${on ? "إظهار" : "إخفاء"} ${name}`);
      setBusy("");
      if (e) setErr(e);
      else if (!quiet)
        say(on ? `يظهر الآن: ${name}` : `أُخفي: ${name}. بقي ما فيه في الذاكرة`, "good", {
          label: "تراجع",
          run: () => void set(key, name, !on, true),
        });
    };
  return (
    <Screen title="أقسام الموقع" say="أخفِ ما لا تحتاج إليه. لا يُحذف شيء من الذاكرة.">
      <Rows class="first">
        {CHOICE.map(([key, name, words]) => (
          <Row
            key={key}
            {...(why.value || busy ? {} : { onClick: () => void set(key, name, !isOn(key)) })}
            say={words}
            value={busy === key ? "يُحفظ" : isOn(key) ? "ظاهر" : "مخفي"}
            pressed={isOn(key)}
          >
            {name}
          </Row>
        ))}
      </Rows>
      <Fault e={err} project="" />
      <Locked />
    </Screen>
  );
}

const NUMBERS: [keyof Config & ("active_days" | "claim_hours" | "stale_days"), string, string][] = [
  ["active_days", "كم يومًا يبقى المساعد نشطًا بعد آخر اتصال؟", "يوم"],
  ["claim_hours", "كم ساعة يبقى حجز المهمة قبل أن يأخذها غيره؟", "ساعة"],
  ["stale_days", "بعد كم يوم يُسأل عن السجل القديم؟", "يوم"],
];
/** Where the memory stands, and the few numbers that everything else shares. */
export function MemoryPage() {
  const c = central.value,
    was = config.value,
    [v, setV] = useKept<Record<string, string>>("v", {}),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState<ApiError | null>(null);
  if (!c) return <Screen title="الذاكرة" say="لم تُقرأ بعد." />;
  const name = (v.name ?? was.name).trim(),
    num = (k: string, or: number) => (v[k] === undefined ? or : Number(v[k])),
    good = !!name && NUMBERS.every(([k]) => Number.isInteger(num(k, was[k])) && num(k, was[k]) > 0),
    next = {
      ...(name !== was.name ? { name } : {}),
      ...Object.fromEntries(NUMBERS.flatMap(([k]) => (num(k, was[k]) !== was[k] ? [[k, num(k, was[k])]] : []))),
    },
    changed = Object.keys(next).length > 0,
    save = async () => {
      if (!changed || !good || busy) return;
      setBusy(true);
      setErr(null);
      const e = await saveConfig(next, "الاسم والمدد");
      setBusy(false);
      if (e) setErr(e);
      else {
        setV({});
        say("حُفظت الإعدادات", "good");
      }
    };
  return (
    <Screen
      title="الذاكرة"
      say={
        <>
          {`${count(c.m.records.size, N.record)} و${count(c.entries.length - c.m.records.size, N.file)}، في `}
          <Btn href={`https://github.com/${c.full}/tree/${c.branch}`} out>
            {c.full.split("/")[1]}
          </Btn>
        </>
      }
    >
      <form
        class="fields"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label class="label">
          اسمها
          <input
            class="field"
            dir={wayOf(v.name ?? was.name)}
            value={v.name ?? was.name}
            maxLength={60}
            disabled={!!why.value}
            onInput={(e) => setV({ ...v, name: e.currentTarget.value })}
          />
        </label>
        {NUMBERS.map(([k, title]) => (
          <label class="label" key={k}>
            {title}
            <input
              class="field short"
              type="number"
              inputMode="numeric"
              min={1}
              max={3650}
              value={v[k] ?? String(was[k])}
              disabled={!!why.value}
              onInput={(e) => setV({ ...v, [k]: e.currentTarget.value })}
            />
          </label>
        ))}
        <Fault e={err} project="" />
        {!why.value && (
          <div class="act">
            <Btn main type="submit" busy={busy} disabled={!changed || !good}>
              احفظ
            </Btn>
          </div>
        )}
      </form>
      <Locked />
      <p class="foot">
        {`الفرع ${c.branch}. حساب صاحبها: ${was.owners.join("، ") || "لم يُكتب"}. `}
        {!sample.value && <Btn href="#/settings/memories">افتح ذاكرة أخرى</Btn>}
      </p>
    </Screen>
  );
}

/** Everything in one file, on this device. */
export function Backup() {
  const c = central.value,
    [at, setAt] = useState<{ done: number; all: number } | null>(null),
    [got, setGot] = useKept<{ files: number; bytes: number } | null>("got", null),
    [err, setErr] = useState(""),
    take = async () => {
      setErr("");
      setAt({ done: 0, all: 1 });
      try {
        const { blob, files } = await backup((done, all) => setAt({ done, all })),
          url = URL.createObjectURL(blob),
          a = document.createElement("a");
        a.href = url;
        a.download = `${(c?.full.split("/")[1] ?? "memory").toLowerCase()}-${settings().today}.zip`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        setGot({ files, bytes: blob.size });
      } catch (e) {
        setErr(e instanceof Error ? e.message : "تعذرت القراءة");
      }
      setAt(null);
    };
  return (
    <Screen
      title="نسخة احتياطية"
      say={`ملف zip فيه كل ملفات الذاكرة كما ${c?.past ? `كانت في ${day(c.past)}` : "هي الآن"}. يفتحه أي جهاز، وتقرؤه بلا هذا الموقع.`}
    >
      {got && !at && <p class="first soft" role="status">{`نُزّلت النسخة: ${count(got.files, N.file)}، ${size(got.bytes)}.`}</p>}
      {err && <p class="err" role="alert">{`${err}.`}</p>}
      {at ? (
        <Line part={at.done / at.all}>{`تُقرأ من GitHub، ${at.done} من ${at.all}`}</Line>
      ) : (
        <div class="act">
          <Btn main onClick={() => void take()}>
            {got ? "نزّلها مرة أخرى" : "نزّل النسخة"}
          </Btn>
          <Btn href="#/settings/start?from=backup">استعد من نسخة</Btn>
        </div>
      )}
      <p class="foot">
        تاريخ التعديلات كله يبقى في GitHub، وتعود منه إلى أي يوم من «ما الجديد». احفظ الملف في مكان خاص بك، ففيه كل ما كتبته.
      </p>
    </Screen>
  );
}

/** The memories that this key reaches. There is mostly one, and a second after a backup was put back. */
export function Memories() {
  const [all, setAll] = useState<Awaited<ReturnType<typeof memories>> | null>(null),
    [lost, setLost] = useState(""),
    look = () => {
      setLost("");
      const s = source.value;
      if (s)
        memories(s)
          .then(setAll)
          .catch((e: Error) => setLost(e.message));
    };
  useEffect(look, []);
  return (
    <Screen title="أي ذاكرة تفتح؟">
      {lost ? (
        <Empty title={`${lost}.`} act={<Btn onClick={look}>أعد المحاولة</Btn>} />
      ) : !all ? (
        <p class="first soft" role="status">
          تُقرأ مستودعاتك
        </p>
      ) : (
        <Rows class="first">
          {all.map((x) => {
            const here = x.at.full === place.value?.full;
            return (
              <Row
                key={x.at.full}
                {...(here ? {} : { onClick: () => (waits() ? undefined : void moveTo(x.at).then(() => go("#/"))) })}
                say={<span dir="ltr">{x.at.full.split("/")[1]}</span>}
                value={here ? "المفتوحة الآن" : ago(x.date)}
              >
                {x.name}
              </Row>
            );
          })}
        </Rows>
      )}
      <div class="act">
        <Btn href="#/settings/start">ابدأ ذاكرة جديدة</Btn>
      </div>
    </Screen>
  );
}
/** Changes belong to the memory they were made in, so that one is not left while some are still on their way. */
function waits(): boolean {
  if (!changes.value.length) return false;
  say("بعض تعديلاتك لم تصل إلى GitHub بعد. انتظر حتى تُحفظ", "bad");
  return true;
}

const NEW = "https://github.com/new?name=shared-memory&visibility=private",
  /** a repository above this many kilobytes holds something already */ SMALL = 40;
/** A new memory: empty, or from a backup. It goes only into a repository that holds nothing yet. */
export function Start({
  from,
  onDone,
}: {
  from: string;
  /** the site had no memory before this one, so it opens on it by itself */ onDone?(words: string): void;
}) {
  const [how, setHow] = useKept<"empty" | "backup">("how", from === "backup" ? "backup" : "empty"),
    [zip, setZip] = useState<{ files: Packed[]; config: Config; name: string } | null>(null),
    [repos, setRepos] = useState<Repo[] | null>(null),
    [lost, setLost] = useState(""),
    [q, setQ] = useKept("q", ""),
    [busy, setBusy] = useState(""),
    [err, setErr] = useState<ApiError | null>(null),
    [bad, setBad] = useState(""),
    [done, setDone] = useState<{ run: boolean } | null>(null),
    file = useRef<HTMLInputElement>(null),
    look = () => {
      setLost("");
      source.value
        ?.repos()
        .then((l) => setRepos(l.filter((r) => r.canWrite && r.full !== place.peek()?.full && (r.size ?? 0) <= SMALL)))
        .catch((e: Error) => setLost(e.message));
    };
  useEffect(look, []);
  const open = async (f: File | undefined) => {
      setBad("");
      if (!f) return;
      try {
        setZip({ ...(await openBackup(new Uint8Array(await f.arrayBuffer()))), name: f.name });
      } catch (e) {
        setZip(null);
        setBad(e instanceof Error ? e.message : "تعذرت قراءة الملف");
      }
    },
    begin = async (r: Repo) => {
      const s = source.value;
      if (!s || busy || waits()) return;
      setBusy(r.full);
      setErr(null);
      const files = how === "backup" && zip ? writtenFrom(zip.files) : await starterFiles(r, me.value?.login ?? ""),
        // the branch that the settings name must be the one the files stand on
        e = await plant(s, r, files, how === "backup" ? `استعادة الذاكرة من ${zip?.name ?? "نسخة"}` : "ذاكرة جديدة");
      if (e) setErr(e);
      else {
        const run = files.some((f) => isRun(f.path));
        onDone?.(run ? "عادت الذاكرة. أضف ملف التشغيل الآلي يدويًا من النسخة" : how === "backup" ? "عادت الذاكرة" : "الذاكرة جاهزة");
        await moveTo({ full: r.full, branch: r.base });
        if (!onDone) setDone({ run });
      }
      setBusy("");
    };
  if (done)
    return (
      <Screen
        kind="end"
        title={how === "backup" ? "عادت الذاكرة" : "الذاكرة جاهزة"}
        say={`${how === "backup" ? `${count(memory.value.records.size, N.record)} كما كانت. ` : "أضف إليها أول مشروع، أو سجّل فكرة لترتبها لاحقًا. "}${
          done.run ? "لم يُرفع ملف التشغيل الآلي في ‎.github/workflows‎، لأن مفتاح الموقع لا يملك صلاحيته عمدًا. أضفه يدويًا من النسخة." : ""
        }`}
      >
        <div class="act">
          <Btn main onClick={() => go("#/", "replace")}>
            افتحها
          </Btn>
        </div>
      </Screen>
    );
  const list = (repos ?? [])
    .filter((r) => !q || plain(`${r.name} ${r.about}`).includes(plain(q)))
    .sort((a, b) => Number(b.secret) - Number(a.secret) || b.pushedAt.localeCompare(a.pushedAt));
  return (
    <Screen title="ذاكرة جديدة" say={`تُكتب في مستودع خاص لا ملفات فيه.${onDone ? "" : " ذاكرتك الحالية تبقى كما هي."}`}>
      <div class="fields">
        <fieldset>
          <legend>بماذا تبدأ؟</legend>
          <div class="words" role="radiogroup" aria-label="بماذا تبدأ؟">
            {(
              [
                ["empty", "ذاكرة فارغة"],
                ["backup", "نسخة احتياطية"],
              ] as const
            ).map(([k, t]) => (
              <button key={k} type="button" role="radio" aria-checked={how === k} onClick={() => setHow(k)}>
                {t}
              </button>
            ))}
          </div>
        </fieldset>
        {how === "backup" && (
          <div>
            <div class="act">
              <Btn onClick={() => file.current?.click()}>{zip ? "اختر ملفًا آخر" : "اختر ملف zip"}</Btn>
            </div>
            <input
              ref={file}
              type="file"
              accept=".zip,application/zip"
              hidden
              onChange={(e) => {
                void open(e.currentTarget.files?.[0]);
                e.currentTarget.value = "";
              }}
            />
            {zip && <p class="soft">{`${zip.config.name}: ${count(zip.files.length, N.file)}.`}</p>}
            {bad && <p class="err" role="alert">{`${bad}.`}</p>}
          </div>
        )}
      </div>
      {(how === "empty" || zip) && (
        <section class="group">
          <h2>في أي مستودع؟</h2>
          {lost ? (
            <Empty title={`${lost}.`} act={<Btn onClick={look}>أعد المحاولة</Btn>} />
          ) : !repos ? (
            <p class="soft" role="status">
              تُقرأ قائمة مستودعاتك
            </p>
          ) : (
            <>
              {repos.length > 8 && <Find value={q} onInput={setQ} label="ابحث باسم المستودع" />}
              {!repos.length && <p class="soft">لا يصل مفتاحك إلى مستودع فارغ.</p>}
              <Rows>
                {list.slice(0, 30).map((r) => (
                  <Row
                    key={r.full}
                    {...(busy ? {} : { onClick: () => void begin(r) })}
                    value={busy === r.full ? "تُكتب الملفات" : r.secret ? ago(r.pushedAt) : "عام، يقرؤه أي شخص"}
                  >
                    <Found text={r.name} q={q} />
                  </Row>
                ))}
              </Rows>
              <Fault e={err} project="" />
              {!sample.value && (
                <>
                  <div class="act">
                    <Btn main={!repos.length} href={NEW} out>
                      أنشئ مستودعًا في GitHub
                    </Btn>
                    <Btn onClick={look}>أعد القراءة</Btn>
                  </div>
                  <p class="foot">بعد إنشائه أضفه إلى المستودعات المختارة في مفتاحك، ثم أعد القراءة.</p>
                </>
              )}
            </>
          )}
        </section>
      )}
      {busy && <p class="hide" role="status">{`تُكتب الذاكرة في ${busy}`}</p>}
    </Screen>
  );
}
