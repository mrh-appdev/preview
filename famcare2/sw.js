/* FamCare SW — Phase 3 */
const CACHE = 'famcare-v4.4.2';
const LOCAL_CORE = [
  './',
  './index.html',
  './manifest.json',
  './css/famcare.css',
  './css/famcare-p2.css',
  './css/famcare-p3.css',
  './css/famcare-p4.css',
  './css/famcare-pastel.css',
  './css/famcare-app.css',
  './dist/coreui-liquid-glass.bundle.css',
  './dist/coreui-liquid-glass.components.css',
  './dist/coreui-liquid-glass.layouts.css',
  './dist/coreui-liquid-glass.bundle.js',
  './dist/coreui-liquid-glass.widgets.js',
  './dist/icons/indigo-192.svg',
  './dist/icons/indigo-512-maskable.svg',
  './dist/icons/indigo-192.png',
  './dist/icons/indigo-512.png',
  './dist/icons/indigo-512-maskable.png',
  './vendor/chart.umd.min.js',
  './js/kit-adapter.js',
  './js/i18n.js',
  './js/utils.js',
  './js/data.js',
  './js/store.js',
  './js/router.js',
  './js/pages/today.js',
  './js/pages/settings.js',
  './js/pages/forms.js',
  './js/pages/quick-log.js',
  './js/pages/member.js',
  './js/pages/meds.js',
  './js/pages/care.js',
  './js/pages/health.js',
  './js/pages/unlock.js',
  './js/pages/backup.js',
  './js/pages/print.js',
  './js/illustrations.js',
  './js/app.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.allSettled(LOCAL_CORE.map(function (url) {
        return cache.add(url);
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE; }).map(function (k) {
          return caches.delete(k);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') {
    event.respondWith(fetch(req).catch(function () {
      return new Response('', { status: 503, statusText: 'Service Unavailable' });
    }));
    return;
  }

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    event.respondWith(fetch(req).catch(function () {
      return new Response('', { status: 503, statusText: 'Service Unavailable' });
    }));
    return;
  }

  const accept = req.headers.get('accept') || '';
  const isNav = req.mode === 'navigate' || accept.indexOf('text/html') !== -1;

  if (isNav) {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, clone); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (cached) {
          if (cached) return cached;
          return caches.match('./index.html').then(function (fallback) {
            return fallback || new Response('<!DOCTYPE html><html><body><h1>Offline</h1></body></html>', {
              status: 200,
              headers: { 'Content-Type': 'text/html' }
            });
          });
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(function (cached) {
      const fetchPromise = fetch(req).then(function (res) {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, clone); });
        }
        return res;
      }).catch(function () {
        return cached || new Response('', { status: 503, statusText: 'Service Unavailable' });
      });
      return cached || fetchPromise;
    })
  );
});
