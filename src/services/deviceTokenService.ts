import {
  getMessaging,
  getToken,
  isSupported as isFcmSupported,
  onMessage,
  type MessagePayload,
} from 'firebase/messaging';
import {
  FIREBASE_VAPID_KEY,
  firebaseMessagingConfig,
  getSafeFirebaseApp,
  isMessagingConfigured,
  isVapidConfigured,
} from '../lib/firebaseConfig';
import { safeFetchJson } from './apiClient';
import { isFirebaseConfigured } from './firebase';
import {
  deleteDeviceTokenInFirestore,
  upsertDeviceTokenInFirestore,
  type DeviceTokenRecord,
} from './firestoreSync';
import {
  getSystemNotificationPermission,
  requestSystemNotificationPermission,
  syncPushSubscriptionWithServer,
  triggerSystemNotification,
} from './notificationService';

const DEVICE_TOKEN_STORAGE_KEY = 'duluin_device_fcm_token_v1';
const FCM_SW_SCOPE = '/firebase-cloud-messaging-push-scope';

export interface StoredDeviceTokenInfo {
  tokenId: string;
  fcmToken: string;
  mode: 'fcm' | 'webpush_fallback' | 'local_preview';
  role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  userId: string;
  outletId: string;
  storeId?: number | null;
  phone?: string;
  updatedAt: string;
}

export interface PushDiagnosticStatus {
  permission: NotificationPermission | 'unsupported';
  swStatus: 'active' | 'installing' | 'missing' | 'unsupported';
  swScope: string;
  fcmToken: string;
  tokenMode: 'fcm' | 'webpush_fallback' | 'local_preview' | 'none';
  vapidConfigured: boolean;
  messagingConfigured: boolean;
}

function getOrCreateStableDeviceTokenId(): string {
  if (typeof window === 'undefined' || !window.localStorage) {
    return `tok_${Date.now()}`;
  }
  const existingRaw = window.localStorage.getItem(DEVICE_TOKEN_STORAGE_KEY);
  if (existingRaw) {
    try {
      const parsed = JSON.parse(existingRaw) as Partial<StoredDeviceTokenInfo>;
      if (parsed.tokenId) return parsed.tokenId;
    } catch {
      // Fall through to generate a fresh stable ID
    }
  }
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9]/g, '').slice(0, 20)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `tok_${rand}`;
}

export function getSavedDeviceTokenInfo(): StoredDeviceTokenInfo | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(DEVICE_TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredDeviceTokenInfo;
    if (!parsed?.fcmToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveDeviceTokenInfo(info: StoredDeviceTokenInfo): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(DEVICE_TOKEN_STORAGE_KEY, JSON.stringify(info));
  } catch {
    // Ignore storage quota issues
  }
}

function detectPlatformTag(): string {
  if (typeof navigator === 'undefined') return 'web';
  const ua = navigator.userAgent.toLowerCase();
  if (/android/.test(ua)) return 'android_web';
  if (/iphone|ipad|ipod/.test(ua)) return 'ios_web';
  return 'web';
}

export async function ensureFirebaseMessagingServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const configPayload = encodeURIComponent(
      JSON.stringify({
        apiKey: firebaseMessagingConfig.apiKey,
        authDomain: firebaseMessagingConfig.authDomain,
        projectId: firebaseMessagingConfig.projectId,
        storageBucket: firebaseMessagingConfig.storageBucket,
        messagingSenderId: firebaseMessagingConfig.messagingSenderId,
        appId: firebaseMessagingConfig.appId,
      })
    );
    const swUrl = `/firebase-messaging-sw.js?firebaseConfig=${configPayload}`;
    const reg = await navigator.serviceWorker.register(swUrl, {
      scope: FCM_SW_SCOPE,
    });
    if (reg.active) {
      reg.active.postMessage({
        type: 'INIT_FIREBASE_MESSAGING',
        config: firebaseMessagingConfig,
      });
    }
    return reg;
  } catch {
    try {
      return (await navigator.serviceWorker.getRegistration()) || null;
    } catch {
      return null;
    }
  }
}

export async function registerDevicePushToken(params: {
  role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  userId?: string;
  token?: string | null;
  storeId?: number | null;
  outletId?: string;
  phone?: string;
  trackedReceipts?: string[];
  promptIfDefault?: boolean;
}): Promise<{ ok: boolean; info?: StoredDeviceTokenInfo; permission: NotificationPermission | 'unsupported' }> {
  if (typeof window === 'undefined') {
    return { ok: false, permission: 'unsupported' };
  }

  let permission = getSystemNotificationPermission();
  if (permission === 'default' && params.promptIfDefault) {
    permission = await requestSystemNotificationPermission();
  }

  if (permission !== 'granted') {
    return { ok: false, permission };
  }

  // Keep WebPush VAPID subscription synchronized too
  await syncPushSubscriptionWithServer({
    role: params.role,
    token: params.token,
    storeId: params.storeId,
    phone: params.phone,
    trackedReceipts: params.trackedReceipts,
  }).catch(() => false);

  const swReg = await ensureFirebaseMessagingServiceWorker();
  const tokenId = getOrCreateStableDeviceTokenId();
  let fcmToken = '';
  let mode: StoredDeviceTokenInfo['mode'] = 'local_preview';

  // 1. Try real Firebase Cloud Messaging getToken when VAPID key & Messaging are configured
  if (isMessagingConfigured() && isVapidConfigured()) {
    try {
      const supported = await isFcmSupported().catch(() => false);
      const app = getSafeFirebaseApp();
      if (supported && app && swReg) {
        const messaging = getMessaging(app);
        const token = await getToken(messaging, {
          vapidKey: FIREBASE_VAPID_KEY,
          serviceWorkerRegistration: swReg,
        });
        if (token) {
          fcmToken = token;
          mode = 'fcm';
        }
      }
    } catch {
      // Fall through to WebPush endpoint or preview token
    }
  }

  // 2. Fallback to active PushManager subscription endpoint if available
  if (!fcmToken && swReg && 'pushManager' in swReg) {
    try {
      const primaryReg = (await navigator.serviceWorker.getRegistration()) || swReg;
      const sub = await primaryReg.pushManager.getSubscription();
      if (sub?.endpoint) {
        fcmToken = `webpush-${tokenId}`;
        mode = 'webpush_fallback';
      }
    } catch {
      // ignore
    }
  }

  // 3. Fallback deterministic preview token for local/preview notification routing
  if (!fcmToken) {
    const existing = getSavedDeviceTokenInfo();
    fcmToken = existing?.fcmToken || `fcm-preview-${tokenId}`;
    mode = existing?.mode === 'fcm' ? 'fcm' : 'local_preview';
  }

  const outletId = String(params.outletId || (params.storeId ? String(params.storeId) : '')).trim();
  const resolvedUserId = String(params.userId || params.phone || params.role).trim();
  const nowIso = new Date().toISOString();

  const info: StoredDeviceTokenInfo = {
    tokenId,
    fcmToken,
    mode,
    role: params.role,
    userId: resolvedUserId,
    outletId,
    storeId: params.storeId ?? null,
    phone: params.phone || '',
    updatedAt: nowIso,
  };
  saveDeviceTokenInfo(info);

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.token && !params.token.startsWith('offline-') && !params.token.startsWith('consumer-')) {
    headers.Authorization = `Bearer ${params.token}`;
  }

  await safeFetchJson('/api/fcm/token', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      tokenId,
      fcmToken,
      role: params.role,
      userId: resolvedUserId,
      outletId,
      storeId: params.storeId || undefined,
      phone: params.phone || undefined,
      trackedReceipts: params.trackedReceipts || [],
      platform: detectPlatformTag(),
    }),
    timeoutMs: 5000,
  }).catch(() => {});

  if (isFirebaseConfigured) {
    const fsRecord: DeviceTokenRecord = {
      tokenId,
      fcmToken,
      userId: resolvedUserId,
      role: params.role,
      outletId,
      storeId: params.storeId ?? null,
      phone: params.phone || '',
      trackedReceipts: params.trackedReceipts || [],
      platform: detectPlatformTag(),
      updatedAt: nowIso,
    };
    await upsertDeviceTokenInFirestore(fsRecord).catch(() => {});
  }

  return { ok: true, info, permission };
}

export async function revokeDevicePushToken(): Promise<void> {
  const saved = getSavedDeviceTokenInfo();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(DEVICE_TOKEN_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  if (!saved) return;

  await safeFetchJson('/api/fcm/token', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tokenId: saved.tokenId,
      fcmToken: saved.fcmToken,
    }),
    timeoutMs: 3000,
  }).catch(() => {});

  if (isFirebaseConfigured) {
    await deleteDeviceTokenInFirestore(saved.tokenId).catch(() => {});
  }
}

export async function getPushDiagnostics(): Promise<PushDiagnosticStatus> {
  const permission = getSystemNotificationPermission();
  const saved = getSavedDeviceTokenInfo();
  let swStatus: PushDiagnosticStatus['swStatus'] = 'unsupported';
  let swScope = '';

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const fcmReg = await navigator.serviceWorker.getRegistration(FCM_SW_SCOPE);
      const rootReg = await navigator.serviceWorker.getRegistration('/');
      const reg = fcmReg || rootReg;
      if (reg?.active) {
        swStatus = 'active';
        swScope = reg.scope;
      } else if (reg?.installing || reg?.waiting) {
        swStatus = 'installing';
        swScope = reg.scope;
      } else {
        swStatus = 'missing';
      }
    } catch {
      swStatus = 'missing';
    }
  }

  return {
    permission,
    swStatus,
    swScope,
    fcmToken: saved?.fcmToken || '',
    tokenMode: saved ? saved.mode : 'none',
    vapidConfigured: isVapidConfigured(),
    messagingConfigured: isMessagingConfigured(),
  };
}

export function subscribeForegroundFcmMessages(
  onReceive?: (payload: { title: string; body: string; data?: Record<string, string> }) => void
): () => void {
  if (typeof window === 'undefined' || !isMessagingConfigured()) {
    return () => {};
  }
  let unsub: (() => void) | null = null;
  let cancelled = false;

  void isFcmSupported()
    .then((supported) => {
      if (cancelled || !supported) return;
      const app = getSafeFirebaseApp();
      if (!app) return;
      const messaging = getMessaging(app);
      unsub = onMessage(messaging, (payload: MessagePayload) => {
        const title = payload.notification?.title || payload.data?.title || 'Duluin';
        const body =
          payload.notification?.body ||
          payload.data?.body ||
          'Ada pembaruan status pesanan di aplikasi Duluin.';
        const data = payload.data || {};
        onReceive?.({ title, body, data });
        void triggerSystemNotification({
          dedupeKey: `fcm-fg-${data.receiptNumber || Date.now()}-${data.status || ''}`,
          title,
          body,
          tag: data.tag || `duluin-fcm-${Date.now()}`,
          data: {
            targetRole: data.targetRole as
              | 'consumer'
              | 'staff'
              | 'sprinter'
              | 'owner'
              | 'developer'
              | undefined,
            storeId: data.storeId ? Number(data.storeId) : undefined,
            receiptNumber: data.receiptNumber,
            status: data.status,
            url: data.url,
          },
        });
      });
    })
    .catch(() => {});

  return () => {
    cancelled = true;
    if (unsub) unsub();
  };
}
