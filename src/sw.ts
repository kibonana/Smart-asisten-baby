import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { clientsClaim } from 'workbox-core';
import { ExpirationPlugin } from 'workbox-expiration';
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';

interface DuluinNotificationData {
  targetRole?: string;
  tab?: string;
  storeId?: number;
  receiptNumber?: string;
  status?: string;
  url?: string;
}

interface SWWindowClient {
  url: string;
  focus: () => Promise<SWWindowClient>;
  postMessage: (message: unknown) => void;
}

interface SWScopeLike {
  __WB_MANIFEST?: Array<{ url: string; revision: string | null }>;
  location: { origin: string };
  skipWaiting: () => Promise<void>;
  registration: ServiceWorkerRegistration;
  clients: {
    matchAll: (opts: { type: 'window'; includeUncontrolled: boolean }) => Promise<SWWindowClient[]>;
    openWindow?: (url: string) => Promise<SWWindowClient | null>;
  };
  addEventListener: (type: string, listener: (event: any) => void) => void;
}

const sw = self as unknown as SWScopeLike;

void sw.skipWaiting();
clientsClaim();

cleanupOutdatedCaches();
precacheAndRoute((self as unknown as SWScopeLike).__WB_MANIFEST || []);

registerRoute(
  /^https:\/\/fonts\.googleapis\.com\/.*/i,
  new CacheFirst({
    cacheName: 'google-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

registerRoute(
  /^https:\/\/fonts\.gstatic\.com\/.*/i,
  new CacheFirst({
    cacheName: 'gstatic-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

sw.addEventListener('push', (event: { data?: { json: () => any; text: () => string }; waitUntil: (p: Promise<unknown>) => void }) => {
  if (!event.data) return;
  let payload: {
    title?: string;
    body?: string;
    tag?: string;
    icon?: string;
    badge?: string;
    data?: DuluinNotificationData;
  } = {};

  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'Duluin', body: event.data.text() };
  }

  const title = payload.title || 'Notifikasi Duluin';
  const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
    body: payload.body || 'Ada pembaruan status pesanan di aplikasi Duluin.',
    icon: payload.icon || '/pwa-192x192.png',
    badge: payload.badge || '/pwa-192x192.png',
    tag: payload.tag || `duluin-push-${Date.now()}`,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [220, 120, 220],
    data: payload.data || { url: '/' },
  };

  event.waitUntil(sw.registration.showNotification(title, options));
});

sw.addEventListener('notificationclick', (event: { notification: Notification; waitUntil: (p: Promise<unknown>) => void }) => {
  event.notification.close();
  const data = ((event.notification as unknown as { data?: DuluinNotificationData }).data ||
    {}) as DuluinNotificationData;

  const fallbackUrl =
    data.url ||
    (data.targetRole || data.tab || data.storeId || data.receiptNumber
      ? `/?notifRole=${encodeURIComponent(data.targetRole || '')}&tab=${encodeURIComponent(data.tab || '')}&storeId=${encodeURIComponent(String(data.storeId || ''))}&receipt=${encodeURIComponent(data.receiptNumber || '')}`
      : '/');
  const targetUrl = new URL(fallbackUrl, sw.location.origin).href;

  event.waitUntil(
    sw.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(async (clientList) => {
        for (const client of clientList) {
          if (typeof client.focus === 'function') {
            try {
              await client.focus();
            } catch {
              // Ignore focus denial on certain mobile webviews
            }
            client.postMessage({
              type: 'DULUIN_NOTIFICATION_CLICK',
              payload: data,
            });
            return;
          }
        }
        if (sw.clients.openWindow) {
          return sw.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
