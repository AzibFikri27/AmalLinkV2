/**
 * Service worker for the AmalLink PIC admin console.
 *
 * Only static assets are cached. Admin data comes from Firebase and must
 * never be served from a stale cache.
 */

const CACHE_NAME = 'amallink-static-v3';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.svg',
  '/icons/icon-512.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((key) => (key === CACHE_NAME ? null : caches.delete(key))))
    )
  );
  self.clients.claim();
});

function isStaticAsset(url) {
  if (url.origin !== self.location.origin) return false;
  return (
    url.pathname === '/' ||
    url.pathname === '/index.html' ||
    url.pathname === '/manifest.json' ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/assets/')
  );
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Everything else, including Firebase network calls, goes straight to the
  // network so admin data is never stale.
  if (!isStaticAsset(url)) return;

  // The app shell (index.html) is served network-first so a redeploy always
  // loads the latest hashed assets and fonts. Versioned /assets/ and /icons/
  // files are immutable, so they are served cache-first.
  const isAppShell = url.pathname === '/' || url.pathname === '/index.html';

  event.respondWith(
    (async () => {
      if (!isAppShell) {
        const cached = await caches.match(event.request);
        if (cached) return cached;
      }

      try {
        const response = await fetch(event.request);
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      } catch (err) {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        throw err;
      }
    })()
  );
});
