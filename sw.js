const CACHE_NAME = 'vittahub-v84';
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/css/tokens.css',
  '/css/app.css',
  '/js/splash.js',
  '/js/core.js',
  '/js/inicio.js',
  '/js/financas.js',
  '/js/saude.js',
  '/js/notas.js',
  '/js/melinda.js',
  '/js/ui.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // Network-First real: força revalidação na Vercel sem ficar preso no cache HTTP do navegador
  const reqSemCacheHttp = new Request(event.request, { cache: 'no-cache' });

  event.respondWith(
    fetch(reqSemCacheHttp)
      .then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
