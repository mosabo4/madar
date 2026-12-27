import { useState } from "preact/hooks";
import type { Rec } from "../core/memory";
import { colorsOf, type Token } from "../core/tokens";
import { copy } from "../state/toast";
import { Btn } from "./bits";
import { useTokens } from "./Rec";

const last = (t: Token) => t.name.split(".").slice(1).join(".") || t.name;
/** The values of an identity: its colours to look at and to take, and everything else for whoever asks. */
export function Palette({ r }: { r: Rec }) {
  const all = useTokens(r),
    colors = colorsOf(all),
    rest = all.filter((t) => !colors.includes(t)),
    [more, setMore] = useState(false),
    seen = more ? colors : colors.slice(0, 12),
    groups = new Map<string, Token[]>();
  if (!all.length) return null;
  for (const t of rest) groups.set(t.name.split(".")[0]!, [...(groups.get(t.name.split(".")[0]!) ?? []), t]);
  return (
    <section class="group" aria-label="قيم الهوية">
      <ul class="palette">
        {seen.map((t) => (
          <li key={t.name}>
            <button type="button" onClick={() => void copy(t.value, `نُسخ ${t.value}`)} aria-label={`انسخ اللون ${last(t)} ${t.value}`}>
              <i style={{ backgroundColor: t.value }} />
              <span class="ltr">{last(t)}</span>
              <span class="ltr quiet">{t.value}</span>
            </button>
          </li>
        ))}
      </ul>
      {more &&
        [...groups].map(([g, list]) => (
          <dl class="facts values" key={g}>
            {list.map((t) => (
              <div key={t.name}>
                <dt class="ltr">{t.name}</dt>
                <dd>
                  <span class="ltr">{t.value}</span>
                  {t.note && <span class="quiet"> {t.note}</span>}
                </dd>
              </div>
            ))}
          </dl>
        ))}
      {!more && (rest.length > 0 || colors.length > 12) && (
        <div class="act">
          <Btn onClick={() => setMore(true)}>كل القيم</Btn>
        </div>
      )}
    </section>
  );
}
