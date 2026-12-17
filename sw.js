/* =========================================================
   MAHI BABY — service worker
   Sirf app shell (HTML, manifest, icons) cache hota hai.
   User ki photos, Supabase API aur koi bhi cross-origin
   request kabhi cache nahi hoti.
========================================================= */
const CACHE = "mahi-shell-v3";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon-180.png"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const url of SHELL) {
      try { await cache.add(new Request(url, { cache: "reload" })); } catch (e) { /* ek file fail ho to baaki chalti rahe */ }
    }
    self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Supabase, jsDelivr, GIPHY — inhe bilkul haath nahi lagate
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf("/storage/") !== -1) return;

  // Page: pehle network (naya version turant mile), fail ho to cache
  if (req.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE);
          cache.put("./index.html", fresh.clone()).catch(() => {});
        }
        return fresh;
      } catch (e) {
        const cache = await caches.open(CACHE);
        const hit = (await cache.match("./index.html")) || (await cache.match("./"));
        return hit || Response.error();
      }
    })());
    return;
  }

  // Shell files (icons, manifest): cache-first
  if (/\.(png|jpg|jpeg|svg|webp|ico|webmanifest|css|js)$/i.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) cache.put(req, fresh.clone()).catch(() => {});
        return fresh;
      } catch (e) {
        return hit || Response.error();
      }
    })());
  }
});
