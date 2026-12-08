/* Service worker: offline app shell.
   Bump CACHE_VERSION whenever you change any cached file. */
const CACHE_VERSION = 'v45';
const CACHE = 'my-daily-timetable-' + CACHE_VERSION;
const SHELL = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'heroes.js',
  'sync.js',
  'config.js',
  'vendor/supabase.js',
  'manifest.json',
  'images/manutd-logo.webp',
  'images/ultraman-logo.webp',
  'fonts/barlow-condensed-700.woff2',
  'fonts/barlow-condensed-800.woff2',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('my-daily-timetable-') && k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Page loads: network first (fresh when online), cached shell when offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('index.html', copy));
          return res;
        })
        .catch(() => caches.match('index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // Static assets: network first so HTML/CSS/JS never get out of sync after an update;
  // the cached copy is used when offline.
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});




















/* ---------- reminders (Web Push) ----------
   The send-reminders Edge Function pushes {title, body, tag, url}; this shows it even when the app is closed. */
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil(
    self.registration.showNotification(d.title || 'My Daily Timetable', {
      body: d.body || '',
      tag: d.tag || undefined,               // same tag replaces an older notification instead of stacking
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      vibrate: [120, 60, 120],
      data: { url: d.url || './' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) { if ('focus' in w) return w.focus(); }
      return self.clients.openWindow(target);
    })
  );
});











