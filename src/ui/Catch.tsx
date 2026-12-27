import { useEffect, useRef, useState } from "preact/hooks";

const picturesIn = (t: DataTransfer | null) => [...(t?.files ?? [])].filter((f) => f.type.startsWith("image/"));
/** A picture can be pasted or dropped anywhere on a page. While one is held over the window the page says so. */
export function Catch({ take }: { take(files: File[]): void }) {
  const [over, setOver] = useState(false),
    now = useRef(take);
  now.current = take;
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
        const f = picturesIn(e.clipboardData),
          typing = (e.target as HTMLElement).closest?.("input,textarea");
        // words copied from an office program bring a picture of themselves along
        if (!f.length || (typing && e.clipboardData?.getData("text/plain"))) return;
        e.preventDefault();
        now.current(f);
      },
      hold = (e: DragEvent) => {
        if (!e.dataTransfer?.types.includes("Files")) return;
        e.preventDefault();
        setOver(true);
      },
      leave = (e: DragEvent) => {
        if (!e.relatedTarget) setOver(false);
      },
      drop = (e: DragEvent) => {
        setOver(false);
        if (!e.dataTransfer?.types.includes("Files")) return;
        e.preventDefault();
        const f = picturesIn(e.dataTransfer);
        if (f.length) now.current(f);
      },
      on = [
        ["paste", paste],
        ["dragenter", hold],
        ["dragover", hold],
        ["dragleave", leave],
        ["drop", drop],
      ] as [string, EventListener][];
    for (const [n, f] of on) addEventListener(n, f);
    return () => {
      for (const [n, f] of on) removeEventListener(n, f);
    };
  }, []);
  return over ? (
    <div class="catch">
      <p>أفلت الصورة هنا</p>
    </div>
  ) : null;
}
