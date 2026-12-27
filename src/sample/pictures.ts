/** Drawn examples for the made-up reference shelf. */
const svg = (w: number, h: number, bg: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 2}" height="${h * 2}"><rect width="${w}" height="${h}" fill="${bg}"/>${body}</svg>`;
const r = (seed: number) => {
    let a = seed;
    return () => (a = (a * 16807) % 2147483647) / 2147483647;
  },
  many = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join("");
export const drawn = {
  metro: svg(
    360,
    460,
    "#F7F4EE",
    `<g fill="none" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"><path d="M40 90H150L230 170V330L300 400" stroke="#D7263D"/><path d="M320 60V150L250 220H120L50 290V420" stroke="#1B4DDB"/><path d="M40 210H130L210 290H330" stroke="#139A6B"/><path d="M90 40V130L180 220V430" stroke="#F2A104"/></g><g fill="#F7F4EE" stroke="#15171C" stroke-width="4">${[
      [150, 90],
      [230, 170],
      [230, 240],
      [250, 220],
      [120, 220],
      [180, 220],
      [180, 260],
      [90, 90],
      [300, 400],
      [320, 150],
      [50, 290],
      [210, 290],
    ]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8"/>`)
      .join("")}</g>`,
  ),
  reach: svg(
    400,
    300,
    "#0F2D3A",
    `${[130, 104, 78, 52, 26].map((q, i) => `<path d="M200 ${150 - q}C${200 + q * 0.9} ${150 - q} ${200 + q * 1.25} ${150 - q * 0.4} ${200 + q * 1.1} ${150 + q * 0.2}S${200 + q * 0.4} ${150 + q} ${200 - q * 0.2} ${150 + q * 0.92}S${200 - q * 1.2} ${150 + q * 0.5} ${200 - q * 1.15} ${150 - q * 0.1}S${200 - q * 0.8} ${150 - q} 200 ${150 - q}Z" fill="${["#174B57", "#1F6F73", "#3B9A86", "#8CC98A", "#F4F0A1"][i]}"/>`).join("")}<circle cx="200" cy="150" r="6" fill="#fff"/>`,
  ),
  bars: svg(
    420,
    300,
    "#FFFFFF",
    `<g>${many(24, (i) => {
      const h = 30 + 170 * Math.exp(-(((i - 7.5) / 2.6) ** 2)) + 190 * Math.exp(-(((i - 17) / 3.2) ** 2));
      return `<rect x="${22 + i * 16}" y="${262 - h}" width="11" height="${h}" fill="${i === 17 ? "#E4572E" : "#C9CED6"}"/>`;
    })}</g><path d="M22 262H398" stroke="#15171C" stroke-width="2"/>`,
  ),
  layers: svg(
    360,
    420,
    "#E9E2F7",
    many(5, (i) => {
      const y = 320 - i * 62,
        c = ["#3D2A73", "#5D43A8", "#8464D6", "#B49AEF", "#FFFFFF"][i]!;
      return `<path d="M180 ${y - 62}L320 ${y}L180 ${y + 62}L40 ${y}Z" fill="${c}" fill-opacity=".94"/><path d="M110 ${y - 8}L180 ${y + 22}L262 ${y - 14}" fill="none" stroke="${i > 2 ? "#3D2A73" : "#fff"}" stroke-width="3" stroke-opacity=".7"/>`;
    }),
  ),
  letter: svg(
    360,
    480,
    "#FF5A36",
    `<text x="180" y="330" text-anchor="middle" font-family="Kufam Variable,Tahoma,sans-serif" font-weight="800" font-size="300" fill="#1A0A05">ض</text><rect x="28" y="28" width="304" height="4" fill="#1A0A05"/><rect x="28" y="448" width="120" height="4" fill="#1A0A05"/>`,
  ),
  dunes: svg(
    440,
    300,
    "#F6C99A",
    (() => {
      const n = r(7);
      return many(6, (i) => {
        const y = 120 + i * 32;
        return `<path d="M0 ${y + n() * 24}C${90 + n() * 40} ${y - 46 + n() * 30} ${180 + n() * 40} ${y + 44} 270 ${y - 6}S400 ${y - 30 + n() * 40} 440 ${y + n() * 20}V300H0Z" fill="${["#EFAE76", "#E2915A", "#CD7244", "#AE5636", "#83402E", "#542B27"][i]}"/>`;
      });
    })() + `<circle cx="330" cy="66" r="28" fill="#FFF3DC"/>`,
  ),
  screen: svg(
    320,
    500,
    "#DDE7F5",
    `<rect x="50" y="30" width="220" height="440" rx="34" fill="#0E1526"/><rect x="60" y="40" width="200" height="420" rx="26" fill="#fff"/><rect x="130" y="64" width="110" height="16" rx="4" fill="#0E1526"/><rect x="170" y="90" width="70" height="8" rx="4" fill="#B6C0D2"/><rect x="76" y="118" width="168" height="112" rx="14" fill="#2D6BFF"/><path d="M92 206C120 160 140 214 166 176S214 150 228 140" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>${many(4, (i) => `<rect x="76" y="${246 + i * 48}" width="168" height="38" rx="10" fill="#F0F3F9"/><circle cx="224" cy="${265 + i * 48}" r="9" fill="${["#FFB31A", "#14A673", "#E4572E", "#8464D6"][i]}"/><rect x="120" y="${260 + i * 48}" width="88" height="9" rx="4" fill="#A9B4C8"/>`)}`,
  ),
  swatch: svg(
    400,
    260,
    "#FFFFFF",
    ["#0B3C49", "#16697A", "#489FB5", "#82C0CC", "#EDE7E3", "#FFA62B"]
      .map((c, i) => `<rect x="${i * 66.7}" width="67" height="${200 - i * 14}" fill="${c}"/>`)
      .join("") + `<rect x="24" y="226" width="150" height="8" fill="#0B3C49"/>`,
  ),
  grid: svg(
    360,
    360,
    "#111318",
    (() => {
      const n = r(23);
      return many(81, (i) => {
        const v = n(),
          q = 6 + v * 26;
        return `<rect x="${20 + (i % 9) * 36 + (32 - q) / 2}" y="${20 + Math.floor(i / 9) * 36 + (32 - q) / 2}" width="${q}" height="${q}" fill="${v > 0.86 ? "#F6E05A" : "#EDEFF4"}"/>`;
      });
    })(),
  ),
  block: svg(
    420,
    340,
    "#CFE8DA",
    (() => {
      const n = r(5);
      let s = "";
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 5; j++) {
          const h = 20 + n() * 90,
            x = 210 + (i - j) * 34,
            y = 120 + (i + j) * 18;
          s += `<path d="M${x} ${y - h}l30 16v${h}l-30 -16z" fill="#2E7D5B"/><path d="M${x} ${y - h}l-30 16v${h}l30 -16z" fill="#1D5B41"/><path d="M${x} ${y - h - 16}l30 16l-30 16l-30 -16z" fill="${n() > 0.75 ? "#FFF3B0" : "#8FD0AE"}"/>`;
        }
      return s;
    })(),
  ),
  wind: svg(
    440,
    280,
    "#1B1F3B",
    many(
      22,
      (i) =>
        `<path d="M0 ${20 + i * 12}C110 ${-20 + i * 14} 200 ${70 + i * 9} 300 ${30 + i * 11}S420 ${10 + i * 13} 440 ${24 + i * 11}" fill="none" stroke="${i % 5 ? "#6D7BD6" : "#FF9F6E"}" stroke-width="${i % 5 ? 1.6 : 3}"/>`,
    ),
  ),
  sheet: svg(
    360,
    470,
    "#EFEFEA",
    `<rect x="26" y="26" width="308" height="418" fill="#fff"/><rect x="196" y="50" width="114" height="18" fill="#15171C"/><rect x="50" y="92" width="260" height="160" fill="#BFD8D2"/><path d="M50 210L120 150L180 196L250 130L310 180V252H50Z" fill="#4C8577"/>${many(3, (c) => many(9, (i) => `<rect x="${50 + c * 90}" y="${274 + i * 15}" width="${i === 8 ? 44 : 80}" height="5" fill="#C9CCD1"/>`))}`,
  ),
} as const;
export type Drawn = keyof typeof drawn;
