/* Smash Runner's offline worker (filled in by tools/deploy-site.mjs).
   - The page itself: newest from the network every time the app opens, so
     every deploy shows up on its own; the saved copy only when offline.
   - The game files are versioned (?v=<hash>), so a saved copy is always
     right: they come from the cache, and only a changed file is downloaded
     again (the 5.7 MB sound file isn't re-fetched unless the sounds change). */
const KEEP = ["./","sfx-data.js?v=80d0dc3d0f","sf-anims.js?v=dc31086b66","sf-rig.js?v=04bd005fba","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/apple-touch-icon.png","icons/icon-maskable-512.png"]; // every URL this version uses, relative to the app
const CACHE = 'smash-runner';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // drop files from older versions
    const cache = await caches.open(CACHE);
    const base = new URL('./', self.registration.scope);
    const keep = new Set(KEEP.map((u) => new URL(u, base).href));
    for (const req of await cache.keys()) if (!keep.has(req.url)) await cache.delete(req);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const page = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  if (page) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-store' });
        const cache = await caches.open(CACHE);
        cache.put(new URL('./', self.registration.scope).href, fresh.clone());
        return fresh;
      } catch {
        return (await caches.match(new URL('./', self.registration.scope).href)) || Response.error();
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
    return res;
  })());
});
