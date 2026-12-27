import { computed, effect } from "@preact/signals";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { starIn, stands } from "../space/graph";
import { Stage } from "../space/stage";
import { fileHref } from "../state/links";
import { go, toFile, toProject } from "../state/route";
import { flat, focus, light, lit, pointed, reading, room, single, sky, stage, view, watchSky } from "../state/space";
import { files, phase } from "../state/store";
import { waiting } from "../memory/dossier";
import { N, count, dirOf, waits } from "../words";
import { Btn, still } from "./bits";

/** Says where on the page the scene can be seen. Pages put it where no text stands. */
export function Free({ class: c = "" }: { class?: string }) {
  const r = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const e = r.current!,
      tell = () => {
        const b = e.getBoundingClientRect(),
          y = getComputedStyle(e).position === "fixed" ? 0 : scrollY;
        if (b.width > 0 && b.height > 0) room.value = { x: b.left, y: b.top + y, w: b.width, h: b.height };
      };
    tell();
    const o = new ResizeObserver(tell);
    o.observe(e);
    addEventListener("resize", tell);
    // a phone scrolls the page over the sky: what nobody sees is not drawn
    const seen = new IntersectionObserver((list) => {
      if (!list.at(-1)!.isIntersecting) stage.now?.stop();
      else if (light.peek()) stage.now?.run();
    });
    seen.observe(e);
    return () => {
      o.disconnect();
      seen.disconnect();
      removeEventListener("resize", tell);
    };
  }, []);
  return <div ref={r} class={`free ${c}`} aria-hidden="true" />;
}

/** What a click on a star does. */
export function openStar(key: string) {
  if (phase.value !== "in") return;
  const star = sky.value.stars[starIn(sky.value, key, view.value)],
    d = star && files.value[star.project]?.d;
  if (!star) return;
  pointed.value = null;
  go(
    star.href ??
      (star.kind === "sun" ? toProject(star.project) : d ? fileHref(star.project, d, star.path) : toFile(star.project, star.path)),
  );
}

/** In the network the threads of a star lead to others that have a name: the projects of an assistant, or who worked on a project. */
const ends = computed(() => {
  const all = sky.value,
    i = view.value === "network" ? starIn(all, pointed.value?.key ?? reading.value, "network") : -1;
  return i < 0 || all.stars[i]!.kind !== "sun"
    ? []
    : [...new Set(all.near[i])].filter((k) => all.stars[k]!.kind === "sun" && stands(all.stars[k]!, "network"));
});
/** The scene behind every page: one canvas for the whole visit, so the sky never starts over. */
export function Space() {
  const canvas = useRef<HTMLCanvasElement>(null),
    card = useRef<HTMLDivElement>(null),
    tags = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = canvas.current!;
    let s: Stage;
    try {
      s = new Stage(c);
    } catch {
      flat.value = true;
      document.documentElement.classList.add("flat");
      return;
    }
    stage.now = s;
    let pointer: { x: number; y: number } | null = null,
      down: { x: number; y: number; at: number; far: number; touch: boolean } | null = null,
      pinch = 0;
    const touches = new Map<number, { x: number; y: number }>();
    const hover = () => {
      if (!pointer || down || phase.value !== "in") return;
      const key = sky.value.stars[s.hit(pointer.x, pointer.y)]?.key;
      c.style.cursor = key ? "pointer" : "grab";
      const p = pointed.peek();
      if (key ? p?.key !== key || p.by !== "hand" : p?.by === "hand" && !p.held) pointed.value = key ? { key, by: "hand" } : null;
    };
    const place = () => {
      const e = card.current,
        i = s.hot;
      if (!e || i < 0) return;
      const p = s.place(i),
        r = s.space,
        w = e.offsetWidth,
        h = e.offsetHeight,
        L = Math.max(8, r.x),
        R = Math.min(innerWidth - 8, r.x + r.w),
        right = R - p.x - 18 >= w || R - p.x > p.x - L,
        x = right ? p.x + 18 : p.x - w - 18;
      e.style.transform = `translate3d(${Math.round(Math.max(8, Math.min(innerWidth - w - 8, x)))}px,${Math.round(Math.max(56, Math.min(innerHeight - h - 12, p.y - 18)))}px,0)`;
    };
    const label = () => {
      const box = tags.current;
      if (!box?.childElementCount) return;
      const r = s.space,
        mid = r.x + r.w / 2;
      for (const e of box.children as HTMLCollectionOf<HTMLElement>) {
        const p = s.place(Number(e.dataset.i)),
          w = e.offsetWidth,
          x = p.x > mid ? p.x + 14 : p.x - w - 14;
        // the globe is made of light: an end behind it is seen through it, and so is its name
        e.style.opacity = String(Math.max(0.5, Math.min(1, 0.5 + p.front * 3)) * light.peek());
        e.style.transform = `translate3d(${Math.round(Math.max(8, Math.min(r.x + r.w - w, x)))}px,${Math.round(p.y - 14)}px,0)`;
      }
    };
    s.after = () => {
      hover();
      place();
      label();
    };

    const at = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY });
    const spread = () => {
      const [a, b] = [...touches.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button) return;
      touches.set(e.pointerId, at(e));
      if (touches.size === 2) {
        pinch = spread();
        return;
      }
      c.setPointerCapture(e.pointerId);
      down = { ...at(e), at: e.timeStamp, far: 0, touch: e.pointerType !== "mouse" };
      s.hold();
      c.style.cursor = "grabbing";
      if (e.pointerType === "mouse") pointed.value = null;
    };
    const onMove = (e: PointerEvent) => {
      const p = at(e);
      if (e.pointerType === "mouse") pointer = p;
      if (!touches.has(e.pointerId)) return;
      const was = touches.get(e.pointerId)!;
      touches.set(e.pointerId, p);
      if (touches.size === 2) {
        const d = spread();
        if (pinch) s.near(d / pinch);
        pinch = d;
        if (down) down.far = 99;
        return;
      }
      if (!down) return;
      const dt = e.timeStamp - down.at;
      down.at = e.timeStamp;
      down.far += Math.hypot(p.x - was.x, p.y - was.y);
      // up and down belong to the page where a finger scrolls it
      if (down.far > 4) s.drag(p.x - was.x, down.touch ? 0 : p.y - was.y, dt);
    };
    const onUp = (e: PointerEvent) => {
      touches.delete(e.pointerId);
      if (!down) return;
      if (touches.size) {
        pinch = 0;
        return;
      }
      const d = down;
      down = null;
      s.release(e.timeStamp - d.at > 90);
      c.style.cursor = "grab";
      if (d.far > 6 || e.type === "pointercancel") return;
      const key = sky.value.stars[s.hit(e.clientX, e.clientY, d.touch ? 30 : 20)]?.key;
      if (!key) {
        pointed.value = null;
        return;
      }
      // a finger has no hover: the first tap shows what it is, the second one opens it
      if (phase.value !== "in") return;
      if (d.touch && pointed.peek()?.key !== key) pointed.value = { key, by: "hand", held: true };
      else openStar(key);
    };
    const onLeave = () => {
      pointer = null;
      if (pointed.peek()?.by === "hand" && !pointed.peek()?.held) pointed.value = null;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const k = e.deltaMode === 1 ? 18 : 1;
      s.near(Math.exp(-e.deltaY * k * (e.ctrlKey ? 0.009 : 0.0013)));
    };
    const onKey = (e: KeyboardEvent) => {
      const d = 0.16,
        m: Record<string, () => void> = {
          ArrowLeft: () => s.turn(d),
          ArrowRight: () => s.turn(-d),
          ArrowUp: () => s.turn(0, d),
          ArrowDown: () => s.turn(0, -d),
          "+": () => s.near(1.2),
          "=": () => s.near(1.2),
          "-": () => s.near(1 / 1.2),
          "0": () => s.home(),
        },
        f = m[e.key];
      if (f && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        f();
      }
    };
    const on = [
      ["pointerdown", onDown],
      ["pointermove", onMove],
      ["pointerup", onUp],
      ["pointercancel", onUp],
      ["pointerleave", onLeave],
      ["wheel", onWheel],
      ["keydown", onKey],
    ] as [string, EventListener][];
    for (const [n, f] of on) c.addEventListener(n, f, { passive: false });

    // on a phone the page slides over the sky, which grows dim meanwhile
    const past = () => {
      s.under = single.value ? 0.12 + 0.88 * Math.max(0, 1 - scrollY / (innerHeight * 0.42)) : 1;
    };
    past();
    addEventListener("scroll", past, { passive: true });
    const size = () => {
      s.resize(innerWidth, innerHeight);
      past();
    };
    size();
    addEventListener("resize", size);
    const slow = matchMedia("(prefers-reduced-motion: reduce)"),
      calm = () => {
        s.calm = still();
        s.spin = !s.calm;
      };
    calm();
    slow.addEventListener("change", calm);
    const offs = [
      watchSky(),
      effect(() => s.setSky(sky.value)),
      effect(() => s.setScene(view.value, focus.value)),
      effect(() => {
        if (room.value) s.setRoom(room.value);
      }),
      effect(() => {
        s.beside = !single.value;
      }),
      effect(() => s.shine(light.value)),
      effect(() => {
        s.busy = Object.values(files.value).some((x) => x.status === "loading");
      }),
      effect(() => {
        const m = lit.value,
          all = sky.value;
        s.marks = m
          ? new Set(
              [...m].flatMap((k) => {
                const i = starIn(all, k, view.value);
                return i < 0 ? [] : [i];
              }),
            )
          : null;
      }),
      // a file that is being read looks at the reader, and its threads show what it is tied to
      effect(() => s.face(starIn(sky.value, reading.value, view.value))),
      effect(() => {
        const p = pointed.value,
          i = starIn(sky.value, p?.key ?? reading.value, view.value);
        s.point(i);
        if (p?.by === "list") s.show(i);
      }),
    ];
    return () => {
      for (const f of offs) f();
      for (const [n, f] of on) c.removeEventListener(n, f);
      removeEventListener("resize", size);
      removeEventListener("scroll", past);
      slow.removeEventListener("change", calm);
      s.drop();
      stage.now = undefined;
    };
  }, []);
  const s = sky.value,
    n = s.stars.filter((x) => x.kind !== "sun" && stands(x, view.value)).length,
    what = !n
      ? "مشهد الذاكرة"
      : view.value === "network"
        ? `الشبكة: ${count(s.workers.length, N.agent)} وما عملوا عليه`
        : view.value === "brain" && s.regions.length
          ? `العقل: ${count(n, N.record)} في ${count(s.regions.length, N.area)}`
          : `${view.value === "brain" ? "دماغ" : "مجرة"} الذاكرة: ${count(n, N.file)} في ${count(s.systems.length, N.project)}`;
  return (
    <>
      <section class="space" aria-label="المشهد" inert={!light.value}>
        <canvas ref={canvas} tabIndex={0} role="img" aria-label={n ? `${what}. الأسهم تدير المشهد، وكل ما فيه موجود في القوائم.` : what} />
      </section>
      <div class="star-tags" ref={tags} aria-hidden="true">
        {ends.value.map((i) => (
          <span key={s.stars[i]!.key} data-i={i} dir={dirOf(s.stars[i]!.title)}>
            {s.stars[i]!.title}
          </span>
        ))}
      </div>
      <div class="star-at" ref={card}>
        <StarCard />
      </div>
    </>
  );
}

/** The name of the star under the pointer, and one thing about it. */
function StarCard() {
  const p = pointed.value,
    all = sky.value,
    star = p?.by === "hand" ? all.stars[starIn(all, p.key, view.value)] : undefined,
    d = star && files.value[star.project]?.d;
  if (!star || (!d && !star.say)) return null;
  const sun = star.kind === "sun",
    asks = sun && d ? waiting(d).length : star.asks,
    folder = star.path.split("/").slice(0, -1).join("/");
  return (
    <div class={`star-card${p?.held ? " held" : ""}`}>
      <p class="star-name" dir="auto">
        {star.title}
      </p>
      {star.say ? (
        <p class={asks ? "hot" : undefined}>{asks ? "تنتظر جوابك" : star.say}</p>
      ) : asks > 0 ? (
        <p class="hot">{`${count(asks, N.question)} ${waits(asks)}`}</p>
      ) : sun ? (
        <p>{count(d!.entries.length, N.file)}</p>
      ) : focus.value ? (
        folder && <p class="ltr">{folder}</p>
      ) : (
        <p>{all.systems.find((x) => x.id === star.project)?.name}</p>
      )}
      {p?.held && (
        <Btn onClick={() => openStar(star.key)} label={`افتح ${star.title}`}>
          افتح
        </Btn>
      )}
    </div>
  );
}
