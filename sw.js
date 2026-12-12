/* 분당 날씨 서비스 워커 */
importScripts('core.js');

const VERSION = 'v1';
const SHELL_CACHE = `bw-shell-${VERSION}`;
const SETTINGS_CACHE = 'bw-settings';
const SHELL = [
  './', 'index.html', 'style.css', 'app.js', 'core.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/apple-touch-icon.png', 'icons/favicon.svg',
];
const API_HOSTS = ['api.open-meteo.com', 'air-quality-api.open-meteo.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('bw-shell-') && k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 날씨 API: 네트워크 우선, 실패하면 마지막 응답
  if (API_HOSTS.includes(url.hostname)) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open('bw-api').then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // 앱 파일: 캐시 우선 + 백그라운드 갱신
  if (url.origin === location.origin) {
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then((hit) => {
        const net = fetch(req)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined));
        return hit || net;
      })
    );
  }
});

// ---- 백그라운드 알림 (Periodic Background Sync 지원 브라우저에서만) ----
async function readSettings() {
  try {
    const c = await caches.open(SETTINGS_CACHE);
    const r = await c.match('settings.json');
    return r ? await r.json() : null;
  } catch { return null; }
}

async function checkAndNotify() {
  const s = await readSettings();
  if (!s || !s.notify) return;
  const [w, a] = await Promise.all([
    fetch(BW.forecastUrl).then((r) => r.json()),
    fetch(BW.airUrl).then((r) => r.json()).catch(() => null),
  ]);
  const block = Math.floor(+w.current.time.slice(11, 13) / 6);
  for (const al of BW.computeAlerts(w, a, s.threshold || 50)) {
    await self.registration.showNotification(al.title, {
      body: al.body,
      tag: `${al.type}-${w.current.time.slice(0, 10)}-${block}`,
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      data: { url: './' },
    });
  }
}

self.addEventListener('periodicsync', (e) => {
  if (e.tag === 'weather-check') e.waitUntil(checkAndNotify());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) if ('focus' in c) return c.focus();
      return clients.openWindow((e.notification.data && e.notification.data.url) || './');
    })
  );
});
