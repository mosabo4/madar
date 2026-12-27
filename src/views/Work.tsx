import { useMemo } from "preact/hooks";
import type { Dossier } from "../memory/dossier";
import type { Project } from "../memory/load";
import { STATE, type Work as Item } from "../memory/records";
import { toFile } from "../state/route";
import { files } from "../state/store";
import { N, count, dirOf, num } from "../words";
import { Btn, Row, Rows, useKept } from "../ui/bits";
import { Screen } from "../ui/Screen";

export const ended = (w: Item) => w.state === "closed" || w.state === "approved";
/** What is left to do, under the headings the assistants use themselves. */
export function Work({ p, d }: { p: Project; d: Dossier }) {
  const real = d.works.filter((w) => w.state !== "rejected"),
    done = real.filter(ended).length,
    left = real.length - done,
    wait = !d.whole && files.value[p.id]?.status === "loading",
    [all, setAll] = useKept("all", !left),
    groups = useMemo(() => {
      const m = new Map<string, Item[]>();
      for (const w of d.works) if (all || (!ended(w) && w.state !== "rejected")) m.set(w.group, [...(m.get(w.group) ?? []), w]);
      return [...m.entries()];
    }, [d, all]);
  return (
    <Screen
      title="الأعمال"
      say={
        !real.length
          ? wait
            ? "تُقرأ ملفات المشروع."
            : "لا توجد أعمال مسجلة في هذا المشروع."
          : left
            ? `بقي ${count(left, N.item)} من ${num(real.length)}.`
            : "اكتملت كلها."
      }
    >
      {groups.map(([name, list]) => (
        <section class="group" key={name}>
          {name && <h2 dir={dirOf(name)}>{name}</h2>}
          <Rows>
            {list.map((w) => (
              <Row
                key={w.id + w.place.line}
                href={toFile(p.id, w.place.path, w.place.line)}
                star={`${p.id}:${w.place.path}`}
                value={w.state === "open" || w.state === "unclear" ? undefined : ended(w) ? "تم" : STATE[w.state]}
              >
                {w.text}
              </Row>
            ))}
          </Rows>
        </section>
      ))}
      {left > 0 && done > 0 && (
        <div class="act">
          <Btn onClick={() => setAll(!all)}>{all ? "أظهر الباقي فقط" : `أظهر ما اكتمل، ${done}`}</Btn>
        </div>
      )}
    </Screen>
  );
}
