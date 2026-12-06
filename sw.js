/* FretGrid service worker — app-shell cache for iOS Safari, Firefox, and Chromium. */
const CACHE = "fretgrid-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./js/tabs.js",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const isNav = req.mode === "navigate" || req.destination === "document";

    if (isNav) {
      try {
        const fresh = await fetch(req);
        cache.put("./index.html", fresh.clone()).catch(() => {});
        return fresh;
      } catch (_) {
        return (await cache.match("./index.html")) || (await cache.match("./")) || Response.error();
      }
    }

    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) {
      event.waitUntil(updateCache(cache, req));
      return cached;
    }
    try {
      const fresh = await fetch(req);
      cache.put(req, fresh.clone()).catch(() => {});
      return fresh;
    } catch (err) {
      throw err;
    }
  })());
});

async function updateCache(cache, req) {
  try {
    const fresh = await fetch(req);
    await cache.put(req, fresh.clone());
  } catch (_) { /* offline */ }
}
