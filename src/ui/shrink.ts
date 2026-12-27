/** A screenshot from a phone is several megabytes. For looking at, 1600 pixels are enough. Safari cannot write WebP and answers with PNG: there it becomes a JPEG. */
export interface Small {
  name: string;
  ext: "webp" | "jpg";
  bytes: Uint8Array;
  w: number;
  h: number;
}
export async function shrink(f: Blob & { name?: string }, most = 1600): Promise<Small> {
  const name =
      (f.name ?? "صورة")
        .replace(/\.[a-z0-9]+$/i, "")
        .replace(/[\[\]()]/g, " ")
        .trim() || "صورة",
    url = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, most / Math.max(img.naturalWidth, img.naturalHeight)),
      w = Math.max(1, Math.round(img.naturalWidth * k)),
      h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
    g.drawImage(img, 0, 0, w, h);
    const as = (type: string) => new Promise<Blob | null>((r) => c.toBlob(r, type, 0.86));
    let out = await as("image/webp"),
      ext: Small["ext"] = "webp";
    if (out?.type !== "image/webp") {
      out = await as("image/jpeg");
      ext = "jpg";
    }
    if (!out) throw new Error("no picture");
    return { name, ext, bytes: new Uint8Array(await out.arrayBuffer()), w, h };
  } finally {
    URL.revokeObjectURL(url);
  }
}
