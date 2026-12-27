import { str } from "../core/memory";
import { readFront } from "../core/front";
import { answersLeft, notesLeft } from "../core/work";
import { titleFrom } from "../memory/notes";
import { central, memory } from "../state/central";
import { pageOf, pageOfPath } from "../state/links";
import { sample } from "../state/store";
import { copy } from "../state/toast";
import { clip } from "../words";
import { Btn, Row, Rows } from "../ui/bits";
import { Screen } from "../ui/Screen";

const ASK = "اقرأ AGENTS.md، ثم نفّذ كل ما قلته في هذه الذاكرة ولم يُنفّذ بعد، وسجّل ما فعلته بكل واحد.";
/** What the owner said and nobody has acted on yet. An assistant does not wake by itself, so the page offers the one step that starts it. */
export function Todo() {
  const m = memory.value,
    c = central.value!,
    list = answersLeft(m),
    notes = notesLeft(m);
  return (
    <Screen
      title={list.length + notes.length ? "قلته ولم يُنفّذ بعد" : "نُفّذ كل ما قلته"}
      say={
        list.length + notes.length
          ? "محفوظ في ذاكرتك. لا يبدأ Claude وحده، فاطلب منه التنفيذ متى أردت."
          : "حين تجيب عن سؤال يظهر جوابك هنا حتى ينفذه مساعد."
      }
    >
      {list.length + notes.length > 0 && (
        <div class="act">
          {!sample.value && (
            <Btn main href={`https://claude.ai/code?prompt=${encodeURIComponent(ASK)}&repositories=${encodeURIComponent(c.full)}`} out>
              افتح Claude لينفذها
            </Btn>
          )}
          <Btn onClick={() => void copy(ASK, "نُسخت الرسالة")}>انسخ الرسالة</Btn>
        </div>
      )}
      <Rows class="plain">
        {[
          ...list.map((r) => (
            <Row key={r.id} href={pageOf(r)} say={`جوابك: ${clip(str(r.data.answer), 140)}`} value={m.records.get(r.project)?.title}>
              {r.title}
            </Row>
          )),
          ...notes.map((f) => (
            <Row key={f.path} href={pageOfPath(f.path)} say="ملاحظة كتبتها">
              {titleFrom(readFront(f.text)?.body ?? f.text) || f.path}
            </Row>
          )),
        ]}
      </Rows>
    </Screen>
  );
}
