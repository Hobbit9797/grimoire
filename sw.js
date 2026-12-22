/* Service Worker: macht das Grimoire offline verfügbar */
const CACHE = 'grimoire-v10';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'css/app.css',
  'vendor/vue.global.prod.js', 'vendor/vuetify.min.js', 'vendor/vuetify.min.css',
  'vendor/css/materialdesignicons.min.css', 'vendor/fonts/materialdesignicons-webfont.woff2',
  'js/messages.js', 'js/i18n.js', 'js/data.js', 'js/store.js', 'js/app.js',
  'js/components/grimoire.js', 'js/components/setup.js', 'js/components/night.js',
  'js/components/day.js', 'js/components/dialogs.js', 'js/components/invite.js',
  'js/net.js', 'js/player.js', 'vendor/peerjs.min.js', 'vendor/qrcode.js',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Netzwerk zuerst (für Updates), bei Offline aus dem Cache
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Nur eigene Dateien cachen (nicht den PeerJS-Vermittlungsserver)
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
