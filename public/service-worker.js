const CACHE_PREFIX = 'arabic-quizzes-cache-';
const CACHE_VERSION = '__BUILD_HASH__';
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

const PRECACHE_URLS = [
  /* __PRECACHE_URLS__ */
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/og-image.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => {
        const uniqueUrls = Array.from(new Set(PRECACHE_URLS));
        return Promise.allSettled(
          uniqueUrls.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)
          )
        );
      })
      .then(() => {
        if (!self.registration || !self.registration.active) {
          return self.skipWaiting();
        }
        return undefined;
      })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME) {
              return caches.delete(key);
            }
            return Promise.resolve(false);
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data.type === 'GET_CACHE_STATUS' && event.ports && event.ports[0]) {
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.keys())
      .then((keys) => {
        event.ports[0].postMessage({
          cacheName: CACHE_NAME,
          cachedCount: keys.length,
        });
      })
      .catch(() => {
        event.ports[0].postMessage({
          cacheName: CACHE_NAME,
          cachedCount: 0,
        });
      });
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' && request.method !== 'HEAD') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/service-worker.js') return;

  // Connectivity verification probe requests must bypass cache cleanly
  if (url.searchParams.has('ping') || request.cache === 'no-store') {
    event.respondWith(
      fetch(request).catch(() => new Response('', { status: 503, statusText: 'Offline' }))
    );
    return;
  }

  // Only GET requests are stored in Cache API
  if (request.method !== 'GET') return;

  // Offline-First Navigation: serve cached app shell immediately if available,
  // and revalidate in the background when network is reachable.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedShell = (await cache.match('/index.html')) || (await cache.match('/'));

        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              const clone = response.clone();
              cache.put('/index.html', clone).catch(() => undefined);
            }
            return response;
          })
          .catch(() => null);

        if (cachedShell) {
          event.waitUntil(networkFetch);
          return cachedShell;
        }

        const liveResponse = await networkFetch;
        if (liveResponse) return liveResponse;

        return new Response(
          '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>اختبارات عربية — غير متصل</title><body style="font-family:sans-serif;text-align:center;padding:3rem;background:#f8fafc;color:#0f172a"><h1>أنت غير متصل بالإنترنت</h1><p>يرجى فتح التطبيق مرة واحدة مع توفر الإنترنت ليتم حفظ الملفات والأسئلة، وبعدها سيعمل التطبيق كاملاً دون إنترنت.</p></body></html>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      })()
    );
    return;
  }

  // Same-origin static assets (JS, CSS, icons, manifest): Cache-First for Android speed
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => new Response('', { status: 504, statusText: 'Offline' }));
    })
  );
});
