// Eventra Service Worker - Web Push Notifications & Background Sync

const NO_INTERNET = '/offline';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open('offline-v1').then((cache) => cache.add(NO_INTERNET)));
  self.skipWaiting();
});

// Only steps in when a page cannot be loaded at all. Nothing personal is kept on the device.
self.addEventListener('fetch', (event) => {
  if (event.request.mode === 'navigate') event.respondWith(fetch(event.request).catch(() => caches.match(NO_INTERNET)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch (e) {
    payload = { title: 'Eventra Notification', body: event.data.text() };
  }

  const title = payload.title || 'Eventra Update';
  const options = {
    body: payload.body || 'You have a new update from Eventra.',
    icon: payload.icon || '/favicon.ico',
    badge: payload.badge || '/favicon.ico',
    data: {
      url: payload.url || '/',
    },
    vibrate: [100, 50, 100],
    actions: payload.actions || [
      { action: 'open', title: 'Open Eventra' },
      { action: 'close', title: 'Dismiss' }
    ]
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'close') return;

  const targetUrl = new URL(event.notification.data?.url || '/', self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === targetUrl && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
