const CACHE = 'orbitlearn-v14-question-banks';
const ASSETS = [
  './', 'index.html', 'styles.css', 'config.js', 'approved-sources.js', 'cloud-service.v2.js', 'premium-content.js',
  'data.js', 'past-papers.js', 'app.js', 'math-blackboard.js', 'manifest.webmanifest', 'icon.svg', 'sidebar-bg.png'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  // Only cache this app's own files; API and auth calls go straight to the network.
  if (new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copy)).catch(() => {});
        }
        return response;
      })
      // index.html loads assets as app.js?v=36 etc., so match the precached copy without the query.
      .catch(() => caches.match(event.request).then(hit => hit || caches.match(event.request, { ignoreSearch: true })))
  );
});
