import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";

/** Pictures in columns, each in its own shape. */
export function Wall<T>({ list, least, width, children }: { list: T[]; least: number; width: number; children(x: T): ComponentChildren }) {
  const box = useRef<HTMLDivElement>(null),
    fit = (w: number) => Math.max(least, Math.round(w / width)),
    [n, setN] = useState(() => fit(innerWidth * 0.84));
  useEffect(() => {
    const e = box.current!,
      o = new ResizeObserver(() => setN(fit(e.clientWidth)));
    o.observe(e);
    return () => o.disconnect();
  }, []);
  return (
    <div class="wall" ref={box}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i}>{list.filter((_, k) => k % n === i).map(children)}</div>
      ))}
    </div>
  );
}
