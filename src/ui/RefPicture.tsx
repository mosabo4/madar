import { useState } from "preact/hooks";
import type { Dossier } from "../memory/dossier";
import type { Ref } from "../memory/refs";
import { useRepoPicture } from "./Picture";
import { Plate } from "./Plate";

/**
 * The picture of a reference. Many cards only point to a page or a PDF that cannot be shown here: they get a drawn plate
 * instead, always the same one for the same card, so the wall stays a wall and nothing looks broken.
 * On the wall its name stands under it, so there the picture itself is not named a second time.
 */
export function RefPicture({ d, r, big }: { d: Dossier | undefined; r: Ref; big?: boolean }) {
  const own = useRepoPicture(d, r.file),
    [lost, setLost] = useState(false),
    src = own.url ?? (lost ? undefined : r.picture);
  if (r.file && !own.lost && !own.url) return <span class="ghost pic" aria-hidden />;
  if (src)
    return (
      <img
        class="pic"
        src={src}
        alt={big ? r.title : ""}
        loading={big ? "eager" : "lazy"}
        decoding="async"
        referrerpolicy="no-referrer"
        onError={() => setLost(true)}
      />
    );
  return <Plate r={r} />;
}
