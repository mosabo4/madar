import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { Check } from "lucide-preact";
import { enc } from "../github/live";
import type { ApiError } from "../github/types";
import { LIKES, RANKS, own, type Pick, type Rank } from "../memory/board";
import { pathIn, type Dossier } from "../memory/dossier";
import { shelvesOf } from "../memory/library";
import { readLink } from "../memory/link";
import type { Project } from "../memory/load";
import type { Ref } from "../memory/refs";
import { libraries, openLibraries, shelfRoom } from "../state/library";
import { addRef, bring } from "../state/overlay";
import { findRef, patchPick, pickOf, picksOf, rankIt } from "../state/picks";
import { go, route, setQuery, toFile, toProject } from "../state/route";
import { busy, canWrite, savePicks } from "../state/save";
import { files, readyOnes } from "../state/store";
import { stay } from "../state/stay";
import { say } from "../state/toast";
import { N, count, countObj, day, dirOf, isoDay, plain } from "../words";
import { Area, Btn, Empty, Fault, Find, useKept, wayOf } from "../ui/bits";
import { Catch } from "../ui/Catch";
import { RefPicture } from "../ui/RefPicture";
import { Screen } from "../ui/Screen";
import { Wall } from "../ui/Wall";
import { shoot, type Shot } from "../ui/usePics";

/** What Claude does with a picture, said of one picture. */
const ROLE: Record<Rank, string> = { hint: "يستلهم منه", lead: "يعتمد عليه", avoid: "يتجنبه" };
const useShelf = (p: Project) => {
  useEffect(() => {
    if (p.rec) void openLibraries();
  }, []);
  return useMemo(() => shelvesOf(shelfRoom(), p.id), [readyOnes.value, libraries.value, p.id]);
};
/** A library in a repository of its own is still being read, or the key does not reach it. */
function Shelves() {
  const lost = libraries.value.filter((x) => x.lost && !x.d),
    wait = libraries.value.some((x) => !x.d && !x.lost);
  return lost.length ? (
    <p class="join">
      {`لم تُقرأ مكتبة المراجع ${lost.map((x) => x.full).join("، ")}. أضفها إلى المستودعات المختارة في مفتاحك. `}
      <Btn onClick={() => void openLibraries()}>أعد المحاولة</Btn>
    </p>
  ) : wait ? (
    <p class="soft" role="status">
      تُقرأ المكتبة
    </p>
  ) : null;
}

/** The pictures Claude looks at before it draws: what was chosen, the library to choose from, one picture, and a new one. Each is a page. */
export function Refs({ p, d, rest }: { p: Project; d: Dossier; rest: string }) {
  const r = route.value,
    q = r.page === "project" ? r.q : {};
  if (rest === "add") return <Add p={p} d={d} />;
  return (
    <>
      <Catch take={(list) => addRef(p.id, { files: list })} />
      {q.id ? <One p={p} d={d} id={q.id} from={q.in ?? ""} /> : rest === "library" ? <Library p={p} d={d} /> : <Chosen p={p} d={d} />}
    </>
  );
}
const Mute = ({ d }: { d: Dossier }) =>
  canWrite(d) ? null : (
    <p class="join">
      مفتاحك يقرأ هذا المشروع ولا يكتب فيه، فلا تصل اختياراتك إلى Claude. <Btn href="#/settings/key">غيّر المفتاح</Btn>
    </p>
  );

function Chosen({ p, d }: { p: Project; d: Dossier }) {
  const order = Object.keys(RANKS),
    picks = [...picksOf(p.id)].sort((a, b) => order.indexOf(a.rank) - order.indexOf(b.rank)),
    all = useShelf(p);
  return (
    <Screen wide title="المراجع البصرية" say={`${picks.length ? "يقرؤها" : "ما تختاره هنا يقرؤه"} Claude قبل أي عمل بصري في هذا المشروع.`}>
      <div class="act">
        {all.length ? (
          <>
            <Btn main href={toProject(p.id, "refs", {}, "library")}>
              اختر من المكتبة
            </Btn>
            <Btn onClick={() => addRef(p.id)}>أضف من عندك</Btn>
          </>
        ) : (
          <Btn main onClick={() => addRef(p.id)}>
            أضف مرجعًا
          </Btn>
        )}
      </div>
      <Mute d={d} />
      <Shelves />
      {picks.length > 0 && (
        <Wall list={picks} least={1} width={390}>
          {(x) => {
            const f = findRef(p.id, x.id);
            return (
              f && (
                <a key={x.id} class="tile" href={toProject(p.id, "refs", { id: x.id })}>
                  <RefPicture d={f.d} r={f.ref} />
                  <span class="tile-name" dir={dirOf(x.title)}>
                    {x.title}
                  </span>
                  <span class="tile-say" dir="auto">
                    {[x.rank !== "hint" && `${ROLE[x.rank]} Claude`, x.say || x.likes.join("، ")].filter(Boolean).join(". ")}
                  </span>
                </a>
              )
            );
          }}
        </Wall>
      )}
    </Screen>
  );
}

function Library({ p, d }: { p: Project; d: Dossier }) {
  const r = route.value,
    [q, set] = useState(r.page === "project" ? (r.q.q ?? "") : ""),
    [most, setMost] = useKept("most", 24),
    all = useShelf(p),
    want = plain(q.trim()),
    n = picksOf(p.id).length,
    list = !want
      ? all
      : all.filter(({ ref: x }) =>
          plain([x.title, x.source, x.place, x.kind, x.form, x.technique, x.group, ...x.words].join(" ")).includes(want),
        );
  return (
    <Screen
      wide
      title="المكتبة"
      say={n ? `اخترت ${countObj(n, N.reference)} لهذا المشروع.` : "افتح الصورة لتراها كبيرة، أو المس دائرتها لتختارها."}
    >
      <Find
        value={q}
        onInput={(v) => {
          set(v);
          setMost(24);
          setQuery({ q: v });
        }}
        label="ابحث: خريطة، ملصق، مدينة"
      />
      <Mute d={d} />
      <Shelves />
      {list.length ? (
        <Wall list={list.slice(0, most)} least={2} width={300}>
          {(x) => {
            const on = !!pickOf(p.id, x.ref.id);
            return (
              <div key={x.ref.id} class={`tile${on ? " on" : ""}`}>
                <a href={toProject(p.id, "refs", { id: x.ref.id, in: "library" })}>
                  <RefPicture d={x.d} r={x.ref} />
                  <span class="tile-name" dir={dirOf(x.ref.title)}>
                    {x.ref.title}
                  </span>
                </a>
                <button
                  type="button"
                  class="tick"
                  aria-pressed={on}
                  aria-label={`اختر ${x.ref.title}`}
                  onClick={() => rankIt(p.id, x.ref, x.d, on ? null : "hint")}
                >
                  <i>{on && <Check size={18} strokeWidth={2.4} aria-hidden />}</i>
                </button>
              </div>
            );
          }}
        </Wall>
      ) : (
        <Empty title="لا يوجد مرجع بهذه الكلمات" />
      )}
      {list.length > most && (
        <div class="act">
          <Btn onClick={() => setMost(most + 30)}>{`أظهر المزيد، ${count(list.length - most, N.reference)}`}</Btn>
        </div>
      )}
    </Screen>
  );
}

/** Left and right on a keyboard, or a finger that slides: the next picture and the one before it. */
function useFlip(next: string | undefined, prev: string | undefined) {
  const now = useRef({ next, prev });
  now.current = { next, prev };
  useEffect(() => {
    const to = (id: string | undefined) => id && setQuery({ id }),
      key = (e: KeyboardEvent) => {
        if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.("input,textarea,select")) return;
        if (e.key === "ArrowLeft") to(now.current.next);
        else if (e.key === "ArrowRight") to(now.current.prev);
      };
    let x = 0,
      y = 0;
    const box = document.querySelector<HTMLElement>(".beside"),
      down = (e: TouchEvent) => {
        x = e.touches[0]!.clientX;
        y = e.touches[0]!.clientY;
      },
      up = (e: TouchEvent) => {
        const t = e.changedTouches[0]!,
          dx = t.clientX - x;
        if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(t.clientY - y)) to(dx > 0 ? now.current.next : now.current.prev);
      };
    addEventListener("keydown", key);
    box?.addEventListener("touchstart", down, { passive: true });
    box?.addEventListener("touchend", up, { passive: true });
    return () => {
      removeEventListener("keydown", key);
      box?.removeEventListener("touchstart", down);
      box?.removeEventListener("touchend", up);
    };
  }, []);
}

/** One picture, and what Claude should take from it. */
function One({ p, d, id, from }: { p: Project; d: Dossier; id: string; from: string }) {
  const shelf = useShelf(p),
    row = from ? shelf.map((x) => x.ref.id) : picksOf(p.id).map((x) => x.id),
    [stay] = useKept("row", row),
    i = stay.indexOf(id),
    next = i >= 0 ? stay[i + 1] : undefined,
    prev = i > 0 ? stay[i - 1] : undefined,
    f = findRef(p.id, id) ?? shelf.filter((x) => x.ref.id === id).map((x) => ({ d: x.d, ref: x.ref, from: x.project }))[0],
    had = pickOf(p.id, id),
    first = useRef(true);
  useFlip(next, prev);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    scrollTo({ top: 0, behavior: "instant" });
    document.querySelector<HTMLElement>("#main h1")?.focus({ preventScroll: true });
  }, [id]);
  if (!f)
    return (
      <Screen title="هذا المرجع ليس في المشروع" say="ربما أُزيل، أو نُقلت بطاقته.">
        <div class="act">
          <Btn main href={toProject(p.id, "refs")}>
            المراجع البصرية
          </Btn>
        </div>
      </Screen>
    );
  const r = f.ref,
    drop = () => {
      const was = had!;
      rankIt(p.id, r, f.d, null);
      say("أُزيل من مراجع المشروع", "plain", {
        label: "تراجع",
        undo: true,
        run: () => {
          rankIt(p.id, r, f.d, was.rank);
          patchPick(p.id, id, was);
        },
      });
      if (own(id)) go(toProject(p.id, "refs"));
    };
  return (
    <Screen
      kind="ref"
      title={r.title}
      say={[r.source, r.place].filter(Boolean).join("، ")}
      beside={<RefPicture key={id} d={f.d} r={r} big />}
    >
      {!had ? (
        <div class="act">
          <Btn main onClick={() => rankIt(p.id, r, f.d, "hint")}>
            اختره
          </Btn>
          {next && <Btn onClick={() => setQuery({ id: next })}>التالي</Btn>}
          {prev && <Btn onClick={() => setQuery({ id: prev })}>السابق</Btn>}
        </div>
      ) : (
        <>
          <Take p={p} had={had} />
          <div class="act">
            {next && <Btn onClick={() => setQuery({ id: next })}>التالي</Btn>}
            {prev && <Btn onClick={() => setQuery({ id: prev })}>السابق</Btn>}
            <Btn onClick={drop}>أزله من المراجع</Btn>
          </div>
        </>
      )}
      <Mute d={d} />
      <Details key={id} f={f} />
    </Screen>
  );
}
function Take({ p, had }: { p: Project; had: Pick }) {
  const no = had.rank === "avoid";
  return (
    <div class="take">
      <fieldset>
        <legend>ماذا يفعل به Claude؟</legend>
        <div class="words" role="radiogroup" aria-label="ماذا يفعل به Claude؟">
          {(Object.keys(ROLE) as Rank[]).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={had.rank === k} onClick={() => patchPick(p.id, had.id, { rank: k })}>
              {had.rank === k && <Check size={18} strokeWidth={2} aria-hidden />}
              {ROLE[k]}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>{no ? "ما الذي لا يعجبك فيه؟" : "ما الذي يعجبك فيه؟"}</legend>
        <div class="words">
          {LIKES.map((l) => {
            const on = had.likes.includes(l);
            return (
              <button
                key={l}
                type="button"
                aria-pressed={on}
                onClick={() => patchPick(p.id, had.id, { likes: on ? had.likes.filter((x) => x !== l) : [...had.likes, l] })}
              >
                {on && <Check size={18} strokeWidth={2} aria-hidden />}
                {l}
              </button>
            );
          })}
        </div>
      </fieldset>
      <Area
        value={had.say}
        onInput={(x) => patchPick(p.id, had.id, { say: x })}
        rows={1}
        aria-label="كلامك عن المرجع"
        placeholder={no ? "مثال: الخلفية المزدحمة" : "مثال: خذ التدرج، واترك الخط"}
      />
    </div>
  );
}
function Details({ f }: { f: { d: Dossier; ref: Ref; from: string } }) {
  const [open, setOpen] = useState(false),
    r = f.ref,
    facts = (
      [
        ["النوع", [r.kind, r.form].filter(Boolean).join("، ")],
        ["الأسلوب", r.technique],
        ["يصلح لـ", r.fit],
        ["الحقوق", r.rights],
        ...r.parts.map((x) => [x.head, x.text] as const),
      ] as const
    ).filter(([, x]) => x);
  if (!open && facts.length)
    return (
      <div class="more">
        <Btn onClick={() => setOpen(true)}>التفاصيل</Btn>
      </div>
    );
  return (
    <div class="more">
      {facts.length > 0 && (
        <dl>
          {facts.map(([k, x]) => (
            <div key={k}>
              <dt dir={dirOf(k)}>{k}</dt>
              <dd class="pre" dir={dirOf(x)}>
                {x}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {r.url && (
        <Btn href={r.url} out>
          افتح المصدر
        </Btn>
      )}
      {r.path &&
        (files.value[f.from]?.d === f.d ? (
          <Btn href={toFile(f.from, r.path)}>افتح البطاقة</Btn>
        ) : (
          // a card of a library stands in no project; GitHub shows it
          <Btn href={`${f.d.repo.url}/blob/${enc(f.d.branch)}/${enc(pathIn(f.d, r.path))}`} out>
            افتح البطاقة في GitHub
          </Btn>
        ))}
    </div>
  );
}

/** A picture or a link from anywhere. It is written into the project at once, so that Claude finds the picture itself and not only an address. */
function Add({ p, d }: { p: Project; d: Dossier }) {
  const [from] = useKept("bring", () => (bring.peek()?.project === p.id ? bring.peek() : null)),
    [queue, setQueue] = useKept<File[]>("queue", () => from?.files ?? []),
    [done, setDone] = useKept("done", 0),
    [pic, setPic] = useKept<Shot | null>("pic", null),
    [url, setUrl] = useKept("url", () => from?.url ?? ""),
    [title, setTitle] = useKept<string | null>("title", () => from?.title || null),
    [words, setWords] = useKept("words", () => from?.words ?? ""),
    [err, setErr] = useState(""),
    [bad, setBad] = useState<ApiError | null>(null),
    file = useRef<HTMLInputElement>(null),
    link = useMemo(() => (url.trim() ? readLink(url) : undefined), [url]),
    some = !!(pic || link),
    name = title ?? link?.title ?? "",
    twin = link && picksOf(p.id).find((x) => x.url === link.url),
    can = canWrite(files.value[p.id]?.d),
    wait = !!busy.value[p.id];
  const take = async (f: File) => {
    setErr("");
    try {
      setPic(await shoot(f));
    } catch {
      setErr("لم تُقرأ هذه الصورة. جرّب صورة PNG أو JPG.");
    }
  };
  const bringIn = (list: File[]) => {
    if (!list.length) return;
    if (!pic) void take(list[0]!);
    setQueue(pic ? [...queue, ...list] : list);
  };
  useEffect(() => {
    bring.value = null;
    if (queue[0] && !pic) void take(queue[0]);
  }, []);
  const save = async () => {
    if (!some || wait) return;
    setErr("");
    const page = stay(),
      e = await savePicks(p.id, {
        pick: {
          title: name.trim() || `مرجع ${day(isoDay(new Date()))}`,
          rank: "hint",
          likes: [],
          say: words.trim(),
          url: link?.url ?? "",
          ...(link?.picture && !pic ? { picture: link.picture } : {}),
          added: isoDay(new Date()),
        },
        ...(pic ? { picture: pic } : {}),
      });
    setBad(e);
    if (e) {
      page.failed(e.message);
      return;
    }
    say("أُضيف المرجع", "good");
    const left = queue.slice(1);
    if (!left.length) {
      page.go(toProject(p.id, "refs"));
      return;
    }
    // several pictures at once follow one another
    setDone(done + 1);
    setQueue(left);
    setPic(null);
    setUrl("");
    setTitle(null);
    setWords("");
    scrollTo({ top: 0, behavior: "instant" });
    void take(left[0]!);
  };
  const shown = pic?.url ?? link?.picture,
    choose = () => file.current?.click();
  return (
    <Screen
      kind={shown ? "ref add" : "add"}
      title="مرجع جديد"
      say={some || queue.length ? undefined : "صورة أو رابط لشيء يعجبك."}
      {...(shown ? { beside: <img class="pic" src={shown} alt="الصورة المختارة" referrerpolicy="no-referrer" /> } : {})}
    >
      {done + queue.length > 1 && <p class="count">{`الصورة ${done + 1} من ${done + queue.length}`}</p>}
      <Catch take={bringIn} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {!some && (
          <Btn main onClick={choose}>
            اختر صورة
          </Btn>
        )}
        <input
          ref={file}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            bringIn([...(e.currentTarget.files ?? [])]);
            e.currentTarget.value = "";
          }}
        />
        {!pic && (
          <label class="label">
            {some ? "الرابط" : "أو ألصق رابطًا"}
            <input
              class="field ltr"
              type="url"
              inputMode="url"
              placeholder="https://"
              value={url}
              aria-invalid={!!url.trim() && !link}
              onInput={(e) => {
                setUrl(e.currentTarget.value);
                setErr("");
              }}
            />
          </label>
        )}
        {url.trim() && !link && <p class="err">هذا العنوان غير مكتمل.</p>}
        {twin && <p class="soft">{`هذا الرابط موجود في مراجع المشروع باسم «${twin.title}».`}</p>}
        {link && !pic && (
          <p class="soft">
            {link.hint ?? "يفتح Claude الرابط بنفسه. وإن أضفت صورة منه رآها أيضًا."} <Btn onClick={choose}>أضف صورة منه</Btn>
          </p>
        )}
        {some && (
          <>
            <label class="label">
              اسمه
              <input
                class="field"
                dir={wayOf(name)}
                value={name}
                maxLength={120}
                placeholder="مثال: ملصق مهرجان الضوء"
                onInput={(e) => setTitle(e.currentTarget.value)}
              />
            </label>
            <label class="label">
              ماذا يأخذ Claude منه؟
              <Area value={words} onInput={(v) => setWords(v)} rows={1} placeholder="مثال: التدرج، وطريقة ترتيب العناوين" />
            </label>
          </>
        )}
        {err && (
          <p class="err" role="alert">
            {err}
          </p>
        )}
        <Fault e={bad} project={p.id} />
        {some && (
          <div class="act">
            <Btn main type="submit" busy={wait} disabled={!can}>
              أضفه
            </Btn>
            {pic && <Btn onClick={choose}>صورة أخرى</Btn>}
          </div>
        )}
        {!can ? (
          <Mute d={d} />
        ) : some && !d.desk.secret ? (
          <p class="foot">هذا المستودع عام، ويرى أي شخص الصورة التي تضيفها.</p>
        ) : !some && matchMedia("(hover: hover)").matches ? (
          <p class="foot">ويمكنك أن تلصق صورة في هذه الصفحة مباشرة.</p>
        ) : null}
      </form>
    </Screen>
  );
}
