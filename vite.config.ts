/// <reference types="vitest/config" />
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

/** What the page may load and whom it may talk to: itself, GitHub, and pictures of references. Nothing else can run or be called. */
const RULES = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' blob: data: https:",
  "connect-src https://api.github.com",
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");
const guard = (): Plugin => ({
  name: "guard",
  transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: RULES }, injectTo: "head-prepend" }],
});

/**
 * Writes the small program that keeps the site itself (never the memory) in the browser, so that it opens without a connection.
 * It also takes what the share menu of a phone sends, which no static host can: the parcel waits in a box of its own until src/state/parcel.ts opens it.
 */
const offline = (): Plugin => ({
  name: "offline",
  generateBundle(_, bundle) {
    const files = [
      // the files of an empty memory are asked for once in a lifetime, and only with a connection
      ...Object.entries(bundle)
        .filter(([, f]) => !(f.type === "chunk" && f.facadeModuleId?.includes("/starter/")))
        .map(([f]) => f)
        .filter((f) => !f.endsWith(".map") && f !== "index.html" && f !== "licenses.txt"),
      ...readdirSync("public").filter((f) => f !== "icon-512.png"),
    ].sort();
    const mark = createHash("sha256")
      .update(JSON.stringify([files, Object.values(bundle).map((f) => (f.type === "chunk" ? f.code : String(f.source).length))]))
      .digest("hex")
      .slice(0, 12);
    this.emitFile({
      type: "asset",
      fileName: "sw.js",
      source: WORKER.replace("__FILES__", JSON.stringify(["./", ...files])).replace("__MARK__", mark),
    });
  },
});
const WORKER = `const NAME = "madar-__MARK__", BOX = "madar-parcel", FILES = __FILES__, SAME = { ignoreVary: true }, SHARE = new URL("./share", location).pathname;
self.addEventListener("install", (e) => { e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith("madar-") && k !== NAME && k !== BOX).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
async function receive(request) {
  const f = await request.formData(), pictures = f.getAll("pictures").filter((x) => typeof x !== "string" && x.type.startsWith("image/")).slice(0, 12), word = (k) => String(f.get(k) ?? "").slice(0, 4000);
  await caches.delete(BOX); const box = await caches.open(BOX);
  await Promise.all(pictures.map((x, i) => box.put("./parcel/" + i, new Response(x, { headers: { "Content-Type": x.type, "X-Name": encodeURIComponent(x.name || "") } }))));
  await box.put("./parcel/words", new Response(JSON.stringify({ title: word("title"), text: word("text"), url: word("url"), n: pictures.length })));
  return Response.redirect("./#/share", 303);
}
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method === "POST" && u.origin === location.origin && u.pathname === SHARE) { e.respondWith(receive(e.request)); return; }
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // the page itself comes from the network whenever there is one, so that a new version is seen at once
  if (e.request.mode === "navigate") { e.respondWith(fetch(e.request).catch(() => caches.match("./", SAME))); return; }
  e.respondWith(caches.match(e.request, SAME).then((had) => had ?? fetch(e.request)));
});
`;

/** The site carries other people's work, two typefaces among it. Their terms ask to be passed on with it. */
const thanks = (): Plugin => ({
  name: "thanks",
  generateBundle() {
    const names = Object.keys((JSON.parse(readFileSync("package.json", "utf8")) as { dependencies: Record<string, string> }).dependencies);
    this.emitFile({
      type: "asset",
      fileName: "licenses.txt",
      source: names
        .map((n) => `${n}\n${"=".repeat(n.length)}\n\n${readFileSync(`node_modules/${n}/LICENSE`, "utf8").trim()}\n`)
        .join("\n\n"),
    });
  },
});

/** One page with the invented projects, to look at before there is a key. It stands alone, so it asks for no icon and no manifest. */
const preview = (): Plugin => ({
  name: "preview",
  enforce: "pre",
  // nobody starts a memory of their own from here, so the program of a memory stays out: it is as large as half the page
  load: (id) => (/\/starter\/system\/tools\/.*\?raw/.test(id) ? 'export default ""' : undefined),
  // the place it is published takes this sign, which one library looks for, as a file that was damaged on the way
  generateBundle(_, bundle) {
    for (const f of Object.values(bundle)) if (f.type === "chunk") f.code = f.code.replaceAll("\uFFFD", "\\uFFFD");
  },
  transformIndexHtml: (html) =>
    html
      .replace(/\s*<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*>/g, "")
      .replace("<title>مدار</title>", `<title>مدار، نسخة للتجربة</title>\n    <meta name="claude:search" content="${ABOUT}" />`),
});
const ABOUT =
  "موقع عربي هادئ يدير منه القارئ ذاكرته المشتركة مع المساعدين. المجرة لمشاريعه، والعقل لمعرفته وقواعده وهوياته البصرية، والشبكة للوكلاء وما أنجزوه. يجيب عن سؤال واحد في كل مرة، ويعتمد ما اقتُرح عليه أو يرفضه، ويجهّز محادثة جديدة بما تحتاجه المهمة وحده. خلف الكلام مشهد ثلاثي الأبعاد لكل قسم. المشاريع في هذه النسخة متخيلة.";

const BANNER = `#!/usr/bin/env node
// أداة الذاكرة المشتركة. مبنية من كود الموقع (tool/ و src/core/)، فلا تعدّلها هنا.
// الاستعمال: node system/tools/memory.mjs help
//
// فيها مكتبة yaml، وهذه رخصتها:
${readFileSync("node_modules/yaml/LICENSE", "utf8")
  .trim()
  .split("\n")
  .map((l) => `// ${l}`.trimEnd())
  .join("\n")}`;

// Relative addresses: the same build works at the root of a domain and under /<repository>/ on GitHub Pages.
export default defineConfig(({ mode, command }) => {
  const solo = mode === "solo";
  // the command line of a memory: one file that any assistant can run where Node is, with nothing to install
  if (mode === "tool")
    return {
      build: {
        ssr: "tool/main.ts",
        outDir: "starter/system/tools",
        emptyOutDir: false,
        copyPublicDir: false,
        target: "node18",
        minify: false,
        rollupOptions: { output: { entryFileNames: "memory.mjs", banner: BANNER } },
      },
      ssr: { noExternal: true },
    };
  return {
    base: "./",
    plugins: solo ? [preview(), viteSingleFile()] : command === "build" ? [guard(), thanks(), offline()] : [],
    oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
    build: {
      target: "es2022",
      outDir: solo ? "solo" : "dist",
      chunkSizeWarningLimit: 900,
      modulePreload: { polyfill: false },
      ...(solo ? { copyPublicDir: false } : { assetsInlineLimit: 0 }),
    },
    server: { port: 5199, strictPort: true },
    preview: { port: 5198, strictPort: true },
    test: { include: ["tests/**/*.test.ts"], setupFiles: ["tests/setup.ts"], env: { TZ: "Asia/Riyadh" } },
  };
});
