// Guarda la app entera para abrirla sin conexión. Las colecciones (rivales, problemas, maestros) se guardan según se usan.
// VERSION, DATOS y FICHEROS los rellena armar.mjs.
const VERSION = '__VERSION__', DATOS = '__DATOS__', FICHEROS = __FICHEROS__, GRANDE = /\/(maia|problemas|maestros)\/[^/]+$/;
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHEROS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== VERSION && k !== DATOS && k.startsWith('maestro-')).map(k => caches.delete(k)))).then(() => self.clients.claim())));
async function grande(r) { const c = await caches.open(DATOS), ya = await c.match(r, { ignoreSearch: true }); if (ya) return ya; const n = await fetch(r); if (n.ok) await c.put(r, n.clone()).catch(() => {}); return n; }
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; if (GRANDE.test(u.pathname)) return e.respondWith(grande(e.request));
  e.respondWith(caches.open(VERSION).then(async c => (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) ?? fetch(e.request)));
});
