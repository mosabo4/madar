import { useEffect, useState } from "preact/hooks";
import type { Repo } from "../github/types";
import { repoName, skeleton } from "../memory/skeleton";
import { VIA } from "../state/records";
import { go, toProject } from "../state/route";
import { addProjects, projectFrom, projects, sample, source } from "../state/store";
import { stay } from "../state/stay";
import { say } from "../state/toast";
import { ago, isoDay, plain } from "../words";
import { Area, Btn, Empty, Find, Found, Row, Rows, useKept, wayOf } from "../ui/bits";
import { Screen } from "../ui/Screen";
import { KEYS } from "./Outside";

/** Two ways in: a memory that already stands on GitHub, or a new one with its first files. */
export const New = ({ part }: { part: string }) => (part === "fresh" ? <Fresh /> : <Pick />);

function Pick() {
  const [all, setAll] = useState<Repo[] | null>(null),
    [lost, setLost] = useState(""),
    [q, setQ] = useKept("q", ""),
    look = () => {
      setLost("");
      source.value
        ?.repos()
        .then(setAll)
        .catch((e: Error) => setLost(e.message));
    };
  useEffect(look, []);
  const rest = (all ?? [])
      .filter((r) => !projects.value.some((p) => p.full === r.full))
      .sort((a, b) => b.pushedAt.localeCompare(a.pushedAt)),
    list = rest.filter((r) => !q || plain(`${r.name} ${r.about}`).includes(plain(q))),
    add = (r: Repo) => {
      const p = projectFrom(r, projects.value);
      addProjects([p]);
      say(`أُضيف ${p.name}`, "good");
      go(toProject(p.id));
    };
  return (
    <Screen title="أضف مشروعًا" say={all && !rest.length ? "كل مستودعاتك مضافة." : "اختر مستودعًا من GitHub. لا يتغير فيه شيء حين تضيفه."}>
      {lost ? (
        <Empty title={`${lost}.`} act={<Btn onClick={look}>أعد المحاولة</Btn>} />
      ) : !all ? (
        <p class="first soft" role="status">
          تُقرأ قائمة مستودعاتك.
        </p>
      ) : !rest.length ? null : (
        <>
          {rest.length > 8 && <Find value={q} onInput={(v) => setQ(v)} label="ابحث باسم المستودع" />}
          <Rows class="plain">
            {list.slice(0, 40).map((r) => (
              <Row key={r.full} onClick={() => add(r)} value={ago(r.pushedAt)}>
                <Found text={r.name} q={q} />
              </Row>
            ))}
          </Rows>
          {!list.length && <Empty title="لا يوجد مستودع بهذا الاسم." />}
        </>
      )}
      <div class="act">
        <Btn main={!!all && !rest.length} href="#/new/fresh">
          ابدأ مشروعًا جديدًا من الصفر
        </Btn>
        {all && !sample.value && <Btn onClick={look}>حدّث القائمة</Btn>}
      </div>
      {all && !sample.value && (
        <p class="foot">
          لا تجد المستودع؟ مفتاحك لا يراه.{" "}
          <Btn href={KEYS} out>
            أضفه إلى المفتاح في GitHub
          </Btn>
        </p>
      )}
    </Screen>
  );
}

/** A new memory in three steps: what it is, its place on GitHub, its first files. */
function Fresh() {
  const [step, setStep] = useKept("step", 0),
    [name, setName] = useKept("name", ""),
    [slug, setSlug] = useKept("slug", ""),
    [about, setAbout] = useKept("about", ""),
    [wait, setWait] = useState(false),
    [err, setErr] = useState(""),
    id = repoName(slug || name),
    ready = !!name.trim() && id.length > 1,
    href = `https://github.com/new?${new URLSearchParams({ name: id, visibility: "private", ...(about.trim() ? { description: about.trim().replace(/\s+/g, " ").slice(0, 300) } : {}) }).toString()}`,
    turn = (n: number) => {
      setStep(n);
      setErr("");
      scrollTo({ top: 0, behavior: "instant" });
    };
  const fill = async () => {
    const page = stay();
    setWait(true);
    setErr("");
    try {
      const r = (await source.value!.repos()).find((x) => x.name.toLowerCase() === id);
      if (!r) {
        setErr("لم يظهر المستودع بعد. تأكد أنه أُنشئ. وإن كان مفتاحك لمستودعات مختارة فأضف هذا المستودع إليه.");
        return;
      }
      if (!r.canWrite) {
        setErr("مفتاحك لا يكتب في هذا المستودع.");
        return;
      }
      // a file that is already there is never written over
      await source.value!.save(r.full, r.base, (now) => ({
        message: `تجهيز ذاكرة المشروع [skip ci]\n\n${VIA}\n`,
        files: skeleton(name.trim(), about, isoDay(new Date())).filter((f) => !now.entries.some((e) => e.path === f.path)),
      }));
      const p = { ...projectFrom(r, projects.value), name: name.trim(), auto: false };
      addProjects([p]);
      say(`جُهزت ذاكرة ${p.name}`, "good");
      page.go(toProject(p.id));
    } catch (e) {
      const why = e instanceof Error ? e.message : "لم تُجهز الملفات";
      setErr(`${why}.`);
      page.failed(why);
    } finally {
      setWait(false);
    }
  };
  const count = (
    <p class="count">
      <span>{`الخطوة ${step + 1} من 3`}</span>
      {step > 0 && <Btn onClick={() => turn(step - 1)}>السابق</Btn>}
    </p>
  );
  if (step === 0)
    return (
      <Screen key="0" kind="ask steps-3" title="ما اسم المشروع الجديد؟">
        {count}
        <form
          class="fields"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) turn(1);
          }}
        >
          <input
            class="field"
            dir={wayOf(name)}
            value={name}
            maxLength={60}
            aria-label="اسم المشروع"
            placeholder="مثال: معرض الربيع"
            onInput={(e) => setName(e.currentTarget.value)}
          />
          {/* GitHub takes only Latin letters in the name of a repository */}
          {name.trim() && repoName(name).length < 2 && (
            <label class="label">
              واسمه في GitHub بحروف إنجليزية
              <input
                class="field ltr"
                value={slug}
                placeholder="spring-expo"
                spellcheck={false}
                autocapitalize="off"
                onInput={(e) => setSlug(e.currentTarget.value)}
              />
            </label>
          )}
          <label class="label">
            ما هو؟
            <Area value={about} onInput={(v) => setAbout(v)} rows={1} placeholder="سطر يقرؤه كل مساعد أولًا" />
          </label>
          <div class="act">
            <Btn main type="submit" disabled={!ready}>
              التالي
            </Btn>
          </div>
        </form>
      </Screen>
    );
  if (sample.value)
    return (
      <Screen
        key="s"
        kind="ask"
        title="هنا يُنشأ المستودع"
        say="أنت الآن في التجربة. حين تدخل بمفتاحك تُنشئ هذه الخطوة مستودعًا حقيقيًا في GitHub."
      >
        {count}
      </Screen>
    );
  if (step === 1)
    return (
      <Screen
        key="1"
        kind="ask"
        title="أنشئ مستودعه في GitHub"
        say="تُفتح صفحة وفيها الاسم والوصف جاهزان. اضغط Create repository في آخرها، ثم ارجع إلى هنا."
      >
        {count}
        <div class="act">
          <Btn main href={href} out onClick={() => turn(2)}>
            افتح صفحة GitHub
          </Btn>
          <Btn onClick={() => turn(2)}>أنشأته</Btn>
        </div>
      </Screen>
    );
  return (
    <Screen
      key="2"
      kind="ask"
      title="جهّز ملفاته"
      say="تُكتب فيه سبعة ملفات يبدأ منها كل مساعد: التعليمات والتسليم والقرارات والأسئلة وملاحظاتك."
    >
      {count}
      {err && (
        <p class="err" role="alert">
          {err}
        </p>
      )}
      <div class="act">
        <Btn main busy={wait} onClick={() => void fill()}>
          جهّز الملفات
        </Btn>
        {err && (
          <Btn href={KEYS} out>
            افتح مفاتيحك
          </Btn>
        )}
      </div>
    </Screen>
  );
}
