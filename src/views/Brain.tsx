import { useState } from "preact/hooks";
import { all, str, type Rec } from "../core/memory";
import { pluralOf, type Schema } from "../core/schema";
import { inArea, inLine, inOrder, tally, topsOf } from "../memory/tell";
import { memory, settings } from "../state/central";
import { recordOf } from "../state/links";
import { why } from "../state/records";
import { toArea, toForm, toList, toRecord } from "../state/route";
import { waitWord } from "../words";
import { isHer } from "../ui/Acts";
import { Btn, Row, Rows } from "../ui/bits";
import { Names } from "../ui/Names";
import { Words } from "../ui/Rec";
import { Screen } from "../ui/Screen";

/** What the owner knows and prefers, in areas that can be added, renamed and put under one another. */
export function Brain() {
  const m = memory.value,
    [every, setEvery] = useState(false),
    areas = topsOf(m),
    full = areas.filter((d) => inArea(m, d.id).length),
    empty = areas.length - full.length,
    self = all(m, "profile")[0];
  return (
    <Names
      title="اختر مجالًا"
      name="العقل"
      list={(every || !full.length ? areas : full).map((d) => ({ key: `area:${d.id}`, name: d.title, href: toArea(d.id) }))}
    >
      <div class="act">
        <Btn href={toList("rule")}>كل القواعد</Btn>
        <Btn href={toList("resource")}>كل الموارد</Btn>
        <Btn href={toList("lesson")}>كل الدروس</Btn>
        {self && <Btn href={toRecord(self.id)}>عنك</Btn>}
      </div>
      <p class="foot">
        {empty > 0 && full.length > 0 && !every && <Btn onClick={() => setEvery(true)}>{`مجالات لم يُكتب فيها، ${empty}`}</Btn>}{" "}
        {!why.value && <Btn href={toForm("domain")}>أضف مجالًا</Btn>}
      </p>
    </Names>
  );
}

/** What one finds behind a name. */
const TELL: Record<string, string> = {
  rules: "ما يلتزم به كل مساعد",
  preferences: "ما تفضله، وليس إلزاميًا",
  references: "معلومات وأمثلة، وليست أوامر",
  identity: "ألوان وخطوط محفوظة لكل مشروع",
  pattern: "أساليب تصميم، ومتى تصلح",
  showcase: "نتائج حكمت عليها، ليتعلم منها المساعدون",
  note: "معلومات وطرق عمل تفيد أكثر من مرة",
  lesson: "أخطاء سابقة حتى لا تتكرر",
  task: "ما هو مطلوب، ومن يعمل عليه",
  idea: "اقتراحات لم تُنفذ بعد",
  issue: "أخطاء وقعت، وكيف حُلّت",
  session: "ما فعله كل مساعد في كل مرة",
  handoff: "أعمال انتقلت من مساعد إلى آخر",
  exception: "مواضع سمحت فيها بتجاوز قاعدة",
  resource: "مراجع وأدوات وروابط",
};
/** The lists of an area. Rules are told apart by how far they bind, because that is what one comes for. */
interface Shelf {
  key: string;
  title: string;
  say: string;
  href: string;
  value: string;
  hot: boolean;
}
export function shelvesFor(
  m: ReturnType<(typeof memory)["peek"]>,
  list: readonly Rec[],
  kinds: readonly Schema[],
  at: Record<string, string>,
): Shelf[] {
  const now = settings(),
    by = (type: string) => list.filter((r) => r.type === type),
    one = (key: string, title: string, type: string, x: readonly Rec[], more: Record<string, string> = {}): Shelf[] => {
      if (!x.length) return [];
      const { n, hot } = tally(m, type, x, now);
      return [
        {
          key,
          title,
          say: TELL[key] ?? "",
          href: toList(type, { ...at, ...more }),
          value: hot ? waitWord(hot, isHer(m.schemas.get(type))) : String(n || x.length),
          hot: hot > 0,
        },
      ];
    };
  return kinds.flatMap((s) => {
    const x = by(s.$id);
    if (s.$id !== "rule") return one(s.$id, pluralOf(s), s.$id, x);
    const kind = (...k: string[]) => x.filter((r) => k.includes(str(r.data.kind)));
    return [
      ...one("rules", "القواعد", "rule", kind("mandatory", "default"), { k: "binding" }),
      ...one("preferences", "التفضيلات", "rule", kind("preference"), { k: "preference" }),
      ...one("references", "للاستئناس", "rule", kind("reference"), { k: "reference" }),
    ];
  });
}
/** What an area shows first: how to work, then what it looks like, then what is known. */
const FIRST = ["rule", "identity", "pattern", "showcase", "note", "lesson", "resource"];

export function Area({ id }: { id: string }) {
  const m = memory.value,
    d = recordOf(id);
  if (!d || d.type !== "domain")
    return (
      <Screen title="هذا المجال ليس في الذاكرة" say="ربما تغيّر اسمه أو ضُم إلى غيره.">
        <div class="act">
          <Btn main href="#/brain">
            افتح العقل
          </Btn>
        </div>
      </Screen>
    );
  const under = all(m, "domain")
      .filter((x) => str(x.data.parent) === d.id && !x.data.hide)
      .sort(inOrder),
    list = inArea(m, d.id),
    kinds = [...m.schemas.values()]
      .filter((s) => list.some((r) => r.type === s.$id))
      .sort((a, b) => (FIRST.indexOf(a.$id) + 1 || 99) - (FIRST.indexOf(b.$id) + 1 || 99)),
    shelves = shelvesFor(m, list, kinds, { d: d.id }),
    more = d.body.trim();
  return (
    <Screen title={d.title} say={inLine(m, str(d.data.about))}>
      {!why.value && (
        <div class="act">
          <Btn main={!list.length} href={toForm("", { d: d.id })}>
            أضف إلى المجال
          </Btn>
        </div>
      )}
      {more && <Words r={d} />}
      {(under.length > 0 || shelves.length > 0) && (
        <Rows class="first">
          {under.map((x) => (
            <Row key={x.id} href={toArea(x.id)} say={str(x.data.about)}>
              {x.title}
            </Row>
          ))}
          {shelves.map((x) => (
            <Row key={x.key} href={x.href} say={x.say} value={x.value} hot={x.hot}>
              {x.title}
            </Row>
          ))}
        </Rows>
      )}
      {!shelves.length && !under.length && <p class="first soft">لم يُكتب شيء في هذا المجال بعد.</p>}
      <div class="act tail">
        {!why.value && <Btn href={toRecord(d.id, "edit")}>عدّل المجال</Btn>}
        {!why.value && <Btn href={toForm("domain", { parent: d.id })}>أضف مجالًا داخله</Btn>}
      </div>
    </Screen>
  );
}
