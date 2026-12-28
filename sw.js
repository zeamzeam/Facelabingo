// ┌──────────────────────────────────────────────────────────────┐
// │ CAMBIA ESTE NÚMERO CADA VEZ QUE PUBLIQUES. Es lo que hace que │
// │ los iPhone detecten que hay una versión nueva.                │
// └──────────────────────────────────────────────────────────────┘
const VERSION = '1.2.0';

const PREFIJO = 'facelabingo-';
const CACHE = PREFIJO + VERSION;
const ARCHIVOS = [
  './index.html',
  './styles.css',
  './theme.js',
  './app.js',
  './calc.js',
  './store.js',
  './fonts/syncopate-400.woff2',
  './fonts/syncopate-700.woff2',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
];

self.addEventListener('install', (e) => {
  // 'reload' evita guardar archivos viejos de la caché HTTP (GitHub Pages: 10 min).
  // Si falla un solo archivo no se instala nada y sigue la versión anterior.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // Solo las cachés de esta app: otras webs del mismo github.io comparten origen.
    for (const k of await caches.keys()) if (k.startsWith(PREFIJO) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'activar') self.skipWaiting();
  if (e.data === 'version') e.ports[0].postMessage(VERSION);
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  const esInicio = request.mode === 'navigate' && url.pathname === new URL(self.registration.scope).pathname;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(esInicio ? './index.html' : request, { ignoreSearch: true })) || fetch(request);
  })());
});
