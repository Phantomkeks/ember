const CACHE = 'ember-' + "edf316ac576e";
const BASE = new URL('./', self.location.href);
const ASSETS = ["index.html","manifest.webmanifest","icon.svg","icon-192.png","icon-512.png","assets/index-C4IkJKhK.css","assets/index-BwJAnaQl.js"].map(path => new URL(path, BASE).href);

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('ember-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);
    // Only the app shell is cached. Supabase, credentials and user data bypass this worker.
    if (event.request.method !== 'GET' || url.origin !== BASE.origin || !url.pathname.startsWith(BASE.pathname)) return;
    if (event.request.mode === 'navigate') {
        event.respondWith(fetch(event.request).then(response => {
            if (response.ok) {
                const clone = response.clone();
                event.waitUntil(caches.open(CACHE).then(cache => cache.put(new URL('index.html', BASE).href, clone)));
            }
            return response;
        }).catch(() => caches.match(new URL('index.html', BASE).href)));
    } else if (ASSETS.includes(url.href)) {
        event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
    }
});
