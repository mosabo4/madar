import { useEffect, useRef } from "preact/hooks";
import { ImagePlus, X } from "lucide-preact";
import type { ComponentChildren } from "preact";
import { say } from "../state/toast";
import { Btn, useKept } from "./bits";
import { shrink, type Small } from "./shrink";

export type Shot = Small & { url: string };
/** Makes a picture small enough to be saved, and gives it an address to be shown at. */
export async function shoot(f: File): Promise<Shot> {
  const s = await shrink(f);
  return {
    ...s,
    url: URL.createObjectURL(new Blob([s.bytes as Uint8Array<ArrayBuffer>], { type: s.ext === "webp" ? "image/webp" : "image/jpeg" })),
  };
}
/** Pictures that go along with something written: chosen, pasted or dropped. What was chosen stays when the page is come back to. */
export function usePics(start: readonly File[] = []): {
  pics: Shot[];
  add(list: Iterable<File>): Promise<void>;
  clear(): void;
  /** the pictures, each with the way to take it off */ list: ComponentChildren;
  /** the word that opens the files of the device */ button: ComponentChildren;
} {
  const [pics, setPics] = useKept<Shot[]>("pics", []),
    file = useRef<HTMLInputElement>(null),
    now = useRef(pics);
  now.current = pics;
  const add = async (list: Iterable<File>) => {
    for (const f of list) {
      if (!f.type.startsWith("image/")) continue;
      try {
        now.current = [...now.current, await shoot(f)];
        setPics(now.current);
      } catch {
        say("لم تُقرأ هذه الصورة", "bad");
      }
    }
  };
  useEffect(() => {
    if (start.length && !pics.length) void add(start);
  }, []);
  return {
    pics,
    add,
    clear: () => setPics([]),
    list: pics.length > 0 && (
      <ul class="pics">
        {pics.map((x) => (
          <li key={x.url}>
            <img src={x.url} alt={x.name} />
            <Btn icon={X} label={`أزل الصورة ${x.name}`} onClick={() => setPics(pics.filter((y) => y !== x))} />
          </li>
        ))}
      </ul>
    ),
    button: (
      <>
        <Btn icon={ImagePlus} onClick={() => file.current?.click()}>
          أرفق صورة
        </Btn>
        <input
          ref={file}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            void add([...(e.currentTarget.files ?? [])]);
            e.currentTarget.value = "";
          }}
        />
      </>
    ),
  };
}
