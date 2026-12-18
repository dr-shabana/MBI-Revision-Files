const CACHE_NAME = 'mbi-revision-hub-v2';
const CORE_ASSETS = [
  './',
  './index.html',
  './modules.json',
  './manifest.json'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(CORE_ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  // Network-first so fresh modules/updates arrive immediately, with full offline cache fallback
  event.respondWith(
    fetch(event.request).then(function (networkResp) {
      if (networkResp && networkResp.status === 200 && networkResp.type === 'basic') {
        const copy = networkResp.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(event.request, copy);
        }).catch(function () {});
      }
      return networkResp;
    }).catch(function () {
      return caches.match(event.request).then(function (cached) {
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return new Response('Offline resource not cached yet.', { status: 503, statusText: 'Offline' });
      });
    })
  );
});
