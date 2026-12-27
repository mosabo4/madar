/** Everything glows: light is added to light, and nothing hides anything. */

/** Every grain of dust knows three places: its orbit, a point on the globe, and a point of the brain. It flies from one to the other in its own time. */
export const DUST_V = `
layout(location=0) in vec4 aOrbit;  // distance, angle, height, chance
layout(location=1) in vec4 aShine;  // colour, size
layout(location=2) in vec4 aPoint;  // place in the brain, light
layout(location=3) in vec4 aFace;   // the way it faces, part + 4 * (region + 1)
uniform mat4 uSee, uLens; uniform vec3 uEye, uRegion, uGlow;
uniform float uTime, uMix, uNet, uPx, uBrain, uGlobe, uMany, uFew, uSky, uBody, uDot, uMin;
out vec4 vCol; out float vSquare;
void main() {
  float s = aOrbit.w, m = smoothstep(0., 1., clamp(uMix * 1.65 - s * .65, 0., 1.)), n = float(gl_VertexID);
  float a = aOrbit.y + uTime * .045 / pow(max(aOrbit.x, .5), 1.5);
  vec3 at = vec3(cos(a) * aOrbit.x, aOrbit.z, sin(a) * aOrbit.x);
  // the stars of the night stay where they are, the rest settles on the globe in one long spiral
  float g = smoothstep(0., 1., clamp(uNet * 1.65 - s * .65, 0., 1.)) * (1. - step(8., length(at)));
  float y = 1. - 2. * mod(n + .5, uMany) / uMany, turn = 6.2831853 * fract(mod(n, 128.) * .38196601 + floor(n / 128.) * .89164944), c = sqrt(max(0., 1. - y * y));
  vec3 d = vec3(cos(turn) * c, y, sin(turn) * c);
  float land = smoothstep(-.7, 1.25, sin(d.x * 3.1 + 2. * sin(d.y * 2.3 + .7)) + sin(d.y * 3.7 + 2. * sin(d.z * 2.9)) + sin(d.z * 2.7 + 2. * sin(d.x * 3.3 + 1.9)));
  vec3 p = mix(at, d * uGlobe * (1. + .012 * sin(s * 77.)), g) + sin(g * 3.14159) * .3 * vec3(cos(s * 31.), sin(s * 47.), sin(s * 23.));
  p = mix(p, aPoint.xyz * uBrain, m) + sin(m * 3.14159) * .4 * vec3(sin(s * 41.), .7 * cos(s * 23.), cos(s * 31.));
  vec4 v = uSee * vec4(p, 1.); gl_Position = uLens * v;
  vec3 eye = normalize(uEye - p); float f = dot(aFace.xyz, eye), rim = pow(1. - abs(f), 2.2), part = mod(aFace.w, 4.), region = floor(aFace.w * .25) - 1.;
  float body = f > 0. ? .5 + 1.25 * rim : (part > .5 ? .2 : .035) + .5 * rim * rim;
  // the region somebody asks for lights up, and the others step back
  float on = min(1., dot(uGlow, 1. - step(.5, abs(uRegion - region)))) * step(-.5, region), any = max(uGlow.x, max(uGlow.y, uGlow.z));
  body *= mix(1., f > 0. ? 2.3 : 5., on) * mix(1., .62, any * (1. - on));
  float o = dot(d, eye), ball = (.13 + .87 * land) * (o > 0. ? .3 + .5 * o + .75 * pow(1. - o, 3.) : .13 + .3 * pow(1. + o, 4.));
  float sky = (.72 + .28 * sin(uTime * (.5 + s * 1.9) + s * 91.)) * uSky * step(.0001, aShine.w);
  float px = mix(mix(aShine.w, .0125 + .008 * land, g), uDot, m) * uPx / max(.05, -v.z), see = max(px, uMin);
  vec3 col = mix(mix(aShine.rgb, vec3(.74, .7, 1.), g * .72), mix(vec3(.94, .93, 1.), vec3(1., .78, .42), on * .9), m);
  float few = n < uFew ? 1. : max(m, g);  // those that only the closer pictures need come up on their way
  vCol = vec4(col, few * mix(mix(sky, ball * uSky, g), aPoint.w * body * uBody, m) * min(1., px * px / (see * see)));
  vSquare = m * (1. - smoothstep(3., 7., see)); gl_PointSize = see;  // small ones are squares; one that flies past the eye is a soft glow
}`;
export const DUST_F = `
in vec4 vCol; in float vSquare; out vec4 o;
void main() { float d = length(gl_PointCoord * 2. - 1.); o = vec4(vCol.rgb * vCol.a * mix(smoothstep(1., .05, d), 1., vSquare), 1.); }`;

export const STAR_V = `
layout(location=0) in vec4 aAt;   // place, size
layout(location=1) in vec4 aCol;  // colour, light
layout(location=2) in vec2 aHow;  // square, halo
uniform mat4 uSee, uLens; uniform float uPx, uMin, uMax;
out vec4 vCol; out vec2 vHow; out float vPx;
void main() {
  vec4 v = uSee * vec4(aAt.xyz, 1.); gl_Position = uLens * v;
  float px = aAt.w * uPx / max(.05, -v.z), see = clamp(px, uMin, uMax);
  vCol = vec4(aCol.rgb, aCol.a * min(1., px * px / (see * see))); vHow = aHow; vPx = see; gl_PointSize = see;
}`;
export const STAR_F = `
in vec4 vCol; in vec2 vHow; in float vPx; out vec4 o;
void main() {
  vec2 q = gl_PointCoord * 2. - 1.; float d = length(q), e = max(.03, 2.2 / vPx), k = max(abs(q.x), abs(q.y));
  float at = vHow.y > .7 ? .17 : .27; float core = mix(smoothstep(at + e, at - e, d), smoothstep(.3 + e * .5, .3 - e * .5, k), vHow.x);
  float halo = pow(max(0., 1. - d), 2.8) * vHow.y;
  o = vec4((mix(vCol.rgb, vec3(1.), core * mix(.5, .25, vHow.x)) * core * 1.15 + vCol.rgb * halo) * vCol.a, 1.);
}`;

/** A thread between two places. It may bend, and it may be only partly there: that is how it grows, and how a comet flies along it. */
export const THREAD_STEPS = 24;
export const THREAD_V = `
layout(location=0) in vec4 aA;    // start, width
layout(location=1) in vec4 aB;    // end, kind: 0 thread, 1 comet
layout(location=2) in vec4 aBend; // where it bends to, from
layout(location=3) in vec4 aCa;   // colour at the start
layout(location=4) in vec4 aCb;   // colour at the end, to
uniform mat4 uSee, uLens; uniform vec3 uEye; uniform vec2 uSize; uniform float uDpr, uBall;
out vec4 vCol; out float vSide; out float vWide;
vec3 on(float t) { float u = 1. - t; return u * u * aA.xyz + 2. * u * t * aBend.xyz + t * t * aB.xyz; }
vec4 at(float t) { return uLens * uSee * vec4(on(t), 1.); }
void main() {
  float k = float(gl_VertexID / 2) / ${THREAD_STEPS}., side = float(gl_VertexID % 2) * 2. - 1., t = mix(aBend.w, aCb.a, k);
  vec4 p = at(t), q = at(t < .99 ? t + .012 : t - .012); vec2 a = p.xy / max(p.w, .05), b = q.xy / max(q.w, .05), d = (b - a) * uSize * (t < .99 ? 1. : -1.);
  float wide = aA.w * uDpr * (aB.w > .5 ? .25 + .75 * k : 1.); vec2 n = normalize(vec2(-d.y, d.x) + 1e-5) * (wide * .5 + 1.) * side;
  gl_Position = vec4(p.xy + n * 2. / uSize * p.w, p.z, p.w); if (p.w < .06 || q.w < .06) gl_Position = vec4(2., 2., 2., 1.);
  vec4 far = vec4(aCb.rgb, 0.); float fall = aB.w > .5 ? k * k : mix(1., .16, smoothstep(0., .85, t));
  // on the globe a thread grows dim where it goes behind
  vec3 w = on(t); fall *= mix(1., .16 + .84 * smoothstep(-.4, .12, dot(normalize(w), normalize(uEye - w))), uBall);
  vCol = vec4(mix(aCa.rgb, far.rgb, smoothstep(0., .6, t)), aCa.a * fall); vSide = side * (wide * .5 + 1.); vWide = wide * .5;
}`;
export const THREAD_F = `
in vec4 vCol; in float vSide; in float vWide; out vec4 o;
void main() { o = vec4(vCol.rgb * vCol.a * clamp(vWide + .5 - abs(vSide), 0., 1.) * min(1., vWide * 2. + .15), 1.); }`;

/** One circle, stretched into orbits and into the wires of the globe. */
export const RING_STEPS = 144;
export const RING_V = `
uniform mat4 uSee, uLens; uniform vec3 uAt, uU, uV, uEye, uCol; uniform vec2 uSize; uniform float uWide, uLight, uBall;
out vec4 vCol; out float vSide;
vec3 on(float k) { float a = k * 6.2831853; return uAt + uU * cos(a) + uV * sin(a); }
void main() {
  float k = float(gl_VertexID / 2) / ${RING_STEPS}., side = float(gl_VertexID % 2) * 2. - 1.; vec3 w = on(k);
  vec4 p = uLens * uSee * vec4(w, 1.), q = uLens * uSee * vec4(on(k + .004), 1.);
  vec2 d = (q.xy / max(q.w, .05) - p.xy / max(p.w, .05)) * uSize, n = normalize(vec2(-d.y, d.x) + 1e-6) * (uWide * .5 + 1.) * side;
  gl_Position = vec4(p.xy + n * 2. / uSize * p.w, p.z, p.w); if (p.w < .06) gl_Position = vec4(2., 2., 2., 1.);
  float back = uBall > .5 && dot(normalize(w), uEye - w) < 0. ? .26 : 1.;
  vCol = vec4(uCol, uLight * back); vSide = side * (uWide * .5 + 1.);
}`;
export const RING_F = `
uniform float uWide; in vec4 vCol; in float vSide; out vec4 o;
void main() { o = vec4(vCol.rgb * vCol.a * clamp(uWide * .5 + .5 - abs(vSide), 0., 1.), 1.); }`;

const FULL = `out vec2 vUv; void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
export const FULL_V = FULL;

/** Clouds: noise bent by noise. Drawn once, then only shown. */
export const CLOUD_F = `
in vec2 vUv; out vec4 o;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; mat2 r = mat2(.8, .6, -.6, .8); for (int i = 0; i < 6; i++) { s += a * noise(p); p = r * p * 2.03 + 11.7; a *= .5; } return s; }
void main() {
  vec2 p = (vUv - .5) * vec2(3.4, 2.3), z = p + 5.3;
  vec2 q = vec2(fbm(z * 1.15 + 3.1), fbm(z * 1.15 + 8.7)), r = vec2(fbm(z * 1.5 + 1.9 * q + 1.7), fbm(z * 1.5 + 1.9 * q + 9.2));
  float f = fbm(z * 1.6 + 1.7 * r), fine = fbm(z * 5.2 + 2.4 * r + 4.), g = fbm(z * .9 + 1.2 * q + 14.);
  float body = smoothstep(.37, .7, f + (fine - .5) * .3), up = smoothstep(-.05, .5, p.y + (q.x - .5) * .7);
  float veil = smoothstep(1.02, .1, length(p * vec2(.6, .93) - vec2(0., .1)) + (q.y - .5) * .5), low = smoothstep(1.05, .05, length(p * vec2(.62, 1.05) + vec2(0., .22)));
  vec3 lav = vec3(.285, .25, .415), mauve = vec3(.53, .42, .4), deep = vec3(.105, .082, .2);
  vec3 c = mix(lav, mauve, up * smoothstep(.24, .5, g + (fine - .5) * .4)) * body * (.42 + .62 * f) * veil * (.72 + .56 * fine);
  c += deep * low * low * (.3 + 1.2 * f * fine * 2.) + deep * veil * .3;
  o = vec4(c, 1.);
}`;
export const SHOW_V = `
uniform vec2 uAt, uHalf; uniform float uTurn; out vec2 vUv;
void main() { vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vUv = q * .5 + .5; vUv.x += uTurn; gl_Position = vec4(uAt + q * uHalf, 0., 1.); }`;
export const SHOW_F = `
uniform sampler2D uTex; uniform float uLight; uniform vec3 uAir; in vec2 vUv; out vec4 o;
void main() { vec2 e = smoothstep(vec2(0.), vec2(.06), vUv) * smoothstep(vec2(0.), vec2(.06), 1. - vUv); o = vec4(texture(uTex, vUv).rgb * uAir * uLight * e.x * e.y, 1.); }`;

export const DOWN_F = `
uniform sampler2D uTex; uniform vec2 uStep; uniform float uFrom; in vec2 vUv; out vec4 o;
vec3 g(float x, float y) { return texture(uTex, vUv + vec2(x, y) * uStep).rgb; }
void main() {
  vec3 c = g(0., 0.) * .25 + (g(-1., -1.) + g(1., -1.) + g(-1., 1.) + g(1., 1.)) * .125 + (g(-2., 0.) + g(2., 0.) + g(0., -2.) + g(0., 2.)) * .0625;
  float l = max(c.r, max(c.g, c.b)); o = vec4(c * (uFrom > 0. ? smoothstep(uFrom * .5, uFrom * 1.6, l) : 1.), 1.);
}`;
export const UP_F = `
uniform sampler2D uTex; uniform vec2 uStep; uniform float uLight; in vec2 vUv; out vec4 o;
vec3 g(float x, float y) { return texture(uTex, vUv + vec2(x, y) * uStep).rgb; }
void main() { o = vec4((g(0., 0.) * 4. + (g(-1., 0.) + g(1., 0.) + g(0., -1.) + g(0., 1.)) * 2. + g(-1., -1.) + g(1., -1.) + g(-1., 1.) + g(1., 1.)) / 16. * uLight, 1.); }`;
/** The last step: glow, darker edges, and the night of the page (`--ground`) under all of it, so sky and page are one surface.
 *  Behind a page the light is lower, and beside a text it goes out towards the words. Both are done here and not over the picture:
 *  dark colours laid over each other show steps. */
export const FILM_F = `
uniform sampler2D uTex, uGlow; uniform float uBloom, uSeed, uWords, uLit; uniform vec2 uMid; in vec2 vUv; out vec4 o;
const vec3 NIGHT = vec3(5., 3., 11.) / 255.;
float hash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
void main() {
  vec3 c = texture(uTex, vUv).rgb + texture(uGlow, vUv).rgb * uBloom; c = 1. - exp(-c * 1.35);
  float far = length((vUv - uMid) * vec2(1.15, 1.)), x = 1. - vUv.x;
  c *= mix(1., .55, smoothstep(.45, 1.1, far)) * mix(1., x < .38 ? .18 * smoothstep(.2, .38, x) : mix(.18, 1., smoothstep(.38, .66, x)), uWords) * uLit;
  o = vec4(NIGHT + c + (hash(vUv + uSeed) - .5) / 190., 1.);
}`;
