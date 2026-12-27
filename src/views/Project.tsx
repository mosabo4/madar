import { useEffect, useState } from "preact/hooks";
import type { Dossier } from "../memory/dossier";
import type { Project } from "../memory/load";
import type { Rooted } from "../memory/rooted";
import { recordOf } from "../state/links";
import { inOne, route, toSettings, type Part } from "../state/route";
import { files, openProject, projectOf, seen, visit } from "../state/store";
import { toDate } from "../words";
import { Btn, Line, Name } from "../ui/bits";
import { Screen } from "../ui/Screen";
import { Free } from "../ui/Space";
import { ChangePage } from "./Change";
import { Cover } from "./Cover";
import { Decisions } from "./Decisions";
import { FilePage } from "./File";
import { Files } from "./Files";
import { News } from "./News";
import { Notes } from "./Notes";
import { About, AllParts, Hub, Look, type At } from "./Parts";
import { Questions } from "./Questions";
import { Refs } from "./Refs";
import { Work } from "./Work";
import { Write } from "./Write";

/** One project and one page of it. Until its files are read there is only its name and how far the reading is. */
export function ProjectPage({ id, part }: { id: string; part: Part }) {
  const p = projectOf(id),
    l = files.value[id],
    d = l?.d,
    [before] = useState(() => {
      const s = seen.value[id];
      return s && Date.now() - toDate(s.at).getTime() > 1_800_000 ? s.at : s?.before;
    });
  useEffect(() => {
    if (p) void openProject(p.id);
  }, [p?.id]);
  useEffect(() => {
    if (p && d) visit(id);
  }, [id, !!d]);
  if (!p)
    return (
      <Screen
        title="هذا المشروع ليس في مدار"
        say={inOne.value ? "ربما نُقل مجلده في الذاكرة، أو تغيّر اسمه." : "ربما أزلته من الإعدادات، أو تغيّر عنوانه."}
      >
        <div class="act">
          <Btn main href={inOne.value ? "#/galaxy" : "#/"}>
            افتح المشاريع
          </Btn>
        </div>
      </Screen>
    );
  if (!d) {
    const lost = l?.status === "error";
    return (
      <main class="front cover" id="main">
        <Free />
        <div class="col">
          <Name>{p.name}</Name>
          {lost ? (
            <>
              <p class="say">{l.say ?? "تعذرت قراءة المشروع"}</p>
              <p class="soft">
                {l.trouble === "missing" ? "افتح إعدادات المفتاح في GitHub وتأكد أن هذا المستودع مختار فيه." : "لم يتغير شيء في ملفاتك."}
              </p>
              <div class="act">
                <Btn main onClick={() => void openProject(id, true)}>
                  أعد المحاولة
                </Btn>
                <Btn href={toSettings(id)}>إعدادات المشروع</Btn>
              </div>
            </>
          ) : (
            <Line part={l?.all ? (l.done ?? 0) / l.all : 0}>يُقرأ المشروع من GitHub</Line>
          )}
        </div>
      </main>
    );
  }
  return <Body p={p} d={d} part={part} before={before} />;
}
function Body({ p, d, part, before }: { p: Project; d: Dossier; part: Part; before: string | undefined }) {
  const r = route.value,
    rest = r.page === "project" ? r.rest : "",
    rec = p.rec ? recordOf(p.rec) : undefined;
  if (rec && p.root) {
    const at: At = { p: p as Rooted, d, r: rec };
    switch (part) {
      case "":
        return <Hub {...at} before={before} />;
      case "all":
        return <AllParts {...at} rest={rest} />;
      case "design":
        return <Look {...at} rest={rest} />;
      case "about":
        return <About {...at} rest={rest} />;
    }
  }
  switch (part) {
    case "write":
      return <Write p={p} d={d} />;
    case "questions":
      return <Questions p={p} d={d} />;
    case "notes":
      return <Notes p={p} d={d} rest={rest} />;
    case "refs":
      return <Refs p={p} d={d} rest={rest} />;
    case "news":
      return <News p={p} d={d} before={before} />;
    case "files":
      return <Files p={p} d={d} rest={rest} />;
    case "decisions":
      return <Decisions p={p} d={d} />;
    case "work":
      return <Work p={p} d={d} />;
    case "file":
      return <FilePage key={rest} p={p} d={d} path={rest} />;
    case "change":
      return <ChangePage key={rest} p={p} d={d} sha={rest} />;
    default:
      return <Cover p={p} d={d} before={before} />;
  }
}
