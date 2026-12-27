/** A zip file that every system opens, made without a library. Files are stored as they are: a memory is small, and nothing can go wrong on the way. */
export interface Packed {
  path: string;
  bytes: Uint8Array;
}
let table: Uint32Array | undefined;
export function crc32(b: Uint8Array): number {
  if (!table) {
    table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[i] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]!) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const LOCAL = 0x04034b50,
  CENTRAL = 0x02014b50,
  END = 0x06054b50,
  /** names are written in UTF-8 */ UTF8 = 0x0800;

export function zip(files: readonly Packed[], when = new Date()): Uint8Array<ArrayBuffer>[] {
  const out: Uint8Array<ArrayBuffer>[] = [],
    list: Uint8Array<ArrayBuffer>[] = [],
    time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1),
    date = ((Math.max(1980, when.getFullYear()) - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  let at = 0;
  for (const f of files) {
    const name = new TextEncoder().encode(f.path),
      crc = crc32(f.bytes),
      size = f.bytes.length,
      head = new DataView(new ArrayBuffer(30 + name.length)),
      entry = new DataView(new ArrayBuffer(46 + name.length));
    head.setUint32(0, LOCAL, true);
    head.setUint16(4, 20, true);
    entry.setUint32(0, CENTRAL, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    for (const [v, o] of [
      [head, 6],
      [entry, 8],
    ] as const) {
      v.setUint16(o, UTF8, true);
      v.setUint16(o + 2, 0, true);
      v.setUint16(o + 4, time, true);
      v.setUint16(o + 6, date, true);
      v.setUint32(o + 8, crc, true);
      v.setUint32(o + 12, size, true);
      v.setUint32(o + 16, size, true);
      v.setUint16(o + 20, name.length, true);
    }
    entry.setUint32(42, at, true);
    const h = new Uint8Array(head.buffer),
      e = new Uint8Array(entry.buffer);
    h.set(name, 30);
    e.set(name, 46);
    out.push(h, new Uint8Array(f.bytes));
    list.push(e);
    at += h.length + size;
  }
  const size = list.reduce((n, e) => n + e.length, 0),
    end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, END, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);
  return [...out, ...list, new Uint8Array(end.buffer)];
}

async function inflate(b: Uint8Array): Promise<Uint8Array> {
  const s = new Blob([new Uint8Array(b)]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
/** Opens a zip, also one that was packed again by another program. A damaged one is said to be damaged, never half read. */
export async function unzip(b: Uint8Array): Promise<Packed[]> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength),
    bad = () => new Error("هذا الملف ليس zip سليمًا");
  let end = b.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== END) end--;
  if (end < 0) throw bad();
  const n = v.getUint16(end + 10, true),
    out: Packed[] = [];
  let at = v.getUint32(end + 16, true);
  for (let i = 0; i < n; i++) {
    if (at + 46 > b.length || v.getUint32(at, true) !== CENTRAL) throw bad();
    const how = v.getUint16(at + 10, true),
      crc = v.getUint32(at + 16, true),
      size = v.getUint32(at + 20, true),
      name = v.getUint16(at + 28, true),
      path = new TextDecoder().decode(b.subarray(at + 46, at + 46 + name)),
      head = v.getUint32(at + 42, true);
    at += 46 + name + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    if (path.endsWith("/")) continue;
    if (head + 30 > b.length || v.getUint32(head, true) !== LOCAL || (how !== 0 && how !== 8)) throw bad();
    const from = head + 30 + v.getUint16(head + 26, true) + v.getUint16(head + 28, true),
      raw = b.subarray(from, from + size),
      bytes = how ? await inflate(raw) : new Uint8Array(raw);
    if (crc32(bytes) !== crc) throw bad();
    out.push({ path, bytes });
  }
  return out;
}
/** Paths as they stand in a repository: without the one folder that a program put around everything, and nothing that leads out of it. */
export function tidyPaths(files: readonly Packed[]): Packed[] {
  const good = files.flatMap((f) => {
      const path = f.path.replace(/\\/g, "/").replace(/^\.?\/+/, "");
      return !path || path.split("/").some((x) => x === ".." || x === ".git" || x === "__MACOSX") || path.endsWith(".DS_Store")
        ? []
        : [{ path, bytes: f.bytes }];
    }),
    top = good[0]?.path.split("/")[0] ?? "";
  return good.some((f) => f.path === "system/memory.json") || !good.every((f) => f.path.startsWith(`${top}/`))
    ? good
    : good.map((f) => ({ ...f, path: f.path.slice(top.length + 1) }));
}
