'use strict';

const CACHE_NAME = 'pocketcards-pwa-v7.6.21';
/* Runtime precache only — no design source (icon-source) or oversized 1024px asset */
/* Asset query params MUST match index.html (?v=7.6.21) to avoid mixed shell/editor loads */
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest?v=7.6.21',
  './favicon.ico',
  './styles/tokens.css?v=7.6.21',
  './styles/components.css?v=7.6.21',
  './src/ui-components.js?v=7.6.21',
  './src/tasks-hub.js?v=7.6.21',
  './src/project-map.js?v=7.6.21',
  './src/table-export.js?v=7.6.21',
  './vendor/tiptap-note-editor.js?v=7.6.21',
  './vendor/cytoscape.min.js?v=7.6.21',
  './icons/icon-32.png',
  './icons/icon-120.png',
  './icons/icon-152.png',
  './icons/icon-167.png',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  // Wait for user confirmation via SKIP_WAITING message to avoid half-old/half-new state.
  // Do not swallow errors: a failed precache must abort install rather than leave a partial cache.
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL.map((u) => new Request(u, { cache: 'reload' }))))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  const isShell = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');
  const isCodeOrManifest = /\.(js|css|webmanifest)$/i.test(url.pathname);

  // HTML / navigation: network-first so new deploys are not trapped in cache.
  if (isShell) {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          const key = (req.mode === 'navigate' || url.pathname.endsWith('/')) ? './index.html' : req;
          caches.open(CACHE_NAME).then((cache) => cache.put(key, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(req).then((c) => c || caches.match('./index.html')))
    );
    return;
  }

  // Versioned JS / CSS / webmanifest: network-first (cache fallback) so new HTML never pairs with stale code.
  if (isCodeOrManifest) {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(req).then((c) => c || new Response('', { status: 503, statusText: 'Offline' })))
    );
    return;
  }

  // Other static assets (icons, favicon): cache-first, network fallback
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => new Response('', { status: 503, statusText: 'Offline' }));
    })
  );
});

self.addEventListener('message', (event) => {
  const type = event.data && event.data.type;
  if (type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (type === 'CLEAR_CACHES') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
    );
  }
});
