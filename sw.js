const NAME = "madar-42d9187ad709", BOX = "madar-parcel", FILES = ["./","assets/cascadia-mono-latin-wght-normal-C3vDCgE3.woff2","assets/index-CqDALe30.css","assets/index-ouvZCnlh.js","assets/pictures-C3mLcqqt.js","assets/source-BpdDzm-F.js","assets/trial-DKN8F5d4.js","assets/vazirmatn-arabic-wght-normal-DNu_iU-z.woff2","assets/vazirmatn-latin-wght-normal-D4RNTda3.woff2","assets/world-B_GOr-XD.js","icon-180.png","icon-192.png","icon.svg","manifest.webmanifest"], SAME = { ignoreVary: true }, SHARE = new URL("./share", location).pathname;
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
