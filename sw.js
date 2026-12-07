// Schock Doof – Service Worker
// Cache-Name hochzählen → alter Cache wird beim nächsten Start verworfen
const CACHE_NAME = 'schockdoof-v6000';

const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './dice.mp3',
  './apple-touch-icon.png',
  './favicon-16.png',
  './favicon-32.png',
];

// ── Install: Shell cachen ────────────────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

// ── Activate: alte Caches löschen + alle Clients neu laden ──────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then(clients => clients.forEach(c => c.postMessage({ type: 'SW_UPDATED' })))
  );
});

// ── Fetch: Cache-First für Shell, Network-First für Firebase/Spotify ─────────
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Firebase, Spotify, googleapis → immer Netz
  if (
    url.hostname.includes('firebaseio.com') ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('spotify.com') ||
    url.hostname.includes('gstatic.com')
  ) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Alles andere: Cache-First
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        // Nur erfolgreiche Antworten cachen
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      });
    })
  );
});

// ── Messages ─────────────────────────────────────────────────────────────────
self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data === 'CLEAR_CACHE') {
    caches.delete(CACHE_NAME);
  }
});
