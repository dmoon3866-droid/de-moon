// Offline support: try the network first so updates arrive, fall back to the cache.
const CACHE = 'demoon-v8';
const FILES = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'favicon.ico', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/logo.webp', 'icons/splash.webp',
  'assets/demoon_male.glb', 'assets/demoon_female.glb', 'assets/de_moon_plaza_scene.glb',
  ...['property', 'rooms', 'nav', 'gltf', 'online', 'activities', 'game', 'engine', 'world', 'models', 'economy', 'data', 'transport', 'careers', 'towns', 'icons'].map(n => `js/${n}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
