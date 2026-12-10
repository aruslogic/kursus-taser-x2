const cacheName = "ipd-klia-course-admin-v10";
const assets = ["./", "./app.js?v=restored-layout", "../style.css", "../assets/taser-x2.jpg", "./manifest.webmanifest", "./icon.svg"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith("ipd-klia-course-admin-") && key !== cacheName)
    .map(key => caches.delete(key)))));
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  const relativePath = event.request.mode === "navigate" && url.pathname === new URL("./", self.registration.scope).pathname
    && url.origin === self.location.origin ? "./" : assets.find(path => new URL(path, self.registration.scope).href === url.href);
  if (!relativePath) return;
  event.respondWith(fetch(event.request).catch(async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(new URL(relativePath, self.registration.scope).href)) || Response.error();
  }));
});
