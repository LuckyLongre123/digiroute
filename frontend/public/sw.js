/**
 * DigiRoute Service Worker (PWA Offline Support)
 *
 * Implements offline caching for static assets, icons, and document routes.
 */

const CACHE_NAME = 'digiroute-pwa-v1';

const STATIC_PRECACHE = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/android-chrome-192x192.png',
  '/android-chrome-512x512.png',
  '/apple-touch-icon.png',
  '/favicon.ico',
  '/logo-transparent.png',
];

const OFFLINE_HTML =
  '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><title>Offline | DigiRoute</title><meta name="viewport" content="width=device-width, initial-scale=1"/><style>body{font-family:sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#fff;color:#0f172a;text-align:center;padding:20px}h1{font-size:20px;margin-bottom:8px}p{color:#64748b;font-size:14px;max-width:320px}</style></head><body><h1>You are offline</h1><p>DigiRoute offline tracking is active. Check your internet connection to access real-time route data.</p></body></html>';

function createOfflineResponse() {
  return new Response('Offline', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

async function safeCacheMatch(request) {
  try {
    return await caches.match(request);
  } catch {
    return undefined;
  }
}

function safeCachePut(request, response) {
  if (!response || response.status !== 200) return;
  const responseClone = response.clone();
  caches
    .open(CACHE_NAME)
    .then((cache) => cache.put(request, responseClone))
    .catch(() => {});
}

async function handleNavigationRequest(request) {
  try {
    const response = await fetch(request);
    safeCachePut(request, response);
    return response;
  } catch {
    const cachedResponse = await safeCacheMatch(request);
    if (cachedResponse) return cachedResponse;

    const fallback = await safeCacheMatch('/');
    if (fallback) return fallback;

    return new Response(OFFLINE_HTML, {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }
}

async function handleStaticAssetRequest(request) {
  const cachedResponse = await safeCacheMatch(request);
  const networkPromise = fetch(request)
    .then((networkResponse) => {
      safeCachePut(request, networkResponse);
      return networkResponse;
    })
    .catch(() => cachedResponse || createOfflineResponse());

  return cachedResponse || networkPromise;
}

async function handleDefaultRequest(request) {
  try {
    return await fetch(request);
  } catch {
    const cachedResponse = await safeCacheMatch(request);
    return cachedResponse || createOfflineResponse();
  }
}

// 1. Install: Precache core static shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_PRECACHE))
      .then(() => self.skipWaiting())
      .catch((err) => {
        console.warn('[SW] Pre-cache failed during install:', err);
      })
  );
});

// 2. Activate: Clean up previous cache versions
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

// 3. Fetch: Network-first for navigations; Cache-first for static assets; bypass cross-origin
self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.origin !== self.location.origin) return;

  // Bypass API routes, Next.js internal HMR/dev endpoints, and admin actions
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/_next/webpack-hmr') ||
    url.pathname.includes('__nextjs')
  ) {
    return;
  }

  // HTML Navigation Requests: Network-first with cache fallback
  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(handleNavigationRequest(request));
    return;
  }

  // Static Assets (Scripts, Styles, Fonts, Images): Cache-first with background network refresh
  if (
    request.destination === 'style' ||
    request.destination === 'script' ||
    request.destination === 'image' ||
    request.destination === 'font' ||
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/')
  ) {
    event.respondWith(handleStaticAssetRequest(request));
    return;
  }

  // Default: Network with cache fallback
  event.respondWith(handleDefaultRequest(request));
});
