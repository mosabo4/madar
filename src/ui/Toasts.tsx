import { useEffect, useRef } from "preact/hooks";
import { CircleAlert } from "lucide-preact";
import { toasts } from "../state/toast";

/** Short news at the foot of the screen, always above everything else. */
export function Toasts() {
  const r = useRef<HTMLDivElement>(null),
    list = toasts.value;
  useEffect(() => {
    const e = r.current!;
    try {
      if (e.matches(":popover-open")) e.hidePopover();
      if (list.length) e.showPopover();
    } catch {
      /* an old browser shows it in place */
    }
  }, [list]);
  return (
    <div ref={r} popover="manual" class="toasts" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} class={`toast${t.tone === "bad" ? " bad" : ""}`}>
          {t.tone === "bad" && <CircleAlert size={20} strokeWidth={1.7} aria-hidden />}
          <span>{t.text}</span>
          {t.act && (
            <button
              type="button"
              onClick={() => {
                t.act!.run();
                toasts.value = toasts.value.filter((x) => x.id !== t.id);
              }}
            >
              {t.act.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
