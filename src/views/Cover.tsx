import { useEffect } from "preact/hooks";
import { bare } from "../memory/codes";
import { introOf, type Dossier } from "../memory/dossier";
import type { Project } from "../memory/load";
import { picksOf } from "../state/picks";
import { toProject } from "../state/route";
import { newsSince, outbox, waitingAll } from "../state/store";
import { N, ago, clip, count, countOf, dirOf } from "../words";
import { Btn, Name, Row, Rows } from "../ui/bits";
import { Free } from "../ui/Space";

/** Where a project stands, in one or two sentences: its next step, or what it is. */
export function standOf(d: Dossier): string {
  const next = d.sessions[0]?.next[0]?.text;
  return next ? `الخطوة التالية: ${clip(bare(next), 170)}` : clip(introOf(d) || d.repo.about, 170);
}
/** The first page of a project: its name, where it stands, one thing to do, and the few places to go from here. */
export function Cover({ p, d, before }: { p: Project; d: Dossier; before: string | undefined }) {
  const x = waitingAll.value.find((w) => w.id === p.id),
    asks = x?.n ?? 0,
    say = standOf(d),
    notes = d.notes.length + outbox.value.filter((w) => w.project === p.id).length,
    said = d.notes.filter((n) => n.reply).length,
    picks = picksOf(p.id).length,
    news = newsSince(d, before).filter((c) => c.parents < 2).length,
    last = d.commits[0];
  useEffect(() => {
    document.title = `${p.name} | مدار`;
  }, [p.name]);
  return (
    <main class="front cover" id="main">
      <Free />
      <div class="col">
        <Name>{p.name}</Name>
        {say && (
          <p class="say" dir={dirOf(say)}>
            {say}
          </p>
        )}
        <div class="act">
          <Btn main href={toProject(p.id, "write")}>
            اكتب لـ Claude
          </Btn>
        </div>
        <Rows label="داخل المشروع">
          {(d.questions.length > 0 || !!x?.offers.length) && (
            <Row
              href={toProject(p.id, "questions")}
              value={asks ? (asks === 1 ? "سؤال ينتظرك" : asks === 2 ? "سؤالان ينتظرانك" : `${asks} تنتظرك`) : "لا شيء ينتظرك"}
              hot={asks > 0}
            >
              الأسئلة
            </Row>
          )}
          {notes > 0 && (
            <Row
              href={toProject(p.id, "notes")}
              value={said ? (said === 1 ? "رد Claude على واحدة" : `رد Claude على ${countOf(said, N.note)}`) : "لم يصل رد بعد"}
            >
              ملاحظاتك
            </Row>
          )}
          <Row href={toProject(p.id, "refs")} value={picks ? `اخترت ${picks}` : "لم تختر بعد"}>
            المراجع البصرية
          </Row>
          <Row href={toProject(p.id, "news")} value={news ? `${count(news, N.edit)} منذ زيارتك` : last ? ago(last.date) : ""}>
            ما الجديد
          </Row>
          <Row href={toProject(p.id, "files")} value={count(d.entries.length, N.file)}>
            الملفات
          </Row>
        </Rows>
      </div>
    </main>
  );
}
