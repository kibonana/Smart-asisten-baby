/**
 * Duluin Backend Push Notification Reference (Firebase Admin SDK)
 *
 * Deploy as Firebase Cloud Functions (v2 Firestore triggers) or run inside a trusted
 * Node.js backend service with GOOGLE_APPLICATION_CREDENTIALS configured.
 *
 * Dependencies:
 *   npm install firebase-admin firebase-functions
 */

import admin from 'firebase-admin';

if (!admin.apps.length) {
  admin.initializeApp();
}

const firestore = admin.firestore();
const messaging = admin.messaging();

/**
 * Remove expired or unregistered FCM tokens returned by Firebase Cloud Messaging.
 */
async function cleanupInvalidTokens(tokens, responses) {
  const invalidDocDeletes = [];
  responses.forEach((resp, idx) => {
    if (!resp.success && resp.error) {
      const code = resp.error.code || '';
      if (
        code === 'messaging/registration-token-not-registered' ||
        code === 'messaging/invalid-registration-token'
      ) {
        const badToken = tokens[idx];
        invalidDocDeletes.push(
          firestore
            .collection('device_tokens')
            .where('fcmToken', '==', badToken)
            .get()
            .then((snap) => Promise.all(snap.docs.map((d) => d.ref.delete())))
        );
      }
    }
  });
  if (invalidDocDeletes.length > 0) {
    await Promise.allSettled(invalidDocDeletes);
  }
}

/**
 * Send FCM multicast push notification to an array of device tokens.
 */
export async function sendFcmMulticast({ tokens, title, body, data = {} }) {
  const uniqueTokens = Array.from(
    new Set((tokens || []).map((t) => String(t || '').trim()).filter(Boolean))
  );
  if (uniqueTokens.length === 0) {
    return { sentCount: 0, failureCount: 0 };
  }

  // FCM data values must all be strings
  const stringData = Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, v == null ? '' : String(v)])
  );

  const response = await messaging.sendEachForMulticast({
    tokens: uniqueTokens,
    notification: { title, body },
    data: stringData,
    android: {
      priority: 'high',
      notification: {
        channelId: 'duluin_orders',
        sound: 'default',
      },
    },
    webpush: {
      headers: { Urgency: 'high' },
      notification: {
        title,
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        requireInteraction: true,
      },
    },
  });

  if (response.failureCount > 0) {
    await cleanupInvalidTokens(uniqueTokens, response.responses);
  }

  return {
    sentCount: response.successCount,
    failureCount: response.failureCount,
  };
}

/**
 * ALUR 1: Consumer creates order -> Notify all Sprinters in the target outlet.
 * Trigger: Firestore onDocumentCreated('stores/{storeId}/orders/{receiptNumber}')
 */
export async function notifySprintersOnNewOrder(order) {
  const outletId = String(order.store_id || order.storeId || '');
  const orderId = String(order.receiptNumber || '');
  const customerName = String(order.customerName || 'Konsumen');
  const itemCount = Array.isArray(order.items) ? order.items.length : 0;

  if (!outletId || !orderId) return { sentCount: 0, failureCount: 0 };

  const snap = await firestore
    .collection('device_tokens')
    .where('role', '==', 'sprinter')
    .where('outletId', '==', outletId)
    .get();

  const tokens = snap.docs.map((doc) => doc.data()?.fcmToken).filter(Boolean);
  return sendFcmMulticast({
    tokens,
    title: `Order Baru Masuk (#${orderId})`,
    body: `Ada pesanan baru dari ${customerName} - ${itemCount} item. Segera siapkan!`,
    data: {
      targetRole: 'sprinter',
      storeId: outletId,
      receiptNumber: orderId,
      status: 'incoming',
      url: `/?notifRole=sprinter&storeId=${encodeURIComponent(outletId)}&receipt=${encodeURIComponent(orderId)}`,
    },
  });
}

/**
 * ALUR 2: Sprinter marks order ready ('ready_for_pickup') -> Notify the Consumer.
 * Trigger: Firestore onDocumentUpdated('stores/{storeId}/orders/{receiptNumber}')
 */
export async function notifyConsumerOnOrderReady({ order, storeName }) {
  const outletId = String(order.store_id || order.storeId || '');
  const orderId = String(order.receiptNumber || '');
  const consumerPhone = String(order.whatsappNumber || '').replace(/[^\d+]/g, '');
  const resolvedStoreName = String(storeName || 'Toko');

  if (!orderId) return { sentCount: 0, failureCount: 0 };

  const snap = await firestore
    .collection('device_tokens')
    .where('role', '==', 'consumer')
    .get();

  const tokens = snap.docs
    .map((doc) => doc.data())
    .filter((tokenDoc) => {
      if (!tokenDoc?.fcmToken) return false;
      const docPhone = String(tokenDoc.phone || '').replace(/[^\d+]/g, '');
      const tracked = Array.isArray(tokenDoc.trackedReceipts) ? tokenDoc.trackedReceipts : [];
      return (
        (consumerPhone && docPhone && docPhone.endsWith(consumerPhone.slice(-8))) ||
        tracked.includes(orderId) ||
        (order.sessionId && tokenDoc.userId === order.sessionId)
      );
    })
    .map((d) => d.fcmToken);

  return sendFcmMulticast({
    tokens,
    title: `Pesanan Siap Diambil! (#${orderId})`,
    body: `Pesanan Anda di ${resolvedStoreName} sudah selesai disiapkan oleh Sprinter. Silakan diambil.`,
    data: {
      targetRole: 'consumer',
      storeId: outletId,
      receiptNumber: orderId,
      status: 'ready_for_pickup',
      url: `/?notifRole=consumer&storeId=${encodeURIComponent(outletId)}&receipt=${encodeURIComponent(orderId)}`,
    },
  });
}
