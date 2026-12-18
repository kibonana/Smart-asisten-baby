import { safeFetchJson } from './apiClient';

const NOTIF_DEDUPE_KEY = 'duluin_notif_dedupe_v1';

export interface DuluinNotificationDeepLink {
  targetRole?: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  tab?: string;
  storeId?: number;
  receiptNumber?: string;
  status?: string;
  url?: string;
}

export function isSystemNotificationSupported(): boolean {
  try {
    return typeof window !== 'undefined' && 'Notification' in window;
  } catch {
    return false;
  }
}

export function getSystemNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isSystemNotificationSupported()) return 'unsupported';
  try {
    return Notification.permission;
  } catch {
    return 'unsupported';
  }
}

export async function requestSystemNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!isSystemNotificationSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function getReadyServiceWorkerRegistration(
  timeoutMs = 3500
): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing?.active) return existing;
    const race = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), timeoutMs)),
    ]);
    return race;
  } catch {
    return null;
  }
}

export async function syncPushSubscriptionWithServer(params: {
  role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  token?: string | null;
  storeId?: number | null;
  phone?: string;
  trackedReceipts?: string[];
}): Promise<boolean> {
  if (typeof window === 'undefined' || !isSystemNotificationSupported()) return false;
  if (Notification.permission !== 'granted') return false;
  if (!('PushManager' in window)) return false;

  const registration = await getReadyServiceWorkerRegistration();
  if (!registration || !registration.pushManager) return false;

  const keyRes = await safeFetchJson<{ publicKey?: string; enabled?: boolean }>(
    '/api/notifications/vapid-public-key',
    { method: 'GET', timeoutMs: 4000 }
  );
  if (!keyRes.backendAvailable || !keyRes.ok || !keyRes.data?.publicKey) {
    return false;
  }

  let subscription = await registration.pushManager.getSubscription().catch(() => null);
  if (!subscription) {
    try {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyRes.data.publicKey),
      });
    } catch {
      return false;
    }
  }

  if (!subscription) return false;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.token && !params.token.startsWith('offline-') && !params.token.startsWith('consumer-')) {
    headers.Authorization = `Bearer ${params.token}`;
  }

  const subJson = subscription.toJSON();
  const res = await safeFetchJson<{ ok?: boolean }>('/api/notifications/subscribe', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      subscription: subJson,
      role: params.role,
      storeId: params.storeId || undefined,
      phone: params.phone || undefined,
      trackedReceipts: params.trackedReceipts || [],
    }),
    timeoutMs: 5000,
  });

  return Boolean(res.ok);
}

export async function unsubscribeCurrentPushDevice(): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const reg = await getReadyServiceWorkerRegistration(1500);
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub) return;
    await safeFetchJson('/api/notifications/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: sub.endpoint }),
      timeoutMs: 3000,
    }).catch(() => {});
  } catch {
    // ignore cleanup failures
  }
}

function shouldFireDedupeKey(dedupeKey: string): boolean {
  if (!dedupeKey) return true;
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage?.getItem(NOTIF_DEDUPE_KEY);
    const map: Record<string, number> = raw ? JSON.parse(raw) : {};
    const now = Date.now();
    const prev = map[dedupeKey];
    if (typeof prev === 'number' && now - prev < 12 * 60 * 60 * 1000) {
      return false;
    }
    map[dedupeKey] = now;
    const entries = Object.entries(map)
      .filter(([, ts]) => typeof ts === 'number' && now - ts < 24 * 60 * 60 * 1000)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 120);
    window.localStorage.setItem(NOTIF_DEDUPE_KEY, JSON.stringify(Object.fromEntries(entries)));
    return true;
  } catch {
    return true;
  }
}

export async function triggerSystemNotification(params: {
  dedupeKey: string;
  title: string;
  body: string;
  tag: string;
  data?: DuluinNotificationDeepLink;
}): Promise<boolean> {
  if (!isSystemNotificationSupported()) return false;
  if (Notification.permission !== 'granted') return false;
  if (!shouldFireDedupeKey(params.dedupeKey)) return false;

  const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
    body: params.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: params.tag,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [220, 120, 220],
    data: params.data || { url: '/' },
  };

  try {
    const reg = await getReadyServiceWorkerRegistration(1200);
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(params.title, options);
      return true;
    }
  } catch {
    // Fall back to direct window Notification constructor below
  }

  try {
    const notif = new Notification(params.title, {
      body: params.body,
      icon: '/pwa-192x192.png',
      tag: params.tag,
    });
    notif.onclick = () => {
      try {
        window.focus();
      } catch {
        // ignore
      }
      if (params.data) {
        window.dispatchEvent(
          new CustomEvent('duluin:notification-click', { detail: params.data })
        );
      }
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}

export function parseNotificationDeepLinkFromLocation(): DuluinNotificationDeepLink | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const rawRole = (params.get('notifRole') || '').trim().toLowerCase();
  const rawTab = (params.get('tab') || '').trim();
  const rawStoreId = Number(params.get('storeId'));
  const rawReceipt = (params.get('receipt') || '').trim();
  if (!rawRole && !rawTab && !rawReceipt && (!Number.isInteger(rawStoreId) || rawStoreId <= 0)) {
    return null;
  }
  const targetRole: DuluinNotificationDeepLink['targetRole'] =
    rawRole === 'developer'
      ? 'developer'
      : rawRole === 'owner'
        ? 'owner'
        : rawRole === 'sprinter'
          ? 'sprinter'
          : rawRole === 'staff'
            ? 'staff'
            : rawRole === 'consumer'
              ? 'consumer'
              : undefined;

  return {
    targetRole,
    tab: rawTab || undefined,
    storeId: Number.isInteger(rawStoreId) && rawStoreId > 0 ? rawStoreId : undefined,
    receiptNumber: rawReceipt || undefined,
  };
}

export function clearNotificationDeepLinkFromUrl(): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const search = window.location?.search || '';
    if (!search || (!search.includes('notifRole=') && !search.includes('tab=') && !search.includes('storeId=') && !search.includes('receipt='))) {
      return;
    }
    const url = new URL(window.location.href);
    let changed = false;
    for (const key of ['notifRole', 'tab', 'storeId', 'receipt']) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }
    if (changed) {
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // ignore URL/history restrictions in sandboxed preview
  }
}

export function subscribeNotificationDeepLinks(
  handler: (payload: DuluinNotificationDeepLink) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleCustomEvent = (event: Event) => {
    const custom = event as CustomEvent<DuluinNotificationDeepLink>;
    if (custom.detail) {
      handler(custom.detail);
    }
  };

  const handleSwMessage = (event: MessageEvent) => {
    const msg = event.data as { type?: string; payload?: DuluinNotificationDeepLink } | undefined;
    if (msg?.type === 'DULUIN_NOTIFICATION_CLICK' && msg.payload) {
      handler(msg.payload);
    }
  };

  window.addEventListener('duluin:notification-click', handleCustomEvent);
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
  }

  return () => {
    window.removeEventListener('duluin:notification-click', handleCustomEvent);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    }
  };
}
