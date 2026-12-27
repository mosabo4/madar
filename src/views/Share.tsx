import { useEffect, useState } from "preact/hooks";
import { isOn, place } from "../state/central";
import { addRef, jot, write } from "../state/overlay";
import { dropParcel, openParcel, type Arrival } from "../state/parcel";
import { projectOf, projects } from "../state/store";
import { Btn, Empty, Row, Rows } from "../ui/bits";
import { Screen } from "../ui/Screen";
import { clip } from "../words";

type What = "" | "ref" | "note";
/** Something came from the share menu of a phone. One or two short questions, and nothing is written before they are answered. */
export function Share({ q }: { q: Record<string, string> }) {
  const [came, setCame] = useState<Arrival | null | undefined>(null),
    all = projects.value.filter((p) => !p.done),
    one = all.length === 1 ? all[0]!.id : "",
    // a memory can keep a thing before anybody knows where it belongs; otherwise the project comes first
    loose = !!place.value && isOn("inbox"),
    [to, setTo] = useState(one),
    [what, setWhat] = useState<What>(""),
    [url, setUrl] = useState("");
  useEffect(() => {
    void openParcel(q).then(setCame);
  }, []);
  useEffect(() => {
    if (!came?.files[0]) return;
    const u = URL.createObjectURL(came.files[0]);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [came]);
  if (came === null) return <Screen title="يُفتح ما أرسلته" />;
  if (!came)
    return (
      <Screen title="لم يصل شيء من التطبيق الآخر" say="جرّب المشاركة مرة أخرى، أو أضف الرابط من صفحة المراجع البصرية في مشروعك.">
        <div class="act">
          <Btn main href="#/">
            {place.value ? "افتح الرئيسية" : "افتح المشاريع"}
          </Btn>
        </div>
      </Screen>
    );
  const words = [came.title, came.text].filter(Boolean).join("\n"),
    full = [words, came.url].filter(Boolean).join("\n"),
    shown = (
      <div class="arrived">
        {url && <img src={url} alt="الصورة التي أرسلتها" />}
        {(came.title || came.text || came.url) && <p dir="auto">{clip(came.title || came.text || came.url, 140)}</p>}
      </div>
    ),
    // this page was only a step on the way: the next one takes its place
    send = (project: string, as: What) => {
      void dropParcel();
      if (as === "ref") addRef(project, { files: came.files, url: came.url, title: came.title, words: came.text }, "replace");
      else write(project, { text: full, files: came.files }, "replace");
    },
    pick = (as: What) => (to ? send(to, as) : setWhat(as)),
    asRef = (came.files.length > 0 || came.url) && (
      <Row onClick={() => pick("ref")} say="يراه Claude قبل أي عمل بصري في المشروع.">
        {to ? "مرجع بصري" : "مرجع بصري لمشروع"}
      </Row>
    ),
    asNote = (
      <Row
        onClick={() => pick("note")}
        say={place.value ? "تكتب ما تريده منه، فتُسجل مهمة في المشروع." : "تكتب ما تريده منه، ويقرؤها في بداية جلسته القادمة."}
      >
        {place.value ? "مهمة لـ Claude" : "ملاحظة لـ Claude"}
      </Row>
    );
  if (loose && !what)
    return (
      <Screen kind="ask" title="ماذا تصنع به؟">
        {shown}
        <Rows class="first">
          <Row
            onClick={() => {
              void dropParcel();
              jot(full, came.files, "replace");
            }}
            say="يُحفظ كما هو، وترتبه متى أردت."
          >
            احفظه في الوارد
          </Row>
          {asRef}
          {asNote}
        </Rows>
      </Screen>
    );
  if (!to)
    return (
      <Screen key="where" kind="ask" title="إلى أي مشروع؟">
        {shown}
        {all.length ? (
          <Rows class="first">
            {all.map((p) => (
              <Row key={p.id} onClick={() => (what ? send(p.id, what) : setTo(p.id))}>
                {p.name}
              </Row>
            ))}
          </Rows>
        ) : (
          <Empty
            title="لا يوجد مشروع هنا بعد."
            act={
              <Btn main href="#/new">
                أضف مشروعًا
              </Btn>
            }
          />
        )}
        {what && (
          <div class="act">
            <Btn onClick={() => setWhat("")}>ليس لمشروع</Btn>
          </div>
        )}
      </Screen>
    );
  return (
    <Screen key={to} kind="ask" title={`ماذا تصنع به في ${projectOf(to)?.name ?? "المشروع"}؟`}>
      {shown}
      <Rows class="first">
        {asRef}
        {asNote}
      </Rows>
      {all.length > 1 && (
        <div class="act">
          <Btn onClick={() => setTo("")}>مشروع آخر</Btn>
        </div>
      )}
    </Screen>
  );
}
