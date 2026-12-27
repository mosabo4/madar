import { useState } from "preact/hooks";
import type { Project } from "../memory/load";
import { why } from "../state/records";
import { toForm, toProject, toTimeline } from "../state/route";
import { files, projects, waitingAll } from "../state/store";
import { waitsIn } from "../state/waits";
import { N, count, waits } from "../words";
import { Btn } from "../ui/bits";
import { Names, type NameLine } from "../ui/Names";

export const waitsFor = (n: number) => (n === 1 ? "سؤال ينتظرك" : `${count(n, N.question)} ${waits(n)}`);
/** How a project stands among the others: a question that waits, or why it could not be read. */
export function lineOf(p: Project): NameLine {
  const l = files.value[p.id],
    // its tables hold questions too, so nothing is counted before they were read
    n = l?.d ? (waitingAll.value.find((x) => x.id === p.id)?.n ?? 0) + waitsIn(p.id, "questions").filter((x) => x.id).length : 0;
  return {
    key: p.id,
    name: p.name,
    href: toProject(p.id),
    note: n > 0 ? waitsFor(n) : l?.status === "error" && !l.d ? "تعذرت قراءته" : undefined,
    hot: n > 0,
  };
}
/** Every project of the memory. A new folder with its file appears here by itself. */
export function Galaxy() {
  const all = projects.value,
    open = all.filter((p) => !p.done),
    done = all.filter((p) => p.done),
    [old, setOld] = useState(false);
  return (
    <Names title={open.length ? "اختر مشروعًا" : "لا يوجد مشروع هنا بعد"} name="المجرة" list={(old ? [...open, ...done] : open).map(lineOf)}>
      <div class="act">
        {!why.value && (
          <Btn main={!open.length} href={toForm("project")}>
            أضف مشروعًا
          </Btn>
        )}
        {all.length > 0 && <Btn href={toTimeline()}>الخط الزمني</Btn>}
        {done.length > 0 && !old && <Btn onClick={() => setOld(true)}>{`المشاريع المنتهية، ${done.length}`}</Btn>}
      </div>
    </Names>
  );
}
