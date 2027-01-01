/* Lorufy Service Worker: speichert nur die App-Dateien, nie Spotify-Anfragen. */
const CACHE = 'lorufy-v7';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'css/styles.css',
  'js/app.js', 'js/errbox.js', 'js/config.js', 'js/auth.js', 'js/api.js', 'js/store.js', 'js/util.js', 'js/icons.js',
  'js/nav.js', 'js/ui.js', 'js/player.js', 'js/queue.js', 'js/add.js', 'js/devices.js', 'js/info.js', 'js/podcasts.js', 'js/demo.js',
  'js/inbox.js', 'js/mini.js', 'js/webplayer.js', 'js/pull.js',
  'fonts/outfit-latin.woff2', 'fonts/outfit-latin-ext.woff2',
  'assets/icon.svg', 'assets/icon-180.png', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/login-cover.svg'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.searchParams.has('code') || url.searchParams.has('error')) return; // Login-Rückkehr nie zwischenspeichern
  // Zuerst aus dem Cache antworten, im Hintergrund erneuern.
  e.respondWith(
    caches.open(CACHE).then(async cache => {
      const hit = await cache.match(req, { ignoreSearch: true });
      const fresh = fetch(req).then(res => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => hit);
      return hit || fresh;
    })
  );
});
