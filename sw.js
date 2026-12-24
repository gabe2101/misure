// Offline: prima la rete (così gli aggiornamenti arrivano), se manca la copia salvata.
const CACHE = 'misure-v5';
const FILES = ['./', 'index.html', 'apple-style.css', 'style.css', 'app.js', 'calc.js', 'disegni.js', 'store.js', 'surprise.js', 'vault.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then(async (c) => {
  await c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
  await c.add('memories.enc.json').catch(() => {});
  await self.skipWaiting();
})));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((res) => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return res;
  }).catch(async () => (await caches.match(e.request)) || Response.error()));
});
