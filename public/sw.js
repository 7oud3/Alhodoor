const CACHE_NAME = 'alhodoor-v4';
const ASSETS_TO_CACHE = ['/', '/dashboard', '/manifest.json', '/favicon.svg'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE).catch(() => {})));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // لا نكاش طلبات Firebase/الـWorker — بياناتها حية ومزامنتها من Firestore نفسه.
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    // الشبكة أولاً، ولو مفيش نت نفتح آخر نسخة محفوظة من الصفحة.
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return res;
        })
        .catch(() => caches.match(request).then((r) => r || caches.match('/dashboard')))
    );
    return;
  }
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});


// ---------- إشعارات دفع (FCM Web Push) ----------
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = {}; }
  const n = data.notification || {};
  const d = data.data || {};
  const title = n.title || d.title || 'الحضور';
  event.waitUntil(self.registration.showNotification(title, {
    body: n.body || d.body || '',
    icon: '/api/icon/192',
    badge: '/api/icon/192',
    dir: 'rtl',
    lang: 'ar',
    tag: d.tag || undefined,
    data: { href: d.href || (data.fcmOptions && data.fcmOptions.link) || '/notifications' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const href = (event.notification.data && event.notification.data.href) || '/notifications';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) { client.navigate(href); return client.focus(); }
      }
      return clients.openWindow(href);
    })
  );
});
