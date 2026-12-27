import type { JSX } from "preact";
import { useMemo } from "preact/hooks";
import type { Ref } from "../memory/refs";
import { siteOf } from "../memory/refs";
import { seeded } from "../space/chance";

/**
 * A card whose picture lies inside a PDF or behind a web page cannot show it here. It gets a small drawing of the kind of
 * picture it speaks about, always the same one for the same card.
 */
type Kind = "net" | "contour" | "region" | "bars" | "line" | "pairs" | "matrix" | "slide" | "flow" | "rings" | "legend" | "blocks";
/** ground, line, light */
const TONES = [
  ["#0F0C1E", "#8C84E2", "#DDD8FF"],
  ["#07161A", "#4B9CA6", "#C6F1EF"],
  ["#170C21", "#AE79E2", "#EDD6FF"],
  ["#1B0E0D", "#CC795E", "#FFDACD"],
  ["#17120A", "#BF9B4C", "#FBE8BC"],
  ["#091221", "#588CCE", "#D0E3FF"],
] as const;

/** Read from the most telling words to the least. */
const SIGNS: [RegExp, Kind][] = [
  [/تدفق|منشا|منشأ|sankey|flow/i, "flow"],
  [/مصفوف|مربعات|heat ?map|matrix/i, "matrix"],
  [/زمن الوصول|زمن السفر|أزمنة|نطاقات? وصول|isochron|travel time/i, "rings"],
  [/مفتاح|قاموس|رموز|legend/i, "legend"],
  [/طبوغراف|جيولوج|كنتور|تضاريس|topograph|contour/i, "contour"],
  [/زمني|سلسلة|متقطع لمسار|line chart|trend/i, "line"],
  [/نقطتين|توزيع|مدرج|مئين|dot plot|histogram/i, "pairs"],
  [/أعمدة|مؤشرات|رسم بياني|بيانات|إحصا|chart|bar/i, "bars"],
  [/حي|عمران|محطة وعلاقات|منظور|مقطع|block|urban/i, "blocks"],
  [/شرائح|شريحة|صفح|صفحات|تحرير|عرض|ملصق|لوحة|غلاف|slide|poster|layout|cover/i, "slide"],
  [/مترو|قطار|سكك|نقل|حافلات|خطوط|شبك|metro|transit|rail/i, "net"],
  [/خريط|خرائط|مكاني|إقليم|كارتو|map/i, "region"],
];
const kindOf = (r: Ref, pick: number): Kind => {
  for (const s of [`${r.kind} ${r.form}`, `${r.technique} ${r.words.join(" ")}`, `${r.group} ${r.title}`])
    for (const [re, k] of SIGNS) if (re.test(s)) return k === "region" && pick > 0.72 ? "contour" : k;
  return (["slide", "region", "bars", "net"] as const)[Math.floor(pick * 4)]!;
};

export function Plate({ r }: { r: Ref }) {
  const { tone, art } = useMemo(() => {
    const v = seeded(r.id),
      tone = TONES[Math.floor(v() * TONES.length)]!,
      kind = kindOf(r, v());
    return { tone, art: ART[kind](v, tone[1], tone[2]) };
  }, [r]);
  return (
    <span class="pic plate" style={{ "--tone": tone[0], background: tone[0], color: tone[2] }}>
      <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {art}
      </svg>
      {r.url && <span class="plate-from ltr">{siteOf(r.url)}</span>}
    </span>
  );
}

type Draw = (v: () => number, a: string, c: string) => JSX.Element;
const f = (n: number) => n.toFixed(1),
  times = <T,>(n: number, of: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => of(i));
/** A closed line around a point, uneven like a shore. */
function shore(v: () => number, x: number, y: number, rx: number, ry: number, rough: number, n = 9): string {
  const p = times(n, (i) => {
    const t = (i / n) * 6.2832,
      k = 1 - rough / 2 + v() * rough;
    return [x + Math.cos(t) * rx * k, y + Math.sin(t) * ry * k] as const;
  });
  return smooth(p, true);
}
/** A soft line through points. */
function smooth(p: readonly (readonly [number, number])[], shut = false): string {
  const n = p.length,
    at = (i: number) => (shut ? p[(i + n) % n]! : p[Math.max(0, Math.min(n - 1, i))]!);
  let d = `M${f(p[0]![0])} ${f(p[0]![1])}`;
  for (let i = 0; i < (shut ? n : n - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return shut ? `${d}Z` : d;
}

const ART: Record<Kind, Draw> = {
  net: (v, a, c) => {
    const line = (flip: boolean) => {
      let x = -10,
        y = 30 + v() * 130,
        d = `M${x} ${f(y)}`;
      const stops: [number, number][] = [];
      while (x < 330) {
        const run = 40 + v() * 70,
          turn = 14 + v() * 40,
          up = y > 150 ? -1 : y < 45 ? 1 : v() > 0.5 ? 1 : -1;
        x += run;
        d += `H${f(x)}`;
        stops.push([x - run / 2, y]);
        x += turn;
        y += turn * up;
        d += `L${f(x)} ${f(y)}`;
      }
      return { d, stops: flip ? stops : stops.slice(0, 4) };
    };
    const main = line(true),
      rest = times(3, () => line(false)),
      hub = main.stops[1]!;
    return (
      <g fill="none" stroke-linejoin="round" stroke-linecap="round">
        {rest.map((l, i) => (
          <path key={i} d={l.d} stroke={a} stroke-width={i ? 3 : 4.5} opacity={0.75 - i * 0.2} />
        ))}
        <path d={main.d} stroke={c} stroke-width="5" />
        {main.stops.map(([x, y], i) => (
          <circle key={i} cx={f(x)} cy={f(y)} r="3" fill="#0b0814" stroke={c} stroke-width="1.8" />
        ))}
        <circle cx={f(hub[0])} cy={f(hub[1])} r="8" fill="#0b0814" stroke={c} stroke-width="3" />
      </g>
    );
  },
  contour: (v, a, c) => {
    const x = 90 + v() * 140,
      y = 60 + v() * 70,
      seed = v(),
      x2 = x + (v() > 0.5 ? 1 : -1) * (90 + v() * 40),
      y2 = 60 + v() * 90;
    return (
      <g fill="none" stroke={a} stroke-width="1.2">
        {times(8, (i) => (
          <path
            key={i}
            d={shore(seeded(Math.round(seed * 9999) + (i >> 1)), x, y, 14 + i * 23, 10 + i * 17, 0.24)}
            opacity={0.95 - i * 0.09}
          />
        ))}
        {times(3, (i) => (
          <path key={`b${i}`} d={shore(seeded(Math.round(seed * 777) + i), x2, y2, 9 + i * 13, 7 + i * 10, 0.3)} opacity={0.8 - i * 0.2} />
        ))}
        <path d={shore(v, x, y, 9, 7, 0.2)} fill={c} stroke="none" />
        <path d={`M${f(x2)} ${f(y2 - 5)}l5 9h-10z`} fill={c} stroke="none" />
      </g>
    );
  },
  region: (v, a, c) => {
    const edge: [number, number][] = times(7, (i) => [70 + v() * 60 + i * 6, -20 + i * 40]),
      hubs: [number, number, number][] = times(4, (i) => [150 + (i % 2) * 70 + v() * 60, 30 + i * 42 + v() * 14, 5 + v() * 7]),
      big = [...hubs].sort((p, q) => q[2] - p[2])[0]!;
    return (
      <g fill="none">
        <path d={`${smooth(edge)}L340 220V-20Z`} fill={a} opacity=".17" />
        <path d={smooth(edge)} stroke={a} stroke-width="1.6" />
        {hubs.slice(1).map((h, i) => (
          <path
            key={i}
            d={`M${f(hubs[i]![0])} ${f(hubs[i]![1])}Q${f((h[0] + hubs[i]![0]) / 2 + 24)} ${f((h[1] + hubs[i]![1]) / 2)} ${f(h[0])} ${f(h[1])}`}
            stroke={c}
            stroke-width="1.6"
            stroke-dasharray={i % 2 ? "5 4" : undefined}
            opacity=".8"
          />
        ))}
        <circle cx={f(big[0])} cy={f(big[1])} r={f(big[2] * 3.4)} fill={a} opacity=".32" />
        {hubs.map(([x, y, s], i) => (
          <circle key={i} cx={f(x)} cy={f(y)} r={f(s * 0.62)} fill={i === hubs.indexOf(big) ? c : a} />
        ))}
      </g>
    );
  },
  bars: (v, a, c) => {
    const n = 7 + Math.floor(v() * 6),
      w = 252 / n,
      top = Math.floor(v() * n),
      tall = times(n, (i) => (i === top ? 122 : 26 + v() * 82));
    return (
      <g>
        {times(4, (i) => (
          <path key={i} d={`M34 ${40 + i * 32}H286`} stroke={a} stroke-width=".8" opacity=".28" />
        ))}
        {tall.map((h, i) => (
          <rect
            key={`r${i}`}
            x={f(34 + i * w)}
            y={f(168 - h)}
            width={f(w * 0.62)}
            height={f(h)}
            fill={i === top ? c : a}
            opacity={i === top ? 1 : 0.6}
          />
        ))}
        <path d="M34 168H286" stroke={c} stroke-width="1.2" opacity=".7" />
      </g>
    );
  },
  line: (v, a, c) => {
    const walk = (y: number, s: number): [number, number][] => {
        let at = y;
        return times(9, (i) => {
          at = Math.max(34, Math.min(158, at + (v() - s) * 34));
          return [34 + i * 31.5, at];
        });
      },
      p = walk(128, 0.62),
      q = walk(84, 0.42),
      cut = 34 + 5 * 31.5;
    return (
      <g fill="none" stroke-linecap="round">
        {times(4, (i) => (
          <path key={i} d={`M34 ${40 + i * 40}H286`} stroke={a} stroke-width=".8" opacity=".28" />
        ))}
        <path d={smooth(q)} stroke={a} stroke-width="2" />
        <path d={smooth(p.slice(0, 6))} stroke={c} stroke-width="3" />
        <path d={smooth(p.slice(5))} stroke={c} stroke-width="3" stroke-dasharray="2 7" />
        <path d={`M${cut} 26V172`} stroke={c} stroke-width="1" opacity=".5" />
        <circle cx={cut} cy={f(p[5]![1])} r="4.5" fill={c} />
      </g>
    );
  },
  pairs: (v, a, c) => (
    <g>
      {times(6, (i) => {
        const x = 60 + v() * 90,
          w = 30 + v() * 110,
          y = 34 + i * 25;
        return (
          <g key={i}>
            <path d={`M34 ${y}H286`} stroke={a} stroke-width=".8" opacity=".25" />
            <path d={`M${f(x)} ${y}H${f(x + w)}`} stroke={a} stroke-width="2.4" opacity=".7" />
            <circle cx={f(x)} cy={y} r="5" fill={a} />
            <circle cx={f(x + w)} cy={y} r="5.6" fill={c} />
          </g>
        );
      })}
    </g>
  ),
  matrix: (v, a, c) => {
    const w = 9 + Math.floor(v() * 3),
      h = 6,
      s = 252 / w,
      mx = v() * w,
      my = v() * h;
    return (
      <g>
        {times(w * h, (i) => {
          const x = i % w,
            y = Math.floor(i / w),
            d = Math.hypot(x - mx, (y - my) * 1.3),
            k = Math.max(0.09, Math.min(1, 1.12 - d * 0.2 - v() * 0.24));
          return (
            <rect key={i} x={f(34 + x * s)} y={f(30 + y * 24)} width={f(s - 2.4)} height="21.6" fill={k > 0.86 ? c : a} opacity={f(k)} />
          );
        })}
      </g>
    );
  },
  slide: (v, a, c) => {
    const flip = v() > 0.5,
      tall = v() > 0.55,
      w = 118 + v() * 40,
      x = flip ? 34 : 286 - w,
      tx = flip ? x + w + 16 : 34,
      tw = 252 - w - 16,
      h = tall ? 138 : 92 + v() * 20,
      ridge: [number, number][] = times(5, (i) => [x + (i * w) / 4, 30 + h * (0.45 + v() * 0.38)]);
    return (
      <g>
        <path d={`M${f(x)} 30h${f(w)}v${f(h)}h-${f(w)}z`} fill={a} opacity=".26" />
        <path d={`${smooth(ridge)}V${f(30 + h)}H${f(x)}Z`} fill={a} opacity=".72" />
        <circle cx={f(x + w * (0.25 + v() * 0.5))} cy={f(30 + h * 0.24)} r="7.5" fill={c} />
        <rect x={f(tx)} y="30" width={f(tw * (0.7 + v() * 0.3))} height="11" fill={c} />
        <rect x={f(tx)} y="47" width={f(tw * (0.4 + v() * 0.3))} height="11" fill={c} />
        {times(tall ? 7 : 4, (i) => (
          <rect key={i} x={f(tx)} y={74 + i * 11} width={f(tw * (0.74 + v() * 0.26))} height="3.4" fill={a} opacity=".8" />
        ))}
        {!tall &&
          times(3, (i) => (
            <rect key={`c${i}`} x={f(34 + i * 86)} y={f(44 + h)} width="78" height="24" fill={a} opacity={f(0.2 + v() * 0.4)} />
          ))}
      </g>
    );
  },
  flow: (v, a, c) => {
    const n = 7,
      y = 142,
      p = times(n, (i) => 40 + i * 40 + v() * 8),
      arcs = times(9, () => {
        const i = Math.floor(v() * n),
          j = (i + 1 + Math.floor(v() * (n - 1))) % n;
        return [p[i]!, p[j]!, 1 + v() * 6] as const;
      }).sort((x, z) => x[2] - z[2]);
    return (
      <g fill="none">
        {arcs.map(([x, z, w], i) => (
          <path
            key={i}
            d={`M${f(x)} ${y}C${f(x)} ${f(y - Math.abs(x - z) * 0.72)} ${f(z)} ${f(y - Math.abs(x - z) * 0.72)} ${f(z)} ${y}`}
            stroke={i === arcs.length - 1 ? c : a}
            stroke-width={f(w)}
            opacity={i === arcs.length - 1 ? 0.95 : 0.5}
          />
        ))}
        <path d={`M30 ${y}H300`} stroke={a} stroke-width="1" opacity=".6" />
        {p.map((x, i) => (
          <circle key={i} cx={f(x)} cy={y} r="4" fill={c} />
        ))}
      </g>
    );
  },
  rings: (v, a, c) => {
    const x = 110 + v() * 100,
      y = 78 + v() * 44,
      turn = v() * 6.28;
    return (
      <g fill="none">
        {[4, 3, 2, 1].map((i) => (
          <path
            key={i}
            d={shore(v, x, y, i * 34, i * 24, 0.42, 11)}
            fill={a}
            fill-opacity={0.1 + (4 - i) * 0.07}
            stroke={a}
            stroke-width="1"
          />
        ))}
        {times(6, (i) => {
          const t = turn + i * 1.05 + v() * 0.4,
            l = 80 + v() * 60;
          return (
            <path
              key={`s${i}`}
              d={`M${f(x)} ${f(y)}L${f(x + Math.cos(t) * l)} ${f(y + Math.sin(t) * l * 0.72)}`}
              stroke={c}
              stroke-width="1.3"
              opacity=".62"
            />
          );
        })}
        <circle cx={f(x)} cy={f(y)} r="6" fill={c} />
      </g>
    );
  },
  legend: (v, a, c) => (
    <g>
      {times(5, (i) => {
        const y = 38 + i * 27,
          k = Math.floor(v() * 4),
          on = i === 1;
        return (
          <g key={i} fill="none" stroke={on ? c : a}>
            {k === 0 ? (
              <path d={`M44 ${y}H98`} stroke-width="5" />
            ) : k === 1 ? (
              <path d={`M44 ${y}H98`} stroke-width="3" stroke-dasharray="7 5" />
            ) : k === 2 ? (
              <>
                <path d={`M44 ${y - 3}H98M44 ${y + 3}H98`} stroke-width="1.8" />
              </>
            ) : (
              <>
                <path d={`M44 ${y}H98`} stroke-width="1.8" />
                <circle cx="71" cy={y} r="6.5" fill="#0b0814" stroke-width="2.6" />
              </>
            )}
            <rect x="122" y={y - 3} width={f(70 + v() * 92)} height="5.4" fill={on ? c : a} stroke="none" opacity={on ? 1 : 0.6} />
          </g>
        );
      })}
    </g>
  ),
  blocks: (v, a, c) => {
    const k = -0.34 - v() * 0.3,
      hot = Math.floor(v() * 9) + 7;
    return (
      <g transform={`rotate(${f(-14 + v() * 28)} 160 100)`}>
        {times(35, (i) => {
          const x = -20 + (i % 7) * 52,
            y = -20 + Math.floor(i / 7) * 46;
          return v() < 0.1 ? null : (
            <rect
              key={i}
              x={x}
              y={y}
              width={f(44 - (v() > 0.6 ? 22 : 0))}
              height={f(38 - (v() > 0.7 ? 18 : 0))}
              fill={i === hot ? c : a}
              opacity={i === hot ? 1 : f(0.18 + v() * 0.38)}
            />
          );
        })}
        <path d={`M-60 ${f(150 + v() * 20)}L400 ${f(150 + 460 * k)}`} stroke="#0b0814" stroke-width="15" />
        <path d={`M-60 ${f(152)}L400 ${f(152 + 460 * k)}`} stroke={c} stroke-width="1.8" stroke-dasharray="9 6" />
      </g>
    );
  },
};
