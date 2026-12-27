import { seeded } from "./chance";

/**
 * A brain made of points, worked out from a few rounded bodies: four lobes for each half, the small brain under them and the stem.
 * The folds come from waves that all have the same length and run in every direction; where they cancel out there is a furrow.
 */
export interface Brain {
  /** x y z, light, for each point */ points: Float32Array;
  /** the way the surface faces, and which part it is: 0 folds, 1 small brain, 2 stem */ faces: Float32Array;
  count: number;
  /** places on the folds where a file can sit: x y z, then the way it faces */ seats: Float32Array;
}

type Body = readonly [x: number, y: number, z: number, rx: number, ry: number, rz: number];
const LOBES: Body[] = [
  [0, 0.12, -0.02, 0.69, 0.61, 0.9],
  [0.2, 0.06, 0.5, 0.42, 0.45, 0.48],
  [0.22, 0.04, -0.6, 0.4, 0.44, 0.42],
];
const TEMPLE: Body = [0.5, -0.25, 0.14, 0.25, 0.25, 0.55];
const SMALL: Body = [0.23, -0.47, -0.6, 0.35, 0.235, 0.33];

const far = (x: number, y: number, z: number, b: Body) => {
  const a = (x - b[0]) / b[3],
    c = (y - b[1]) / b[4],
    d = (z - b[2]) / b[5],
    k = Math.sqrt(a * a + c * c + d * d);
  const q = Math.sqrt((a / b[3]) ** 2 + (c / b[4]) ** 2 + (d / b[5]) ** 2);
  return q > 1e-6 ? (k * (k - 1)) / q : -0.2;
};
const join = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const carve = (a: number, b: number, k: number) => -join(-a, -b, k);

function folds(x0: number, y: number, z: number) {
  const x = Math.abs(x0);
  let d = far(x, y, z, LOBES[0]!);
  d = join(d, far(x, y, z, LOBES[1]!), 0.2);
  d = join(d, far(x, y, z, LOBES[2]!), 0.2);
  // flat underneath, and the temples hang below that
  d = carve(d, -0.27 - y + 0.07 * z, 0.16);
  d = join(d, far(x, y, z, TEMPLE), 0.04);
  const open = Math.max(0, (y - 0.3) / 0.42);
  return carve(d, 0.012 + 0.05 * open * open - x, 0.075);
}
const small = (x0: number, y: number, z: number) => {
  const x = Math.abs(x0);
  return join(far(x, y, z, SMALL), far(0, y, z, [0, -0.47, -0.62, 0.2, 0.2, 0.28]) + x * 0.5, 0.1);
};
function stem(x: number, y: number, z: number) {
  const t = Math.min(1, Math.max(0, (-0.28 - y) / 0.74)),
    cz = -0.24 - 0.13 * t,
    r = 0.145 - 0.05 * t + 0.03 * Math.exp(-(((t - 0.28) / 0.16) ** 2));
  return Math.max(Math.hypot(x, (z - cz) * 1.05) - r, y + 0.26, -1.03 - y);
}
const PARTS = [folds, small, stem] as const;

/** Waves of one length in every direction. */
function waves(n: number, length: number, r: () => number) {
  const w: number[] = [];
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1,
      a = r() * 6.28318,
      s = Math.sqrt(1 - u * u),
      k = (6.28318 / length) * (0.9 + r() * 0.2);
    w.push(s * Math.cos(a) * k, u * k, s * Math.sin(a) * k, r() * 6.28318);
  }
  const even = Math.sqrt(2 / n);
  return (x: number, y: number, z: number) => {
    let s = 0;
    for (let i = 0; i < w.length; i += 4) s += Math.cos(x * w[i]! + y * w[i + 1]! + z * w[i + 2]! + w[i + 3]!);
    return s * even;
  };
}

/** Works in small steps, so the page stays awake: each `yield` is a moment to breathe. */
export function* growBrain(want: number, seats: number): Generator<number, Brain> {
  const r = seeded(0x7fd),
    fold = waves(18, 0.262, r),
    slow = waves(7, 0.95, r),
    bend = waves(6, 0.6, r);
  const points = new Float32Array(want * 4),
    faces = new Float32Array(want * 4),
    places: number[] = [];
  const share = [0.8, 0.145, 0.055],
    box = [
      [0.82, -0.6, 0.78, -1.12, 1.1],
      [0.62, -0.74, -0.2, -0.98, -0.22],
      [0.2, -1.04, -0.24, -0.6, -0.05],
    ] as const;
  let n = 0,
    tries = 0;
  for (let part = 0; part < 3; part++) {
    const f = PARTS[part]!,
      b = box[part]!,
      end = part === 2 ? want : Math.min(want, n + Math.round(want * share[part]!));
    while (n < end) {
      if (++tries % 6000 === 0) yield n / want;
      let x = (r() * 2 - 1) * b[0],
        y = b[1] + r() * (b[2] - b[1]),
        z = b[3] + r() * (b[4] - b[3]);
      const d0 = f(x, y, z);
      if (Math.abs(d0) > 0.05) continue;
      let nx = 0,
        ny = 0,
        nz = 0;
      for (let k = 0; k < 2; k++) {
        const e = 0.004,
          a = f(x + e, y - e, z - e),
          c = f(x - e, y - e, z + e),
          g = f(x - e, y + e, z - e),
          h = f(x + e, y + e, z + e);
        nx = a - c - g + h;
        ny = -a - c + g + h;
        nz = -a + c - g + h;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l;
        ny /= l;
        nz /= l;
        const d = k ? f(x, y, z) : d0;
        x -= nx * d;
        y -= ny * d;
        z -= nz * d;
      }
      // what lies inside another part is not seen
      if (part === 0 ? small(x, y, z) < -0.01 : folds(x, y, z) < -0.012) continue;
      let light = 1;
      if (part === 0) {
        const w = 0.05 * bend(x, y, z),
          v = fold(Math.abs(x) * 1.02 + w + (x < 0 ? 3.1 : 0), y - w, z + w * 0.7),
          s = Math.abs(v),
          calm = slow(x, y, z);
        const line = Math.exp(-(((s - 0.34) / 0.105) ** 2)),
          keep = s < 0.18 ? 0.006 : 0.075 + 0.925 * line;
        if (r() > keep * (0.72 + 0.28 * Math.min(1, Math.max(0, calm + 0.9)))) continue;
        const deep = 0.036 * (1 - Math.min(1, s / 0.6));
        x -= nx * deep;
        y -= ny * deep;
        z -= nz * deep;
        light = 0.3 + 0.7 * line * (0.6 + 0.4 * r());
        if (s > 0.42 && places.length < seats * 6 && y > -0.42) places.push(x + nx * 0.014, y + ny * 0.014, z + nz * 0.014, nx, ny, nz);
      } else if (part === 1) {
        const row = 0.5 + 0.5 * Math.cos((y + 0.1 * Math.abs(x) - 0.05 * z) * 175 + bend(x, y, z) * 0.9);
        if (r() > 0.1 + 0.9 * row * row) continue;
        light = 0.3 + 0.4 * row * r();
      } else {
        const row = 0.5 + 0.5 * Math.cos(Math.atan2(z + 0.3, x) * 15);
        if (r() > 0.25 + 0.75 * row) continue;
        light = (0.24 + 0.3 * r()) * Math.min(1, (y + 1.06) * 4);
      }
      points.set([x, y, z, light], n * 4);
      faces.set([nx, ny, nz, part], n * 4);
      n++;
    }
  }
  // shuffled, so that showing the first few thousand still shows the whole
  for (let i = want - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    for (let k = 0; k < 4; k++) {
      const a = points[i * 4 + k]!,
        c = faces[i * 4 + k]!;
      points[i * 4 + k] = points[j * 4 + k]!;
      points[j * 4 + k] = a;
      faces[i * 4 + k] = faces[j * 4 + k]!;
      faces[j * 4 + k] = c;
    }
  }
  return { points, faces, count: want, seats: spread(places, seats) };
}

/** Keeps places that stand well apart from each other. */
function spread(all: number[], want: number): Float32Array {
  const have = all.length / 6,
    cell = 0.1;
  let gap = Math.sqrt(5.4 / want) * 0.86,
    got: number[] = [];
  for (let round = 0; round < 6; round++, gap *= 0.86) {
    const grid = new Map<string, number[]>();
    got = [];
    for (let i = 0; i < have && got.length < want; i++) {
      const x = all[i * 6]!,
        y = all[i * 6 + 1]!,
        z = all[i * 6 + 2]!,
        cx = Math.floor(x / cell),
        cy = Math.floor(y / cell),
        cz = Math.floor(z / cell),
        reach = Math.ceil(gap / cell);
      let free = true;
      for (let a = -reach; a <= reach && free; a++)
        for (let b = -reach; b <= reach && free; b++)
          for (let c = -reach; c <= reach && free; c++)
            for (const j of grid.get(`${cx + a},${cy + b},${cz + c}`) ?? [])
              if ((all[j * 6]! - x) ** 2 + (all[j * 6 + 1]! - y) ** 2 + (all[j * 6 + 2]! - z) ** 2 < gap * gap) {
                free = false;
                break;
              }
      if (!free) continue;
      got.push(i);
      const k = `${cx},${cy},${cz}`;
      const l = grid.get(k);
      if (l) l.push(i);
      else grid.set(k, [i]);
    }
    if (got.length >= want) break;
  }
  const out = new Float32Array(got.length * 6);
  got.forEach((i, k) => {
    for (let c = 0; c < 6; c++) out[k * 6 + c] = all[i * 6 + c]!;
  });
  return out;
}
