import { useEffect, useLayoutEffect } from "preact/hooks";
import { loadDossier } from "./memory/load";
import { watchSaves } from "./state/auto";
import { central, isOn, leavePast, past, place } from "./state/central";
import { hush } from "./state/overlay";
import { back, behind, go, route, step, stop, toSearch, type Route } from "./state/route";
import { emptyOutbox } from "./state/save";
import { flat, guest, lit, pointed } from "./state/space";
import { changeKey, outbox, phase, projectFrom, readyOnes, refresh, start, stayAwake, stopped } from "./state/store";
import { Btn } from "./ui/bits";
import { PeekCard } from "./ui/Peek";
import { Screen } from "./ui/Screen";
import { Space } from "./ui/Space";
import { Toasts } from "./ui/Toasts";
import { Top } from "./ui/Top";
import { Area, Brain } from "./views/Brain";
import { ContextPage } from "./views/Context";
import { Form } from "./views/Form";
import { Galaxy } from "./views/Galaxy";
import { Home, Opening } from "./views/Home";
import { Ideas, KeepIdea } from "./views/Ideas";
import { Inbox } from "./views/Inbox";
import { JoinPage } from "./views/Join";
import { ListPage } from "./views/List";
import { NetworkPage } from "./views/Network";
import { New } from "./views/New";
import { Outside, openSample } from "./views/Outside";
import { Plain } from "./views/Plain";
import { ProjectPage } from "./views/Project";
import { RecordPage } from "./views/Record";
import { Review } from "./views/Review";
import { Search } from "./views/Search";
import { Settings } from "./views/Settings";
import { Share } from "./views/Share";
import { Time } from "./views/Time";
import { Story, Timeline } from "./views/Timeline";
import { Todo } from "./views/Todo";
import { Waiting } from "./views/Waiting";
import { day, time } from "./words";

/** `solo` is the site inside a published preview: made-up projects, no key, nothing kept. */
export function App({ solo }: { solo?: boolean }) {
  const ph = phase.value;
  useEffect(() => {
    if (solo) void openSample();
    else {
      void start();
      stayAwake();
    }
  }, []);
  // a keyboard on a phone takes away half the window without telling the page's own units
  useEffect(() => {
    const v = visualViewport;
    if (!v) return;
    const tell = () => document.documentElement.style.setProperty("--view", `${Math.round(v.height)}px`);
    tell();
    v.addEventListener("resize", tell);
    return () => v.removeEventListener("resize", tell);
  }, []);
  useEffect(() => {
    if (ph === "in" || ph === "start" || solo || guest.value.length) return;
    void dream();
  }, [ph]);
  return (
    <>
      <button
        type="button"
        class="skip"
        onClick={() => {
          document.querySelector<HTMLElement>("#main h1")?.focus();
        }}
      >
        تجاوز إلى المحتوى
      </button>
      <Space />
      {ph === "in" ? <Inside {...(solo ? { solo } : {})} /> : ph === "start" ? <main id="main" /> : <Outside />}
      <Toasts />
    </>
  );
}

function Inside({ solo }: { solo?: boolean }) {
  const r = route.value,
    n = step.value;
  useKeys();
  useEffect(() => watchSaves(), []);
  const wait = outbox.value.length > 0,
    whole = readyOnes.value.length;
  useEffect(() => {
    if (wait && whole) void emptyOutbox();
    const on = () => void emptyOutbox();
    addEventListener("online", on);
    return () => removeEventListener("online", on);
  }, [wait, whole]);
  useLand(n);
  return (
    <>
      <Top />
      <PageOf key={n} r={r} {...(solo ? { solo } : {})} />
      <Behind />
      <PeekCard />
    </>
  );
}
/** The parts of the site that a memory can do without, by the page that opens them. */
const PART: Partial<Record<Route["page"], string>> = {
  brain: "brain",
  area: "brain",
  network: "network",
  join: "network",
  inbox: "inbox",
  ideas: "inbox",
  context: "context",
  time: "time",
  review: "review",
};
function PageOf({ r, solo }: { r: Route; solo?: boolean }) {
  switch (r.page) {
    case "home":
      return <Home {...(solo ? { solo } : {})} />;
    case "search":
      return <Search q={r.q} />;
    case "settings":
      return <Settings part={r.part} id={r.id} q={r.q} {...(solo ? { solo } : {})} />;
    case "share":
      return <Share q={r.q} />;
  }
  if (r.page !== "lost" && place.value && !central.value) return <Opening />;
  if (r.page === "project") return <ProjectPage id={r.id} part={r.part} />;
  // a memory holds its projects itself; without one a project is a repository of its own
  if (r.page === "new") return place.value ? <Form type="project" q={{}} /> : <New part={r.part} />;
  if (!place.value) return <Lost />;
  if (!isOn(PART[r.page] ?? r.page)) return <Off />;
  switch (r.page) {
    case "galaxy":
      return <Galaxy />;
    case "brain":
      return <Brain />;
    case "network":
      return <NetworkPage />;
    case "area":
      return <Area id={r.id} />;
    case "record":
      return <RecordPage id={r.id} part={r.part} />;
    case "list":
      return <ListPage type={r.type} q={r.q} />;
    case "form":
      return <Form type={r.type} q={r.q} />;
    case "waiting":
      return <Waiting part={r.part} />;
    case "inbox":
      return <Inbox part={r.part} q={r.q} />;
    case "ideas":
      return r.part === "new" ? <KeepIdea q={r.q} /> : <Ideas />;
    case "timeline":
      return r.id ? <Story key={r.id} id={r.id} /> : <Timeline />;
    case "todo":
      return <Todo />;
    case "join":
      return <JoinPage />;
    case "context":
      return <ContextPage q={r.q} />;
    case "time":
      return <Time part={r.part} q={r.q} />;
    case "review":
      return <Review part={r.part} />;
    case "plain":
      return <Plain path={r.path} />;
    default:
      return <Lost />;
  }
}
const Lost = () => (
  <Screen title="لا توجد صفحة بهذا العنوان">
    <div class="act">
      <Btn main href="#/">
        ارجع إلى البداية
      </Btn>
    </div>
  </Screen>
);
const Off = () => (
  <Screen title="أوقفت هذا القسم" say="لم يُحذف منه شيء. شغّله من الإعدادات متى أردت.">
    <div class="act">
      <Btn main href="#/settings/parts">
        افتح الأقسام
      </Btn>
    </div>
  </Screen>
);

/** A new page begins at its top. One that is come back to stands where it was left, at the line that was taken from it. */
function useLand(n: number) {
  useLayoutEffect(() => {
    if (!n) return;
    hush();
    pointed.value = null;
    lit.value = null;
    const { top, to } = stop(),
      main = document.getElementById("main"),
      line = to ? main?.querySelector<HTMLElement>(`a[href="${CSS.escape(to)}"]`) : null;
    if (!main?.contains(document.activeElement)) (line ?? main?.querySelector<HTMLElement>("h1"))?.focus({ preventScroll: true });
    scrollTo({ top, behavior: "instant" });
    if (!top) return;
    // what the page shows may still be on its way, and it is too short until then
    const again = new ResizeObserver(() => scrollTo({ top, behavior: "instant" })),
      end = () => again.disconnect(),
      late = setTimeout(end, 1500);
    if (main) again.observe(main);
    for (const e of ["wheel", "touchstart", "keydown", "pointerdown"] as const) addEventListener(e, end, { once: true, passive: true });
    return () => {
      end();
      clearTimeout(late);
      for (const e of ["wheel", "touchstart", "keydown", "pointerdown"] as const) removeEventListener(e, end);
    };
  }, [n]);
}

/** Says plainly why the page may be behind, and what helps. */
function Behind() {
  const s = stopped.value,
    old = past.value?.past;
  if (old)
    return (
      <div class="behind" role="status">
        <p>{`تقرأ الذاكرة كما كانت في ${day(old)}.`}</p>
        <Btn onClick={leavePast}>ارجع إلى اليوم</Btn>
      </div>
    );
  if (!s) return null;
  return (
    <div class="behind" role="status">
      <p>
        {s.kind === "auth"
          ? "انتهى مفتاح GitHub أو أُلغي. تقرأ الآن نسخة محفوظة."
          : s.kind === "offline"
            ? "لا يوجد اتصال. تقرأ الآن نسخة محفوظة."
            : s.kind === "limit"
              ? `وصل الموقع إلى حد GitHub في الساعة${s.until ? `، ويعود ${time(s.until)}` : ""}. تقرأ الآن نسخة محفوظة.`
              : `${s.text}. تقرأ الآن نسخة محفوظة.`}
      </p>
      {s.kind === "auth" ? <Btn onClick={changeKey}>أدخل مفتاحًا جديدًا</Btn> : <Btn onClick={() => void refresh()}>أعد المحاولة</Btn>}
    </div>
  );
}

/** Two keys, and they follow their place on the keyboard, so they work the same while it writes Arabic. */
function useKeys() {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const typing = (e.target as HTMLElement).closest?.("input,textarea,select"),
        r = route.value;
      if (e.code === "Slash" && !typing && r.page !== "search") {
        e.preventDefault();
        go(toSearch("", r.page === "project" ? r.id : ""));
      } else if (e.key === "Escape" && behind.value) {
        // the first press leaves the field, the second one the page
        if (typing) (e.target as HTMLElement).blur();
        else back();
      }
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, []);
}
/** The sky behind the door is made of the invented projects, so that it is never empty and never shows anybody's files. */
async function dream() {
  if (flat.value) return;
  const [{ Sample }, { WORLD }] = await Promise.all([import("./sample/source"), import("./sample/world")]),
    s = new Sample(WORLD),
    repos = await s.repos(),
    out: (typeof guest)["value"] = [];
  for (const w of WORLD) {
    const r = repos.find((x) => x.full === w.full);
    if (!r) continue;
    const p = projectFrom(r, []);
    out.push({ id: p.id, name: "", color: w.color, d: await loadDossier(s, p, () => undefined), fresh: new Set(), asks: new Map() });
  }
  if (phase.value !== "in") guest.value = out;
}
