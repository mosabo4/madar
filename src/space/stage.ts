import { growBrain, type Brain } from "./brain";
import { bell, seeded } from "./chance";
import { Mesh, Program, dropTarget, lens, orbit, target, times, type GL, type M4, type Target, type V3 } from "./gl";
import { EMPTY, stands, type Sky, type View } from "./graph";
import { REACH, brainPlan, galaxy, globePlan, regionAt, speed, type Plan } from "./layout";
import * as S from "./shaders";
import { EMBER, GOLD, HOT, PALE, RAY, WHITE, rgb, tintOf, type Rgb } from "./tints";

export type { View };
/** The part of the canvas that no panel covers, in page pixels. */
export interface Room {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Seen {
  i: number;
  x: number;
  y: number;
  front: number;
  near: number;
}

/** the sky is wider than the room it is given, and goes on behind the panels */
const WIDE = 1.32,
  FOV = 0.52,
  BRAIN = 1.62,
  /** the globe in the middle of the galaxy, and the same one seen from close by */ BALL = 0.42,
  GLOBE = 1.5,
  MORPH = 1900,
  LEAST = 0.55,
  MOST = 5;
const LEVEL = {
  full: { dpr: 1.5, dust: 12_500, globe: 22_000, brain: 34_000, glow: true },
  low: { dpr: 1, dust: 6000, globe: 11_000, brain: 18_000, glow: false },
} as const;
const LAMP = rgb("#FFE3A6"),
  AIR = 0.52,
  /** what turns the violet of the clouds into grey, so that another colour is not muddied by it */ VIOLET: Rgb = [1.32, 1.5, 0.92];
const POINTS = 44_000,
  ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
interface Comet {
  a: number;
  b: number;
  t: number;
  pace: number;
  bend: V3;
}

/** Draws the memory. It knows stars and threads, but nothing about pages: those tell it what to show and hear back what is pointed at. */
export class Stage {
  sky: Sky = EMPTY;
  plan: Plan;
  view: View = "galaxy";
  focus: string | null = null;
  hot = -1;
  marks: ReadonlySet<number> | null = null;
  /** the scene stands beside a text on the right: its light goes out towards the words */ beside = false;
  /** what is left of the light when the page slides over the scene */ under = 1;
  private lit = 0;
  private wanted = 0;
  spin = true;
  /** the page is reading: long pauses are not the fault of the picture */ busy = false;
  /** for people who asked for less motion, and for machines that cannot keep up: things are where they belong at once */ calm = false;
  /** called after each picture, so names can follow their stars */ after: () => void = () => undefined;

  /** the picture gets simpler by itself when the machine is slow */ private level: keyof typeof LEVEL = "full";
  private gl!: GL;
  private prog!: Record<"dust" | "star" | "thread" | "ring" | "cloud" | "show" | "down" | "up" | "film", Program>;
  private dust!: Mesh;
  private starMesh!: Mesh;
  private threadMesh!: Mesh;
  private bare!: WebGLVertexArrayObject;
  private deep = false;
  private main?: Target;
  private chain: Target[] = [];
  private cloud!: Target;
  private orbitData!: Float32Array;
  private brain?: Brain;
  private brainJob?: Generator<number, Brain>;
  private wantsBrain = false;
  private pos = new Float32Array(0);
  private from = new Float32Array(0);
  private fromSize = new Float32Array(0);
  private fromLight = new Float32Array(0);
  private light = new Float32Array(0);
  private size = new Float32Array(0);
  private lift = new Float32Array(0);
  private tint: Rgb[] = [];
  private born = 0;
  private morphs = false;
  /** how far the dust is on its way to the brain, and to the globe */ private blend = 0;
  private net = 0;
  /** the colour of the clouds: that of the project in the middle, or none */ private air: [number, number, number] = [1, 1, 1];
  /** how the points of the brain are divided now */ private areas: Float32Array = new Float32Array(0);
  private starData = new Float32Array(0);
  private threads = new Float32Array(20 * 900);
  private yaw = 0.35;
  private pitch = 0.47;
  private zoom = 1;
  private seen = { yaw: 0.35, pitch: 0.47, zoom: 0.62, y: 0, dist: 9, sx: 0, sy: 0 };
  private speedYaw = 0;
  private speedPitch = 0;
  private held = false;
  private touched = 0;
  /** the star that is read about: it looks at the reader */ private read = -1;
  private time = 0;
  private last = 0;
  private frameId = 0;
  private room: Room = { x: 0, y: 0, w: 1, h: 1 };
  private w = 1;
  private h = 1;
  private dpr = 1;
  private see: M4 = new Float32Array(16);
  private lens: M4 = new Float32Array(16);
  private both: M4 = new Float32Array(16);
  private eye: V3 = [0, 0, 1];
  private ray = 0;
  private old = -1;
  private oldRay = 0;
  private comets: Comet[] = [];
  private nextComet = 1.5;
  private idle: [number, number][] = [];
  private freshOnes: number[] = [];
  private slow = 0;
  private drawn: unknown[] = [];
  private gone = false;
  private lost = false;
  private firstPaint = 0;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.plan = galaxy(EMPTY, null);
    canvas.addEventListener("webglcontextlost", this.onLost);
    canvas.addEventListener("webglcontextrestored", this.onBack);
    this.start();
  }
  private onLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
  };
  private onBack = () => {
    this.lost = false;
    this.main = undefined;
    this.chain = [];
    this.start();
    this.resize(this.w, this.h);
  };
  private start() {
    const gl = this.canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("webgl2");
    this.gl = gl;
    this.deep = !!(gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float"));
    const P = (v: string, f: string) => new Program(gl, v, f);
    this.prog = {
      dust: P(S.DUST_V, S.DUST_F),
      star: P(S.STAR_V, S.STAR_F),
      thread: P(S.THREAD_V, S.THREAD_F),
      ring: P(S.RING_V, S.RING_F),
      cloud: P(S.FULL_V, S.CLOUD_F),
      show: P(S.SHOW_V, S.SHOW_F),
      down: P(S.FULL_V, S.DOWN_F),
      up: P(S.FULL_V, S.UP_F),
      film: P(S.FULL_V, S.FILM_F),
    };
    this.areas = new Float32Array(0);
    this.dust = new Mesh(gl, [4, 4, 4, 4]);
    this.starMesh = new Mesh(gl, [4, 4, 2]);
    this.threadMesh = new Mesh(gl, [4, 4, 4, 4, 4], 1);
    this.bare = gl.createVertexArray();
    this.fillDust();
    if (this.brain) this.fillBrain(this.brain);
    this.cloud = target(gl, 1400, 946, false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cloud.frame);
    gl.viewport(0, 0, this.cloud.w, this.cloud.h);
    gl.disable(gl.BLEND);
    this.prog.cloud.use();
    this.full();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // ---- what is shown
  setSky(sky: Sky) {
    const was = this.sky,
      at = new Map(was.stars.map((s, i) => [s.key, i])),
      n = sky.stars.length,
      old = this.pos,
      oldLight = this.light,
      oldSize = this.size,
      hot = was.stars[this.hot]?.key;
    const pos = new Float32Array(n * 3),
      light = new Float32Array(n),
      size = new Float32Array(n);
    sky.stars.forEach((s, i) => {
      const k = at.get(s.key);
      if (k === undefined) {
        const c = seeded(s.key),
          a = c() * 6.28;
        pos.set([Math.cos(a) * 0.3, (c() - 0.5) * 0.3, Math.sin(a) * 0.3], i * 3);
        size[i] = 0.05;
        return;
      }
      pos.set(old.subarray(k * 3, k * 3 + 3), i * 3);
      light[i] = oldLight[k]!;
      size[i] = oldSize[k]!;
    });
    this.sky = sky;
    this.pos = pos;
    this.light = light;
    this.size = size;
    this.lift = new Float32Array(n);
    this.starData = new Float32Array((n + 40) * 10);
    this.hot = hot === undefined ? -1 : (sky.at.get(hot) ?? -1);
    this.old = -1;
    this.read = -1;
    this.marks = null;
    this.comets = [];
    const tints = new Map(sky.systems.map((s) => [s.id, rgb(tintOf(s.color).hex)])),
      pale = rgb("#D9D3FF");
    this.tint = sky.stars.map((s) => tints.get(s.project) ?? (s.kind === "sun" ? pale : WHITE));
    this.freshOnes = sky.stars.flatMap((s, i) => (s.fresh && s.kind === "doc" ? [i] : []));
    this.replan();
  }
  setScene(view: View, focus: string | null) {
    if (view === this.view && focus === this.focus) return;
    this.view = view;
    this.focus = focus;
    if (view === "brain") this.wantsBrain = true;
    this.replan();
    this.home();
  }
  private replan() {
    const n = this.sky.stars.length;
    this.from = this.pos.slice();
    this.fromSize = this.size.slice();
    this.fromLight = this.light.slice();
    this.born = performance.now();
    this.morphs = n > 0;
    const { sky, view, focus } = this;
    this.plan =
      view === "network" ? globePlan(sky, focus) : view === "brain" && this.brain ? brainPlan(sky, focus, this.brain) : galaxy(sky, focus);
    if (view === "brain" && this.brain) this.divide(this.brain);
    const of = (i: number) => sky.stars[i]!,
      strong = sky.ties
        .filter(([a, b]) => stands(of(a), view) && stands(of(b), view) && (!focus || (of(a).project === focus && of(b).project === focus)))
        .sort((x, y) => this.worth(y) - this.worth(x));
    this.idle = strong.slice(0, focus ? 150 : 130);
  }
  private worth([a, b]: [number, number]) {
    const s = this.sky.stars;
    return s[a]!.ties + s[b]!.ties;
  }

  // ---- the hand
  /** how far the hand may tip the picture */
  private tip(pitch: number) {
    return this.view === "brain" ? clamp(pitch, -0.7, 1.45) : this.view === "network" ? clamp(pitch, -1.1, 1.1) : clamp(pitch, 0.03, 1.45);
  }
  setRoom(r: Room) {
    const first = this.room.w <= 1,
      was = this.tilt;
    this.room = r;
    if (this.view === "galaxy" && (first || Math.abs(this.pitch - was) < 0.02)) {
      this.pitch = this.tilt;
      if (first) this.seen.pitch = this.pitch;
    }
  }
  hold() {
    this.held = true;
    this.speedYaw = this.speedPitch = 0;
    this.touched = this.last;
  }
  drag(dx: number, dy: number, dt: number) {
    const k = 0.0052;
    this.yaw -= dx * k;
    this.pitch = this.tip(this.pitch + dy * k);
    const f = 1000 / Math.max(8, dt);
    this.speedYaw = -dx * k * f;
    this.speedPitch = dy * k * f;
    this.touched = this.last;
  }
  release(still: boolean) {
    this.held = false;
    if (still) this.speedYaw = this.speedPitch = 0;
    this.touched = this.last;
  }
  near(by: number) {
    this.zoom = clamp(this.zoom * by, LEAST, MOST);
    this.touched = this.last;
  }
  turn(yaw: number, pitch = 0) {
    this.yaw += yaw;
    this.pitch = this.tip(this.pitch + pitch);
    this.touched = this.last;
  }
  /** The view everybody starts from. */
  home() {
    this.zoom = 1;
    if (this.view === "galaxy") {
      this.pitch = this.tilt;
      return;
    }
    if (this.read >= 0 && this.solid) this.toward(this.read);
    else if (this.view === "brain") {
      this.yaw = nearest(this.yaw, 1.05);
      this.pitch = 0.16;
    } else {
      // the worker that was here last stands a little to the side, so that its threads are seen
      const first = this.sky.workers.length
        ? Math.atan2(this.plan.seat[this.sky.workers[0]!.sun * 6]!, this.plan.seat[this.sky.workers[0]!.sun * 6 + 2]!)
        : 0;
      this.yaw = nearest(this.yaw, first + 0.42);
      this.pitch = 0.2;
    }
  }
  /** a body is there to turn; the brain takes a moment to grow */
  private get solid() {
    return this.view === "network" || (this.view === "brain" && !!this.brain);
  }
  private toward(i: number) {
    const p = this.plan.seat.subarray(i * 6, i * 6 + 6);
    this.yaw = nearest(this.yaw, Math.atan2(p[3]!, p[5]!) + 0.25);
    this.pitch = this.tip(Math.asin(clamp(p[4]!, -1, 1)) * 0.6 + 0.1);
  }
  /** Shows a star that a list points at. What is seen already stays where it is: a picture that turns for nothing only disturbs. */
  show(i: number) {
    if (i < 0 || !this.solid || !this.plan.sits[i] || this.facing(i) > 0.5) return;
    this.toward(i);
    this.touched = this.last;
  }
  /** The sky is wide: in a narrow window it is seen more from above, so that it fills the space. */
  private get tilt() {
    const k = this.room.w / Math.max(1, this.room.h);
    return k > 1.25 ? 0.47 : k > 0.8 ? 0.62 : 0.86;
  }
  /** Turns a body until this star looks at the reader, and keeps to it. */
  face(i: number) {
    if (i === this.read) return;
    this.read = i;
    this.home();
  }
  point(i: number) {
    if (i === this.hot) return;
    if (this.hot >= 0) {
      this.old = this.hot;
      this.oldRay = this.ray;
    }
    this.hot = i;
    this.ray = 0;
  }

  // ---- where things are
  place(i: number): Seen {
    const x = this.pos[i * 3]!,
      y = this.pos[i * 3 + 1]!,
      z = this.pos[i * 3 + 2]!,
      m = this.both,
      w = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
    const front = this.view === "galaxy" ? 1 : this.facing(i);
    return {
      i,
      x: (((m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) / w) * 0.5 + 0.5) * this.w,
      y: (0.5 - ((m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) / w) * 0.5) * this.h,
      front: w > 0.1 ? front : -1,
      near: this.seen.dist / Math.max(0.1, w),
    };
  }
  spot(p: V3) {
    const m = this.both,
      w = m[3]! * p[0] + m[7]! * p[1] + m[11]! * p[2] + m[15]!;
    return {
      x: (((m[0]! * p[0] + m[4]! * p[1] + m[8]! * p[2] + m[12]!) / w) * 0.5 + 0.5) * this.w,
      y: (0.5 - ((m[1]! * p[0] + m[5]! * p[1] + m[9]! * p[2] + m[13]!) / w) * 0.5) * this.h,
      near: this.seen.dist / Math.max(0.1, w),
      ahead: w > 0.1,
    };
  }
  private facing(i: number) {
    const s = this.plan.seat;
    if (!this.solid || !this.plan.sits[i]) return 1;
    const x = this.pos[i * 3]!,
      y = this.pos[i * 3 + 1]!,
      z = this.pos[i * 3 + 2]!,
      a = this.eye[0] - x,
      b = this.eye[1] - y,
      c = this.eye[2] - z;
    return (s[i * 6 + 3]! * a + s[i * 6 + 4]! * b + s[i * 6 + 5]! * c) / (Math.hypot(a, b, c) || 1);
  }
  /** the part nothing covers */ get space(): Room {
    return this.room;
  }
  private scale(dpr: number) {
    return (this.h * dpr) / 2 / Math.tan(FOV / 2);
  }
  /** The star under the pointer. Suns and pages are easier to hit than the dust around them. */
  hit(x: number, y: number, reach = 20): number {
    let best = -1,
      least = reach;
    for (let i = 0; i < this.sky.stars.length; i++) {
      if (this.light[i]! < 0.25) continue;
      const p = this.place(i);
      if (p.front < 0.02) continue;
      const s = this.sky.stars[i]!,
        d =
          Math.hypot(p.x - x, p.y - y) -
          (s.kind === "sun" ? 9 : s.kind === "doc" ? 4 : 0) -
          (this.marks?.has(i) ? 6 : 0) -
          (i === this.hot ? 3 : 0);
      if (d < least) {
        least = d;
        best = i;
      }
    }
    return best;
  }

  // ---- size and quality
  resize(w: number, h: number) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    const l = LEVEL[this.level];
    // the small window of a phone has room for finer points
    const most = l.dpr > 1 && this.w * this.h < 700_000 ? 2 : l.dpr;
    this.dpr = Math.min(most, typeof devicePixelRatio === "number" ? devicePixelRatio : 1);
    if (l.dpr > 1 && this.dpr < 1.25) this.dpr = 1.25;
    if (this.w * this.h * this.dpr * this.dpr > 5_200_000) this.dpr = Math.sqrt(5_200_000 / (this.w * this.h));
    const W = Math.round(this.w * this.dpr),
      H = Math.round(this.h * this.dpr);
    this.canvas.width = W;
    this.canvas.height = H;
    const { gl } = this;
    if (this.main) dropTarget(gl, this.main);
    for (const t of this.chain) dropTarget(gl, t);
    this.chain = [];
    this.main = target(gl, W, H, this.deep);
    if (l.glow)
      for (let k = 0, a = W >> 1, b = H >> 1; k < 5 && a > 8 && b > 8; k++, a >>= 1, b >>= 1) this.chain.push(target(gl, a, b, this.deep));
  }

  // ---- numbers that never change
  private fillDust() {
    const r = seeded(355),
      n = POINTS,
      a = (this.orbitData = new Float32Array(n * 16)),
      gold = rgb("#FFE7AE"),
      cream = rgb("#FFF8E8"),
      lilac = rgb("#CFC4FF");
    for (let i = 0; i < n; i++) {
      const k = r();
      let d: number, y: number, c: Rgb, size: number;
      const s = r();
      if (k < 0.42) {
        d = 1.3 + bell(r) * 0.095;
        y = bell(r) * 0.022;
        c = r() < 0.7 ? gold : cream;
        size = 0.014 + 0.026 * s * s;
      } else if (k < 0.72) {
        d = REACH + 0.42 + bell(r) * 0.17;
        y = bell(r) * 0.03;
        c = r() < 0.55 ? gold : lilac;
        size = 0.015 + 0.027 * s * s;
      } else if (k < 0.86) {
        d = 1.2 + r() * 2.6;
        y = bell(r) * 0.05;
        c = lilac;
        size = 0.008 + 0.01 * s;
      } else {
        const u = r() * 2 - 1,
          R = 20 + r() * 12;
        d = Math.sqrt(1 - u * u) * R;
        y = u * R;
        c = r() < 0.5 ? lilac : cream;
        size = 0.05 + 0.13 * s * s * s;
      }
      const li = 0.4 + 0.6 * r();
      a.set([Math.max(0.5, d), r() * 6.28318, y, r(), c[0] * li, c[1] * li, c[2] * li, size, 0, 0, 0, 0, 0, 1, 0, 0], i * 16);
    }
    this.dust.fill(a, a.length, true);
  }
  private fillBrain(b: Brain) {
    const a = this.orbitData;
    for (let i = 0; i < b.count; i++) {
      a.set(b.points.subarray(i * 4, i * 4 + 4), i * 16 + 8);
      a.set(b.faces.subarray(i * 4, i * 4 + 4), i * 16 + 12);
    }
    this.dust.fill(a, a.length, true);
  }
  /** Tells every point of the brain which region it belongs to, so that a region can light up. */
  private divide(b: Brain) {
    const { areas } = this.plan,
      a = this.orbitData;
    if (!this.sky.regions.length || (areas.length === this.areas.length && areas.every((v, i) => v === this.areas[i]))) return;
    this.areas = areas;
    for (let i = 0; i < b.count; i++) {
      const part = b.faces[i * 4 + 3]!;
      a[i * 16 + 15] = part ? part : 4 * (regionAt(areas, b.points[i * 4]!, b.points[i * 4 + 1]!, b.points[i * 4 + 2]!) + 1);
    }
    this.dust.fill(a, a.length, true);
  }
  /** the region a star stands for: only the sun of an area does */
  private regionOf(i: number) {
    return this.view === "brain" && this.sky.regions.length && i >= 0 && this.sky.stars[i]?.kind === "sun"
      ? (this.plan.region[i] ?? -1)
      : -1;
  }
  /** Grows the brain a little with every picture. `ms`: how long a picture takes here; where that is long, more is done in between. */
  private think(ms: number) {
    if (this.brain || (!this.wantsBrain && performance.now() - this.firstPaint < 1500)) return;
    this.brainJob ??= growBrain(POINTS, 1700);
    const end = performance.now() + (this.wantsBrain ? clamp(ms * 0.4, 9, 90) : 4);
    for (;;) {
      const s = this.brainJob.next();
      if (s.done) {
        this.brain = s.value;
        this.brainJob = undefined;
        this.fillBrain(this.brain);
        if (this.view === "brain") {
          this.replan();
          this.home();
        }
        return;
      }
      if (performance.now() > end) return;
    }
  }

  // ---- one picture
  run() {
    if (this.frameId || this.gone) return;
    this.last = performance.now();
    const loop = (t: number) => {
      this.frameId = requestAnimationFrame(loop);
      this.frame(t);
    };
    this.frameId = requestAnimationFrame(loop);
  }
  stop() {
    cancelAnimationFrame(this.frameId);
    this.frameId = 0;
  }
  /** How bright the scene is: 1 where it is the picture, less beside a text. At 0 no page shows it, and it stops working once it is dark. */
  shine(to: number) {
    this.wanted = to;
    if (!this.firstPaint) this.lit = to;
    if (to) this.run();
  }
  drop() {
    this.stop();
    this.gone = true;
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onBack);
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  frame(now: number) {
    if (this.lost || !this.main) return;
    const ms = now - this.last,
      rest = (this.hot < 0 || this.ray === 1) && !this.held && !this.morphs && now - this.touched > 4000 && this.firstPaint > 0;
    // nobody touches it: thirty pictures a second are enough, and the battery lasts longer
    if (rest && ms < 28) return;
    const dt = clamp(ms / 1000, 0, 0.1),
      real = clamp(ms / 1000, 0, 0.7);
    this.last = now;
    if (!this.firstPaint) this.firstPaint = now;
    if (this.spin) this.time += dt;
    // it comes slowly and goes at once: words must not wait for it
    const step = this.calm ? 1 : this.wanted ? Math.min(ms / 600, 0.5) : ms / 180;
    this.lit += clamp(this.wanted - this.lit, -step, step);
    this.think(ms);
    this.move(dt, real);
    this.stars(now, dt, real);
    this.camera();
    // where nothing moves by itself, the same picture is not drawn twice
    if (!this.calm || this.changed()) {
      this.paint();
      if (!this.calm) this.measure(rest ? ms / 2 : ms);
    }
    this.after();
    if (!this.lit && !this.wanted) this.stop();
  }
  private changed(): boolean {
    const s = this.seen,
      now: unknown[] = [
        this.main,
        this.plan,
        this.marks,
        this.room,
        this.beside,
        this.under,
        this.lit,
        this.blend,
        this.net,
        this.air[0] + this.air[1] * 3,
        this.hot,
        this.ray,
      ].concat(this.oldRay, s.yaw, s.pitch, s.zoom, s.y, s.dist, s.sx, s.sy),
      is = now.some((v, i) => v !== this.drawn[i]);
    this.drawn = now;
    return is;
  }
  /** A machine that cannot keep up gets a simpler picture, and where that is not enough a still one: the words come first. */
  private measure(ms: number) {
    // a page nobody sees, the first moments, and files that are being read say nothing about the machine
    if (document.hidden || this.last - this.firstPaint < 1500 || (this.busy && ms < 250)) return;
    // thirty pictures a second are not slow: a phone that saves its battery allows no more
    const slow = ms > (this.level === "low" ? 90 : 42) ? 1 : 0;
    this.slow += (slow - this.slow) * (1 - Math.exp(-Math.min(ms, 600) / 2000));
    if (this.slow > 0.72) this.simpler();
  }
  private simpler() {
    this.slow = 0;
    if (this.level !== "low") {
      this.level = "low";
      this.resize(this.w, this.h);
    } else {
      this.calm = true;
      this.spin = false;
    }
  }
  /** `dt` is the time a picture may show, `real` the time that went by: on a slow machine a change takes no longer than elsewhere. */
  private move(dt: number, real: number) {
    if (!this.held) {
      const f = Math.exp(-dt * 2.6);
      this.yaw += this.speedYaw * dt;
      this.pitch = this.tip(this.pitch + this.speedPitch * dt);
      this.speedYaw *= f;
      this.speedPitch *= f;
      if (this.spin && this.last - this.touched > 2600 && this.hot < 0)
        this.yaw += dt * (this.view === "brain" ? 0.11 : this.view === "network" ? 0.075 : 0.022);
    }
    const s = this.seen,
      k = this.calm ? 1 : 1 - Math.exp(-real * (this.held ? 22 : 5.2)),
      c = this.calm ? 1 : 1 - Math.exp(-real * 3.1),
      room = this.room,
      f = this.scale(1);
    s.yaw += (this.yaw - s.yaw) * k;
    s.pitch += (this.pitch - s.pitch) * k;
    s.zoom += (this.zoom - s.zoom) * c;
    const flat = Math.max(0.36, Math.sin(Math.abs(s.pitch))),
      wide = this.blend,
      ball = this.net * (1 - wide),
      sky = 1 - wide - ball,
      reach = (REACH + 0.42) * sky + 1.8 * wide + 2.02 * ball,
      tall = (REACH + 0.42) * (0.17 + flat) * sky + 1.42 * wide + 1.92 * ball;
    const fit = Math.max((reach * f) / (room.w * 0.5) / (1 + (WIDE - 1) * sky), (tall * f) / (room.h * 0.5)) + sky * 1.1 + ball * 0.6;
    s.y += ((this.view === "brain" ? -0.12 : 0) - s.y) * c;
    s.dist += (fit / s.zoom - s.dist) * Math.min(1, c * 1.6);
    const mx = ((room.x + room.w / 2) / this.w) * 2 - 1,
      my = 1 - ((room.y + room.h / 2) / this.h) * 2;
    s.sx += (mx - s.sx) * c;
    s.sy += (my - s.sy) * c;
  }
  private camera() {
    const s = this.seen,
      o = orbit([0, s.y, 0], s.yaw, s.pitch, s.dist);
    this.see = o.view;
    this.eye = o.eye;
    this.lens = lens(FOV, this.w / this.h, 0.05, 60, -s.sx, -s.sy);
    this.both = times(this.lens, this.see);
  }

  private stars(now: number, dt: number, real: number) {
    const { plan, pos } = this,
      sky = this.sky.stars,
      n = sky.length,
      brainy = this.view === "brain" && !!this.brain,
      solid = this.solid,
      wide = brainy ? BRAIN : GLOBE,
      run = this.morphs && !this.calm ? (now - this.born) / MORPH : 2;
    if (run >= 1.6) this.morphs = false;
    const step = real / (MORPH / 1000),
      toward = (from: number, to: number) => (this.calm ? to : from + clamp(to - from, -step, step));
    this.blend = toward(this.blend, brainy ? 1 : 0);
    this.net = toward(this.net, this.view === "network" ? 1 : 0);
    const one = this.view === "galaxy" && this.focus ? this.sky.systems.find((s) => s.id === this.focus) : undefined,
      tint = one ? this.tint[one.sun]! : WHITE,
      most = Math.max(...tint),
      k = this.calm ? 1 : 1 - Math.exp(-real * 2.2);
    // only a breath of it: the night stays the same night. In the clouds the colour is measured against their own violet
    for (let c = 0; c < 3; c++)
      this.air[c] = this.air[c]! + (1 + AIR * ((tint[c]! / most) * (one ? VIOLET[c]! : 1) - 1) - this.air[c]!) * k;
    for (let i = 0; i < n; i++) {
      let x: number, y: number, z: number;
      if (solid && plan.sits[i]) {
        x = plan.seat[i * 6]! * wide;
        y = plan.seat[i * 6 + 1]! * wide;
        z = plan.seat[i * 6 + 2]! * wide;
      } else {
        const r = plan.orbit[i * 3]!,
          a = plan.orbit[i * 3 + 1]! + this.time * speed(r);
        x = r * Math.cos(a);
        y = plan.orbit[i * 3 + 2]!;
        z = r * Math.sin(a);
      }
      let light = plan.light[i]!,
        size = plan.size[i]!;
      if (this.morphs) {
        const t = ease(clamp(run * 1.45 - ((i * 0.618) % 1) * 0.45, 0, 1)),
          u = 1 - t,
          // the way bends as far as it leads: what stays where it is does not stir
          far = Math.abs(x - this.from[i * 3]!) + Math.abs(y - this.from[i * 3 + 1]!) + Math.abs(z - this.from[i * 3 + 2]!),
          arc = Math.sin(t * 3.14159) * Math.min(0.22, far * 0.35),
          q = i * 1.7;
        x = this.from[i * 3]! * u + x * t + Math.sin(q) * arc;
        y = this.from[i * 3 + 1]! * u + y * t + Math.cos(q * 1.3) * arc * 0.8;
        z = this.from[i * 3 + 2]! * u + z * t + Math.cos(q) * arc;
        light = this.fromLight[i]! * u + light * t;
        size = this.fromSize[i]! * u + size * t;
      }
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      this.light[i] = light;
      this.size[i] = size;
      if (this.lift[i]! > 0) this.lift[i] = Math.max(0, this.lift[i]! - dt * 1.1);
    }
    this.ray = Math.min(1, this.ray + dt * 3.4);
    this.oldRay = Math.max(0, this.oldRay - dt * 4.5);
    if (this.spin && n) {
      this.nextComet -= dt;
      if (this.nextComet < 0 && this.comets.length < 3) {
        this.nextComet = 1.6 + Math.random() * 3.2;
        this.launch();
      }
      for (const c of this.comets) {
        c.t += dt * c.pace;
        if (c.t > 1 && c.t < 1.02) this.lift[c.b] = 1;
      }
      this.comets = this.comets.filter((c) => c.t < 1.35);
    }
  }
  /** A comet flies from a project to a file that changed lately, or from an assistant to the project it worked on. When nothing did, it follows a link. */
  private launch() {
    const { sky, view } = this,
      late = view === "network" ? sky.work.filter((w) => w.late && this.light[w.a]! > 0.4 && this.light[w.b]! > 0.2) : [],
      pool = view === "network" ? [] : this.freshOnes.filter((i) => stands(sky.stars[i]!, view) && this.light[i]! > 0.4);
    let a = -1,
      b = -1;
    if (late.length) ({ a, b } = late[Math.floor(Math.random() * late.length)]!);
    else if (pool.length && Math.random() < 0.8) {
      b = pool[Math.floor(Math.random() * pool.length)]!;
      const home = sky.stars[b]!.project;
      a = (sky.systems.find((s) => s.id === home) ?? sky.regions.find((s) => s.id === home))?.sun ?? -1;
    } else if (this.idle.length) [a, b] = this.idle[Math.floor(Math.random() * this.idle.length)]!;
    if (a < 0 || b < 0) return;
    this.send(a, b);
  }
  private send(a: number, b: number) {
    const p = this.pos,
      mid = (k: number) => (p[a * 3 + k]! + p[b * 3 + k]!) / 2,
      l = Math.hypot(p[a * 3]! - p[b * 3]!, p[a * 3 + 2]! - p[b * 3 + 2]!);
    this.comets.push({
      a,
      b,
      t: 0,
      pace: 0.55 + Math.random() * 0.25,
      bend: this.solid ? this.bend(a, b) : [mid(0) + p[b * 3 + 2]! * 0.18, 0.1 + l * 0.14, mid(2) - p[b * 3]! * 0.18],
    });
  }
  /** Where a thread bends to: through the inside of the brain, over the ground of the globe, straight across the galaxy. */
  private bend(a: number, b: number): V3 {
    const p = this.pos,
      x = p[a * 3]! + p[b * 3]!,
      y = p[a * 3 + 1]! + p[b * 3 + 1]!,
      z = p[a * 3 + 2]! + p[b * 3 + 2]!;
    if (this.view !== "network") {
      const k = this.solid ? 0.21 : 0.5;
      return [x * k, y * k, z * k];
    }
    const l = Math.hypot(x, y, z),
      near = Math.min(1, l / (2 * GLOBE)),
      up = 2 * (1.03 + 0.2 * Math.sqrt(1 - near * near)) - near,
      k = (up * GLOBE) / (l || 1);
    return l < 0.02 ? [0, up * GLOBE, 0] : [x * k, y * k, z * k];
  }

  private full() {
    this.gl.bindVertexArray(this.bare);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }
  private paint() {
    const { gl, prog, main } = this;
    if (!main) return;
    const px = this.scale(this.dpr),
      W = main.w,
      H = main.h,
      mix = ease(clamp(this.blend, 0, 1)),
      net = ease(clamp(this.net, 0, 1)),
      l = LEVEL[this.level],
      quiet = this.hot >= 0 ? 1 - 0.32 * ease(this.ray) : 1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, main.frame);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const mid = this.spot([0, 0, 0]),
      cx = (mid.x / this.w) * 2 - 1,
      cy = 1 - (mid.y / this.h) * 2,
      big = (px * 3.9) / this.seen.dist;
    if (mix < 0.98) {
      // close by, the clouds fill the window: they give way, so that the night stays dark
      prog.show
        .use()
        .vec("uAt", cx, cy + (big / H) * 0.3 * (0.5 + 0.5 * Math.cos(this.seen.pitch)))
        .vec("uHalf", (big * 2 * 1.3) / W, (big * 2 * 0.95) / H)
        .num("uTurn", Math.sin(this.seen.yaw * 0.5) * 0.035)
        .num("uLight", (1 - mix) * (1 - 0.3 * net) * 0.94 * quiet * (1 - 0.5 * ease(clamp((big / H - 1.15) / 1.6, 0, 1))))
        .vec("uAir", ...this.air)
        .int("uTex", 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.cloud.tex);
      gl.bindVertexArray(this.bare);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      this.rings(1 - mix, net, W, H);
    }
    const thick = l.brain / POINTS,
      focus = this.view === "brain" && this.focus ? this.sky.regions.findIndex((g) => g.id === this.focus) : -1;
    prog.dust
      .use()
      .mat("uSee", this.see)
      .mat("uLens", this.lens)
      .vec("uEye", ...this.eye)
      .num("uTime", this.time)
      .num("uMix", this.blend)
      .num("uNet", this.net)
      .num("uPx", px)
      .num("uBrain", BRAIN)
      .num("uGlobe", GLOBE)
      .num("uMany", l.globe)
      .num("uFew", l.dust)
      .vec("uRegion", this.regionOf(this.hot), this.regionOf(this.old), focus)
      .vec("uGlow", ease(this.ray), ease(this.oldRay), 0.5)
      .num("uSky", quiet)
      .num("uBody", (0.62 * (this.hot >= 0 ? 0.62 : 1)) / Math.sqrt(thick))
      .num("uDot", 0.0115)
      .num("uMin", 1.15 * Math.max(1, this.dpr * 0.8));
    this.dust.bind();
    gl.drawArrays(gl.POINTS, 0, this.blend > 0 ? l.brain : this.net > 0 ? l.globe : l.dust);
    this.drawThreads(W, H, mix);
    this.drawStars(px, mix, quiet);
    this.finish(cx, cy);
  }
  private rings(light: number, net: number, W: number, H: number) {
    const { gl } = this,
      p = this.prog.ring
        .use()
        .mat("uSee", this.see)
        .mat("uLens", this.lens)
        .vec("uEye", ...this.eye)
        .vec("uSize", W, H)
        .num("uWide", 1.05 * this.dpr),
      one = (x: V3, u: V3, v: V3, c: Rgb, li: number, ball: number) => {
        p.vec("uAt", ...x)
          .vec("uU", ...u)
          .vec("uV", ...v)
          .vec("uCol", ...c)
          .num("uLight", li * light)
          .num("uBall", ball);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (S.RING_STEPS + 1) * 2);
      };
    gl.bindVertexArray(this.bare);
    for (const r of this.plan.rings) one([0, 0, 0], [r, 0, 0], [0, 0, r], PALE, 0.075 * (1 - net), 0);
    if (!this.focus && this.view !== "network")
      for (const s of this.sky.systems) {
        const r = this.plan.orbit[s.sun * 3]!;
        one([0, 0, 0], [r, 0, 0], [0, 0, r], GOLD, 0.05 * (1 - net), 0);
      }
    // the wires of the globe grow finer as it comes closer
    const R = (BALL + (GLOBE - BALL) * net) * 0.995,
      t = this.time * 0.09 * (1 - net),
      c = rgb("#FFF0C2"),
      li = 0.3 - 0.225 * net;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI + t;
      one([0, 0, 0], [Math.cos(a) * R, 0, Math.sin(a) * R], [0, R, 0], c, li, 1);
    }
    for (let k = 1; k < 9; k++) {
      const a = (k / 9 - 0.5) * Math.PI,
        q = Math.cos(a) * R;
      one([0, Math.sin(a) * R, 0], [q, 0, 0], [0, 0, q], c, li, 1);
    }
  }
  private put(k: number, a: number, b: number, bend: V3, t0: number, t1: number, wide: number, comet: 0 | 1, ca: Rgb, li: number, cb: Rgb) {
    const p = this.pos,
      d = this.threads,
      o = k * 20;
    d[o] = p[a * 3]!;
    d[o + 1] = p[a * 3 + 1]!;
    d[o + 2] = p[a * 3 + 2]!;
    d[o + 3] = wide;
    d[o + 4] = p[b * 3]!;
    d[o + 5] = p[b * 3 + 1]!;
    d[o + 6] = p[b * 3 + 2]!;
    d[o + 7] = comet;
    d[o + 8] = bend[0];
    d[o + 9] = bend[1];
    d[o + 10] = bend[2];
    d[o + 11] = t0;
    d[o + 12] = ca[0];
    d[o + 13] = ca[1];
    d[o + 14] = ca[2];
    d[o + 15] = li;
    d[o + 16] = cb[0];
    d[o + 17] = cb[1];
    d[o + 18] = cb[2];
    d[o + 19] = t1;
  }
  private drawThreads(W: number, H: number, mix: number) {
    const most = 880,
      brainy = mix > 0.5,
      globe = this.view === "network";
    let k = 0;
    if (globe) {
      // who worked on what: always there, thicker where there was more of it
      const some = this.hot >= 0 || !!this.marks;
      for (const w of this.sky.work) {
        if (k >= most) break;
        const li = Math.min(1, this.light[w.a]! * 1.2, this.light[w.b]! * 1.2) * this.net * (some ? 0.16 : 1),
          much = Math.min(1, Math.log2(1 + w.much) / 6);
        if (li > 0.01)
          this.put(k++, w.a, w.b, this.bend(w.a, w.b), 0, 1, 1.1 + 0.9 * much, 0, RAY, li * (0.26 + 0.4 * much), this.tint[w.b]!);
      }
    } else if (this.hot < 0 && !this.marks)
      for (const [a, b] of brainy ? this.idle.slice(0, 26) : this.idle) {
        const li = Math.min(this.light[a]!, this.light[b]!) * (brainy ? 0.26 : 0.07);
        if (li > 0.01) this.put(k++, a, b, this.bend(a, b), 0, 1, brainy ? 1.1 : 1, 0, brainy ? WHITE : PALE, li, PALE);
      }
    for (const [i, t] of [
      [this.old, this.oldRay],
      [this.hot, this.ray],
    ] as const) {
      if (i < 0 || t <= 0 || !this.sky.near[i]) continue;
      // threads only lead to what this picture shows
      const list = this.sky.near[i]!.filter((b) => this.plan.light[b]! > 0.01),
        grow = i === this.hot ? 1 - Math.pow(1 - t, 3) : 1,
        many = Math.min(1, 5.5 / Math.sqrt(list.length + 1) + 0.1),
        li = (i === this.hot ? 1 : t) * many * (brainy ? 1.15 : 0.9);
      for (const b of list) {
        if (k >= most) break;
        const v = Math.max(0.12, this.light[b]!);
        this.put(k++, i, b, this.bend(i, b), 0, grow, brainy ? 1.7 : 1.35, 0, brainy ? EMBER : RAY, li * v, brainy ? rgb("#A3171C") : PALE);
      }
    }
    if (this.hot < 0)
      for (const c of this.comets)
        if (k < most + 10)
          this.put(
            k++,
            c.a,
            c.b,
            c.bend,
            clamp(c.t - 0.34, 0, 1),
            clamp(c.t, 0.001, 1),
            2.4,
            1,
            brainy ? rgb("#FFD9CC") : rgb("#FFF9E6"),
            1.1 * clamp((1.35 - c.t) / 0.34, 0, 1),
            WHITE,
          );
    if (!k) return;
    const { gl } = this;
    this.threadMesh.fill(this.threads, k * 20);
    this.prog.thread
      .use()
      .mat("uSee", this.see)
      .mat("uLens", this.lens)
      .vec("uEye", ...this.eye)
      .vec("uSize", W, H)
      .num("uDpr", this.dpr)
      .num("uBall", this.net * (1 - this.blend));
    this.threadMesh.bind();
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (S.THREAD_STEPS + 1) * 2, k);
  }
  private drawStars(px: number, mix: number, quiet: number) {
    const { stars, near } = this.sky,
      d = this.starData,
      n = stars.length,
      tied = this.hot >= 0 ? new Set(near[this.hot]) : null;
    let k = 0;
    const brainy = mix > 0.5,
      globe = this.view === "network";
    for (let i = 0; i < n; i++) {
      let li = this.light[i]!;
      if (li < 0.01) continue;
      const s = stars[i]!,
        up = this.lift[i]!,
        mark = this.marks?.has(i),
        // on the globe the workers are the suns, and the projects keep their own colours
        warm = globe
          ? s.kind === "sun" && !s.faint && !stands(s, "galaxy")
          : s.kind === "sun" || (s.ties > 24 && s.kind === "doc" && !!this.focus);
      let size = this.size[i]!,
        // orange means that something waits, so the sun of an area is as pale as the light of a lamp
        c: Rgb = s.asks ? HOT : warm ? (brainy ? (this.sky.regions.length ? LAMP : EMBER) : GOLD) : this.tint[i]!,
        halo = s.kind === "sun" ? 1.25 : s.kind === "doc" ? 0.4 : 0.22;
      if (s.kind === "doc" && !s.asks && !warm)
        c = s.fresh ? [1, 0.93, 0.76] : brainy ? [0.95, 0.94, 1] : [0.2 + c[0] * 0.8, 0.2 + c[1] * 0.8, 0.2 + c[2] * 0.8];
      if (brainy) {
        const f = this.facing(i);
        li *= f < 0 ? 0.1 : 0.45 + 0.55 * Math.min(1, f * 2.4);
        halo *= 0.45;
      } else if (globe && this.plan.sits[i]) {
        const f = this.facing(i);
        li *= f < 0 ? 0.2 + 0.1 * Math.max(0, 1 + f * 4) : 0.55 + 0.45 * Math.min(1, f * 2.4);
      }
      if (this.marks) {
        li = mark ? 1.35 : li * 0.13;
        if (mark) {
          size *= 1.5;
          halo = 0.95;
          c = [1, 0.95, 0.76];
        }
      } else if (tied) {
        if (i === this.hot) {
          li = 1.35;
          size = Math.max(size * 1.25, 0.15);
          halo = 1.1;
        } else if (tied.has(i)) {
          li = Math.max(li, 0.75) * 1.15;
        } else li *= 0.5;
      } else li *= quiet;
      if (up > 0) {
        size *= 1 + up * 1.1;
        halo += up * 0.8;
        li = Math.max(li, up * 1.3);
      }
      const o = k++ * 10;
      d[o] = this.pos[i * 3]!;
      d[o + 1] = this.pos[i * 3 + 1]!;
      d[o + 2] = this.pos[i * 3 + 2]!;
      d[o + 3] = size;
      d[o + 4] = c[0];
      d[o + 5] = c[1];
      d[o + 6] = c[2];
      d[o + 7] = li;
      d[o + 8] = mix;
      d[o + 9] = halo;
    }
    if (!k) return;
    const { gl } = this;
    this.starMesh.fill(d, k * 10);
    this.prog.star
      .use()
      .mat("uSee", this.see)
      .mat("uLens", this.lens)
      .num("uPx", px)
      .num("uMin", 2.1 * Math.max(1, this.dpr * 0.8))
      .num("uMax", 230 * this.dpr);
    this.starMesh.bind();
    gl.drawArrays(gl.POINTS, 0, k);
  }
  private finish(cx: number, cy: number) {
    const { gl, prog, chain, main } = this;
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
    let from = main!;
    if (chain.length) {
      prog.down.use().int("uTex", 0);
      chain.forEach((t, k) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.frame);
        gl.viewport(0, 0, t.w, t.h);
        gl.bindTexture(gl.TEXTURE_2D, from.tex);
        prog.down.vec("uStep", 1 / from.w, 1 / from.h).num("uFrom", k ? 0 : 0.42);
        this.full();
        from = t;
      });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      prog.up.use().int("uTex", 0);
      for (let k = chain.length - 1; k > 0; k--) {
        const a = chain[k]!,
          b = chain[k - 1]!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, b.frame);
        gl.viewport(0, 0, b.w, b.h);
        gl.bindTexture(gl.TEXTURE_2D, a.tex);
        prog.up.vec("uStep", 1 / a.w, 1 / a.h).num("uLight", 0.8);
        this.full();
      }
      gl.disable(gl.BLEND);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, main!.tex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, chain[0]?.tex ?? main!.tex);
    prog.film
      .use()
      .int("uTex", 0)
      .int("uGlow", 1)
      .num("uBloom", chain.length ? 0.42 : 0)
      .num("uSeed", (this.last % 1000) / 1000)
      .num("uWords", this.beside ? 1 : 0)
      .num("uLit", this.lit * this.under)
      .vec("uMid", cx * 0.5 + 0.5, cy * 0.5 + 0.5);
    this.full();
    gl.activeTexture(gl.TEXTURE0);
  }
}
/** The same direction, reached by the shorter way round. */
const nearest = (from: number, to: number) => from + (((((to - from) % 6.28318) + 9.42478) % 6.28318) - 3.14159);
