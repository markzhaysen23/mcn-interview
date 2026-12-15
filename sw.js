const V = 'fcd-sb-v7'; // bump this number whenever you change index.html or config.js
const FILES = ['./', './index.html', './config.js', './manifest.json', './pdf-lib.min.js', './faced.js', './notice.js', './FACED_FORM.pdf', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== location.origin) return;   // never cache Supabase calls
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r ||
    fetch(e.request).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(e.request, cp)); return res; })
      .catch(() => caches.match('./index.html'))));
});
