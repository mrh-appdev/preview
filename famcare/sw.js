/* FamCare Service Worker v2.0.0-a8.1 — showOnboarding TDZ hotfix */
const CACHE = 'famcare-v2.0.0-a8.1';
const LOCAL_CORE = [
  './',
  './index.html',
  './manifest.json',
  './m3-theme.css',
  './app.js',
  './dashboard-m3.js',
  './security-crypto.js',
  './migration.js',
  './emergency.js',
  './vaccine-schedule.js',
  './dose-priority.js',
  './baby-quicklog.js',
  './features-extra.js',
  './sync-trystero.js',
  './sw.js',
  './icon/favicon-32.png',
  './icon/apple-touch-icon.png',
  './icon/icon-192.png',
  './icon/icon-512.png',
  './vendor/react.production.min.js',
  './vendor/react-dom.production.min.js',
  './vendor/tailwindcss.js'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      for (const url of LOCAL_CORE) {
        try { await cache.add(url); } catch (e) {}
      }
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') self.skipWaiting();
  if (data.type === 'CLEAR_ALL_CACHES') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
    );
  }
});

function shellName(url) {
  const name = (url.pathname || '').split('/').pop() || '';
  return (
    name === '' ||
    name === 'index.html' ||
    name === 'm3-theme.css' ||
    name === 'app.js' ||
    name === 'dashboard-m3.js' ||
    name === 'features-extra.js' ||
    name === 'security-crypto.js' ||
    name === 'sync-trystero.js' ||
    name === 'sw.js' ||
    name === 'manifest.json' ||
    url.pathname.endsWith('/')
  );
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    event.respondWith(fetch(req).catch(() => new Response('', { status: 503 })));
    return;
  }

  const isUpdateCheck = url.searchParams.has('update_check');
  const navigate = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  const isShell = navigate || shellName(url);

  // App shell: always try network first (do not cache or fall back on explicit update checks)
  if (isShell) {
    event.respondWith((async () => {
      try {
        const net = await fetch(req.url, { cache: 'no-store', credentials: 'same-origin' });
        if (net && net.ok) {
          if (!isUpdateCheck) {
            const cache = await caches.open(CACHE);
            try { await cache.put(req, net.clone()); } catch (_) {}
            if (url.pathname.endsWith('app.js') || url.pathname.endsWith('/app.js')) {
              try {
                const clean = new Request(new URL('app.js', self.registration.scope).href, { credentials: 'same-origin' });
                await cache.put(clean, net.clone());
              } catch (_) {}
            }
            if (navigate || url.pathname.endsWith('index.html') || url.pathname.endsWith('/')) {
              try {
                const cleanIdx = new Request(new URL('index.html', self.registration.scope).href, { credentials: 'same-origin' });
                await cache.put(cleanIdx, net.clone());
                await cache.put(new Request(self.registration.scope), net.clone());
              } catch (_) {}
            }
          }
          return net;
        }
      } catch (_) {}
      if (isUpdateCheck) {
        return new Response('Offline', { status: 200, statusText: 'OK', headers: { 'X-FamCare-Offline': '1' } });
      }
      // Offline fallback (ignoreSearch so ?v=x.y.z matches precached ./file)
      const cached = await caches.match(req, { ignoreSearch: true });
      if (cached) return cached;
      if (navigate) {
        const c = await caches.match('./index.html', { ignoreSearch: true }) || await caches.match(self.registration.scope, { ignoreSearch: true });
        if (c) return c;
      }
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    })());
    return;
  }

  // Static assets: cache-first + background refresh
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const refresh = fetch(req).then((res) => {
        if (res && res.ok) {
          caches.open(CACHE).then((c) => c.put(req, res.clone())).catch(() => {});
        }
        return res;
      }).catch(() => null);
      if (cached) {
        refresh.catch(() => {});
        return cached;
      }
      return refresh.then((res) => res || new Response('Offline', { status: 503 }));
    })
  );
});
