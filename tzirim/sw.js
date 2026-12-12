// קרב בצירים – service worker
// קודם מנסים מהרשת (כדי שעדכונים יגיעו מיד), ואם אין אינטרנט – מהעותק השמור.
const CACHE = 'tzirim-v6';
const FILES = [
  './',
  'index.html',
  'peerjs.min.js',
  'pwa.js',
  'liga.js',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
  'snd/alarm.mp3',
  'snd/ambient.mp3',
  'snd/bad.mp3',
  'snd/boom.mp3',
  'snd/good.mp3',
  'snd/launch.mp3',
  'snd/lose.mp3',
  'snd/ping.mp3',
  'snd/select.mp3',
  'snd/splash.mp3',
  'snd/sunk.mp3',
  'snd/tap.mp3',
  'snd/win.mp3'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('tzirim-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === location.origin;
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !isFont) return;

  e.respondWith(
    fetch(sameOrigin ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : req)
      .then(res => {
        if (res.ok || res.type === 'opaque') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: req.mode === 'navigate' }))
  );
});
