// Service worker mínimo: guarda la "carcasa" de la app para que abra rápido.
// Los datos siempre se piden a Supabase (red), nunca se sirven de caché.
const CACHE = 'cocina-v15';
const BASE = ['./', 'index.html', 'estilo.css', 'app.js', 'deporte.js', 'config.js', 'manifest.webmanifest', 'icono.svg', 'icono-192.png', 'icono-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); return r }).catch(() => caches.match(e.request)));
});
