// Mon'Ami Club – Service Worker: App startet sofort, Updates kommen trotzdem an, Kundendaten bleiben immer live
const V = 'ma-v11', N = '?v=11';
const CORE = ['./', 'admin.html', 'datenschutz.html', ...['app.css', 'core.js', 'malen.js', 'rad.js', 'member.js', 'vendor/buehne.js'].map(x => 'assets/' + x + N),
  'assets/vendor/qrcode.js', 'assets/img/logo.webp', 'assets/img/d/skyline.webp', 'assets/img/icon-192.png', 'assets/fonts/jost.woff2', 'assets/fonts/bodoni.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(x => new Request(x, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });

const merke = (q, r) => { if (r.ok && r.status === 200) { const c = r.clone(); caches.open(V).then(x => x.put(q, c)); } return r; };
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin || q.headers.has('range')) return; // API-Aufrufe nie cachen
  // Seiten: aus dem Netz, damit Updates ankommen. Bei schlechtem Empfang nach 2 Sekunden aus dem Speicher.
  if (q.mode === 'navigate') {
    const netz = fetch(q).then(r => merke(q, r)), alt = () => caches.match(q, { ignoreSearch: true }).then(r => r || (u.pathname.includes('/website/') ? undefined : caches.match('./')));
    e.waitUntil(netz.catch(() => {}));
    return e.respondWith(Promise.race([netz, new Promise(ja => setTimeout(ja, 2000)).then(alt).then(r => r || netz)]).catch(() => alt().then(r => r || Response.error())));
  }
  // Dateien mit Versionsnummer und Schriften ändern sich nie: direkt aus dem Speicher
  if (u.search || u.pathname.endsWith('.woff2') || u.pathname.includes('/vendor/')) return e.respondWith(caches.match(q).then(r => r || fetch(q).then(x => merke(q, x))));
  // Bilder und Rest: sofort aus dem Speicher, im Hintergrund auffrischen
  const frisch = fetch(q).then(r => merke(q, r)); e.waitUntil(frisch.catch(() => {}));
  e.respondWith(caches.match(q).then(r => r || frisch));
});
