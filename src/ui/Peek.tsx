import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { codesOf } from "../memory/codes";
import { brief } from "../memory/tell";
import { memory } from "../state/central";
import { hush, peeking } from "../state/overlay";
import { files } from "../state/store";
import { clip, dirOf } from "../words";

/** What a code or a file stands for, next to the word itself. It only tells; the word is what one clicks. */
export function PeekCard() {
  const p = peeking.value,
    r = useRef<HTMLDivElement>(null),
    [at, setAt] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const e = r.current;
    if (!p || !e) {
      setAt(null);
      return;
    }
    try {
      if (!e.matches(":popover-open")) e.showPopover();
    } catch {
      /* shown in place */
    }
    const w = e.offsetWidth,
      h = e.offsetHeight,
      b = p.box,
      below = b.bottom + 10 + h < innerHeight - 10 || b.top < h + 20;
    setAt({
      x: Math.max(10, Math.min(innerWidth - w - 10, b.right - w + 18)),
      y: below ? Math.min(innerHeight - h - 10, b.bottom + 10) : b.top - h - 10,
    });
  }, [p]);
  useEffect(() => {
    if (!p) return;
    addEventListener("scroll", hush, { passive: true, capture: true });
    addEventListener("keydown", hush);
    return () => {
      removeEventListener("scroll", hush, { capture: true });
      removeEventListener("keydown", hush);
    };
  }, [p]);
  const d = p && files.value[p.project]?.d,
    c = d && p.code ? codesOf(d).get(p.code) : undefined,
    f = d && p.file ? d.docs.get(p.file) : undefined,
    rec = p?.rec ? memory.value.records.get(p.rec) : undefined,
    title = rec?.title ?? c?.title ?? f?.title;
  if (!title) return null;
  const say = rec
    ? brief(memory.value, rec)
    : !c
      ? f!.path
      : c.kind === "question"
        ? c.text && `${c.state === "open" ? "العمل الآن على أساس" : "الجواب"}: ${c.text}`
        : c.cells
          ? c.text
          : "";
  return (
    <div
      ref={r}
      popover="manual"
      class="peek"
      role="tooltip"
      style={{ ...(at ? { left: `${at.x}px`, top: `${at.y}px` } : {}), visibility: at ? "visible" : "hidden" }}
    >
      <p dir={dirOf(title)}>{clip(title, 200)}</p>
      {say && (
        <p class="quiet" dir={c || rec ? dirOf(say) : "ltr"}>
          {clip(say, 200)}
        </p>
      )}
    </div>
  );
}
