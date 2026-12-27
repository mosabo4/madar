import { useState } from "preact/hooks";
import { all } from "../core/memory";
import { central, isOn, lost, memory, place, reading } from "../state/central";
import { why } from "../state/records";
import { ideasKept } from "../core/work";
import { toIdeas, toWaiting } from "../state/route";
import { door } from "../state/space";
import { files, leaveSample, lookAgain, offer, projects, refresh, sample } from "../state/store";
import { allSeen, waitsCount } from "../state/waits";
import { N, count, waits } from "../words";
import { Btn, Line } from "../ui/bits";
import { Names, type NameLine } from "../ui/Names";
import { Free } from "../ui/Space";
import { lineOf } from "./Galaxy";

let been = false;
/** The first page asks one thing: where to go. With a central memory there are three doors; without one, the projects stand here. */
export function Home({ solo }: { solo?: boolean }) {
  const [first] = useState(() => !been);
  been = true;
  if (!place.value) return <Projects first={first} {...(solo ? { solo } : {})} />;
  if (!central.value) return <Opening />;
  return <Doors first={first} {...(solo ? { solo } : {})} />;
}
const Trial = ({ solo }: { solo?: boolean }) =>
  sample.value ? <p class="foot">هذه مشاريع متخيلة للتجربة. {!solo && <Btn onClick={leaveSample}>ادخل بمشاريعك</Btn>}</p> : null;

/** The scene shows what is behind the door that is pointed at. On the way from one door to the next it waits a moment before it turns back. */
let turn: ReturnType<typeof setTimeout> | undefined;
const lookAt = (k: string) => {
  clearTimeout(turn);
  if (k === "brain" || k === "network") door.value = k;
  else if (k) door.value = "";
  else turn = setTimeout(() => (door.value = ""), 420);
};
function Doors({ first, solo }: { first: boolean; solo?: boolean }) {
  const m = memory.value,
    n = waitsCount.value,
    kept = ideasKept(m).length,
    open = projects.value.filter((p) => !p.done).length,
    areas = all(m, "domain").filter((d) => !d.data.hide).length,
    agents = all(m, "agent").filter((a) => a.status !== "retired").length,
    doors: (NameLine | false)[] = [
      { key: "galaxy", name: "المجرة", href: "#/galaxy", note: open ? count(open, N.project) : "مشاريعك" },
      isOn("brain") && { key: "brain", name: "العقل", href: "#/brain", note: areas ? count(areas, N.area) : "ما تعرفه" },
      isOn("network") && { key: "network", name: "الشبكة", href: "#/network", note: agents ? count(agents, N.agent) : "من يعمل معك" },
    ];
  return (
    <Names title="من أين تبدأ؟" name="" first={first} list={doors.filter((x): x is NameLine => !!x)} onLook={lookAt}>
      <div class="act">
        {isOn("inbox") && !why.value && (
          <Btn main href={toIdeas("new")}>
            سجّل فكرة
          </Btn>
        )}
        {isOn("inbox") && kept > 0 && <Btn href={toIdeas()}>{`أفكارك، ${kept}`}</Btn>}
        {n > 0 && allSeen.value && <Btn class="hot" href={toWaiting()}>{`${count(n, N.thing)} ${waits(n)}`}</Btn>}
      </div>
      <Trial {...(solo ? { solo } : {})} />
    </Names>
  );
}

/** Until the memory is read there is only its name and how far the reading is. */
export function Opening() {
  const e = lost.value,
    r = reading.value;
  return (
    <main class="front home" id="main">
      <Free />
      <div class="col">
        <h1 tabIndex={-1}>{e ? "تعذرت قراءة الذاكرة" : "ذاكرتك"}</h1>
        {e ? (
          <>
            <p class="say">{`${e.text}.`}</p>
            <div class="act">
              <Btn main onClick={() => void refresh()}>
                أعد المحاولة
              </Btn>
              <Btn href="#/settings">الإعدادات</Btn>
            </div>
          </>
        ) : (
          <Line part={r?.all ? r.done / r.all : 0}>تُقرأ من GitHub</Line>
        )}
      </div>
    </main>
  );
}

function Projects({ first, solo }: { first: boolean; solo?: boolean }) {
  const list = projects.value,
    open = list.filter((p) => !p.done),
    done = list.filter((p) => p.done),
    [old, setOld] = useState(false),
    found = offer.value;
  void files.value;
  return (
    <Names
      title={open.length ? "اختر مشروعًا" : "لا يوجد مشروع هنا بعد"}
      name=""
      first={first}
      list={(old ? [...open, ...done] : open).map(lineOf)}
    >
      {(!open.length || (done.length > 0 && !old) || found) && (
        <div class="act">
          {found && (
            <Btn main onClick={() => void lookAgain()}>
              افتح ذاكرتك المشتركة
            </Btn>
          )}
          {!open.length && (
            <Btn main={!found} href="#/new">
              أضف مشروعًا
            </Btn>
          )}
          {done.length > 0 && !old && <Btn onClick={() => setOld(true)}>{`المشاريع المنتهية، ${done.length}`}</Btn>}
        </div>
      )}
      <Trial {...(solo ? { solo } : {})} />
    </Names>
  );
}
