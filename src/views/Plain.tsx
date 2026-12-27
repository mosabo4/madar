import { useMemo } from "preact/hooks";
import { parse } from "../memory/md";
import { central } from "../state/central";
import { toTime } from "../state/route";
import { sample } from "../state/store";
import { size } from "../words";
import { Btn, Empty } from "../ui/bits";
import { MemoryPicture, typeOf } from "../ui/Picture";
import { Blocks, isText } from "../ui/Prose";
import { useText } from "../ui/Rec";
import { Screen } from "../ui/Screen";

/** A file of the memory that is no record and belongs to no project: the guide, a protocol, a picture, a table of values. */
export function Plain({ path }: { path: string }) {
  const c = central.value!,
    e = c.at.get(path),
    words = !!e && isText(path) && e.size < 900_000,
    { text, lost } = useText(words ? path : undefined),
    md = /\.(md|markdown)$/i.test(path),
    page = useMemo(() => (md && text !== undefined ? parse(text) : null), [text]),
    title = page?.heads.find((h) => h.depth === 1)?.text || path.split("/").at(-1)!;
  if (!e)
    return (
      <Screen title="هذا الملف ليس في الذاكرة" say="ربما نُقل أو حُذف في آخر تعديل.">
        <div class="act">
          <Btn main href="#/search">
            ابحث عنه
          </Btn>
        </div>
      </Screen>
    );
  return (
    <Screen kind="read" title={title} say={<span class="ltr">{path}</span>}>
      <div class="page">
        {typeOf(path) ? (
          <MemoryPicture path={path} alt={path} class="fullpic" />
        ) : lost ? (
          <Empty title="تعذرت قراءة الملف" />
        ) : page ? (
          <Blocks blocks={page.blocks.filter((b, i) => i > 0 || b.t.type !== "heading")} ink={{ project: "", path }} />
        ) : text !== undefined ? (
          <pre class="source" dir="ltr">
            {text.slice(0, 200_000)}
          </pre>
        ) : words ? (
          <p class="soft" role="status">
            يُقرأ الملف
          </p>
        ) : (
          <Empty title="لا يمكن عرض هذا النوع هنا">{`${size(e.size)}، ${path.split(".").at(-1)}`}</Empty>
        )}
      </div>
      <div class="act">
        <Btn href={toTime("", { f: path })}>تاريخه</Btn>
        {!sample.value && (
          <Btn href={`https://github.com/${c.full}/blob/${c.branch}/${path.split("/").map(encodeURIComponent).join("/")}`} out>
            افتحه في GitHub
          </Btn>
        )}
      </div>
    </Screen>
  );
}
