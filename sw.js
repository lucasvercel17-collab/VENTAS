// Service worker: permite instalar la app y abrirla aun sin internet.
const C = 'ventas-v3';
const FILES = ['./', 'index.html', 'config.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];
// Librerías externas que el sistema necesita: se guardan para poder abrir la app sin conexión.
const LIBS = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
  'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
  'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => Promise.all([
    ...FILES.map(f => c.add(f).catch(() => {})),
    ...LIBS.map(u => fetch(u, { mode: 'no-cors' }).then(r => c.put(u, r)).catch(() => {}))
  ])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  // Librerías externas: primero la copia guardada; si no hay, se baja y se guarda.
  if (LIBS.includes(e.request.url)) {
    e.respondWith(caches.match(e.request.url).then(m => m || fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request.url, cp)); return r; })));
    return;
  }
  if (u.origin !== location.origin) return;
  // Archivos propios: primero la red (así las actualizaciones se ven enseguida); sin conexión, la copia guardada.
  e.respondWith(
    fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; })
      .catch(() => caches.match(e.request).then(m => m || caches.match('index.html')))
  );
});
// Avisos del calendario: llegan desde el servidor aunque la app esté cerrada.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (_) { d = { title: 'Recordatorio', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Recordatorio', {
    body: d.body || '', tag: d.tag || 'recordatorio', icon: 'icon-192.png', badge: 'icon-192.png',
    requireInteraction: true, data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    return clients.openWindow(url);
  }));
});
