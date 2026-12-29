// Service worker: keeps the games on the phone, so they start fast and also work offline.
// Our own files: answer from the store at once and fetch a fresh copy in the background (the next start gets it).
// Libraries and fonts from other sites: from the store, or fetched once and then stored.
// Raise VERSION when a change must reach everyone at once.
const VERSION = 'spiele-v1';
const GAMES = ['spiele-rallye', 'messer-salto', 'affenflucht', 'donut-flucht', 'katz-und-duesenmaus', 'katzen-kart', 'boba-nyan-cafe',
  'fischfang', 'schaedlings-alarm', 'naschmonster-kart', 'naschmonster-fahrt', 'naschmonster-sprint', 'tic-tac-toe', 'nachtaufzug'];
const OWN = ['./', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png', 'icons/icon-32.png',
  ...GAMES.flatMap(g => [g + '/', g + '/vorschau.jpg'])];
const LIBS = ['https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(OWN);
    for (const u of LIBS) { try { const r = await fetch(u, { mode: 'cors' }); if (r.ok) await c.put(u, r); } catch (err) {} }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return;
  const own = url.origin === self.location.origin;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const hit = await c.match(req, { ignoreSearch: own });
    if (own) {
      const fresh = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
      if (hit) { e.waitUntil(fresh); return hit; }
      return (await fresh) || (req.mode === 'navigate' && await c.match('./')) || Response.error();
    }
    if (hit) return hit;
    try { const r = await fetch(req); if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }
    catch (err) { return Response.error(); }
  })());
});
