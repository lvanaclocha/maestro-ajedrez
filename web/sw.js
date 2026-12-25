// Guarda la app entera para abrirla sin conexión. VERSION y FICHEROS los rellena armar.mjs.
const VERSION = '__VERSION__', FICHEROS = __FICHEROS__;
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHEROS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== VERSION && k.startsWith('maestro-')).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c => (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) ?? fetch(e.request)));
});
