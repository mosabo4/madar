import type { Brain } from "./brain";
import { bell, seeded } from "./chance";
import { stands, type Sky, type Star } from "./graph";

/** Where every star belongs in one way of looking. */
export interface Plan {
  /** distance, angle, height for each star */ orbit: Float32Array;
  /** on a body, the brain or the globe: place and the way it faces */ seat: Float32Array;
  /** 1 for a star that sits on the body, 0 for one that runs on its orbit */ sits: Uint8Array;
  size: Float32Array;
  light: Float32Array;
  /** how far out each orbit runs */ rings: number[];
  /** the region of the brain a star belongs to, or -1 */ region: Int16Array;
  /** where the regions lie, so that the points of the brain can be told apart: x y z, reach */ areas: Float32Array;
}
/** The outermost ring always ends here, however many there are. */
export const REACH = 3.2;
export const speed = (r: number) => 0.045 / Math.pow(Math.max(r, 0.5), 1.5);
const OTHER = "*";

const starSize = (s: Star) =>
  s.kind === "sun" ? 0.27 : s.kind === "doc" ? 0.098 + 0.05 * s.size + Math.min(0.07, s.ties * 0.002) : 0.04 + 0.03 * s.size;
const squareSize = (s: Star) => (s.kind === "sun" ? 0.17 : s.kind === "doc" ? 0.062 + 0.03 * s.size : 0.034);
const empty = (n: number): Plan => ({
  orbit: new Float32Array(n * 3),
  seat: new Float32Array(n * 6),
  sits: new Uint8Array(n),
  size: new Float32Array(n),
  light: new Float32Array(n),
  rings: [],
  region: new Int16Array(n).fill(-1),
  areas: new Float32Array(0),
});
const by = <T>(xs: T[], key: (x: T) => string) => {
  const m = new Map<string, T[]>();
  for (const x of xs) {
    const k = key(x),
      l = m.get(k);
    if (l) l.push(x);
    else m.set(k, [x]);
  }
  return m;
};

/** Puts files along a ring: what lies in one folder stays together, with a little emptiness before the next. */
function along(p: Plan, sky: Sky, list: number[], r: number, band: number, sector: (s: Star) => string, turn: number) {
  let a = turn;
  const all = list.length || 1;
  for (const part of by(list, (i) => sector(sky.stars[i]!)).values()) {
    const span = (part.length / all) * 6.28318,
      gap = part.length < all ? 0.09 : 0;
    part.forEach((i, k) => {
      const s = sky.stars[i]!,
        c = seeded(s.key),
        doc = s.kind === "doc",
        u = (k + 0.5 + (c() - 0.5) * 1.5) / part.length;
      p.orbit.set(
        [
          r + bell(c) * band * (doc ? 0.34 : 0.62) + Math.sin(u * 3.1 + a) * band * 0.3,
          a + span * (gap + (1 - 2 * gap) * u),
          bell(c) * (doc ? 0.018 : 0.03),
        ],
        i * 3,
      );
      p.size[i] = starSize(s);
      p.light[i] = doc ? 1 : 0.62;
    });
    a += span;
  }
}

export function galaxy(sky: Sky, focus: string | null): Plan {
  const p = empty(sky.stars.length),
    one = focus ? sky.systems.find((s) => s.id === focus) : undefined,
    files = (s: { first: number; count: number }) => Array.from({ length: s.count - 1 }, (_, i) => s.first + 1 + i);
  // what belongs to another picture waits unseen in the dust around the globe, and comes out of it
  sky.stars.forEach((s, i) => {
    if (stands(s, "galaxy")) return;
    const c = seeded(s.key);
    p.orbit.set([1.3 + bell(c) * 0.09, c() * 6.28318, bell(c) * 0.02], i * 3);
    p.size[i] = 0.03;
  });
  if (!one) {
    const order = [...sky.systems].sort((a, b) => b.last.localeCompare(a.last)),
      wide = order.map((s) => 0.1 + Math.min(0.24, s.count * 0.0004)),
      all = wide.reduce((a, b) => a + b * 2, 0),
      from = order.length < 3 ? 1.95 : 1.62;
    const air = order.length > 1 ? Math.max(0.05, (REACH - from - all) / (order.length - 1)) : 0,
      fit = Math.min(1, (REACH - from) / (all + air * (order.length - 1)));
    let r = from;
    order.forEach((s, k) => {
      const w = wide[k]! * fit,
        mid = order.length === 1 ? 2.4 : r + w;
      r = mid + w + air * fit;
      along(p, sky, files(s), mid, w, (x) => x.folder, seeded(s.id)() * 6.28);
      p.orbit.set([0.86 + 0.085 * (k % 4), 0.7 + k * 2.39996, 0], s.sun * 3);
      p.size[s.sun] = starSize(sky.stars[s.sun]!);
      p.light[s.sun] = 1;
      p.rings.push(mid);
    });
    return p;
  }
  for (const s of sky.systems)
    if (s !== one) {
      along(p, sky, files(s), 5.6, 0.7, (x) => x.folder, 0);
      for (const i of files(s)) p.light[i] = 0;
      p.orbit.set([5.6, 0, 0], s.sun * 3);
      p.size[s.sun] = 0.1;
    }
  p.size[one.sun] = 0.16;
  p.light[one.sun] = 0.9;
  const groups = [...by(files(one), (i) => sky.stars[i]!.folder)],
    root = groups.find(([f]) => f === "")?.[1] ?? [],
    weight = (l: number[]) => l.reduce((a, i) => a + (sky.stars[i]!.kind === "doc" ? 3 : 1), 0);
  const folders = groups.filter(([f]) => f !== "").sort((a, b) => weight(b[1]) - weight(a[1])),
    own = folders.slice(0, folders.length > 6 ? 5 : 6),
    rest = folders.slice(own.length);
  const rings: { folder: string; list: number[] }[] = own
    .map(([folder, list]) => ({ folder, list }))
    .sort((a, b) => a.list.length - b.list.length);
  if (rest.length) rings.unshift({ folder: OTHER, list: rest.flatMap(([, l]) => l) });
  if (root.length) {
    along(p, sky, root, 0.98, 0.09, () => "", 0.4);
    p.rings.push(0.98);
  }
  const from = rings.length > 3 ? 1.5 : 1.75,
    wide = rings.map((g) => 0.06 + Math.min(0.2, g.list.length * 0.0009)),
    all = wide.reduce((a, b) => a + 2 * b, 0),
    air = rings.length > 1 ? (REACH - from - all) / (rings.length - 1) : 0;
  let r = from;
  /* one project alone has fewer stars, so each may be larger */ rings.forEach((g, k) => {
    const w = wide[k]!,
      mid = rings.length === 1 ? 2.3 : r + w;
    r = mid + w + air;
    along(
      p,
      sky,
      g.list,
      mid,
      w,
      (x) => (g.folder === OTHER ? x.folder : (x.path.split("/").slice(1, -1)[0] ?? "")),
      seeded(g.folder)() * 6.28,
    );
    p.rings.push(mid);
  });
  const wider = 1.3 + 0.7 * Math.max(0, Math.min(1, (70 - one.count) / 60));
  for (const i of files(one)) p.size[i] = p.size[i]! * wider;
  return p;
}

const SEEDS = [
  [-0.42, 0.42, 0.52],
  [0.46, 0.5, -0.08],
  [-0.42, 0.42, -0.5],
  [0.42, 0.12, 0.72],
  [0.4, 0.2, -0.78],
  [-0.62, -0.28, 0.2],
  [0.62, -0.28, 0.14],
  [0.1, 0.7, 0.2],
  [-0.5, 0.1, 0.05],
  [-0.1, 0.1, -0.92],
] as const;
type Seed = readonly [number, number, number];
/** As many places on the brain as there are regions: the chosen ones first, then always the one that lies farthest from all others. */
function seedsFor(n: number, seats: Float32Array): Seed[] {
  const out: Seed[] = SEEDS.slice(0, n),
    many = seats.length / 6;
  while (out.length < n && many) {
    let best = 0,
      most = -1;
    for (let i = 0; i < many; i++) {
      let near = 9;
      for (const [x, y, z] of out) near = Math.min(near, Math.hypot(seats[i * 6]! - x, seats[i * 6 + 1]! - y, seats[i * 6 + 2]! - z));
      if (near > most) {
        most = near;
        best = i;
      }
    }
    out.push([seats[best * 6]!, seats[best * 6 + 1]!, seats[best * 6 + 2]!]);
  }
  return out;
}
/** The region a place belongs to: the nearest one, where a large region reaches farther than a small one. */
export function regionAt(areas: Float32Array, x: number, y: number, z: number): number {
  let best = -1,
    least = 1e9;
  for (let g = 0; g * 4 < areas.length; g++) {
    const d = Math.hypot(x - areas[g * 4]!, y - areas[g * 4 + 1]!, z - areas[g * 4 + 2]!) / areas[g * 4 + 3]!;
    if (d < least) {
      least = d;
      best = g;
    }
  }
  return best;
}
/** Divides the brain, so that each region has about as much of it as it has to hold. */
function divide(weight: number[], seats: Float32Array): Float32Array {
  const many = seats.length / 6,
    sum = weight.reduce((a, b) => a + b, 0) || 1,
    seeds = seedsFor(weight.length, seats),
    areas = new Float32Array(weight.length * 4);
  seeds.forEach((c, g) => areas.set([...c, Math.pow(weight[g]! / sum, 0.33)], g * 4));
  for (let round = 0; round < 16; round++) {
    const got = weight.map(() => 0);
    for (let i = 0; i < many; i++) got[regionAt(areas, seats[i * 6]!, seats[i * 6 + 1]!, seats[i * 6 + 2]!)]!++;
    got.forEach((n, g) => {
      const should = (weight[g]! / sum) * many;
      areas[g * 4 + 3] = areas[g * 4 + 3]! * Math.pow((should + 4) / (n + 4), 0.3);
    });
  }
  return areas;
}
/** In the brain every area of knowledge has a region of its own. Without a central memory it is one project, and every folder has. */
export function brainPlan(sky: Sky, focus: string | null, brain: Brain): Plan {
  const p = empty(sky.stars.length),
    seats = brain.seats,
    many = seats.length / 6,
    known = sky.regions.length > 0,
    one = known || !focus ? undefined : sky.systems.find((s) => s.id === focus);
  p.sits.fill(1);
  const groups: { folder: string; project: string; list: number[] }[] = [],
    /* what has no place in this picture flies past the eye and goes out */ away = (i: number) => {
      const k = Math.floor(seeded(sky.stars[i]!.key)() * many) * 6;
      for (let c = 0; c < 6; c++) p.seat[i * 6 + c] = seats[k + c]! * (c < 3 ? 1.7 : 1);
    };
  if (known) {
    sky.stars.forEach((s, i) => {
      if (!stands(s, "brain")) away(i);
    });
    for (const g of sky.regions) groups.push({ folder: "", project: g.id, list: [g.sun, ...g.list] });
  } else
    for (const s of sky.systems) {
      const list = Array.from({ length: s.count - 1 }, (_, i) => s.first + 1 + i);
      if (!one) groups.push({ folder: "", project: s.id, list: [s.sun, ...list] });
      else if (s === one) {
        const f = [...by(list, (i) => sky.stars[i]!.folder)].sort((a, b) => b[1].length - a[1].length),
          own = f.slice(0, 7);
        groups.push(...own.map(([folder, l], k) => ({ folder, project: s.id, list: k ? l : [s.sun, ...l] })));
        const rest = f.slice(7).flatMap(([, l]) => l);
        if (rest.length) groups.push({ folder: OTHER, project: s.id, list: rest });
      } else for (const i of [s.sun, ...list]) away(i);
    }
  if (!groups.length || !many) return p;
  p.areas = divide(
    groups.map((g) => Math.pow(g.list.length + 8, 0.6)),
    seats,
  );
  const own: number[][] = groups.map(() => []);
  for (let i = 0; i < many; i++) own[regionAt(p.areas, seats[i * 6]!, seats[i * 6 + 1]!, seats[i * 6 + 2]!)]!.push(i);
  // few things are drawn larger, so that a young memory does not look empty
  const all = groups.reduce((a, g) => a + g.list.length, 0),
    wider = 1 + 0.55 * Math.max(0, Math.min(1, (420 - all) / 400));
  groups.forEach((g, k) => {
    // files are spread over the whole region, the most telling ones first
    const mine = own[k]!,
      list = [...g.list].sort((a, b) => Number(sky.stars[b]!.kind !== "file") - Number(sky.stars[a]!.kind !== "file"));
    // the sun of a region stands in its middle, so that its threads reach every side
    if (list.length && sky.stars[list[0]!]!.kind === "sun" && mine.length) {
      const c = p.areas.subarray(k * 4, k * 4 + 3);
      let best = 0,
        least = 9;
      mine.forEach((at, n) => {
        const d = Math.hypot(seats[at * 6]! - c[0]!, seats[at * 6 + 1]! - c[1]!, seats[at * 6 + 2]! - c[2]!);
        if (d < least) {
          least = d;
          best = n;
        }
      });
      mine.unshift(...mine.splice(best, 1));
    }
    list.forEach((i, n) => {
      const s = sky.stars[i]!,
        at = mine[n % Math.max(1, mine.length)] ?? 0,
        c = seeded(s.key),
        again = n >= mine.length ? 0.03 : 0;
      for (let q = 0; q < 6; q++) p.seat[i * 6 + q] = seats[at * 6 + q]! + (q < 3 ? (c() - 0.5) * again : 0);
      p.size[i] = squareSize(s) * (s.kind === "sun" ? 1 : wider);
      p.light[i] = (s.kind === "file" ? 0.55 : 1) * (known && focus && g.project !== focus ? 0.34 : 1);
      p.region[i] = k;
    });
  });
  return p;
}

/** The network stands on the globe that holds the memory in the middle of the galaxy, seen from close by: workers all around it, projects above and below. */
export function globePlan(sky: Sky, focus: string | null): Plan {
  const p = galaxy(sky, null),
    put = (i: number, long: number, lat: number, size: number, light: number) => {
      const c = Math.cos(lat),
        x = Math.sin(long) * c,
        y = Math.sin(lat),
        z = Math.cos(long) * c;
      p.seat.set([x, y, z, x, y, z], i * 6);
      p.sits[i] = 1;
      p.size[i] = size;
      p.light[i] = light;
    };
  p.light.fill(0);
  p.rings = [];
  const n = sky.workers.length,
    step = 6.28318 / Math.max(1, n);
  sky.workers.forEach((w, k) => {
    const s = sky.stars[w.sun]!,
      long = k * step,
      lat = [0.2, -0.3, 0.34, -0.12, 0.05, -0.4][k % 6]!,
      dim = focus && w.id !== focus ? 0.45 : 1;
    put(w.sun, long, lat, s.faint ? 0.13 : 0.24, (s.faint ? 0.5 : 1) * dim);
    // what a worker did lies around it, the latest closest
    w.list.forEach((i, j) => {
      const a = j * 2.39996 + k,
        r = 0.115 + 0.036 * Math.sqrt(j),
        t = sky.stars[i]!;
      put(
        i,
        long + (Math.cos(a) * r) / Math.max(0.4, Math.cos(lat)),
        lat + Math.sin(a) * r,
        t.kind === "doc" ? 0.066 : 0.05,
        (t.kind === "doc" ? 0.95 : 0.7) * dim,
      );
    });
  });
  const m = sky.systems.length;
  sky.systems.forEach((s, k) => {
    const up = k % 2 ? -1 : 1;
    put(
      s.sun,
      (k + 0.5) * (6.28318 / Math.max(1, m)) + 0.35,
      up * (0.72 + 0.14 * (k % 3)),
      0.15,
      sky.work.some((w) => w.b === s.sun && (!focus || sky.stars[w.a]!.project === focus)) ? 0.95 : 0.4,
    );
  });
  return p;
}
