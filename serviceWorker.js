const CACHE_NAME = 'cgpa-calculator-v44';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/quick-cgpa/',
  '/expected-marks/',
  '/all-semester-cgpa/',
  '/target-cgpa/',
  '/contributors/',
  '/college/anna-university.html',
  '/college/ktu.html',
  '/college/srm.html',
  '/college/vtu.html',
  '/college/manipal.html',
  '/src/css/vendor/pico.min.css',
  '/src/css/app.css?v=31',
  '/src/js/app.js?v=38',
  '/src/js/math.js?v=2',
  '/src/js/universities.js?v=2',
  '/src/js/analytics.js?v=29',
  '/src/js/ads-manager.js?v=28',
  '/src/js/ad-slot-collapse.js',
  '/src/js/promos.js?v=4',
  '/src/js/color-tile-funnel.js?v=3',
  '/manifest/vit.json',
  '/manifest/anna.json',
  '/manifest/ktu.json',
  '/manifest/srm.json',
  '/manifest/vtu.json',
  '/manifest/manipal.json',
  '/src/images/icons/favicon.png',
  '/src/images/icons/icon-96x96.png',
  '/src/images/icons/icon-256x256.png',
  '/src/images/icons/icon-512x512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith('cgpa-calculator-') && key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;

  const isStaticAsset =
    requestUrl.pathname.startsWith('/src/') || requestUrl.pathname.startsWith('/manifest/');

  if (isStaticAsset) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(event.request).then((cachedResponse) => {
          const networkPromise = fetch(event.request)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
                cache.put(event.request, networkResponse.clone());
              }
              return networkResponse;
            })
            .catch(() => null);

          if (cachedResponse) {
            event.waitUntil(networkPromise);
            return cachedResponse;
          }

          return networkPromise.then((networkResponse) => {
            if (networkResponse) return networkResponse;
            return caches.match(event.request, { ignoreSearch: true });
          });
        })
      )
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          const normalizedKey = `${requestUrl.origin}${requestUrl.pathname}`;
          caches.open(CACHE_NAME).then((cache) => cache.put(normalizedKey, responseToCache));
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});
