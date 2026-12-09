// Glidar offline cache.
// Pages, scripts and data: network first, stored copy when offline. Photos and icons: stored copy first, refreshed in the background.
// version.json and anything on other servers (live traffic, tiles) are never cached here.
const CACHE = 'glidar-v1';

self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'preload' && Array.isArray(d.urls)) {
    e.waitUntil((async () => {
      const c = await caches.open(CACHE);
      for (const u of d.urls) {
        try {
          const k = new URL(u); const key = k.origin + k.pathname;
          if (!d.refresh && await c.match(key)) continue;
          const r = await fetch(u, { cache: 'no-cache' });
          if (r.ok) await c.put(key, r);
        } catch (err) { /* offline or blocked: try again next visit */ }
      }
    })());
  }
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/version.json')) return;
  const key = url.origin + url.pathname; // ignore ?v= cache-busting
  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    e.respondWith((async () => {
      try {
        // always ask the server whether the page changed (the browser may otherwise reuse a copy for up to 10 min)
        const r = await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
        // a followed redirect (glidar.org/test -> /test/) can't be handed to the browser as is: send the redirect itself
        if (r.redirected) return Response.redirect(r.url, 302);
        if (r.ok) (await caches.open(CACHE)).put(key, r.clone());
        return r;
      } catch (err) {
        return (await caches.match(key)) || (await caches.match(url.origin + url.pathname.replace(/[^/]*$/, ''))) || Response.error();
      }
    })());
    return;
  }
  if (!/\.(png|jpe?g|webp|svg|gif)$/i.test(url.pathname)) {
    // scripts and data: fresh when online (4 s), stored copy when offline
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const r = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))]);
        if (r.ok) c.put(key, r.clone());
        return r;
      } catch (err) {
        return (await c.match(key)) || fetch(req).catch(() => Response.error());
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(key);
    const net = fetch(req).then(r => { if (r.ok) c.put(key, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || Response.error();
  })());
});
