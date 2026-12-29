// Mon'Ami Club – Service Worker: App-Dateien offline, Daten immer live
const V = 'ma-v7';
const CORE = ['./', 'index.html', 'admin.html', 'datenschutz.html', 'assets/app.css', 'assets/core.js', 'assets/lotto.js', 'lotto-live.html', 'assets/member.js', 'assets/admin.js',
  'assets/vendor/qrcode.js', 'assets/vendor/confetti.js', 'assets/img/logo-trim.png', 'assets/img/icon-192.png',
  'assets/fonts/inter-latin-400-normal.woff2', 'assets/fonts/inter-latin-600-normal.woff2', 'assets/fonts/inter-latin-700-normal.woff2',
  'assets/fonts/inter-latin-800-normal.woff2', 'assets/fonts/bebas-neue-latin-400-normal.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // API-Aufrufe nie cachen
  // Network first, Cache als Fallback → Updates kommen sofort an
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('./'))));
});
