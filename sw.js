// Drip Service Worker — إشعارات فقط.
// لا يوجد fetch handler عمداً: لا يتم تخزين admin.html ولا استجابات Supabase API في الكاش أبداً،
// وأي كاش قديم من نسخ سابقة يُحذف عند التفعيل.
const SW_VERSION = 'drip-sw-20261210-1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function sanitizeSameOriginUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '/'), self.location.origin);
    if (parsed.origin === self.location.origin && (parsed.protocol === 'https:' || parsed.protocol === 'http:')) {
      return parsed.pathname + parsed.search + parsed.hash;
    }
  } catch (e) {}
  return '/';
}

self.addEventListener('push', (event) => {
  let title = 'Drip';
  let body = 'لديك إشعار جديد من متجر Drip';
  let url = '/';
  try {
    if (event.data) {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.title === 'string' && parsed.title.trim()) title = parsed.title.trim().slice(0, 120);
        if (typeof parsed.body === 'string' && parsed.body.trim()) body = parsed.body.trim().slice(0, 400);
        if (typeof parsed.url === 'string') url = sanitizeSameOriginUrl(parsed.url);
      }
    }
  } catch (e) {
    if (event.data) {
      const txt = String(event.data.text() || '').trim();
      if (txt) body = txt.slice(0, 400);
    }
  }
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      dir: 'rtl',
      lang: 'ar',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      vibrate: [200, 100, 200],
      data: { url }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl = event.notification.data && event.notification.data.url;
  const targetUrl = sanitizeSameOriginUrl(rawUrl);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        const clientPath = new URL(client.url).pathname;
        if (clientPath === new URL(targetUrl, self.location.origin).pathname && 'focus' in client) return client.focus();
      }
      for (const client of clientsList) {
        if ('navigate' in client && 'focus' in client) {
          return client.navigate(targetUrl).then((c) => (c || client).focus());
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});
