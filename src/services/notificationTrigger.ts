import { safeFetchJson } from './apiClient';
import { getSavedDeviceTokenInfo } from './deviceTokenService';
import {
  triggerSystemNotification,
  type DuluinNotificationDeepLink,
} from './notificationService';

const PUSH_BROADCAST_CHANNEL = 'duluin-push-channel';

export interface LocalPushBroadcastMessage {
  id: string;
  targetRole: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  storeId?: number;
  outletId?: string;
  receiptNumber?: string;
  phone?: string;
  title: string;
  body: string;
  data: DuluinNotificationDeepLink;
  createdAt: number;
}

function broadcastAcrossTabs(msg: LocalPushBroadcastMessage): void {
  if (typeof window === 'undefined') return;
  try {
    if ('BroadcastChannel' in window) {
      const ch = new BroadcastChannel(PUSH_BROADCAST_CHANNEL);
      ch.postMessage(msg);
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel unavailability
  }
}

export function subscribeLocalPushBroadcasts(
  filter: {
    role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
    storeId?: number;
    phone?: string;
  },
  onAlert?: (msg: LocalPushBroadcastMessage) => void
): () => void {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) {
    return () => {};
  }
  let channel: BroadcastChannel | null = null;
  try {
    channel = new BroadcastChannel(PUSH_BROADCAST_CHANNEL);
    channel.onmessage = (event: MessageEvent<LocalPushBroadcastMessage>) => {
      const msg = event.data;
      if (!msg || !msg.title) return;
      if (msg.targetRole !== filter.role) return;
      if (filter.storeId && msg.storeId && Number(msg.storeId) !== Number(filter.storeId)) {
        return;
      }
      if (
        filter.role === 'consumer' &&
        filter.phone &&
        msg.phone &&
        msg.phone.replace(/\D/g, '').slice(-8) !== filter.phone.replace(/\D/g, '').slice(-8)
      ) {
        return;
      }
      onAlert?.(msg);
      void triggerSystemNotification({
        dedupeKey: `bc-${msg.id}`,
        title: msg.title,
        body: msg.body,
        tag: `duluin-bc-${msg.receiptNumber || msg.id}`,
        data: msg.data,
      });
    };
  } catch {
    channel = null;
  }

  return () => {
    try {
      channel?.close();
    } catch {
      // ignore
    }
  };
}

/**
 * ALUR 1 (Konsumen -> Sprinter):
 * Dipicu otomatis saat Konsumen berhasil submit pesanan (Cash atau Online Lunas).
 */
export async function triggerSprinterOrderNotification(params: {
  orderId: string;
  displayOrderNumber?: string;
  storeId: number;
  customerName: string;
  itemCount: number;
  fireLocalPreview?: boolean;
}): Promise<{ ok: boolean; title: string; body: string }> {
  const orderId = String(params.orderId || '').trim();
  const displayLabel = String(params.displayOrderNumber || orderId).trim() || orderId;
  const customerName = String(params.customerName || 'Konsumen').trim() || 'Konsumen';
  const itemCount = Math.max(1, Number(params.itemCount) || 1);
  const title = `Order Baru Masuk (${displayLabel})`;
  const body = `Ada pesanan baru dari ${customerName} - ${itemCount} item. Segera siapkan!`;

  const deepLink: DuluinNotificationDeepLink = {
    targetRole: 'sprinter',
    storeId: params.storeId,
    receiptNumber: orderId,
    status: 'incoming',
    url: `/?notifRole=sprinter&storeId=${params.storeId}&receipt=${encodeURIComponent(orderId)}`,
  };

  broadcastAcrossTabs({
    id: `flow1-${orderId}-${Date.now()}`,
    targetRole: 'sprinter',
    storeId: params.storeId,
    outletId: String(params.storeId),
    receiptNumber: orderId,
    title,
    body,
    data: deepLink,
    createdAt: Date.now(),
  });

  if (params.fireLocalPreview) {
    await triggerSystemNotification({
      dedupeKey: `test-flow1-${Date.now()}`,
      title,
      body,
      tag: `duluin-test-flow1-${Date.now()}`,
      data: deepLink,
    });
  }

  const res = await safeFetchJson<{ ok?: boolean }>('/api/fcm/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      targetRole: 'sprinter',
      storeId: params.storeId,
      outletId: String(params.storeId),
      receiptNumber: orderId,
      title,
      body,
      data: deepLink,
    }),
    timeoutMs: 4500,
  }).catch(() => ({ ok: false }));

  return { ok: Boolean(res?.ok || params.fireLocalPreview), title, body };
}

/**
 * ALUR 2 (Sprinter -> Konsumen):
 * Dipicu otomatis saat Sprinter klik "Orderan Siap" (status -> ready_for_pickup).
 */
export async function triggerConsumerReadyNotification(params: {
  orderId: string;
  displayOrderNumber?: string;
  storeId: number;
  storeName: string;
  phone?: string;
  fireLocalPreview?: boolean;
}): Promise<{ ok: boolean; title: string; body: string }> {
  const orderId = String(params.orderId || '').trim();
  const displayLabel = String(params.displayOrderNumber || orderId).trim() || orderId;
  const storeName = String(params.storeName || 'Toko').trim() || 'Toko';
  const title = `Pesanan Siap Diambil! (${displayLabel})`;
  const body = `Pesanan Anda di ${storeName} sudah selesai disiapkan oleh Sprinter. Silakan diambil.`;

  const deepLink: DuluinNotificationDeepLink = {
    targetRole: 'consumer',
    storeId: params.storeId,
    receiptNumber: orderId,
    status: 'ready_for_pickup',
    url: `/?notifRole=consumer&storeId=${params.storeId}&receipt=${encodeURIComponent(orderId)}`,
  };

  broadcastAcrossTabs({
    id: `flow2-${orderId}-${Date.now()}`,
    targetRole: 'consumer',
    storeId: params.storeId,
    outletId: String(params.storeId),
    receiptNumber: orderId,
    phone: params.phone,
    title,
    body,
    data: deepLink,
    createdAt: Date.now(),
  });

  if (params.fireLocalPreview) {
    await triggerSystemNotification({
      dedupeKey: `test-flow2-${Date.now()}`,
      title,
      body,
      tag: `duluin-test-flow2-${Date.now()}`,
      data: deepLink,
    });
  }

  const res = await safeFetchJson<{ ok?: boolean }>('/api/fcm/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      targetRole: 'consumer',
      storeId: params.storeId,
      outletId: String(params.storeId),
      receiptNumber: orderId,
      phone: params.phone || '',
      title,
      body,
      data: deepLink,
    }),
    timeoutMs: 4500,
  }).catch(() => ({ ok: false }));

  return { ok: Boolean(res?.ok || params.fireLocalPreview), title, body };
}

export async function sendTestPushFlow1(params?: {
  storeId?: number;
}): Promise<{ ok: boolean; title: string; body: string }> {
  const saved = getSavedDeviceTokenInfo();
  const sid = params?.storeId || saved?.storeId || 1;
  return triggerSprinterOrderNotification({
    orderId: `TEST-${String(Date.now()).slice(-4)}`,
    storeId: sid,
    customerName: 'Budi Santoso',
    itemCount: 3,
    fireLocalPreview: true,
  });
}

export async function sendTestPushFlow2(params?: {
  storeId?: number;
  storeName?: string;
  phone?: string;
}): Promise<{ ok: boolean; title: string; body: string }> {
  const saved = getSavedDeviceTokenInfo();
  const sid = params?.storeId || saved?.storeId || 1;
  return triggerConsumerReadyNotification({
    orderId: `TEST-${String(Date.now()).slice(-4)}`,
    storeId: sid,
    storeName: params?.storeName || 'Toko Duluin',
    phone: params?.phone || saved?.phone,
    fireLocalPreview: true,
  });
}
