const CACHE_NAME = 'quran-pwa-v1';
const ASSETS = [
  './index.html',
  './style.css',
  './app.js',
  './quran.js',
  './prayer.js',
  './tasbih.js',
  './bookmarks.js',
  './manifest.json',
  './images/favicon.png'
];

// Install Event - cache the app shell
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Service Worker] Caching App Shell');
      return cache.addAll(ASSETS);
    }).then(() => self.skipWaiting())
  );
});

// Activate Event - clean old caches
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('[Service Worker] Clearing Old Cache', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch Event - cache first for static assets, network first / stale-while-revalidate for APIs
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);

  // If fetching Quran API or Prayer Times API, use Network-First and fallback to Cache
  if (url.origin.includes('alquran.cloud') || url.origin.includes('aladhan.com')) {
    e.respondWith(
      caches.open('api-cache').then((cache) => {
        return fetch(e.request)
          .then((response) => {
            cache.put(e.request, response.clone());
            return response;
          })
          .catch(() => {
            return cache.match(e.request);
          });
      })
    );
  } else {
    // For static files, use Cache-First / Stale-While-Revalidate
    e.respondWith(
      caches.match(e.request).then((cachedResponse) => {
        if (cachedResponse) {
          // Fetch in background to update cache
          fetch(e.request).then((networkResponse) => {
            if (networkResponse.status === 200) {
              caches.open(CACHE_NAME).then((cache) => cache.put(e.request, networkResponse));
            }
          }).catch(() => {/* Ignore network failure offline */});
          return cachedResponse;
        }
        return fetch(e.request);
      })
    );
  }
});
