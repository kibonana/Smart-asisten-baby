import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import * as webpush from 'web-push';
import {
  BANNER_UPLOAD_DIR,
  allocateNextStoreOrderNumber,
  buildBillingRecapGroups,
  bulkUpsertProducts,
  cancelConsumerOrder,
  claimStoreOrderForSprinter,
  completeSprinterOrderReady,
  createBranchStore,
  createBusinessCategory,
  createPaymentIntentRecord,
  createProduct,
  createStoreStaffAccount,
  deleteAdBannerSlot,
  deleteAdVideoSlot,
  deleteBusinessCategory,
  deleteFcmDeviceToken,
  deleteProduct,
  deletePushSubscription,
  deleteStoreCategory,
  deleteStorePermanently,
  deleteStoreStaffAccount,
  ensureCloudStoreInLocalDb,
  exportDeveloperStoreBackupRows,
  getAllProducts,
  getAppSetting,
  getConsumerById,
  getDashboardReport,
  getDeveloperState,
  getHomeAdVideos,
  getOrCreateSessionSecret,
  getPaymentIntentByReference,
  getPaymentIntentSecret,
  getProductById,
  getProductsByCategory,
  getServiceFeeConfig,
  getStoreById,
  getStoreCustomBackground,
  getStorePaymentSettings,
  getStoreSalesOrdersForPeriod,
  getStoreStaffAccountById,
  hasSessionRated,
  initDatabase,
  listAdBanners,
  listAdVideos,
  listAllStoresForAdmin,
  listBusinessCategories,
  listConsumerOrders,
  listFcmDeviceTokensByFilter,
  listOwnerBranches,
  listPublicStores,
  listPushSubscriptionsForConsumerOrder,
  listPushSubscriptionsForDevelopers,
  listPushSubscriptionsForStoreStaff,
  listStoreCategories,
  listStoreOrdersByStatus,
  listStoreStaffAccounts,
  logActivity,
  logSearchHistory,
  markStoreOrderPrinted,
  peekNextStoreOrderNumber,
  recordStoreSale,
  registerConsumer,
  registerFreeStore,
  reprovisionStoreFromDeviceIfAbsent,
  resolveSafeBannerPath,
  resolveSafeVideoPath,
  restoreDeveloperStoreRows,
  restoreSingleStoreBackupIfAbsent,
  saveCustomerRating,
  saveServiceFeeConfig,
  searchProducts,
  setAppSetting,
  setStoreActiveStatus,
  setStoreOpenStatus,
  setStoreCustomBackground,
  settleOnlinePaymentRecord,
  toggleStoreStaffAccountActive,
  updateAdBannerTargeting,
  updateAdVideoTargeting,
  updateDeveloperState,
  updateProduct,
  updateProductInventory,
  updateStoreCategory,
  updateStoreDetails,
  updateStoreOrderItemPrepStatus,
  updateStoreStaffPassword,
  upsertAdBanner,
  upsertAdVideo,
  upsertBillingSettlement,
  upsertFcmDeviceToken,
  upsertPushSubscription,
  upsertStoreCategory,
  upsertStorePaymentSettings,
  verifyDeveloperPassword,
  verifyStoreOwnerLogin,
  verifyStoreStaffLogin,
  verifyUniversalLogin,
  VIDEO_UPLOAD_DIR,
  type FcmDeviceTokenRecord,
  type PushSubscriptionRecord,
} from './server/db.ts';
import { getOrderDisplayNumber } from './src/utils/orderNumber.ts';
import { getFirestoreDoc, patchFirestoreDoc } from './server/firestoreRest.ts';
import {
  normalizeServiceFeeConfig,
  resolveOrderServiceFeeBreakdown,
  slugifyStoreCategoryName,
} from './src/constants/categories.ts';
import { normalizeAdBrandKey } from './src/utils/adBrandUtils.ts';
import type {
  CategorySlug,
  DiscountType,
  OrderHistoryPeriod,
  OrderItemPrepStatus,
  OrderPaymentStatus,
  OrderStatus,
  PaymentMethodId,
  ReportDateFilter,
  StaffAccountRole,
  StorePaymentSettings,
} from './src/types.ts';

dotenv.config();

initDatabase();

const PORT = 3000;
const SESSION_SECRET =
  (process.env.SESSION_SECRET || '').trim() || getOrCreateSessionSecret();
const PERSISTENT_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function resolveOrCreateVapidKeys(): { publicKey: string; privateKey: string } {
  const envPublic = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const envPrivate = (process.env.VAPID_PRIVATE_KEY || '').trim();
  if (envPublic && envPrivate) {
    return { publicKey: envPublic, privateKey: envPrivate };
  }
  const storedPublic = getAppSetting('vapid_public_key');
  const storedPrivate = getAppSetting('vapid_private_key');
  if (storedPublic && storedPrivate) {
    return { publicKey: storedPublic, privateKey: storedPrivate };
  }
  const generated = webpush.generateVAPIDKeys();
  setAppSetting('vapid_public_key', generated.publicKey);
  setAppSetting('vapid_private_key', generated.privateKey);
  return generated;
}

const VAPID_KEYS = resolveOrCreateVapidKeys();
let webPushReady = false;
try {
  webpush.setVapidDetails(
    (process.env.VAPID_SUBJECT || '').trim() || 'mailto:notifikasi@duluin.app',
    VAPID_KEYS.publicKey,
    VAPID_KEYS.privateKey
  );
  webPushReady = true;
} catch (err) {
  console.warn('Web Push VAPID configuration failed:', err);
}

interface PushNotificationPayload {
  title: string;
  body: string;
  tag: string;
  data: {
    targetRole: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
    tab?: string;
    storeId?: number;
    receiptNumber?: string;
    status?: string;
    url: string;
  };
}

function dispatchWebPushToSubscriptions(
  subscriptions: PushSubscriptionRecord[],
  buildPayload: (sub: PushSubscriptionRecord) => PushNotificationPayload
): void {
  if (!webPushReady || subscriptions.length === 0) return;
  const seenEndpoints = new Set<string>();
  const uniqueSubs = subscriptions.filter((sub) => {
    if (!sub.endpoint || seenEndpoints.has(sub.endpoint)) return false;
    seenEndpoints.add(sub.endpoint);
    return true;
  });

  void Promise.allSettled(
    uniqueSubs.map(async (sub) => {
      try {
        const payload = buildPayload(sub);
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify({
            title: payload.title,
            body: payload.body,
            tag: payload.tag,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            data: payload.data,
          }),
          { TTL: 3600 }
        );
      } catch (err: any) {
        const statusCode = Number(err?.statusCode || 0);
        if (statusCode === 404 || statusCode === 410) {
          deletePushSubscription(sub.endpoint);
        }
      }
    })
  );
}

async function dispatchFcmTokensPush(
  records: FcmDeviceTokenRecord[],
  payload: PushNotificationPayload
): Promise<{ attempted: number; delivered: number }> {
  const fcmServerKey = (process.env.FCM_SERVER_KEY || '').trim();
  const realTokens = Array.from(
    new Set(
      records
        .map((r) => r.fcmToken)
        .filter((t) => t && !t.startsWith('fcm-preview-') && !t.startsWith('webpush-'))
    )
  );
  if (!fcmServerKey || realTokens.length === 0) {
    return { attempted: realTokens.length, delivered: 0 };
  }

  let delivered = 0;
  try {
    const stringData = Object.fromEntries(
      Object.entries(payload.data || {}).map(([k, v]) => [k, v == null ? '' : String(v)])
    );
    const resp = await fetch('https://fcm.googleapis.com/fcm/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `key=${fcmServerKey}`,
      },
      body: JSON.stringify({
        registration_ids: realTokens.slice(0, 500),
        priority: 'high',
        notification: {
          title: payload.title,
          body: payload.body,
          icon: '/pwa-192x192.png',
        },
        data: stringData,
      }),
    });
    if (resp.ok) {
      const json = (await resp.json().catch(() => ({}))) as {
        success?: number;
        results?: Array<{ error?: string }>;
      };
      delivered = Number(json.success || 0);
      if (Array.isArray(json.results)) {
        json.results.forEach((resItem, idx) => {
          if (
            resItem?.error === 'NotRegistered' ||
            resItem?.error === 'InvalidRegistration'
          ) {
            deleteFcmDeviceToken({ fcmToken: realTokens[idx] });
          }
        });
      }
    }
  } catch {
    // Non-fatal fallback: SSE and WebPush handle live notification delivery
  }
  return { attempted: realTokens.length, delivered };
}

const CATEGORY_SLUG_REGEX = /^[a-z0-9_-]{1,64}$/;

function normalizeCategorySlugInput(rawSlug: unknown, rawName?: unknown): CategorySlug {
  const clean = String(rawSlug || '').trim().toLowerCase();
  if (clean && CATEGORY_SLUG_REGEX.test(clean)) return clean;
  if (typeof rawName === 'string' && rawName.trim()) {
    const derived = slugifyStoreCategoryName(rawName);
    if (derived && CATEGORY_SLUG_REGEX.test(derived)) return derived;
  }
  return '';
}

interface StaffRequest extends Request {
  staffStoreId?: number;
  staffRole?: 'staff' | 'sprinter' | 'owner';
  staffAccountId?: string;
  staffUserId?: string;
  staffName?: string;
}

interface OwnerRequest extends Request {
  ownerStoreId?: number;
}

type StoreSyncTopic =
  | 'orders'
  | 'products'
  | 'ads'
  | 'background'
  | 'ratings'
  | 'store'
  | 'payment_settings'
  | 'push_alert';

const storeEventClients = new Map<number, Set<Response>>();
const publicStoreListEventClients = new Set<Response>();

function broadcastStoreEvent(
  storeId: number,
  topic: StoreSyncTopic,
  detail?: Record<string, unknown>
): void {
  const clients = storeEventClients.get(storeId);
  if (!clients || clients.size === 0) return;
  const payload = JSON.stringify({
    storeId,
    topic,
    at: Date.now(),
    ...(detail || {}),
  });
  for (const clientRes of clients) {
    try {
      clientRes.write(`event: store-sync\ndata: ${payload}\n\n`);
    } catch {
      clients.delete(clientRes);
    }
  }
}

function broadcastPublicStoresEvent(detail?: Record<string, unknown>): void {
  if (publicStoreListEventClients.size === 0) return;
  const payload = JSON.stringify({
    at: Date.now(),
    ...(detail || {}),
  });
  for (const clientRes of publicStoreListEventClients) {
    try {
      clientRes.write(`event: stores-sync\ndata: ${payload}\n\n`);
    } catch {
      publicStoreListEventClients.delete(clientRes);
    }
  }
}

function broadcastAllStoresEvent(topic: StoreSyncTopic): void {
  for (const storeId of storeEventClients.keys()) {
    broadcastStoreEvent(storeId, topic);
  }
}

function sanitizePhotoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/')) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

function timingSafeComparePlain(a: string, b: string): boolean {
  const bufA = crypto.createHash('sha256').update(a).digest();
  const bufB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

function signToken(
  payloadObj: Record<string, unknown>,
  ttlMs = PERSISTENT_TOKEN_TTL_MS
): string {
  const payload = Buffer.from(
    JSON.stringify({ ...payloadObj, exp: Date.now() + ttlMs })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): Record<string, any> | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const bufSig = Buffer.from(sig);
  const bufExpected = Buffer.from(expectedSig);
  if (bufSig.length !== bufExpected.length || !crypto.timingSafeEqual(bufSig, bufExpected)) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<
      string,
      any
    >;
    if (typeof data.exp !== 'number' || data.exp <= Date.now()) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function requireStaffAuth(req: StaffRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi pegawai tidak ditemukan. Silakan masuk terlebih dahulu.' });
    return;
  }
  const data = verifyToken(header.slice(7).trim());
  if (
    !data ||
    (data.role !== 'staff' && data.role !== 'sprinter' && data.role !== 'owner') ||
    !Number.isInteger(data.storeId)
  ) {
    res.status(401).json({ error: 'Sesi pegawai telah berakhir. Silakan masuk kembali.' });
    return;
  }
  const store = getStoreById(Number(data.storeId));
  if (!store || !store.isActive) {
    res.status(403).json({
      error: store?.blockReason || 'Akses toko saat ini sedang tidak aktif.',
    });
    return;
  }
  const staffAccountId = typeof data.staffAccountId === 'string' ? data.staffAccountId.trim() : '';
  if (staffAccountId) {
    const staffAcc = getStoreStaffAccountById(staffAccountId);
    if (!staffAcc) {
      res.status(401).json({
        error: 'Akun pegawai atau Sprinter sudah dihapus oleh Owner. Silakan masuk kembali.',
      });
      return;
    }
    if (!staffAcc.isActive) {
      res.status(403).json({
        error: 'Akun pegawai atau Sprinter Anda telah dinonaktifkan oleh Owner.',
      });
      return;
    }
    req.staffRole = staffAcc.role === 'sprinter' ? 'sprinter' : 'staff';
    req.staffUserId = staffAcc.userId;
    req.staffName = staffAcc.name;
  } else {
    req.staffRole = data.role === 'sprinter' ? 'sprinter' : data.role === 'owner' ? 'owner' : 'staff';
    req.staffUserId = typeof data.userId === 'string' ? data.userId : store.userId;
    req.staffName = typeof data.staffName === 'string' ? data.staffName : '';
  }
  req.staffStoreId = store.id;
  req.staffAccountId = staffAccountId;
  next();
}

function requireNonSprinterStaffAuth(req: StaffRequest, res: Response, next: NextFunction): void {
  requireStaffAuth(req, res, () => {
    if (req.staffRole === 'sprinter') {
      res.status(403).json({ error: 'Akun Sprinter hanya memiliki akses ke menu Orderan Masuk.' });
      return;
    }
    next();
  });
}

function requireOwnerAuth(req: OwnerRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Akses Menu Owner diperlukan.' });
    return;
  }
  const data = verifyToken(header.slice(7).trim());
  if (!data || data.role !== 'owner' || !Number.isInteger(data.storeId)) {
    res.status(403).json({
      error: 'Hanya akun Owner toko yang diizinkan mengakses pengaturan ini.',
    });
    return;
  }
  const store = getStoreById(Number(data.storeId));
  if (!store || !store.isActive) {
    res.status(403).json({
      error: store?.blockReason || 'Akses toko saat ini sedang tidak aktif.',
    });
    return;
  }
  req.ownerStoreId = store.id;
  next();
}

function requireDevAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Akses Pengembang terkunci. Silakan masukkan password.' });
    return;
  }
  const data = verifyToken(header.slice(7).trim());
  if (!data || data.role !== 'developer') {
    res.status(403).json({
      error: 'Sesi Pengembang telah berakhir. Silakan masuk kembali.',
    });
    return;
  }
  next();
}

function validateStoreForConsumer(rawStoreId: unknown, res: Response): number | null {
  const storeId = Number(rawStoreId);
  if (!Number.isInteger(storeId) || storeId <= 0) {
    res.status(400).json({ error: 'Pilih toko yang valid terlebih dahulu.' });
    return null;
  }
  const store = getStoreById(storeId);
  if (!store) {
    res.status(404).json({ error: 'Toko tidak ditemukan.' });
    return null;
  }
  if (!store.isActive) {
    res.status(403).json({ error: store.blockReason || 'Toko sedang tidak aktif.' });
    return null;
  }
  return store.id;
}

function parseAdTargetingInput(raw: any): {
  brandName: string;
  brandKey: string;
  targetCategory: string;
  targetProvince: string;
  targetCity: string;
  targetStoreIds: number[];
} {
  const brandName = String(raw?.brandName || '').trim().slice(0, 80);
  const brandKey = normalizeAdBrandKey(typeof raw?.brandKey === 'string' ? raw.brandKey : '', brandName);
  const targetCategory = String(raw?.targetCategory || '').trim().slice(0, 100);
  const targetProvince = String(raw?.targetProvince || '').trim().slice(0, 100);
  const targetCity = String(raw?.targetCity || '').trim().slice(0, 100);
  const targetStoreIds = Array.isArray(raw?.targetStoreIds)
    ? Array.from(
        new Set<number>(
          (raw.targetStoreIds as unknown[])
            .map((x: unknown) => Number(x))
            .filter((n: number): n is number => Number.isInteger(n) && n > 0)
        )
      )
    : [];
  return {
    brandName,
    brandKey,
    targetCategory,
    targetProvince,
    targetCity,
    targetStoreIds,
  };
}

async function startServer() {
  const app = express();
  app.use(
    express.json({
      limit: '10mb',
      verify: (req: any, _res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    })
  );

  async function resolveStorePaymentSettingsSynced(storeId: number): Promise<StorePaymentSettings> {
    const localSettings = getStorePaymentSettings(storeId);
    const fsDoc = await getFirestoreDoc(`stores/${storeId}/settings/payment_config`);
    if (fsDoc && fsDoc.settingType === 'payment_config') {
      const fsUpdated = Date.parse(String(fsDoc.updatedAt || '')) || 0;
      const localUpdated = Date.parse(String(localSettings.updatedAt || '')) || 0;
      if (fsUpdated >= localUpdated) {
        return upsertStorePaymentSettings(storeId, {
          cashEnabled: Boolean(fsDoc.cashEnabled),
          bankTransferEnabled: Boolean(fsDoc.bankTransferEnabled),
          ewalletQrisEnabled: Boolean(fsDoc.ewalletQrisEnabled),
          bankName: String(fsDoc.bankName || ''),
          bankAccountNumber: String(fsDoc.bankAccountNumber || ''),
          bankAccountHolder: String(fsDoc.bankAccountHolder || ''),
          ewalletProvider: String(fsDoc.ewalletProvider || ''),
          ewalletAccountNumber: String(fsDoc.ewalletAccountNumber || ''),
          ewalletAccountName: String(fsDoc.ewalletAccountName || ''),
          qrisMerchantName: String(fsDoc.qrisMerchantName || ''),
          qrisPayload: String(fsDoc.qrisPayload || ''),
          qrisImageUrl: String(fsDoc.qrisImageUrl || ''),
          paymentInstructions: String(fsDoc.paymentInstructions || ''),
          updatedAt: String(fsDoc.updatedAt || new Date().toISOString()),
        });
      }
    }
    return localSettings;
  }

  async function verifyStoreExistsCloudOrLocal(storeId: number): Promise<{
    exists: boolean;
    isActive: boolean;
    name: string;
    blockReason?: string;
  }> {
    const localStore = getStoreById(storeId);
    if (localStore) {
      return {
        exists: true,
        isActive: Boolean(localStore.isActive),
        name: localStore.name,
        blockReason: localStore.blockReason,
      };
    }
    const fsStore = await getFirestoreDoc(`stores/${storeId}`);
    if (fsStore && Number(fsStore.store_id) === storeId) {
      const hydrated = ensureCloudStoreInLocalDb({
        id: storeId,
        storeCode: String(fsStore.storeCode || ''),
        userId: String(fsStore.userId || ''),
        ownerUserId: String(fsStore.ownerUserId || ''),
        name: String(fsStore.name || `Toko #${storeId}`),
        ownerName: String(fsStore.ownerName || ''),
        address: String(fsStore.address || ''),
        province: String(fsStore.province || ''),
        city: String(fsStore.city || ''),
        businessCategory: String(fsStore.businessCategory || ''),
        latitude: typeof fsStore.latitude === 'number' ? fsStore.latitude : null,
        longitude: typeof fsStore.longitude === 'number' ? fsStore.longitude : null,
        parentStoreId: typeof fsStore.parentStoreId === 'number' ? fsStore.parentStoreId : null,
        isBranch: Boolean(fsStore.isBranch),
        branchLabel: String(fsStore.branchLabel || ''),
        isActive: fsStore.isActive !== false,
        isOpen: fsStore.isOpen !== false,
        isTrial: Boolean(fsStore.isTrial),
        adMode: String(fsStore.adMode || 'developer'),
        createdAt: typeof fsStore.createdAt === 'string' ? fsStore.createdAt : undefined,
        updatedAt: typeof fsStore.updatedAt === 'string' ? fsStore.updatedAt : undefined,
      });
      return {
        exists: true,
        isActive: hydrated ? Boolean(hydrated.isActive) : fsStore.isActive !== false,
        name: hydrated?.name || String(fsStore.name || `Toko #${storeId}`),
        blockReason: hydrated?.blockReason || String(fsStore.blockReason || ''),
      };
    }
    return { exists: false, isActive: false, name: '' };
  }

  async function validateStoreForConsumerOrder(
    rawStoreId: unknown,
    res: Response
  ): Promise<number | null> {
    const storeId = Number(rawStoreId);
    if (!Number.isInteger(storeId) || storeId <= 0) {
      res.status(400).json({ error: 'Pilih toko yang valid terlebih dahulu.' });
      return null;
    }
    const resolved = await verifyStoreExistsCloudOrLocal(storeId);
    if (!resolved.exists) {
      res.status(404).json({ error: 'Toko tidak ditemukan.' });
      return null;
    }
    if (!resolved.isActive) {
      res.status(403).json({ error: resolved.blockReason || 'Toko sedang tidak aktif.' });
      return null;
    }
    return storeId;
  }

  async function executeVerifiedOnlineSettlement(params: {
    storeId: number;
    receiptNumber: string;
    nextStatus: 'paid' | 'failed' | 'expired';
    verifiedSource: string;
  }) {
    const settled = settleOnlinePaymentRecord(params);
    const nowIso = new Date().toISOString();
    const paidAt = params.nextStatus === 'paid' ? settled.intent?.paidAt || nowIso : undefined;
    const revealToken = settled.intent?.paymentRevealToken || '';

    let firestoreSynced = false;
    if (revealToken && settled.intent?.paymentCommitHash) {
      const updateFields: Record<string, unknown> = {
        paymentStatus: params.nextStatus,
        paymentVerifiedSource: params.verifiedSource,
        paymentVerificationProof: revealToken,
        paymentUpdatedAt: nowIso,
        updatedAt: nowIso,
      };
      const maskKeys = [
        'paymentStatus',
        'paymentVerifiedSource',
        'paymentVerificationProof',
        'paymentUpdatedAt',
        'updatedAt',
      ];
      if (params.nextStatus === 'paid' && paidAt) {
        updateFields.paidAt = paidAt;
        maskKeys.push('paidAt');
      }
      const patchRes = await patchFirestoreDoc(
        `stores/${params.storeId}/orders/${params.receiptNumber}`,
        updateFields,
        maskKeys
      );
      firestoreSynced = patchRes.ok;
    }

    broadcastStoreEvent(params.storeId, 'orders', {
      receiptNumber: params.receiptNumber,
      paymentStatus: params.nextStatus,
      verifiedSource: params.verifiedSource,
    });

    if (params.nextStatus === 'paid') {
      const orders = listConsumerOrders(params.storeId, { receiptNumbers: [params.receiptNumber] });
      const matchedOrder = orders[0];
      const staffSubs = listPushSubscriptionsForStoreStaff(params.storeId, [
        'staff',
        'sprinter',
        'owner',
      ]);
      const itemCount = Array.isArray(matchedOrder?.items) ? matchedOrder.items.length : 0;
      const customerLabel = matchedOrder?.customerName || 'Konsumen';
      const paidStoreName = getStoreById(params.storeId)?.name;
      const paidDisplayNum = getOrderDisplayNumber(
        matchedOrder || { receiptNumber: params.receiptNumber },
        paidStoreName
      );
      dispatchWebPushToSubscriptions(staffSubs, (sub) => ({
        title:
          sub.role === 'sprinter'
            ? `Order Baru Masuk (${paidDisplayNum})`
            : `Pembayaran Lunas ${paidDisplayNum}`,
        body:
          sub.role === 'sprinter'
            ? `Ada pesanan baru dari ${customerLabel} - ${itemCount} item. Segera siapkan!`
            : matchedOrder?.customerName
              ? `${customerLabel} sudah membayar online · Siap diproses di Jalur Prioritas.`
              : 'Pembayaran online telah terverifikasi. Pesanan siap diproses.',
        tag: `duluin-paid-store-${params.storeId}-${params.receiptNumber}`,
        data: {
          targetRole: sub.role,
          storeId: params.storeId,
          receiptNumber: params.receiptNumber,
          status: matchedOrder?.status || 'incoming',
          url: `/?notifRole=${sub.role}&storeId=${params.storeId}&receipt=${encodeURIComponent(params.receiptNumber)}`,
        },
      }));

      const sprinterFcmTokens = listFcmDeviceTokensByFilter({
        roles: ['sprinter'],
        storeId: params.storeId,
      });
      if (sprinterFcmTokens.length > 0) {
        void dispatchFcmTokensPush(sprinterFcmTokens, {
          title: `Order Baru Masuk (${paidDisplayNum})`,
          body: `Ada pesanan baru dari ${customerLabel} - ${itemCount} item. Segera siapkan!`,
          tag: `duluin-paid-sprinter-${params.storeId}-${params.receiptNumber}`,
          data: {
            targetRole: 'sprinter',
            storeId: params.storeId,
            receiptNumber: params.receiptNumber,
            status: matchedOrder?.status || 'incoming',
            url: `/?notifRole=sprinter&storeId=${params.storeId}&receipt=${encodeURIComponent(params.receiptNumber)}`,
          },
        });
      }

      const consumerSubs = listPushSubscriptionsForConsumerOrder({
        receiptNumber: params.receiptNumber,
        whatsappNumber: matchedOrder?.whatsappNumber,
      });
      dispatchWebPushToSubscriptions(consumerSubs, () => ({
        title: `Pembayaran Terverifikasi ${paidDisplayNum}`,
        body: 'Pembayaran berhasil dikonfirmasi. Pesanan Anda segera diteruskan ke petugas toko.',
        tag: `duluin-paid-consumer-${params.receiptNumber}`,
        data: {
          targetRole: 'consumer',
          storeId: params.storeId,
          receiptNumber: params.receiptNumber,
          status: matchedOrder?.status || 'incoming',
          url: `/?notifRole=consumer&storeId=${params.storeId}&receipt=${encodeURIComponent(params.receiptNumber)}`,
        },
      }));
    }

    return {
      ...settled,
      firestoreSynced,
    };
  }

  function verifyWebhookSignature(
    req: Request & { rawBody?: string },
    meta: { storeId: number; receiptNumber: string; nextStatus: string; amount?: number }
  ): boolean {
    const xenditToken = (process.env.XENDIT_CALLBACK_TOKEN || '').trim();
    const headerXendit = String(req.headers['x-callback-token'] || '').trim();
    if (xenditToken && headerXendit && timingSafeComparePlain(headerXendit, xenditToken)) {
      return true;
    }

    const midtransServerKey = (process.env.MIDTRANS_SERVER_KEY || '').trim();
    if (
      midtransServerKey &&
      typeof req.body?.signature_key === 'string' &&
      typeof req.body?.order_id === 'string' &&
      typeof req.body?.status_code === 'string' &&
      typeof req.body?.gross_amount === 'string'
    ) {
      const expectedMidtrans = crypto
        .createHash('sha512')
        .update(
          `${req.body.order_id}${req.body.status_code}${req.body.gross_amount}${midtransServerKey}`
        )
        .digest('hex');
      if (timingSafeComparePlain(req.body.signature_key.trim().toLowerCase(), expectedMidtrans)) {
        return true;
      }
    }

    const webhookSig = String(req.headers['x-payment-signature'] || '').trim().toLowerCase();
    if (!webhookSig) return false;

    const secret = (process.env.PAYMENT_WEBHOOK_SECRET || '').trim() || SESSION_SECRET;
    const rawBody = typeof req.rawBody === 'string' ? req.rawBody : JSON.stringify(req.body || {});
    const expectedRawHmac = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    if (timingSafeComparePlain(webhookSig, expectedRawHmac)) {
      return true;
    }

    const canonicalPayload = `${meta.storeId}|${meta.receiptNumber}|${meta.nextStatus}|${
      typeof meta.amount === 'number' ? Math.round(meta.amount) : ''
    }`;
    const expectedCanonicalHmac = crypto
      .createHmac('sha256', secret)
      .update(canonicalPayload)
      .digest('hex');
    return timingSafeComparePlain(webhookSig, expectedCanonicalHmac);
  }

  // --- PUBLIC LOCALE DETECTION, CATEGORIES, STORES & HOME ADS ---

  app.get('/api/locale/detect', (req, res) => {
    const rawHeader =
      req.headers['cf-ipcountry'] ||
      req.headers['x-appengine-country'] ||
      req.headers['x-vercel-ip-country'] ||
      req.headers['x-country-code'] ||
      '';
    const candidate = (Array.isArray(rawHeader) ? rawHeader[0] : rawHeader).trim().toUpperCase();
    const countryCode =
      /^[A-Z]{2}$/.test(candidate) && candidate !== 'ZZ' && candidate !== 'XX' && candidate !== 'T1'
        ? candidate
        : null;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ countryCode });
  });

  app.get('/api/categories', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ categories: listBusinessCategories() });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat kategori usaha.' });
    }
  });

  app.get('/api/stores', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ stores: listPublicStores() });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat daftar toko.' });
    }
  });

  app.get('/api/stores/discover', (req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const stores = listPublicStores({
        province: typeof req.query.province === 'string' ? req.query.province : '',
        city: typeof req.query.city === 'string' ? req.query.city : '',
        businessCategory: typeof req.query.category === 'string' ? req.query.category : '',
        query: typeof req.query.q === 'string' ? req.query.q : '',
      });
      res.json({ stores });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mencari toko.' });
    }
  });

  app.get('/api/stores/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    publicStoreListEventClients.add(res);
    res.write(`event: connected\ndata: ${JSON.stringify({ at: Date.now() })}\n\n`);

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        publicStoreListEventClients.delete(res);
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      publicStoreListEventClients.delete(res);
    });
  });

  app.post('/api/stores/register', (req, res) => {
    try {
      const body = req.body ?? {};
      const store = registerFreeStore({
        name: String(body.name || ''),
        ownerName: String(body.ownerName || ''),
        address: String(body.address || ''),
        province: String(body.province || ''),
        city: String(body.city || ''),
        businessCategory: String(body.businessCategory || ''),
        userId: String(body.userId || ''),
        password: String(body.password || ''),
        latitude: Number(body.latitude),
        longitude: Number(body.longitude),
      });
      const token = signToken({
        role: 'owner',
        storeId: store.id,
        userId: store.ownerUserId || store.userId,
      });

      const devSubs = listPushSubscriptionsForDevelopers();
      dispatchWebPushToSubscriptions(devSubs, () => ({
        title: `Toko Baru Terdaftar: ${store.name}`,
        body: `${store.city || 'Indonesia'} · Owner: ${store.ownerName || store.ownerUserId || store.userId}`,
        tag: `duluin-dev-new-store-${store.id}`,
        data: {
          targetRole: 'developer',
          tab: 'pelanggan',
          storeId: store.id,
          url: `/?notifRole=developer&tab=pelanggan&storeId=${store.id}`,
        },
      }));

      broadcastPublicStoresEvent({ storeId: store.id, action: 'register' });
      res.status(201).json({ role: 'owner', token, store });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal mendaftarkan toko baru.' });
    }
  });

  app.post('/api/consumers/register', (req, res) => {
    try {
      const body = req.body ?? {};
      const consumer = registerConsumer({
        name: String(body.name || ''),
        phone: String(body.phone || ''),
        userId: String(body.userId || ''),
        password: String(body.password || ''),
      });
      const token = signToken({
        role: 'consumer',
        consumerId: consumer.id,
        userId: consumer.userId,
      });
      res.status(201).json({ role: 'consumer', token, consumer });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal mendaftarkan akun konsumen.' });
    }
  });

  app.post('/api/consumers/login', (req, res) => {
    try {
      const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!userId || !password) {
        res.status(400).json({ error: 'User ID dan password wajib diisi.' });
        return;
      }
      const unified = verifyUniversalLogin(userId, password, 'consumer');
      if (!unified.ok) {
        res.status(401).json({
          error: unified.error || 'User ID atau password salah.',
          code: unified.notFound ? 'USER_NOT_FOUND' : 'AUTH_FAILED',
        });
        return;
      }
      if (unified.role === 'staff' && unified.store) {
        const resolvedRole: 'staff' | 'sprinter' =
          unified.staffAccount?.role === 'sprinter' ? 'sprinter' : 'staff';
        const token = signToken({
          role: resolvedRole,
          storeId: unified.store.id,
          userId: unified.staffAccount?.userId || unified.store.userId,
          staffAccountId: unified.staffAccount?.id || '',
          staffName: unified.staffAccount?.name || '',
        });
        res.json({
          role: resolvedRole,
          token,
          store: unified.store,
          staffAccount: unified.staffAccount,
        });
        return;
      }
      if (unified.role === 'owner' && unified.store) {
        const token = signToken({
          role: 'owner',
          storeId: unified.store.id,
          userId: unified.store.ownerUserId || unified.store.userId,
        });
        res.json({ role: 'owner', token, store: unified.store });
        return;
      }
      const token = signToken({
        role: 'consumer',
        consumerId: unified.consumer?.id,
        userId: unified.consumer?.userId,
      });
      res.json({ role: 'consumer', token, consumer: unified.consumer });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memproses login konsumen.' });
    }
  });

  app.get('/api/stores/:id', (req, res) => {
    try {
      const storeId = Number(req.params.id);
      if (!Number.isInteger(storeId) || storeId <= 0) {
        res.status(400).json({ error: 'ID toko tidak valid.' });
        return;
      }
      const store = getStoreById(storeId);
      if (!store) {
        res.status(404).json({ error: 'Toko tidak ditemukan.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json({ store });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat info toko.' });
    }
  });

  app.get('/api/stores/:id/payment-settings', async (req, res) => {
    try {
      const storeId = Number(req.params.id);
      if (!Number.isInteger(storeId) || storeId <= 0) {
        res.status(400).json({ error: 'ID toko tidak valid.' });
        return;
      }
      const settings = await resolveStorePaymentSettingsSynced(storeId);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ settings });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat pengaturan pembayaran toko.' });
    }
  });

  app.get('/api/stores/:id/background', (req, res) => {
    try {
      const storeId = Number(req.params.id);
      if (!Number.isInteger(storeId) || storeId <= 0) {
        res.status(400).json({ error: 'ID toko tidak valid.' });
        return;
      }
      const store = getStoreById(storeId);
      if (!store) {
        res.status(404).json({ error: 'Toko tidak ditemukan.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json({ backgroundUrl: getStoreCustomBackground(storeId) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat background toko.' });
    }
  });

  app.get('/api/stores/:id/events', (req, res) => {
    const storeId = validateStoreForConsumer(req.params.id, res);
    if (!storeId) return;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let clients = storeEventClients.get(storeId);
    if (!clients) {
      clients = new Set<Response>();
      storeEventClients.set(storeId, clients);
    }
    clients.add(res);

    res.write(
      `event: connected\ndata: ${JSON.stringify({ storeId, at: Date.now() })}\n\n`
    );

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        clients?.delete(res);
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      clients?.delete(res);
      if (clients && clients.size === 0) {
        storeEventClients.delete(storeId);
      }
    });
  });

  app.get('/api/ads/home', (req, res) => {
    try {
      const rawId = Number(req.query.storeId);
      const storeId = Number.isInteger(rawId) && rawId > 0 ? rawId : null;
      res.setHeader('Cache-Control', 'no-store');
      res.json(getHomeAdVideos(storeId));
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat iklan beranda.' });
    }
  });

  app.get('/api/ads/developer', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        videos: listAdVideos('developer', null),
        banners: listAdBanners('developer', null),
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat iklan pengembang.' });
    }
  });

  app.get('/api/banners/:fileName', (req, res) => {
    try {
      const fileName = String(req.params.fileName || '');
      const safePath = resolveSafeBannerPath(fileName);
      if (!safePath || !fs.existsSync(safePath)) {
        res.status(404).json({ error: 'Banner tidak ditemukan.' });
        return;
      }
      const ext = path.extname(safePath).toLowerCase();
      const mimeType =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : 'image/jpeg';
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      fs.createReadStream(safePath).pipe(res);
    } catch {
      res.status(500).json({ error: 'Gagal memuat gambar banner.' });
    }
  });

  app.get('/api/videos/:fileName', (req, res) => {
    try {
      const fileName = String(req.params.fileName || '');
      const safePath = resolveSafeVideoPath(fileName);
      if (!safePath || !fs.existsSync(safePath)) {
        res.status(404).json({ error: 'Video tidak ditemukan.' });
        return;
      }
      const stat = fs.statSync(safePath);
      const fileSize = stat.size;
      const ext = path.extname(safePath).toLowerCase();
      const mimeType =
        ext === '.webm'
          ? 'video/webm'
          : ext === '.mov'
            ? 'video/quicktime'
            : 'video/mp4';

      const range = req.headers.range;
      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        if (Number.isNaN(start) || start >= fileSize || end >= fileSize || start > end) {
          res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
          return;
        }
        const chunkSize = end - start + 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkSize,
          'Content-Type': mimeType,
        });
        fs.createReadStream(safePath, { start, end }).pipe(res);
      } else {
        res.writeHead(200, {
          'Content-Length': fileSize,
          'Content-Type': mimeType,
          'Accept-Ranges': 'bytes',
        });
        fs.createReadStream(safePath).pipe(res);
      }
    } catch {
      res.status(500).json({ error: 'Gagal memutar video.' });
    }
  });

  // --- STORE-SCOPED PUBLIC CONSUMER ENDPOINTS ---

  app.get('/api/categories/store', (req, res) => {
    try {
      const storeId = validateStoreForConsumer(req.query.storeId, res);
      if (!storeId) return;
      const includeEmpty = String(req.query.includeEmpty || '') === '1';
      res.setHeader('Cache-Control', 'no-store');
      res.json({ categories: listStoreCategories(storeId, !includeEmpty) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat kategori produk toko.' });
    }
  });

  app.get('/api/products', (req, res) => {
    try {
      const storeId = validateStoreForConsumer(req.query.storeId, res);
      if (!storeId) return;

      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId.trim() : '';

      if (q) {
        const results = searchProducts(storeId, q);
        if (sessionId) {
          logSearchHistory(storeId, sessionId, q, category, results.length);
          logActivity(storeId, sessionId, 'search_product', null, { query: q, count: results.length });
        }
        res.json({ products: results });
        return;
      }

      if (category) {
        const cleanCategory = normalizeCategorySlugInput(category);
        const products = getProductsByCategory(storeId, cleanCategory, false);
        if (sessionId) {
          logActivity(storeId, sessionId, 'browse_category', null, { category: cleanCategory });
        }
        res.json({ products });
        return;
      }

      res.json({ products: getAllProducts(storeId, false) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat daftar produk.' });
    }
  });

  app.post('/api/activity/session-start', (req, res) => {
    try {
      const storeId = validateStoreForConsumer(req.body?.storeId, res);
      if (!storeId) return;
      const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
      if (!sessionId) {
        res.status(400).json({ error: 'sessionId wajib diisi.' });
        return;
      }
      logActivity(storeId, sessionId, 'app_session_start', null, {});
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mencatat sesi.' });
    }
  });

  app.post('/api/activity/product-view', (req, res) => {
    try {
      const storeId = validateStoreForConsumer(req.body?.storeId, res);
      if (!storeId) return;
      const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
      const productId = Number(req.body?.productId);
      if (!sessionId || !Number.isInteger(productId) || productId <= 0) {
        res.status(400).json({ error: 'Data tampilan produk tidak valid.' });
        return;
      }
      const product = getProductById(storeId, productId);
      if (!product) {
        res.status(404).json({ error: 'Produk tidak ditemukan di toko ini.' });
        return;
      }
      logActivity(storeId, sessionId, 'product_view', productId, {});
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mencatat aktivitas.' });
    }
  });

  app.get('/api/ratings/status', (req, res) => {
    const storeId = Number(req.query.storeId);
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId.trim() : '';
    if (!Number.isInteger(storeId) || storeId <= 0 || !sessionId) {
      res.json({ rated: false });
      return;
    }
    res.json({ rated: hasSessionRated(storeId, sessionId) });
  });

  app.post('/api/ratings', (req, res) => {
    try {
      const storeId = validateStoreForConsumer(req.body?.storeId, res);
      if (!storeId) return;
      const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
      const rating = Number(req.body?.rating);
      if (!sessionId || ![1, 2, 3].includes(rating)) {
        res.status(400).json({ error: 'Penilaian tidak valid.' });
        return;
      }
      const result = saveCustomerRating(storeId, sessionId, rating as 1 | 2 | 3);
      if (result.duplicate) {
        res.status(409).json({
          error: 'Sesi ini sudah mengirim penilaian sebelumnya untuk toko ini.',
          duplicate: true,
        });
        return;
      }
      broadcastStoreEvent(storeId, 'ratings');
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menyimpan penilaian.' });
    }
  });

  app.get('/api/stores/:storeId/orders/next-number-preview', (req, res) => {
    try {
      const storeId = Number(req.params.storeId);
      if (!Number.isInteger(storeId) || storeId <= 0) {
        res.status(400).json({ error: 'ID toko tidak valid.' });
        return;
      }
      const storeName =
        typeof req.query.storeName === 'string' && req.query.storeName.trim()
          ? req.query.storeName.trim()
          : undefined;
      const preview = peekNextStoreOrderNumber(storeId, storeName);
      res.json(preview);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat pratinjau nomor pesanan.' });
    }
  });

  app.post('/api/stores/:storeId/orders/next-number', (req, res) => {
    try {
      const storeId = Number(req.params.storeId);
      if (!Number.isInteger(storeId) || storeId <= 0) {
        res.status(400).json({ error: 'ID toko tidak valid.' });
        return;
      }
      const storeName =
        typeof req.body?.storeName === 'string' && req.body.storeName.trim()
          ? req.body.storeName.trim()
          : undefined;
      const allocated = allocateNextStoreOrderNumber(storeId, storeName);
      res.json(allocated);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal membuat nomor pesanan harian.' });
    }
  });

  app.post('/api/orders/record', async (req, res) => {
    try {
      const storeId = await validateStoreForConsumerOrder(req.body?.storeId, res);
      if (!storeId) return;

      const receiptNumber =
        typeof req.body?.receiptNumber === 'string' ? req.body.receiptNumber.trim() : '';
      const displayOrderNumber =
        typeof req.body?.displayOrderNumber === 'string'
          ? req.body.displayOrderNumber.trim().slice(0, 140)
          : '';
      const orderSequence =
        typeof req.body?.orderSequence === 'number' && Number.isFinite(req.body.orderSequence)
          ? Math.max(0, Math.floor(req.body.orderSequence))
          : 0;
      const orderDateKey =
        typeof req.body?.orderDateKey === 'string' && /^\d{8}$/.test(req.body.orderDateKey.trim())
          ? req.body.orderDateKey.trim()
          : '';
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      if (rawItems.length === 0) {
        res.status(400).json({ error: 'Item belanja wajib diisi.' });
        return;
      }

      const items = rawItems.slice(0, 100).map((it: any) => {
        const qty = Math.max(1, Math.min(999, Math.round(Number(it?.quantity) || 1)));
        const unitPrice = Math.max(0, Math.round(Number(it?.unitPrice) || 0));
        const lineTotal = Math.max(0, Math.round(Number(it?.lineTotal) || qty * unitPrice));
        return {
          productId: Math.max(0, Math.round(Number(it?.productId) || 0)),
          productName: String(it?.productName || 'Produk').trim().slice(0, 160),
          brand: String(it?.brand || 'Umum').trim().slice(0, 100) || 'Umum',
          variant: String(it?.variant || '').trim().slice(0, 120),
          categorySlug: String(it?.categorySlug || '').trim().slice(0, 60),
          quantity: qty,
          unitPrice,
          lineTotal,
        };
      });

      const subtotalAmount = Math.max(
        0,
        Math.round(
          Number(req.body?.subtotalAmount) ||
            items.reduce((sum: number, item: any) => sum + item.lineTotal, 0)
        )
      );
      const feeCfg = getServiceFeeConfig();
      const feeParts = resolveOrderServiceFeeBreakdown(
        {
          serviceFee:
            typeof req.body?.serviceFee === 'number' ? Number(req.body.serviceFee) : undefined,
          developerFeeShare:
            typeof req.body?.developerFeeShare === 'number'
              ? Number(req.body.developerFeeShare)
              : undefined,
          storeFeeShare:
            typeof req.body?.storeFeeShare === 'number'
              ? Number(req.body.storeFeeShare)
              : undefined,
          priorityFee:
            typeof req.body?.priorityFee === 'number' ? Number(req.body.priorityFee) : undefined,
        },
        feeCfg
      );
      const priorityFee = feeParts.serviceFee;
      const isPriorityReq = Boolean(req.body?.isPriorityOrder);

      const rawMethod = String(req.body?.paymentMethod || 'cash').trim();
      const paymentMethod: PaymentMethodId =
        rawMethod === 'bank_transfer' || rawMethod === 'ewallet_qris' ? rawMethod : 'cash';

      const existingIntent =
        paymentMethod !== 'cash' ? getPaymentIntentSecret(storeId, receiptNumber) : null;
      const paymentStatus: OrderPaymentStatus =
        paymentMethod === 'cash'
          ? 'waiting_cash'
          : existingIntent?.paymentStatus === 'paid'
            ? 'paid'
            : 'pending_online';

      const totalAmount = Math.max(
        0,
        Math.round(Number(req.body?.totalAmount) || subtotalAmount + feeParts.serviceFee)
      );
      const createdAt =
        typeof req.body?.createdAt === 'string' && !Number.isNaN(Date.parse(req.body.createdAt))
          ? new Date(req.body.createdAt).toISOString()
          : new Date().toISOString();

      const result = recordStoreSale({
        storeId,
        receiptNumber: receiptNumber || undefined,
        displayOrderNumber: displayOrderNumber || undefined,
        orderSequence: orderSequence || undefined,
        orderDateKey: orderDateKey || undefined,
        sessionId: typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '',
        customerName: typeof req.body?.customerName === 'string' ? req.body.customerName.trim().slice(0, 100) : '',
        whatsappNumber: typeof req.body?.whatsappNumber === 'string' ? req.body.whatsappNumber.trim().slice(0, 40) : '',
        note: typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : '',
        subtotalAmount,
        priorityFee,
        serviceFee: feeParts.serviceFee,
        developerFeeShare: feeParts.developerShare,
        storeFeeShare: feeParts.storeShare,
        totalAmount,
        isPriorityOrder: isPriorityReq,
        status: 'incoming',
        paymentMethod,
        paymentStatus,
        paymentChannel:
          existingIntent?.paymentChannel ||
          (typeof req.body?.paymentChannel === 'string'
            ? req.body.paymentChannel.trim().slice(0, 80)
            : paymentMethod === 'cash'
              ? 'Tunai Kasir'
              : ''),
        paymentReference:
          existingIntent?.paymentReference ||
          (typeof req.body?.paymentReference === 'string'
            ? req.body.paymentReference.trim().slice(0, 80)
            : ''),
        paymentTargetSummary:
          existingIntent?.paymentTargetSummary ||
          (typeof req.body?.paymentTargetSummary === 'string'
            ? req.body.paymentTargetSummary.trim().slice(0, 240)
            : ''),
        qrisPayload:
          existingIntent?.qrisPayload ||
          (typeof req.body?.qrisPayload === 'string' ? req.body.qrisPayload.trim().slice(0, 1024) : ''),
        paymentCommitHash:
          existingIntent?.paymentCommitHash ||
          (typeof req.body?.paymentCommitHash === 'string'
            ? req.body.paymentCommitHash.trim().slice(0, 128)
            : ''),
        paymentExpiresAt:
          existingIntent?.expiresAt ||
          (typeof req.body?.paymentExpiresAt === 'string' ? req.body.paymentExpiresAt.trim().slice(0, 64) : null),
        createdAt,
        items,
      });

      const finalReceiptNumber = result.order?.receiptNumber || receiptNumber;
      broadcastStoreEvent(storeId, 'orders', {
        receiptNumber: finalReceiptNumber,
        isPriorityOrder: isPriorityReq,
        paymentMethod,
        paymentStatus,
      });

      const recordedOrder = result.order;
      if (!result.duplicate && recordedOrder) {
        broadcastStoreEvent(storeId, 'products', {
          receiptNumber: finalReceiptNumber,
          reason: 'order_stock_decrement',
        });
        const recordedStore = getStoreById(storeId);
        const orderLabel = getOrderDisplayNumber(recordedOrder, recordedStore?.name);
        const staffSubs = listPushSubscriptionsForStoreStaff(storeId, ['staff', 'sprinter', 'owner']);
        const methodText =
          paymentMethod === 'cash'
            ? 'Cash (Bayar di Kasir)'
            : paymentStatus === 'paid'
              ? 'Sudah Dibayar Online'
              : 'Menunggu Pembayaran Online';
        dispatchWebPushToSubscriptions(staffSubs, (sub) => ({
          title:
            sub.role === 'sprinter'
              ? `Order Baru Masuk (${orderLabel})`
              : `Pesanan Baru ${orderLabel}`,
          body:
            sub.role === 'sprinter'
              ? `Ada pesanan baru dari ${recordedOrder.customerName || 'Konsumen'} - ${recordedOrder.items.length} item. Segera siapkan!`
              : `${recordedOrder.customerName || 'Konsumen'} · Rp ${totalAmount.toLocaleString('id-ID')} (${methodText})`,
          tag: `duluin-new-order-${storeId}-${finalReceiptNumber}`,
          data: {
            targetRole: sub.role,
            storeId,
            receiptNumber: finalReceiptNumber,
            status: 'incoming',
            url: `/?notifRole=${sub.role}&storeId=${storeId}&receipt=${encodeURIComponent(finalReceiptNumber)}`,
          },
        }));

        const sprinterFcmTokens = listFcmDeviceTokensByFilter({
          roles: ['sprinter'],
          storeId,
        });
        if (sprinterFcmTokens.length > 0) {
          void dispatchFcmTokensPush(sprinterFcmTokens, {
            title: `Order Baru Masuk (${orderLabel})`,
            body: `Ada pesanan baru dari ${recordedOrder.customerName || 'Konsumen'} - ${recordedOrder.items.length} item. Segera siapkan!`,
            tag: `duluin-new-order-${storeId}-${finalReceiptNumber}`,
            data: {
              targetRole: 'sprinter',
              storeId,
              receiptNumber: finalReceiptNumber,
              status: 'incoming',
              url: `/?notifRole=sprinter&storeId=${storeId}&receipt=${encodeURIComponent(finalReceiptNumber)}`,
            },
          });
        }

        const consumerSubs = listPushSubscriptionsForConsumerOrder({
          receiptNumber: finalReceiptNumber,
          whatsappNumber: recordedOrder.whatsappNumber,
        });
        dispatchWebPushToSubscriptions(consumerSubs, () => ({
          title: `Pesanan Dikonfirmasi ${orderLabel}`,
          body: `${recordedStore?.name || 'Toko'} menerima pesanan Anda (${recordedOrder.items.length} item · Rp ${totalAmount.toLocaleString('id-ID')}).`,
          tag: `duluin-confirmed-${finalReceiptNumber}`,
          data: {
            targetRole: 'consumer',
            storeId,
            receiptNumber: finalReceiptNumber,
            status: 'incoming',
            url: `/?notifRole=consumer&storeId=${storeId}&receipt=${encodeURIComponent(finalReceiptNumber)}`,
          },
        }));

        try {
          const rootStoreId = recordedStore?.parentStoreId || storeId;
          const billingGroup = buildBillingRecapGroups({ rootStoreId }).groups[0];
          if (billingGroup && billingGroup.dueStatus === 'overdue' && billingGroup.totalTransactions > 0) {
            const devSubs = listPushSubscriptionsForDevelopers();
            if (devSubs.length > 0) {
              const todayStamp = new Date().toISOString().slice(0, 10);
              const alertKey = `dev_overdue_push_${rootStoreId}`;
              if (getAppSetting(alertKey) !== todayStamp) {
                setAppSetting(alertKey, todayStamp);
                dispatchWebPushToSubscriptions(devSubs, () => ({
                  title: `Tagihan Jatuh Tempo · ${billingGroup.mainStore.name}`,
                  body: `Sudah melewati batas ${billingGroup.maxLateDays} hari (${billingGroup.totalTransactions} trx · Bagian Pengembang Rp ${billingGroup.totalDeveloperShare.toLocaleString('id-ID')}).`,
                  tag: `duluin-dev-overdue-${rootStoreId}-${todayStamp}`,
                  data: {
                    targetRole: 'developer',
                    tab: 'tagihan',
                    storeId: rootStoreId,
                    url: `/?notifRole=developer&tab=tagihan&storeId=${rootStoreId}`,
                  },
                }));
              }
            }
          }
        } catch {
          // Ignore non-critical billing notification failure
        }
      }

      res.json({ ok: true, duplicate: result.duplicate, order: result.order });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mencatat pesanan.' });
    }
  });

  app.get('/api/orders/track', (req, res) => {
    try {
      const storeIdRaw = Number(req.query.storeId);
      const storeId = Number.isInteger(storeIdRaw) && storeIdRaw > 0 ? storeIdRaw : undefined;
      const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId.trim() : '';
      const whatsappNumber = typeof req.query.phone === 'string' ? req.query.phone.trim() : '';
      const rawReceipts = typeof req.query.receipts === 'string' ? req.query.receipts : '';
      const receiptNumbers = rawReceipts
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);

      const orders = listConsumerOrders(storeId, { sessionId, whatsappNumber, receiptNumbers });
      res.setHeader('Cache-Control', 'no-store');
      res.json({ orders });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal melacak status pesanan.' });
    }
  });

  app.post('/api/orders/:receiptNumber/cancel', (req, res) => {
    try {
      const storeId = Number(req.body?.storeId);
      if (!Number.isInteger(storeId) || storeId <= 0) {
        res.status(400).json({ error: 'ID toko tidak valid.' });
        return;
      }
      const receiptNumber = String(req.params.receiptNumber || '').trim();
      if (!receiptNumber) {
        res.status(400).json({ error: 'Nomor order wajib diisi.' });
        return;
      }

      const result = cancelConsumerOrder(storeId, receiptNumber, {
        sessionId: typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : undefined,
        whatsappNumber:
          typeof req.body?.whatsappNumber === 'string' ? req.body.whatsappNumber.trim() : undefined,
        reason: typeof req.body?.reason === 'string' ? req.body.reason.trim() : undefined,
      });

      if (!result.ok || !result.order) {
        const statusCode =
          result.code === 'NOT_FOUND'
            ? 404
            : result.code === 'FORBIDDEN'
              ? 403
              : 409;
        res.status(statusCode).json({ error: result.error || 'Gagal membatalkan orderan.', code: result.code });
        return;
      }

      broadcastStoreEvent(storeId, 'orders', {
        receiptNumber,
        status: 'cancelled',
      });
      broadcastStoreEvent(storeId, 'products', {
        receiptNumber,
        reason: 'order_cancel_stock_restore',
      });

      const cancelledOrder = result.order;
      const cancelledStore = getStoreById(storeId);
      const cancelledLabel = getOrderDisplayNumber(cancelledOrder, cancelledStore?.name);
      const staffSubs = listPushSubscriptionsForStoreStaff(storeId, ['staff', 'sprinter', 'owner']);
      dispatchWebPushToSubscriptions(staffSubs, (sub) => ({
        title: `Orderan Dibatalkan ${cancelledLabel}`,
        body: `${cancelledOrder.customerName || 'Konsumen'} membatalkan pesanan.`,
        tag: `duluin-cancel-${storeId}-${receiptNumber}`,
        data: {
          targetRole: sub.role,
          storeId,
          receiptNumber,
          status: 'cancelled',
          url: `/?notifRole=${sub.role}&storeId=${storeId}&receipt=${encodeURIComponent(receiptNumber)}`,
        },
      }));

      const consumerSubs = listPushSubscriptionsForConsumerOrder({
        receiptNumber,
        whatsappNumber: cancelledOrder.whatsappNumber,
      });
      dispatchWebPushToSubscriptions(consumerSubs, () => ({
        title: `Orderan ${cancelledLabel} Dibatalkan`,
        body: 'Pembatalan pesanan Anda telah dikonfirmasi.',
        tag: `duluin-cancelled-${receiptNumber}`,
        data: {
          targetRole: 'consumer',
          storeId,
          receiptNumber,
          status: 'cancelled',
          url: `/?notifRole=consumer&storeId=${storeId}&receipt=${encodeURIComponent(receiptNumber)}`,
        },
      }));

      res.json({ ok: true, order: cancelledOrder });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal membatalkan orderan.' });
    }
  });

  // --- ONLINE PAYMENT INTENTS, WEBHOOK VERIFICATION & STATUS ---

  app.post('/api/payments/create-intent', async (req, res) => {
    try {
      const storeId = Number(req.body?.storeId);
      if (!Number.isInteger(storeId) || storeId <= 0) {
        res.status(400).json({ error: 'ID toko tidak valid.' });
        return;
      }
      const storeCheck = await verifyStoreExistsCloudOrLocal(storeId);
      if (!storeCheck.exists) {
        res.status(404).json({ error: 'Toko tidak ditemukan.' });
        return;
      }
      if (!storeCheck.isActive) {
        res.status(403).json({ error: storeCheck.blockReason || 'Toko sedang tidak aktif.' });
        return;
      }

      const receiptNumber =
        typeof req.body?.receiptNumber === 'string' ? req.body.receiptNumber.trim() : '';
      const rawMethod = String(req.body?.paymentMethod || '').trim();
      const totalAmount = Math.max(0, Math.round(Number(req.body?.totalAmount) || 0));

      if (!receiptNumber || !/^[a-zA-Z0-9_\-]{3,64}$/.test(receiptNumber)) {
        res.status(400).json({ error: 'Format nomor order tidak valid.' });
        return;
      }
      if (rawMethod !== 'bank_transfer' && rawMethod !== 'ewallet_qris') {
        res.status(400).json({ error: 'Metode pembayaran online tidak valid.' });
        return;
      }
      if (totalAmount <= 0) {
        res.status(400).json({ error: 'Total tagihan pembayaran harus lebih dari Rp 0.' });
        return;
      }

      const settings = await resolveStorePaymentSettingsSynced(storeId);
      if (rawMethod === 'bank_transfer' && !settings.bankTransferEnabled) {
        res.status(403).json({ error: 'Metode Transfer Bank sedang dinonaktifkan oleh Owner toko.' });
        return;
      }
      if (rawMethod === 'ewallet_qris' && !settings.ewalletQrisEnabled) {
        res.status(403).json({ error: 'Metode E-Wallet / QRIS sedang dinonaktifkan oleh Owner toko.' });
        return;
      }

      const cleanCode = receiptNumber.replace(/[^a-zA-Z0-9]/g, '').slice(-8).toUpperCase();
      const paymentReference = `PAY-${storeId}-${cleanCode}`;
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

      let paymentChannel = '';
      let paymentTargetSummary = '';
      let qrisPayload = '';

      if (rawMethod === 'bank_transfer') {
        const bankName = settings.bankName || 'Transfer Bank Toko';
        const accNo = settings.bankAccountNumber || '-';
        const holder = settings.bankAccountHolder || storeCheck.name;
        paymentChannel = bankName;
        paymentTargetSummary = `${bankName} · ${accNo} a.n. ${holder}`;
      } else {
        const provider = settings.ewalletProvider || 'QRIS / E-Wallet';
        const merchant = settings.qrisMerchantName || storeCheck.name;
        paymentChannel = provider;
        if (settings.ewalletAccountNumber) {
          paymentTargetSummary = `${provider} · ${settings.ewalletAccountNumber}${
            settings.ewalletAccountName ? ` a.n. ${settings.ewalletAccountName}` : ''
          }`;
        } else {
          paymentTargetSummary = `QRIS ${merchant}`;
        }
        qrisPayload =
          settings.qrisPayload ||
          `QRIS|MERCHANT=${merchant}|REF=${paymentReference}|AMOUNT=${totalAmount}|STORE=${storeId}`;
      }

      const created = createPaymentIntentRecord({
        storeId,
        receiptNumber,
        paymentMethod: rawMethod,
        paymentChannel,
        paymentReference,
        paymentTargetSummary,
        qrisPayload,
        totalAmount,
        expiresAt,
      });

      res.json({
        intent: {
          storeId: created.storeId,
          receiptNumber: created.receiptNumber,
          paymentMethod: created.paymentMethod,
          paymentStatus: created.paymentStatus,
          paymentChannel: created.paymentChannel,
          paymentReference: created.paymentReference,
          paymentTargetSummary: created.paymentTargetSummary,
          qrisPayload: created.qrisPayload,
          paymentCommitHash: created.paymentCommitHash,
          paymentExpiresAt: created.expiresAt,
          totalAmount: created.totalAmount,
        },
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal membuat sesi pembayaran online.' });
    }
  });

  app.get('/api/payments/status/:storeId/:receiptNumber', async (req, res) => {
    try {
      const storeId = Number(req.params.storeId);
      const receiptNumber = String(req.params.receiptNumber || '').trim();
      if (!Number.isInteger(storeId) || storeId <= 0 || !receiptNumber) {
        res.status(400).json({ error: 'Parameter status pembayaran tidak valid.' });
        return;
      }

      const localIntent = getPaymentIntentSecret(storeId, receiptNumber);
      if (localIntent) {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          storeId,
          receiptNumber,
          paymentMethod: localIntent.paymentMethod,
          paymentStatus: localIntent.paymentStatus,
          paymentChannel: localIntent.paymentChannel,
          paymentReference: localIntent.paymentReference,
          paymentVerifiedSource: localIntent.verifiedSource,
          paidAt: localIntent.paidAt,
          paymentExpiresAt: localIntent.expiresAt,
        });
        return;
      }

      const fsOrder = await getFirestoreDoc(`stores/${storeId}/orders/${receiptNumber}`);
      if (!fsOrder) {
        res.status(404).json({ error: 'Data pembayaran order tidak ditemukan.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        storeId,
        receiptNumber,
        paymentMethod: fsOrder.paymentMethod || 'cash',
        paymentStatus: fsOrder.paymentStatus || 'waiting_cash',
        paymentChannel: fsOrder.paymentChannel || '',
        paymentReference: fsOrder.paymentReference || '',
        paymentVerifiedSource: fsOrder.paymentVerifiedSource || '',
        paidAt: fsOrder.paidAt || null,
        paymentExpiresAt: fsOrder.paymentExpiresAt || null,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memeriksa status pembayaran.' });
    }
  });

  app.post('/api/payments/webhook', async (req: Request & { rawBody?: string }, res) => {
    try {
      const body = req.body ?? {};
      const externalRef = String(
        body.paymentReference || body.order_id || body.external_id || body.receiptNumber || ''
      ).trim();

      const matchedIntent = externalRef ? getPaymentIntentByReference(externalRef) : null;
      const storeId = Number(body.storeId || matchedIntent?.storeId || 0);
      const receiptNumber = String(body.receiptNumber || matchedIntent?.receiptNumber || '').trim();

      if (!Number.isInteger(storeId) || storeId <= 0 || !receiptNumber) {
        res.status(404).json({ error: 'Referensi transaksi pembayaran tidak ditemukan.' });
        return;
      }

      const rawGatewayStatus = String(
        body.paymentStatus || body.transaction_status || body.status || 'paid'
      )
        .trim()
        .toLowerCase();

      let nextStatus: 'paid' | 'failed' | 'expired' = 'paid';
      if (['settlement', 'capture', 'paid', 'succeeded', 'completed'].includes(rawGatewayStatus)) {
        nextStatus = 'paid';
      } else if (['expire', 'expired'].includes(rawGatewayStatus)) {
        nextStatus = 'expired';
      } else if (['deny', 'cancel', 'failure', 'failed'].includes(rawGatewayStatus)) {
        nextStatus = 'failed';
      } else if (rawGatewayStatus === 'pending') {
        res.json({ ok: true, paymentStatus: 'pending_online', ignored: true });
        return;
      } else {
        res.status(400).json({ error: 'Status webhook pembayaran tidak dikenali.' });
        return;
      }

      const rawAmount =
        body.amount !== undefined
          ? Number(body.amount)
          : body.gross_amount !== undefined
            ? Number(body.gross_amount)
            : body.paid_amount !== undefined
              ? Number(body.paid_amount)
              : undefined;

      const sigValid = verifyWebhookSignature(req, {
        storeId,
        receiptNumber,
        nextStatus,
        amount: typeof rawAmount === 'number' && !Number.isNaN(rawAmount) ? rawAmount : undefined,
      });

      if (!sigValid) {
        res.status(401).json({ error: 'Signature webhook pembayaran tidak valid.' });
        return;
      }

      if (
        matchedIntent &&
        typeof rawAmount === 'number' &&
        !Number.isNaN(rawAmount) &&
        Math.round(rawAmount) !== Math.round(matchedIntent.totalAmount)
      ) {
        res.status(400).json({ error: 'Nominal pembayaran webhook tidak sesuai dengan total order.' });
        return;
      }

      const verifiedSource = String(body.verifiedSource || 'payment_gateway_webhook')
        .trim()
        .slice(0, 80);

      const settled = await executeVerifiedOnlineSettlement({
        storeId,
        receiptNumber,
        nextStatus,
        verifiedSource,
      });

      res.json({
        ok: true,
        alreadyPaid: settled.alreadyPaid,
        paymentStatus: settled.intent?.paymentStatus || nextStatus,
        firestoreSynced: settled.firestoreSynced,
        order: settled.order,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memproses webhook pembayaran.' });
    }
  });

  app.post('/api/payments/sandbox-simulate-webhook', requireNonSprinterStaffAuth, async (req: StaffRequest, res) => {
    try {
      const allowSandbox =
        process.env.NODE_ENV !== 'production' ||
        process.env.ALLOW_SANDBOX_PAYMENT_SIMULATION === 'true';
      if (!allowSandbox) {
        res.status(403).json({
          error: 'Simulasi webhook dinonaktifkan di environment produksi.',
        });
        return;
      }

      const storeId = req.staffStoreId!;
      const receiptNumber =
        typeof req.body?.receiptNumber === 'string' ? req.body.receiptNumber.trim() : '';
      if (!receiptNumber) {
        res.status(400).json({ error: 'Nomor order wajib diisi.' });
        return;
      }

      const intent = getPaymentIntentSecret(storeId, receiptNumber);
      if (!intent) {
        res.status(404).json({ error: 'Sesi pembayaran online untuk order ini tidak ditemukan.' });
        return;
      }

      const settled = await executeVerifiedOnlineSettlement({
        storeId,
        receiptNumber,
        nextStatus: 'paid',
        verifiedSource: 'webhook_sandbox_test',
      });

      res.json({
        ok: true,
        paymentStatus: settled.intent?.paymentStatus || 'paid',
        firestoreSynced: settled.firestoreSynced,
        order: settled.order,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menjalankan simulasi webhook pembayaran.' });
    }
  });

  // --- UNIFIED STARTUP AUTH & ROLE-AUTO-DETECTION ---

  app.post('/api/auth/login', (req, res) => {
    try {
      const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const contextHint = req.body?.context === 'consumer' ? 'consumer' : 'store';
      if (!userId || !password) {
        res.status(400).json({ error: 'User ID dan password wajib diisi.' });
        return;
      }

      if (userId === '280308') {
        const cleanPass = password.trim();
        const envDevPass = (process.env.DEVELOPER_PASSWORD || '').trim();
        const valid = envDevPass
          ? timingSafeComparePlain(cleanPass, envDevPass)
          : verifyDeveloperPassword(cleanPass);

        if (!valid) {
          res.status(401).json({ error: 'User ID atau password salah.' });
          return;
        }
        const token = signToken({ role: 'developer' });
        res.json({ role: 'developer', token });
        return;
      }

      let unified = verifyUniversalLogin(userId, password, contextHint);

      if (!unified.ok && unified.notFound) {
        if (req.body?.deviceBackupRow && typeof req.body.deviceBackupRow === 'object') {
          const backupRow = req.body.deviceBackupRow;
          const isOwnerIdMatch =
            typeof backupRow.owner_user_id === 'string' &&
            backupRow.owner_user_id.trim().toLowerCase() === userId.toLowerCase();
          const roleHint = isOwnerIdMatch ? 'owner' : 'staff';
          const restored = restoreSingleStoreBackupIfAbsent(backupRow, password, roleHint);
          if (restored.ok && restored.store) {
            unified = { ok: true, role: restored.role || roleHint, store: restored.store };
          }
        } else if (req.body?.deviceStoreInfo && typeof req.body.deviceStoreInfo === 'object') {
          const storeObj = req.body.deviceStoreInfo as any;
          const isOwnerMatch =
            typeof storeObj.ownerUserId === 'string' &&
            storeObj.ownerUserId.trim().toLowerCase() === userId.toLowerCase();
          const roleHint = isOwnerMatch ? 'owner' : 'staff';
          const restored = reprovisionStoreFromDeviceIfAbsent(storeObj, password, roleHint);
          if (restored.ok && restored.store) {
            unified = { ok: true, role: restored.role || roleHint, store: restored.store };
          }
        }
      }

      if (!unified.ok) {
        const status = unified.error?.includes('dinonaktifkan') ? 403 : 401;
        res.status(status).json({
          error: unified.error || 'User ID atau password salah.',
          code: unified.notFound ? 'USER_NOT_FOUND' : 'AUTH_FAILED',
        });
        return;
      }

      if (unified.role === 'consumer' && unified.consumer) {
        const token = signToken({
          role: 'consumer',
          consumerId: unified.consumer.id,
          userId: unified.consumer.userId,
        });
        res.json({ role: 'consumer', token, consumer: unified.consumer });
        return;
      }

      if (unified.store) {
        const role: 'owner' | 'sprinter' | 'staff' =
          unified.role === 'owner'
            ? 'owner'
            : unified.role === 'sprinter' || unified.staffAccount?.role === 'sprinter'
              ? 'sprinter'
              : 'staff';
        const token = signToken({
          role,
          storeId: unified.store.id,
          userId:
            role === 'owner'
              ? unified.store.ownerUserId || unified.store.userId
              : unified.staffAccount?.userId || unified.store.userId,
          staffAccountId: unified.staffAccount?.id || '',
          staffName: unified.staffAccount?.name || '',
        });
        res.json({
          role,
          token,
          store: unified.store,
          staffAccount: unified.staffAccount,
        });
        return;
      }

      res.status(401).json({ error: 'User ID atau password salah.' });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memproses login.' });
    }
  });

  const handleSessionValidateAndRefresh = (req: Request, res: Response) => {
    try {
      const header = req.headers.authorization || '';
      const rawToken = header.startsWith('Bearer ')
        ? header.slice(7).trim()
        : typeof req.body?.token === 'string'
          ? req.body.token.trim()
          : '';
      if (!rawToken) {
        res.status(401).json({ valid: false, error: 'Sesi login tidak ditemukan. Silakan masuk kembali.' });
        return;
      }
      const data = verifyToken(rawToken);
      if (!data || typeof data.role !== 'string') {
        res.status(401).json({ valid: false, error: 'Sesi login Anda telah berakhir atau tidak valid. Silakan masuk kembali.' });
        return;
      }

      if (data.role === 'developer') {
        const refreshed = signToken({ role: 'developer' });
        res.setHeader('Cache-Control', 'no-store');
        res.json({ valid: true, role: 'developer', token: refreshed });
        return;
      }

      if (data.role === 'consumer') {
        const consumerId = typeof data.consumerId === 'string' ? data.consumerId.trim() : '';
        const consumer = getConsumerById(consumerId);
        if (!consumer) {
          res.status(401).json({ valid: false, error: 'Akun konsumen tidak ditemukan. Silakan masuk kembali.' });
          return;
        }
        const refreshed = signToken({
          role: 'consumer',
          consumerId: consumer.id,
          userId: consumer.userId,
        });
        res.setHeader('Cache-Control', 'no-store');
        res.json({ valid: true, role: 'consumer', token: refreshed, consumer });
        return;
      }

      if (data.role === 'staff' || data.role === 'sprinter' || data.role === 'owner') {
        const storeId = Number(data.storeId);
        if (!Number.isInteger(storeId) || storeId <= 0) {
          res.status(401).json({ valid: false, error: 'Data toko sesi tidak valid. Silakan masuk kembali.' });
          return;
        }
        const store = getStoreById(storeId);
        if (!store) {
          res.status(401).json({ valid: false, error: 'Toko sudah tidak terdaftar. Silakan masuk kembali.' });
          return;
        }
        if (!store.isActive) {
          res.status(403).json({
            valid: false,
            error: store.blockReason || 'Akses toko saat ini sedang dinonaktifkan.',
          });
          return;
        }

        const staffAccountId = typeof data.staffAccountId === 'string' ? data.staffAccountId.trim() : '';
        let staffAccount = undefined;
        let effectiveRole: 'staff' | 'sprinter' | 'owner' =
          data.role === 'owner' ? 'owner' : data.role === 'sprinter' ? 'sprinter' : 'staff';

        if (staffAccountId) {
          const found = getStoreStaffAccountById(staffAccountId);
          if (!found) {
            res.status(401).json({ valid: false, error: 'Akun pegawai Anda sudah dihapus oleh Owner.' });
            return;
          }
          if (!found.isActive) {
            res.status(403).json({ valid: false, error: 'Akun pegawai Anda dinonaktifkan oleh Owner.' });
            return;
          }
          staffAccount = found;
          effectiveRole = found.role === 'sprinter' ? 'sprinter' : 'staff';
        }

        const refreshed = signToken({
          role: effectiveRole,
          storeId: store.id,
          userId:
            effectiveRole === 'owner'
              ? store.ownerUserId || store.userId
              : staffAccount?.userId || store.userId,
          staffAccountId: staffAccount?.id || '',
          staffName: staffAccount?.name || '',
        });
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          valid: true,
          role: effectiveRole,
          token: refreshed,
          store,
          staffAccount,
        });
        return;
      }

      res.status(401).json({ valid: false, error: 'Peran sesi tidak dikenali.' });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memverifikasi sesi.' });
    }
  };

  app.get('/api/auth/session', handleSessionValidateAndRefresh);
  app.post('/api/auth/session', handleSessionValidateAndRefresh);

  app.get('/api/notifications/vapid-public-key', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ publicKey: VAPID_KEYS.publicKey, enabled: webPushReady });
  });

  app.post('/api/notifications/subscribe', (req, res) => {
    try {
      const sub = req.body?.subscription || {};
      const endpoint = typeof sub.endpoint === 'string' ? sub.endpoint.trim() : '';
      const p256dh = typeof sub?.keys?.p256dh === 'string' ? sub.keys.p256dh.trim() : '';
      const auth = typeof sub?.keys?.auth === 'string' ? sub.keys.auth.trim() : '';

      if (!endpoint || endpoint.length > 1024 || !p256dh || !auth) {
        res.status(400).json({ error: 'Data push subscription tidak valid.' });
        return;
      }
      try {
        const parsedUrl = new URL(endpoint);
        if (parsedUrl.protocol !== 'https:' && parsedUrl.hostname !== 'localhost') {
          res.status(400).json({ error: 'Endpoint notifikasi harus menggunakan HTTPS.' });
          return;
        }
      } catch {
        res.status(400).json({ error: 'Format endpoint notifikasi tidak valid.' });
        return;
      }

      const authHeader = req.headers.authorization || '';
      const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const tokenData = bearer ? verifyToken(bearer) : null;

      let role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer' = 'consumer';
      let storeId: number | null = null;
      let userId = '';
      let phone = typeof req.body?.phone === 'string' ? req.body.phone.trim().slice(0, 40) : '';
      const trackedReceipts = Array.isArray(req.body?.trackedReceipts)
        ? req.body.trackedReceipts.map((r: unknown) => String(r || '').trim()).filter(Boolean)
        : [];

      const requestedRole = String(req.body?.role || 'consumer').trim().toLowerCase();
      if (requestedRole === 'developer') {
        if (!tokenData || tokenData.role !== 'developer') {
          res.status(401).json({ error: 'Otorisasi Pengembang diperlukan untuk notifikasi Pengembang.' });
          return;
        }
        role = 'developer';
        storeId = null;
        userId = '280308';
      } else if (requestedRole === 'staff' || requestedRole === 'sprinter' || requestedRole === 'owner') {
        if (
          !tokenData ||
          (tokenData.role !== 'staff' && tokenData.role !== 'sprinter' && tokenData.role !== 'owner') ||
          !Number.isInteger(Number(tokenData.storeId))
        ) {
          res.status(401).json({ error: 'Otorisasi toko diperlukan untuk notifikasi pegawai.' });
          return;
        }
        storeId = Number(tokenData.storeId);
        const requestedStoreId = Number(req.body?.storeId);
        if (
          Number.isInteger(requestedStoreId) &&
          requestedStoreId > 0 &&
          tokenData.role === 'owner'
        ) {
          const targetBranch = getStoreById(requestedStoreId);
          const rootToken = getStoreById(storeId);
          if (
            targetBranch &&
            rootToken &&
            (targetBranch.id === rootToken.id ||
              targetBranch.parentStoreId === rootToken.id ||
              (rootToken.parentStoreId && targetBranch.parentStoreId === rootToken.parentStoreId))
          ) {
            storeId = targetBranch.id;
          }
        }
        role =
          tokenData.role === 'owner'
            ? 'owner'
            : tokenData.role === 'sprinter'
              ? 'sprinter'
              : 'staff';
        userId = typeof tokenData.userId === 'string' ? tokenData.userId : '';
      } else {
        role = 'consumer';
        if (tokenData && tokenData.role === 'consumer' && typeof tokenData.consumerId === 'string') {
          const consumer = getConsumerById(tokenData.consumerId);
          if (consumer) {
            userId = consumer.userId;
            if (!phone && consumer.phone) phone = consumer.phone;
          }
        }
        const rawStoreId = Number(req.body?.storeId);
        if (Number.isInteger(rawStoreId) && rawStoreId > 0) {
          storeId = rawStoreId;
        }
      }

      upsertPushSubscription({
        endpoint,
        p256dh,
        auth,
        role,
        storeId,
        userId,
        phone,
        trackedReceipts,
      });

      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mendaftarkan notifikasi push.' });
    }
  });

  app.post('/api/notifications/unsubscribe', (req, res) => {
    try {
      const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : '';
      if (endpoint) {
        deletePushSubscription(endpoint);
      }
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal membatalkan langganan notifikasi.' });
    }
  });

  app.post('/api/fcm/token', (req, res) => {
    try {
      const fcmToken = typeof req.body?.fcmToken === 'string' ? req.body.fcmToken.trim() : '';
      const tokenId =
        typeof req.body?.tokenId === 'string' && req.body.tokenId.trim()
          ? req.body.tokenId.trim()
          : fcmToken
            ? `tok_${crypto.createHash('sha256').update(fcmToken).digest('hex').slice(0, 28)}`
            : '';
      if (!fcmToken || fcmToken.length > 512) {
        res.status(400).json({ error: 'Token FCM tidak valid.' });
        return;
      }

      const authHeader = req.headers.authorization || '';
      const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const tokenData = bearer ? verifyToken(bearer) : null;

      const requestedRole = String(req.body?.role || 'consumer').trim().toLowerCase();
      let role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer' = 'consumer';
      let storeId: number | null = null;
      let userId = typeof req.body?.userId === 'string' ? req.body.userId.trim().slice(0, 80) : '';
      let phone = typeof req.body?.phone === 'string' ? req.body.phone.trim().slice(0, 40) : '';
      const trackedReceipts = Array.isArray(req.body?.trackedReceipts)
        ? req.body.trackedReceipts.map((r: unknown) => String(r || '').trim()).filter(Boolean)
        : [];
      const platform = typeof req.body?.platform === 'string' ? req.body.platform.trim() : 'web';

      if (requestedRole === 'developer') {
        if (!tokenData || tokenData.role !== 'developer') {
          res.status(401).json({ error: 'Otorisasi Pengembang diperlukan.' });
          return;
        }
        role = 'developer';
        userId = '280308';
      } else if (
        requestedRole === 'staff' ||
        requestedRole === 'sprinter' ||
        requestedRole === 'owner'
      ) {
        if (
          !tokenData ||
          (tokenData.role !== 'staff' &&
            tokenData.role !== 'sprinter' &&
            tokenData.role !== 'owner') ||
          !Number.isInteger(Number(tokenData.storeId))
        ) {
          res.status(401).json({ error: 'Otorisasi toko diperlukan untuk token perangkat staf.' });
          return;
        }
        storeId = Number(tokenData.storeId);
        const requestedStoreId = Number(req.body?.storeId ?? req.body?.outletId);
        if (
          Number.isInteger(requestedStoreId) &&
          requestedStoreId > 0 &&
          tokenData.role === 'owner'
        ) {
          const targetBranch = getStoreById(requestedStoreId);
          const rootToken = getStoreById(storeId);
          if (
            targetBranch &&
            rootToken &&
            (targetBranch.id === rootToken.id ||
              targetBranch.parentStoreId === rootToken.id ||
              (rootToken.parentStoreId && targetBranch.parentStoreId === rootToken.parentStoreId))
          ) {
            storeId = targetBranch.id;
          }
        }
        role =
          tokenData.role === 'owner'
            ? 'owner'
            : tokenData.role === 'sprinter'
              ? 'sprinter'
              : 'staff';
        userId = typeof tokenData.userId === 'string' ? tokenData.userId : userId;
      } else {
        role = 'consumer';
        if (tokenData && tokenData.role === 'consumer' && typeof tokenData.consumerId === 'string') {
          const consumer = getConsumerById(tokenData.consumerId);
          if (consumer) {
            userId = consumer.userId;
            if (!phone && consumer.phone) phone = consumer.phone;
          }
        }
        const rawStoreId = Number(req.body?.storeId ?? req.body?.outletId);
        if (Number.isInteger(rawStoreId) && rawStoreId > 0) {
          storeId = rawStoreId;
        }
      }

      const outletId =
        typeof req.body?.outletId === 'string' && req.body.outletId.trim()
          ? req.body.outletId.trim().slice(0, 64)
          : storeId
            ? String(storeId)
            : '';

      const saved = upsertFcmDeviceToken({
        tokenId,
        fcmToken,
        userId,
        role,
        outletId,
        storeId,
        phone,
        trackedReceipts,
        platform,
      });

      res.json({ ok: true, record: saved });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menyimpan token FCM perangkat.' });
    }
  });

  app.delete('/api/fcm/token', (req, res) => {
    try {
      const fcmToken = typeof req.body?.fcmToken === 'string' ? req.body.fcmToken.trim() : '';
      const tokenId = typeof req.body?.tokenId === 'string' ? req.body.tokenId.trim() : '';
      deleteFcmDeviceToken({ fcmToken, tokenId });
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menghapus token FCM perangkat.' });
    }
  });

  app.post('/api/fcm/send', async (req, res) => {
    try {
      const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 140) : '';
      const body = typeof req.body?.body === 'string' ? req.body.body.trim().slice(0, 320) : '';
      if (!title || !body) {
        res.status(400).json({ error: 'Judul dan isi notifikasi wajib diisi.' });
        return;
      }

      const rawTargetRole = String(req.body?.targetRole || 'sprinter').trim().toLowerCase();
      const targetRole: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer' =
        rawTargetRole === 'consumer' ||
        rawTargetRole === 'staff' ||
        rawTargetRole === 'owner' ||
        rawTargetRole === 'developer'
          ? rawTargetRole
          : 'sprinter';
      const storeIdRaw = Number(req.body?.storeId ?? req.body?.outletId);
      const storeId = Number.isInteger(storeIdRaw) && storeIdRaw > 0 ? storeIdRaw : null;
      const outletId = typeof req.body?.outletId === 'string' ? req.body.outletId.trim() : '';
      const receiptNumber =
        typeof req.body?.receiptNumber === 'string' ? req.body.receiptNumber.trim() : '';
      const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
      const rawData =
        req.body?.data && typeof req.body.data === 'object'
          ? (req.body.data as Record<string, unknown>)
          : {};

      const pushPayload: PushNotificationPayload = {
        title,
        body,
        tag: `duluin-fcm-${targetRole}-${storeId || 'global'}-${receiptNumber || Date.now()}`,
        data: {
          ...rawData,
          targetRole,
          ...(storeId ? { storeId } : {}),
          ...(receiptNumber ? { receiptNumber } : {}),
          url:
            typeof rawData.url === 'string' && rawData.url.startsWith('/')
              ? rawData.url
              : `/?notifRole=${targetRole}${storeId ? `&storeId=${storeId}` : ''}${receiptNumber ? `&receipt=${encodeURIComponent(receiptNumber)}` : ''}`,
        },
      };

      const matchingTokens = listFcmDeviceTokensByFilter({
        roles: [targetRole],
        storeId,
        outletId,
        phone,
        receiptNumber,
      });

      const fcmResult = await dispatchFcmTokensPush(matchingTokens, pushPayload);

      if (targetRole === 'consumer') {
        const consumerSubs = listPushSubscriptionsForConsumerOrder({
          receiptNumber,
          whatsappNumber: phone,
        });
        dispatchWebPushToSubscriptions(consumerSubs, () => pushPayload);
      } else if (targetRole === 'developer') {
        const devSubs = listPushSubscriptionsForDevelopers();
        dispatchWebPushToSubscriptions(devSubs, () => pushPayload);
      } else if (storeId) {
        const staffSubs = listPushSubscriptionsForStoreStaff(storeId, [targetRole]);
        dispatchWebPushToSubscriptions(staffSubs, () => pushPayload);
      }

      if (storeId) {
        broadcastStoreEvent(storeId, 'push_alert', {
          targetRole,
          receiptNumber,
          title,
          body,
        });
      }

      res.json({
        ok: true,
        matchedTokens: matchingTokens.length,
        fcmAttempted: fcmResult.attempted,
        fcmDelivered: fcmResult.delivered,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mengirim notifikasi FCM.' });
    }
  });

  app.post('/api/owner/login', (req, res) => {
    try {
      const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const expectedStoreId =
        req.body?.storeId && Number.isInteger(Number(req.body.storeId))
          ? Number(req.body.storeId)
          : undefined;

      if (!userId || !password) {
        res.status(400).json({ error: 'User ID Owner dan password wajib diisi.' });
        return;
      }

      const authResult = verifyStoreOwnerLogin(userId, password, expectedStoreId);
      if (!authResult.ok || !authResult.store) {
        const status = authResult.error?.includes('dinonaktifkan') ? 403 : 401;
        res.status(status).json({
          error: authResult.error || 'User ID atau password Owner salah.',
          code: authResult.notFound ? 'USER_NOT_FOUND' : 'AUTH_FAILED',
        });
        return;
      }

      const token = signToken({
        role: 'owner',
        storeId: authResult.store.id,
        userId: authResult.store.ownerUserId || authResult.store.userId,
      });
      res.json({ role: 'owner', token, store: authResult.store });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal melakukan verifikasi Owner.' });
    }
  });

  // --- OWNER BRANCHES, STAFF ACCOUNTS & PAYMENT SETTINGS ---

  app.get('/api/owner/branches', requireOwnerAuth, (req: OwnerRequest, res) => {
    try {
      const branches = listOwnerBranches(req.ownerStoreId!);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ branches });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat daftar cabang toko.' });
    }
  });

  app.post('/api/owner/branches', requireOwnerAuth, (req: OwnerRequest, res) => {
    try {
      const body = req.body ?? {};
      const branch = createBranchStore(req.ownerStoreId!, {
        branchLabel: String(body.branchLabel || ''),
        address: String(body.address || ''),
        province: String(body.province || ''),
        city: String(body.city || ''),
        businessCategory: String(body.businessCategory || ''),
        latitude: Number(body.latitude),
        longitude: Number(body.longitude),
      });
      res.status(201).json({ branch, branches: listOwnerBranches(req.ownerStoreId!) });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal menambahkan cabang toko.' });
    }
  });

  app.get('/api/owner/staff-accounts', requireOwnerAuth, (req: OwnerRequest, res) => {
    try {
      const staffAccounts = listStoreStaffAccounts(req.ownerStoreId!);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ staffAccounts });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat akun pegawai toko.' });
    }
  });

  app.post('/api/owner/staff-accounts', requireOwnerAuth, (req: OwnerRequest, res) => {
    try {
      const body = req.body ?? {};
      const role: StaffAccountRole =
        String(body.role || '').trim().toLowerCase() === 'sprinter' ? 'sprinter' : 'staff';
      const created = createStoreStaffAccount(req.ownerStoreId!, {
        storeId: body.storeId ? Number(body.storeId) : req.ownerStoreId!,
        userId: String(body.userId || ''),
        password: String(body.password || ''),
        name: String(body.name || ''),
        role,
      });
      res.status(201).json({
        staffAccount: created,
        staffAccounts: listStoreStaffAccounts(req.ownerStoreId!),
      });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal membuat akun pegawai toko.' });
    }
  });

  app.patch('/api/owner/staff-accounts/:id', requireOwnerAuth, (req: OwnerRequest, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const isActive = Boolean(req.body?.isActive);
      const updated = toggleStoreStaffAccountActive(req.ownerStoreId!, id, isActive);
      if (!updated) {
        res.status(404).json({ error: 'Akun pegawai / Sprinter tidak ditemukan.' });
        return;
      }
      res.json({
        ok: true,
        staffAccount: updated,
        staffAccounts: listStoreStaffAccounts(req.ownerStoreId!),
      });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal memperbarui status akun.' });
    }
  });

  app.delete('/api/owner/staff-accounts/:id', requireOwnerAuth, (req: OwnerRequest, res) => {
    try {
      const deleted = deleteStoreStaffAccount(req.ownerStoreId!, String(req.params.id || ''));
      if (!deleted) {
        res.status(404).json({ error: 'Akun pegawai tidak ditemukan.' });
        return;
      }
      res.json({ ok: true, staffAccounts: listStoreStaffAccounts(req.ownerStoreId!) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menghapus akun pegawai.' });
    }
  });

  app.put('/api/owner/staff-password', requireOwnerAuth, (req: OwnerRequest, res) => {
    try {
      const storeId = req.ownerStoreId!;
      const newPassword =
        typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
      const result = updateStoreStaffPassword(storeId, newPassword);
      if (!result.ok || !result.store) {
        res.status(400).json({ error: result.error || 'Gagal memperbarui password pegawai toko.' });
        return;
      }
      broadcastStoreEvent(storeId, 'store');
      res.json({
        ok: true,
        store: result.store,
        message: 'Password login Pegawai Toko berhasil diperbarui dan langsung berlaku.',
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memperbarui password pegawai toko.' });
    }
  });

  app.put('/api/owner/payment-settings', requireOwnerAuth, async (req: OwnerRequest, res) => {
    try {
      const storeId = Number(req.body?.storeId || req.ownerStoreId!);
      const branches = listOwnerBranches(req.ownerStoreId!);
      const targetStoreId = branches.some((b) => b.id === storeId) ? storeId : req.ownerStoreId!;
      const body = req.body ?? {};
      const cashEnabled = Boolean(body.cashEnabled);
      const bankTransferEnabled = Boolean(body.bankTransferEnabled);
      const ewalletQrisEnabled = Boolean(body.ewalletQrisEnabled);

      if (!cashEnabled && !bankTransferEnabled && !ewalletQrisEnabled) {
        res.status(400).json({
          error: 'Minimal satu metode pembayaran (Cash, Transfer Bank, atau E-Wallet/QRIS) harus aktif.',
        });
        return;
      }

      const bankName = typeof body.bankName === 'string' ? body.bankName.trim().slice(0, 80) : '';
      const bankAccountNumber =
        typeof body.bankAccountNumber === 'string' ? body.bankAccountNumber.trim().slice(0, 64) : '';
      const bankAccountHolder =
        typeof body.bankAccountHolder === 'string' ? body.bankAccountHolder.trim().slice(0, 120) : '';

      if (bankTransferEnabled && (!bankName || !bankAccountNumber || !bankAccountHolder)) {
        res.status(400).json({
          error: 'Nama bank, nomor rekening, dan nama pemilik rekening wajib diisi saat Transfer Bank aktif.',
        });
        return;
      }

      const ewalletProvider =
        typeof body.ewalletProvider === 'string' ? body.ewalletProvider.trim().slice(0, 80) : '';
      const ewalletAccountNumber =
        typeof body.ewalletAccountNumber === 'string'
          ? body.ewalletAccountNumber.trim().slice(0, 64)
          : '';
      const ewalletAccountName =
        typeof body.ewalletAccountName === 'string'
          ? body.ewalletAccountName.trim().slice(0, 120)
          : '';
      const qrisMerchantName =
        typeof body.qrisMerchantName === 'string' ? body.qrisMerchantName.trim().slice(0, 120) : '';
      const qrisPayload =
        typeof body.qrisPayload === 'string' ? body.qrisPayload.trim().slice(0, 1024) : '';
      const qrisImageUrl = sanitizePhotoUrl(body.qrisImageUrl).slice(0, 300000);
      const paymentInstructions =
        typeof body.paymentInstructions === 'string'
          ? body.paymentInstructions.trim().slice(0, 400)
          : '';

      if (
        ewalletQrisEnabled &&
        !ewalletAccountNumber &&
        !qrisPayload &&
        !qrisImageUrl
      ) {
        res.status(400).json({
          error: 'Isi info nomor e-wallet/QRIS atau unggah gambar QRIS saat metode E-Wallet / QRIS aktif.',
        });
        return;
      }

      const saved = upsertStorePaymentSettings(targetStoreId, {
        cashEnabled,
        bankTransferEnabled,
        ewalletQrisEnabled,
        bankName,
        bankAccountNumber,
        bankAccountHolder,
        ewalletProvider,
        ewalletAccountNumber,
        ewalletAccountName,
        qrisMerchantName,
        qrisPayload,
        qrisImageUrl,
        paymentInstructions,
        updatedAt: new Date().toISOString(),
      });

      broadcastStoreEvent(targetStoreId, 'payment_settings');
      res.json({ ok: true, settings: saved });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menyimpan pengaturan pembayaran toko.' });
    }
  });

  // --- SERVICE FEE CONFIG & OWNER / DEVELOPER BILLING RECAP ---

  app.get('/api/config/service-fee', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ config: getServiceFeeConfig() });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat konfigurasi biaya layanan.' });
    }
  });

  app.get('/api/owner/billing-recap', requireOwnerAuth, (req: OwnerRequest, res) => {
    try {
      const branches = listOwnerBranches(req.ownerStoreId!);
      const mainStore = branches.find((b) => !b.isBranch) || branches[0];
      const rootStoreId = mainStore?.parentStoreId || mainStore?.id || req.ownerStoreId!;
      const result = buildBillingRecapGroups({ rootStoreId });
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        config: result.config,
        recap: result.groups[0] || null,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat rekap biaya aplikasi toko.' });
    }
  });

  app.post('/api/owner/billing-settle', requireOwnerAuth, (req: OwnerRequest, res) => {
    try {
      const branches = listOwnerBranches(req.ownerStoreId!);
      const mainStore = branches.find((b) => !b.isBranch) || branches[0];
      const rootStoreId = mainStore?.parentStoreId || mainStore?.id || req.ownerStoreId!;
      const current = buildBillingRecapGroups({ rootStoreId }).groups[0];
      const nowIso = new Date().toISOString();
      const ownerNote =
        typeof req.body?.ownerNote === 'string' ? req.body.ownerNote.trim().slice(0, 300) : '';

      const settlement = upsertBillingSettlement({
        rootStoreId,
        storeId: req.ownerStoreId!,
        status: 'pending_verification',
        lastOrderCount: current?.totalTransactions ?? Math.round(Number(req.body?.orderCount) || 0),
        lastTotalFee: current?.totalServiceFee ?? Math.round(Number(req.body?.totalFee) || 0),
        lastDeveloperShare:
          current?.totalDeveloperShare ?? Math.round(Number(req.body?.developerShare) || 0),
        lastStoreShare: current?.totalStoreShare ?? Math.round(Number(req.body?.storeShare) || 0),
        ownerNote,
        confirmedAt: nowIso,
      });
      const updated = buildBillingRecapGroups({ rootStoreId });
      const devSubs = listPushSubscriptionsForDevelopers();
      const settledGroup = updated.groups[0];
      const devShareAmount = settledGroup?.totalDeveloperShare ?? settlement.lastDeveloperShare ?? 0;
      const trxCount = settledGroup?.totalTransactions ?? settlement.lastOrderCount ?? 0;
      const storeLabel = settledGroup?.mainStore?.name || mainStore?.name || `Toko #${rootStoreId}`;
      dispatchWebPushToSubscriptions(devSubs, () => ({
        title: `Pembayaran Masuk dari ${storeLabel}`,
        body: `${trxCount} transaksi · Bagian Pengembang Rp ${devShareAmount.toLocaleString('id-ID')} menunggu verifikasi lunas.${ownerNote ? ` Catatan: ${ownerNote}` : ''}`,
        tag: `duluin-dev-billing-pay-${rootStoreId}-${settlement.confirmedAt || nowIso}`,
        data: {
          targetRole: 'developer',
          tab: 'tagihan',
          storeId: rootStoreId,
          url: `/?notifRole=developer&tab=tagihan&storeId=${rootStoreId}`,
        },
      }));

      res.json({
        ok: true,
        settlement,
        recap: updated.groups[0] || null,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mengirim konfirmasi pelunasan.' });
    }
  });

  app.post('/api/staff/login', (req, res) => {
    try {
      const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!userId || !password) {
        res.status(400).json({ error: 'User ID dan password wajib diisi.' });
        return;
      }

      let authResult = verifyStoreStaffLogin(userId, password);
      if (!authResult.ok && authResult.notFound) {
        if (req.body?.deviceBackupRow && typeof req.body.deviceBackupRow === 'object') {
          const restored = restoreSingleStoreBackupIfAbsent(req.body.deviceBackupRow, password, 'staff');
          authResult = { ...restored };
        } else if (req.body?.deviceStoreInfo && typeof req.body.deviceStoreInfo === 'object') {
          const restored = reprovisionStoreFromDeviceIfAbsent(req.body.deviceStoreInfo, password, 'staff');
          authResult = { ...restored };
        }
      }

      if (!authResult.ok || !authResult.store) {
        const status = authResult.error?.includes('dinonaktifkan') ? 403 : 401;
        res.status(status).json({
          error: authResult.error || 'Gagal masuk.',
          code: authResult.notFound ? 'USER_NOT_FOUND' : 'AUTH_FAILED',
        });
        return;
      }

      const staffRole = authResult.staffAccount?.role === 'sprinter' ? 'sprinter' : 'staff';
      const token = signToken({
        role: staffRole,
        storeId: authResult.store.id,
        userId: authResult.staffAccount?.userId || authResult.store.userId,
        staffAccountId: authResult.staffAccount?.id || '',
        staffName: authResult.staffAccount?.name || '',
      });
      res.json({
        role: staffRole,
        token,
        store: authResult.store,
        staffAccount: authResult.staffAccount,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal melakukan verifikasi pegawai.' });
    }
  });

  app.patch('/api/staff/store-open-status', requireStaffAuth, async (req: StaffRequest, res) => {
    try {
      if (typeof req.body?.isOpen !== 'boolean') {
        res.status(400).json({ error: 'Parameter status buka/tutup toko (isOpen) tidak valid.' });
        return;
      }
      const storeId = req.staffStoreId!;
      const isOpen = req.body.isOpen;
      const updated = setStoreOpenStatus(storeId, isOpen);
      if (!updated) {
        res.status(404).json({ error: 'Toko tidak ditemukan.' });
        return;
      }
      const nowIso = new Date().toISOString();
      const existingFsStore = await getFirestoreDoc(`stores/${storeId}`).catch(() => null);
      if (existingFsStore) {
        await patchFirestoreDoc(
          `stores/${storeId}`,
          { isOpen, updatedAt: nowIso },
          ['isOpen', 'updatedAt']
        ).catch(() => {});
      }
      broadcastStoreEvent(storeId, 'store', { isOpen });
      broadcastPublicStoresEvent({ storeId, isOpen });
      res.json({ store: updated });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memperbarui status buka/tutup toko.' });
    }
  });

  app.put('/api/staff/background', requireNonSprinterStaffAuth, (req: StaffRequest, res) => {
    try {
      const rawUrl = typeof req.body?.backgroundUrl === 'string' ? req.body.backgroundUrl.trim() : '';
      const cleanUrl = sanitizePhotoUrl(rawUrl);
      if (!cleanUrl || !cleanUrl.startsWith('data:image/')) {
        res.status(400).json({ error: 'Format gambar background tidak valid (JPG/PNG/WebP).' });
        return;
      }
      if (cleanUrl.length > 8 * 1024 * 1024) {
        res.status(400).json({ error: 'Ukuran gambar background terlalu besar.' });
        return;
      }
      setStoreCustomBackground(req.staffStoreId!, cleanUrl);
      broadcastStoreEvent(req.staffStoreId!, 'background');
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menyimpan background toko.' });
    }
  });

  app.delete('/api/staff/background', requireNonSprinterStaffAuth, (req: StaffRequest, res) => {
    try {
      setStoreCustomBackground(req.staffStoreId!, '');
      broadcastStoreEvent(req.staffStoreId!, 'background');
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mereset background toko.' });
    }
  });

  // --- STORE-SCOPED PROTECTED STAFF & OWNER ROUTES ---

  app.get('/api/staff/categories', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ categories: listStoreCategories(req.staffStoreId!, false) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat kategori produk toko.' });
    }
  });

  app.post('/api/staff/categories', requireNonSprinterStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const body = req.body ?? {};
      const category = upsertStoreCategory(storeId, {
        slug: typeof body.slug === 'string' ? body.slug : undefined,
        name: String(body.name || ''),
        subtitle: String(body.subtitle || ''),
      });
      broadcastStoreEvent(storeId, 'products');
      res.status(201).json({ category });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal menyimpan kategori produk.' });
    }
  });

  app.put('/api/staff/categories/:slug', requireNonSprinterStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const currentSlug = String(req.params.slug || '').trim().toLowerCase();
      const body = req.body ?? {};
      const result = updateStoreCategory(storeId, currentSlug, {
        name: String(body.name || ''),
        subtitle: String(body.subtitle || ''),
      });
      broadcastStoreEvent(storeId, 'products');
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal memperbarui kategori produk.' });
    }
  });

  app.delete('/api/staff/categories/:slug', requireNonSprinterStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const slug = String(req.params.slug || '').trim().toLowerCase();
      const body = req.body ?? {};
      const reassignToSlug =
        typeof body.reassignToSlug === 'string'
          ? body.reassignToSlug
          : typeof req.query.reassignToSlug === 'string'
            ? req.query.reassignToSlug
            : undefined;
      const reassignToName =
        typeof body.reassignToName === 'string'
          ? body.reassignToName
          : typeof req.query.reassignToName === 'string'
            ? req.query.reassignToName
            : undefined;
      const reassignToSubtitle =
        typeof body.reassignToSubtitle === 'string' ? body.reassignToSubtitle : undefined;

      const result = deleteStoreCategory(storeId, slug, {
        reassignToSlug,
        reassignToName,
        reassignToSubtitle,
      });
      broadcastStoreEvent(storeId, 'products');
      res.json({ ok: true, ...result });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal menghapus kategori produk.' });
    }
  });

  app.get('/api/staff/products', requireNonSprinterStaffAuth, (req: StaffRequest, res) => {
    try {
      res.json({ products: getAllProducts(req.staffStoreId!, true) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat produk.' });
    }
  });

  app.post('/api/staff/products', requireNonSprinterStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const body = req.body ?? {};
      const categorySlug = normalizeCategorySlugInput(body.categorySlug, body.categoryName);
      if (!categorySlug) {
        res.status(400).json({ error: 'Kategori produk wajib dipilih atau ditulis terlebih dahulu.' });
        return;
      }
      const name = String(body.name || '').trim();
      const brand = String(body.brand || 'Umum').trim() || 'Umum';

      if (!name) {
        res.status(400).json({ error: 'Nama produk wajib diisi.' });
        return;
      }

      const originalPrice =
        body.originalPrice !== undefined
          ? Math.max(0, Math.round(Number(body.originalPrice) || 0))
          : undefined;
      const rawDiscountType = String(body.discountType || 'none').trim().toLowerCase();
      const discountType: DiscountType =
        rawDiscountType === 'percent' || rawDiscountType === 'nominal' ? rawDiscountType : 'none';
      const discountValue = Math.max(0, Math.round(Number(body.discountValue) || 0));
      const storePrice = Math.max(0, Math.round(Number(body.storePrice) || 0));
      const stockQty = Math.max(0, Math.round(Number(body.stockQty) || 0));

      const created = createProduct({
        storeId,
        categorySlug,
        categoryName: typeof body.categoryName === 'string' ? body.categoryName : undefined,
        categorySubtitle:
          typeof body.categorySubtitle === 'string' ? body.categorySubtitle : undefined,
        name,
        brand,
        variant: String(body.variant || '').trim(),
        sizeVolume: String(body.sizeVolume || '').trim(),
        barcode: String(body.barcode || '').trim(),
        description: String(body.description || '').trim(),
        composition: String(body.composition || '').trim(),
        specifications: String(body.specifications || '').trim(),
        benefits: String(body.benefits || '').trim(),
        usageInstructions: String(body.usageInstructions || '').trim(),
        ageRecommendation: String(body.ageRecommendation || '').trim(),
        verifiedSource: String(body.verifiedSource || '').trim(),
        primaryPhotoUrl: sanitizePhotoUrl(body.primaryPhotoUrl),
        frontPackagingUrl: sanitizePhotoUrl(body.frontPackagingUrl),
        backPackagingUrl: sanitizePhotoUrl(body.backPackagingUrl),
        originalPrice,
        discountType,
        discountValue,
        storePrice,
        stockQty,
      });

      broadcastStoreEvent(storeId, 'products');
      res.status(201).json({ product: created });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menyimpan produk baru.' });
    }
  });

  app.post('/api/staff/products/bulk', requireNonSprinterStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const rawRows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      if (rawRows.length === 0) {
        res.status(400).json({ error: 'Tidak ada baris produk yang dikirim untuk diimpor.' });
        return;
      }
      const categorySlug = normalizeCategorySlugInput(
        req.body?.categorySlug,
        req.body?.categoryName
      );
      if (!categorySlug) {
        res.status(400).json({ error: 'Pilih atau tulis kategori produk tujuan impor terlebih dahulu.' });
        return;
      }
      const rows = rawRows.slice(0, 2000).map((r: any) => ({
        name: String(r?.name || '').trim(),
        barcode: String(r?.barcode || '').trim(),
        price: Math.max(0, Math.round(Number(r?.price) || 0)),
      }));
      const products = bulkUpsertProducts(storeId, rows, {
        categorySlug,
        categoryName: typeof req.body?.categoryName === 'string' ? req.body.categoryName : undefined,
        categorySubtitle:
          typeof req.body?.categorySubtitle === 'string' ? req.body.categorySubtitle : undefined,
        brand: typeof req.body?.brand === 'string' ? req.body.brand : undefined,
      });
      broadcastStoreEvent(storeId, 'products');
      res.status(201).json({
        count: products.length,
        products,
        categories: listStoreCategories(storeId, false),
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mengimpor produk Excel.' });
    }
  });

  app.put('/api/staff/products/:id', requireNonSprinterStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID produk tidak valid.' });
        return;
      }
      const body = req.body ?? {};
      const categorySlug = normalizeCategorySlugInput(body.categorySlug, body.categoryName);
      if (!categorySlug) {
        res.status(400).json({ error: 'Kategori produk wajib dipilih atau ditulis terlebih dahulu.' });
        return;
      }
      const name = String(body.name || '').trim();
      const brand = String(body.brand || 'Umum').trim() || 'Umum';

      if (!name) {
        res.status(400).json({ error: 'Nama produk wajib diisi.' });
        return;
      }

      const originalPrice =
        body.originalPrice !== undefined
          ? Math.max(0, Math.round(Number(body.originalPrice) || 0))
          : undefined;
      const rawDiscountType = String(body.discountType || 'none').trim().toLowerCase();
      const discountType: DiscountType =
        rawDiscountType === 'percent' || rawDiscountType === 'nominal' ? rawDiscountType : 'none';
      const discountValue = Math.max(0, Math.round(Number(body.discountValue) || 0));

      const updated = updateProduct(id, {
        storeId,
        categorySlug,
        categoryName: typeof body.categoryName === 'string' ? body.categoryName : undefined,
        categorySubtitle:
          typeof body.categorySubtitle === 'string' ? body.categorySubtitle : undefined,
        name,
        brand,
        variant: String(body.variant || '').trim(),
        sizeVolume: String(body.sizeVolume || '').trim(),
        barcode: String(body.barcode || '').trim(),
        description: String(body.description || '').trim(),
        composition: String(body.composition || '').trim(),
        specifications: String(body.specifications || '').trim(),
        benefits: String(body.benefits || '').trim(),
        usageInstructions: String(body.usageInstructions || '').trim(),
        ageRecommendation: String(body.ageRecommendation || '').trim(),
        verifiedSource: String(body.verifiedSource || '').trim(),
        primaryPhotoUrl: sanitizePhotoUrl(body.primaryPhotoUrl),
        frontPackagingUrl: sanitizePhotoUrl(body.frontPackagingUrl),
        backPackagingUrl: sanitizePhotoUrl(body.backPackagingUrl),
        originalPrice,
        discountType,
        discountValue,
        storePrice: Math.max(0, Math.round(Number(body.storePrice) || 0)),
        stockQty: Math.max(0, Math.round(Number(body.stockQty) || 0)),
      });

      if (!updated) {
        res.status(404).json({ error: 'Produk tidak ditemukan di toko Anda.' });
        return;
      }
      broadcastStoreEvent(storeId, 'products');
      res.json({ product: updated });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memperbarui produk.' });
    }
  });

  app.patch('/api/staff/products/:id/inventory', requireNonSprinterStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID produk tidak valid.' });
        return;
      }
      const storePrice = Math.max(0, Math.round(Number(req.body?.storePrice) || 0));
      const stockQty = Math.max(0, Math.round(Number(req.body?.stockQty) || 0));
      const originalPrice =
        req.body?.originalPrice !== undefined
          ? Math.max(0, Math.round(Number(req.body.originalPrice) || 0))
          : undefined;
      const rawDiscountType = String(req.body?.discountType || 'none').trim().toLowerCase();
      const discountType: DiscountType =
        rawDiscountType === 'percent' || rawDiscountType === 'nominal' ? rawDiscountType : 'none';
      const discountValue = Math.max(0, Math.round(Number(req.body?.discountValue) || 0));

      const updated = updateProductInventory(storeId, id, storePrice, stockQty, {
        originalPrice,
        discountType,
        discountValue,
      });
      if (!updated) {
        res.status(404).json({ error: 'Produk tidak ditemukan di toko Anda.' });
        return;
      }
      broadcastStoreEvent(storeId, 'products');
      res.json({ product: updated });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memperbarui harga dan stok.' });
    }
  });

  app.delete('/api/staff/products/:id', requireNonSprinterStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID produk tidak valid.' });
        return;
      }
      const deleted = deleteProduct(storeId, id);
      if (!deleted) {
        res.status(404).json({ error: 'Produk tidak ditemukan di toko Anda.' });
        return;
      }
      broadcastStoreEvent(storeId, 'products');
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menghapus produk.' });
    }
  });

  const videoUploadParser = express.raw({
    type: ['video/*', 'application/octet-stream'],
    limit: '100mb',
  });

  const bannerUploadParser = express.raw({
    type: ['image/*', 'application/octet-stream'],
    limit: '15mb',
  });

  function parseAdUploadMetadata(req: Request): {
    brandKey: string;
    brandName: string;
    targetCategory: string;
    targetProvince: string;
    targetCity: string;
    targetStoreIds: number[];
  } {
    const decodeHeader = (hName: string): string => {
      const raw = String(req.headers[hName] || '');
      try {
        return decodeURIComponent(raw).trim();
      } catch {
        return raw.trim();
      }
    };

    const brandName = decodeHeader('x-brand-name').slice(0, 80);
    const brandKey = normalizeAdBrandKey(decodeHeader('x-brand-key'), brandName);
    const targetCategory = decodeHeader('x-target-category').slice(0, 100);
    const targetProvince = decodeHeader('x-target-province').slice(0, 100);
    const targetCity = decodeHeader('x-target-city').slice(0, 100);
    const rawStoreIds = decodeHeader('x-target-store-ids');
    const targetStoreIds = rawStoreIds
      ? rawStoreIds
          .split(',')
          .map((x) => Number(x.trim()))
          .filter((n) => Number.isInteger(n) && n > 0)
      : [];

    return {
      brandKey,
      brandName,
      targetCategory,
      targetProvince,
      targetCity,
      targetStoreIds,
    };
  }

  function handleVideoUpload(req: Request, res: Response) {
    const slotNumber = Number(req.params.slot);
    if (!Number.isInteger(slotNumber) || slotNumber < 1 || slotNumber > 200) {
      res.status(400).json({ error: 'Nomor slot video harus antara 1 sampai 200.' });
      return;
    }

    const durationSeconds = Number(req.headers['x-duration-seconds'] || 0);
    if (Number.isNaN(durationSeconds) || durationSeconds <= 0 || durationSeconds > 180.5) {
      res.status(400).json({
        error: 'Durasi video iklan maksimal adalah 3 menit!',
      });
      return;
    }

    const buffer = req.body as Buffer;
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      res.status(400).json({ error: 'File video kosong atau format tidak didukung.' });
      return;
    }

    const rawMime = String(req.headers['content-type'] || 'video/mp4').split(';')[0].trim().toLowerCase();
    const allowedMimes = new Set(['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v']);
    const mimeType = allowedMimes.has(rawMime) ? rawMime : 'video/mp4';
    const ext = mimeType === 'video/webm' ? '.webm' : mimeType === 'video/quicktime' ? '.mov' : '.mp4';

    const rawTitle = String(req.headers['x-video-title'] || `Video Iklan ${slotNumber}`);
    let title = rawTitle;
    try {
      title = decodeURIComponent(rawTitle);
    } catch {
      title = rawTitle;
    }
    title = title.trim().slice(0, 100) || `Video Iklan ${slotNumber}`;

    const meta = parseAdUploadMetadata(req);

    const fileName = `developer-${meta.brandKey}-slot${slotNumber}-${crypto.randomUUID()}${ext}`;
    const targetPath = path.resolve(VIDEO_UPLOAD_DIR, fileName);
    if (!targetPath.startsWith(VIDEO_UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Nama file tidak valid.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);

    try {
      const record = upsertAdVideo({
        ownerType: 'developer',
        storeId: null,
        brandKey: meta.brandKey,
        slotNumber,
        title,
        fileName,
        mimeType,
        durationSeconds: Math.round(durationSeconds * 10) / 10,
        fileSizeBytes: buffer.length,
        brandName: meta.brandName,
        targetCategory: meta.targetCategory,
        targetProvince: meta.targetProvince,
        targetCity: meta.targetCity,
        targetStoreIds: meta.targetStoreIds,
      });

      res.status(201).json({ video: record });
    } catch (err: any) {
      if (fs.existsSync(targetPath)) {
        try {
          fs.unlinkSync(targetPath);
        } catch {
          // ignore cleanup failure
        }
      }
      res.status(400).json({ error: err?.message || 'Gagal menyimpan video iklan.' });
    }
  }

  function handleBannerUpload(req: Request, res: Response) {
    const slotNumber = Number(req.params.slot);
    if (!Number.isInteger(slotNumber) || slotNumber < 1 || slotNumber > 200) {
      res.status(400).json({ error: 'Nomor slot banner harus antara 1 sampai 200.' });
      return;
    }

    const buffer = req.body as Buffer;
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      res.status(400).json({ error: 'File gambar banner kosong atau format tidak didukung.' });
      return;
    }

    const rawMime = String(req.headers['content-type'] || 'image/jpeg').split(';')[0].trim().toLowerCase();
    const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
    const mimeType = allowedMimes.has(rawMime)
      ? rawMime === 'image/jpg'
        ? 'image/jpeg'
        : rawMime
      : 'image/jpeg';
    const ext = mimeType === 'image/png' ? '.png' : mimeType === 'image/webp' ? '.webp' : '.jpg';

    const meta = parseAdUploadMetadata(req);

    const fileName = `developer-${meta.brandKey}-banner${slotNumber}-${crypto.randomUUID()}${ext}`;
    const targetPath = path.resolve(BANNER_UPLOAD_DIR, fileName);
    if (!targetPath.startsWith(BANNER_UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Nama file banner tidak valid.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);

    try {
      const record = upsertAdBanner({
        ownerType: 'developer',
        storeId: null,
        brandKey: meta.brandKey,
        slotNumber,
        fileName,
        mimeType,
        fileSizeBytes: buffer.length,
        brandName: meta.brandName,
        targetCategory: meta.targetCategory,
        targetProvince: meta.targetProvince,
        targetCity: meta.targetCity,
        targetStoreIds: meta.targetStoreIds,
      });

      res.status(201).json({ banner: record });
    } catch (err: any) {
      if (fs.existsSync(targetPath)) {
        try {
          fs.unlinkSync(targetPath);
        } catch {
          // ignore cleanup failure
        }
      }
      res.status(400).json({ error: err?.message || 'Gagal menyimpan banner iklan.' });
    }
  }

  app.get('/api/dashboard/report', requireNonSprinterStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const rawFilter = String(req.query.filter || 'today');
      const filter: ReportDateFilter = ['today', 'week', 'month', 'custom'].includes(rawFilter)
        ? (rawFilter as ReportDateFilter)
        : 'today';
      const customDate = typeof req.query.date === 'string' ? req.query.date.trim() : '';
      const report = getDashboardReport(storeId, filter, customDate);
      res.json({ report });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat laporan dashboard.' });
    }
  });

  app.get('/api/staff/sales-orders', requireNonSprinterStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const rawFilter = String(req.query.filter || 'today');
      const filter: ReportDateFilter = ['today', 'week', 'month', 'custom'].includes(rawFilter)
        ? (rawFilter as ReportDateFilter)
        : 'today';
      const customDate = typeof req.query.date === 'string' ? req.query.date.trim() : '';
      const orders = getStoreSalesOrdersForPeriod(storeId, filter, customDate);
      res.json({ orders });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat laporan penjualan brand.' });
    }
  });

  app.get('/api/staff/orders', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const rawStatus = String(req.query.status || 'all').trim().toLowerCase();
      const status: OrderStatus | 'active' | 'all' =
        rawStatus === 'active' ||
        rawStatus === 'incoming' ||
        rawStatus === 'preparing' ||
        rawStatus === 'ready_for_pickup' ||
        rawStatus === 'printed' ||
        rawStatus === 'cancelled'
          ? (rawStatus as OrderStatus | 'active')
          : 'all';

      const rawPeriod = String(req.query.period || 'all').trim().toLowerCase();
      const period: OrderHistoryPeriod | 'all' =
        rawPeriod === 'daily' || rawPeriod === 'weekly' || rawPeriod === 'monthly'
          ? (rawPeriod as OrderHistoryPeriod)
          : 'all';

      const startIso = typeof req.query.startIso === 'string' ? req.query.startIso.trim() : undefined;
      const endIso = typeof req.query.endIso === 'string' ? req.query.endIso.trim() : undefined;

      const orders = listStoreOrdersByStatus(storeId, { status, period, startIso, endIso });
      const totalRevenue = orders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        orders,
        summary: {
          count: orders.length,
          totalRevenue,
        },
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat daftar orderan toko.' });
    }
  });

  app.post('/api/staff/orders/:receiptNumber/claim', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const receiptNumber = String(req.params.receiptNumber || '').trim();
      if (!receiptNumber) {
        res.status(400).json({ error: 'Nomor order wajib diisi.' });
        return;
      }
      const sprinterId = req.staffAccountId || `usr_${req.staffUserId || 'sprinter'}`;
      const sprinterUserId = req.staffUserId || sprinterId;
      const sprinterName = req.staffName || req.staffUserId || 'Sprinter';
      const takeover = Boolean(req.body?.takeover);
      const storeUserId = getStoreById(storeId)?.userId;

      const result = claimStoreOrderForSprinter(
        storeId,
        receiptNumber,
        {
          id: sprinterId,
          userId: sprinterUserId,
          name: sprinterName,
        },
        { takeover, storeUserId }
      );

      if (!result.ok || !result.order) {
        res.status(result.conflict ? 409 : 400).json({
          error: result.error || 'Gagal mengklaim orderan.',
          conflict: Boolean(result.conflict),
          holderName: result.holderName,
        });
        return;
      }

      const claimedOrder = result.order;
      broadcastStoreEvent(storeId, 'orders', {
        receiptNumber,
        status: claimedOrder.status,
        assignedSprinterName: claimedOrder.assignedSprinterName,
      });

      const claimedStoreName = getStoreById(storeId)?.name;
      const claimedDisplayNum = getOrderDisplayNumber(claimedOrder, claimedStoreName);
      const consumerSubs = listPushSubscriptionsForConsumerOrder({
        receiptNumber,
        whatsappNumber: claimedOrder.whatsappNumber,
      });
      dispatchWebPushToSubscriptions(consumerSubs, () => ({
        title: `Pesanan ${claimedDisplayNum} Sedang Disiapkan`,
        body: `${sprinterName} sedang menyiapkan barang belanja Anda.`,
        tag: `duluin-preparing-${receiptNumber}`,
        data: {
          targetRole: 'consumer',
          storeId,
          receiptNumber,
          status: claimedOrder.status,
          url: `/?notifRole=consumer&storeId=${storeId}&receipt=${encodeURIComponent(receiptNumber)}`,
        },
      }));

      const cashierSubs = listPushSubscriptionsForStoreStaff(storeId, ['staff', 'owner']);
      dispatchWebPushToSubscriptions(cashierSubs, (sub) => ({
        title: `Sedang Disiapkan ${claimedDisplayNum}`,
        body: `${sprinterName} mulai menyiapkan pesanan ${claimedOrder.customerName || 'Konsumen'}.`,
        tag: `duluin-cashier-prep-${storeId}-${receiptNumber}`,
        data: {
          targetRole: sub.role,
          storeId,
          receiptNumber,
          status: claimedOrder.status,
          url: `/?notifRole=${sub.role}&storeId=${storeId}&receipt=${encodeURIComponent(receiptNumber)}`,
        },
      }));

      res.json({ ok: true, order: result.order });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mengambil alih penyiapan orderan.' });
    }
  });

  app.post('/api/staff/orders/:receiptNumber/prep-item', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const receiptNumber = String(req.params.receiptNumber || '').trim();
      if (!receiptNumber) {
        res.status(400).json({ error: 'Nomor order wajib diisi.' });
        return;
      }
      const rawPrep = String(req.body?.prepStatus || '').trim().toLowerCase();
      const checkedFlag = typeof req.body?.checked === 'boolean' ? req.body.checked : undefined;
      const prepStatus: OrderItemPrepStatus =
        rawPrep === 'empty'
          ? 'empty'
          : rawPrep === 'ready' || checkedFlag === true
            ? 'ready'
            : 'pending';
      const itemIndex =
        typeof req.body?.itemIndex === 'number' && Number.isInteger(req.body.itemIndex)
          ? req.body.itemIndex
          : undefined;
      const productId =
        typeof req.body?.productId === 'number' && Number.isInteger(req.body.productId)
          ? req.body.productId
          : undefined;

      const callerId =
        req.staffRole === 'owner'
          ? undefined
          : req.staffAccountId || `usr_${req.staffUserId || 'sprinter'}`;
      const storeUserId = getStoreById(storeId)?.userId;
      const result = updateStoreOrderItemPrepStatus(storeId, receiptNumber, {
        itemIndex,
        productId,
        prepStatus,
        checked: checkedFlag ?? prepStatus === 'ready',
        callerId,
        callerUserId: req.staffRole === 'owner' ? undefined : req.staffUserId,
        storeUserId,
      });

      if (!result.ok || !result.order) {
        res.status(result.conflict ? 409 : 400).json({
          error: result.error || 'Gagal memperbarui status item order.',
          conflict: Boolean(result.conflict),
        });
        return;
      }

      broadcastStoreEvent(storeId, 'orders', {
        receiptNumber,
        status: result.order.status,
      });
      res.json({ ok: true, order: result.order });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memperbarui status item barang.' });
    }
  });

  app.post('/api/staff/orders/:receiptNumber/ready', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const receiptNumber = String(req.params.receiptNumber || '').trim();
      if (!receiptNumber) {
        res.status(400).json({ error: 'Nomor order wajib diisi.' });
        return;
      }
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      const itemsPrep = rawItems.slice(0, 150).map((it: any) => ({
        index: typeof it?.index === 'number' ? it.index : undefined,
        productId: typeof it?.productId === 'number' ? it.productId : undefined,
        prepStatus: (it?.prepStatus === 'empty'
          ? 'empty'
          : it?.prepStatus === 'ready'
            ? 'ready'
            : 'pending') as OrderItemPrepStatus,
      }));

      const sprinterId = req.staffAccountId || `usr_${req.staffUserId || 'sprinter'}`;
      const storeUserId = getStoreById(storeId)?.userId;
      const result = completeSprinterOrderReady(
        storeId,
        receiptNumber,
        itemsPrep,
        {
          id: sprinterId,
          userId: req.staffUserId || sprinterId,
          name: req.staffName || req.staffUserId || 'Sprinter',
        },
        { storeUserId }
      );

      if (!result.ok || !result.order) {
        res.status(result.conflict ? 409 : 400).json({
          error: result.error || 'Gagal menyelesaikan penyiapan orderan.',
          conflict: Boolean(result.conflict),
        });
        return;
      }

      broadcastStoreEvent(storeId, 'orders', {
        receiptNumber,
        status: 'ready_for_pickup',
        totalAmount: result.order.totalAmount,
      });

      const readyStore = getStoreById(storeId);
      const readyStoreName = readyStore?.name || 'Toko';
      const readyDisplayNum = getOrderDisplayNumber(result.order, readyStore?.name);
      const consumerSubs = listPushSubscriptionsForConsumerOrder({
        receiptNumber,
        whatsappNumber: result.order.whatsappNumber,
      });
      dispatchWebPushToSubscriptions(consumerSubs, () => ({
        title: `Pesanan Siap Diambil! (${readyDisplayNum})`,
        body: `Pesanan Anda di ${readyStoreName} sudah selesai disiapkan oleh Sprinter. Silakan diambil.`,
        tag: `duluin-ready-${receiptNumber}`,
        data: {
          targetRole: 'consumer',
          storeId,
          receiptNumber,
          status: 'ready_for_pickup',
          url: `/?notifRole=consumer&storeId=${storeId}&receipt=${encodeURIComponent(receiptNumber)}`,
        },
      }));

      const consumerFcmTokens = listFcmDeviceTokensByFilter({
        roles: ['consumer'],
        phone: result.order.whatsappNumber,
        receiptNumber,
      });
      if (consumerFcmTokens.length > 0) {
        void dispatchFcmTokensPush(consumerFcmTokens, {
          title: `Pesanan Siap Diambil! (${readyDisplayNum})`,
          body: `Pesanan Anda di ${readyStoreName} sudah selesai disiapkan oleh Sprinter. Silakan diambil.`,
          tag: `duluin-ready-${receiptNumber}`,
          data: {
            targetRole: 'consumer',
            storeId,
            receiptNumber,
            status: 'ready_for_pickup',
            url: `/?notifRole=consumer&storeId=${storeId}&receipt=${encodeURIComponent(receiptNumber)}`,
          },
        });
      }

      const cashierSubs = listPushSubscriptionsForStoreStaff(storeId, ['staff', 'owner']);
      dispatchWebPushToSubscriptions(cashierSubs, (sub) => ({
        title: `Siap Cetak Struk ${readyDisplayNum}`,
        body: `Sprinter selesai menyiapkan orderan ${result.order?.customerName || 'Konsumen'}.`,
        tag: `duluin-cashier-ready-${storeId}-${receiptNumber}`,
        data: {
          targetRole: sub.role,
          storeId,
          receiptNumber,
          status: 'ready_for_pickup',
          url: `/?notifRole=${sub.role}&storeId=${storeId}&receipt=${encodeURIComponent(receiptNumber)}`,
        },
      }));

      res.json({ ok: true, order: result.order });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menandai order siap diambil.' });
    }
  });

  app.post('/api/staff/orders/:receiptNumber/verify-payment', requireNonSprinterStaffAuth, async (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const receiptNumber = String(req.params.receiptNumber || '').trim();
      if (!receiptNumber) {
        res.status(400).json({ error: 'Nomor order wajib diisi.' });
        return;
      }

      const settled = await executeVerifiedOnlineSettlement({
        storeId,
        receiptNumber,
        nextStatus: 'paid',
        verifiedSource: 'staff_manual_reconcile',
      });

      if (!settled.intent && !settled.order) {
        res.status(404).json({ error: 'Order atau transaksi online tidak ditemukan di toko ini.' });
        return;
      }

      res.json({
        ok: true,
        alreadyPaid: settled.alreadyPaid,
        paymentStatus: settled.intent?.paymentStatus || settled.order?.paymentStatus || 'paid',
        firestoreSynced: settled.firestoreSynced,
        order: settled.order,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memverifikasi pembayaran order.' });
    }
  });

  app.post('/api/staff/orders/:receiptNumber/print', requireNonSprinterStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const receiptNumber = String(req.params.receiptNumber || '').trim();
      if (!receiptNumber) {
        res.status(400).json({ error: 'Nomor order wajib diisi.' });
        return;
      }

      const printerName =
        typeof req.body?.printerName === 'string'
          ? req.body.printerName.trim().slice(0, 120)
          : 'Struk Digital / Browser Print';
      const printedAt =
        typeof req.body?.printedAt === 'string' && !Number.isNaN(Date.parse(req.body.printedAt))
          ? new Date(req.body.printedAt).toISOString()
          : new Date().toISOString();

      let updated = null;
      try {
        updated = markStoreOrderPrinted(storeId, receiptNumber, printerName, printedAt);
      } catch (printErr: any) {
        res.status(409).json({
          error: printErr?.message || 'Pembayaran online untuk order ini belum terverifikasi LUNAS.',
        });
        return;
      }

      if (!updated && req.body?.orderSnapshot && typeof req.body.orderSnapshot === 'object') {
        const snap = req.body.orderSnapshot;
        const snapItems = Array.isArray(snap.items) ? snap.items : [];
        if (snapItems.length > 0) {
          const snapMethod: PaymentMethodId =
            snap.paymentMethod === 'bank_transfer' || snap.paymentMethod === 'ewallet_qris'
              ? snap.paymentMethod
              : 'cash';
          const snapStatus: OrderPaymentStatus =
            snapMethod === 'cash'
              ? 'paid'
              : snap.paymentStatus === 'paid'
                ? 'paid'
                : 'pending_online';
          if (snapMethod !== 'cash' && snapStatus !== 'paid') {
            res.status(409).json({
              error: 'Pembayaran online untuk order ini belum terverifikasi LUNAS.',
            });
            return;
          }
          const inserted = recordStoreSale({
            storeId,
            receiptNumber,
            sessionId: typeof snap.sessionId === 'string' ? snap.sessionId.trim() : '',
            customerName: typeof snap.customerName === 'string' ? snap.customerName.trim().slice(0, 100) : '',
            whatsappNumber: typeof snap.whatsappNumber === 'string' ? snap.whatsappNumber.trim().slice(0, 40) : '',
            note: typeof snap.note === 'string' ? snap.note.trim().slice(0, 300) : '',
            subtotalAmount: Math.max(0, Math.round(Number(snap.subtotalAmount) || 0)),
            priorityFee: Math.max(0, Math.round(Number(snap.serviceFee ?? snap.priorityFee) || 0)),
            serviceFee:
              typeof snap.serviceFee === 'number' ? Math.max(0, Math.round(snap.serviceFee)) : undefined,
            developerFeeShare:
              typeof snap.developerFeeShare === 'number'
                ? Math.max(0, Math.round(snap.developerFeeShare))
                : undefined,
            storeFeeShare:
              typeof snap.storeFeeShare === 'number'
                ? Math.max(0, Math.round(snap.storeFeeShare))
                : undefined,
            totalAmount: Math.max(0, Math.round(Number(snap.totalAmount) || 0)),
            isPriorityOrder: Boolean(snap.isPriorityOrder),
            status: 'printed',
            printedAt,
            printerName,
            paymentMethod: snapMethod,
            paymentStatus: 'paid',
            paymentVerifiedSource:
              typeof snap.paymentVerifiedSource === 'string' && snap.paymentVerifiedSource.trim()
                ? snap.paymentVerifiedSource.trim().slice(0, 80)
                : snapMethod === 'cash'
                  ? 'cashier_cash'
                  : 'payment_gateway_webhook',
            paidAt: typeof snap.paidAt === 'string' && snap.paidAt ? snap.paidAt : printedAt,
            createdAt:
              typeof snap.createdAt === 'string' && !Number.isNaN(Date.parse(snap.createdAt))
                ? snap.createdAt
                : new Date().toISOString(),
            items: snapItems.slice(0, 100).map((it: any) => ({
              productId: Math.max(0, Math.round(Number(it?.productId) || 0)),
              productName: String(it?.productName || 'Produk').trim().slice(0, 160),
              brand: String(it?.brand || 'Umum').trim().slice(0, 100) || 'Umum',
              variant: String(it?.variant || '').trim().slice(0, 120),
              categorySlug: String(it?.categorySlug || '').trim().slice(0, 60),
              quantity: Math.max(1, Math.min(999, Math.round(Number(it?.quantity) || 1))),
              unitPrice: Math.max(0, Math.round(Number(it?.unitPrice) || 0)),
              lineTotal: Math.max(0, Math.round(Number(it?.lineTotal) || 0)),
            })),
          });
          updated = inserted.order;
        }
      }

      if (!updated) {
        res.status(404).json({ error: 'Order tidak ditemukan pada toko ini.' });
        return;
      }

      broadcastStoreEvent(storeId, 'orders', {
        receiptNumber,
        status: 'printed',
        paymentStatus: updated.paymentStatus,
      });

      const printedDisplayNum = getOrderDisplayNumber(updated, getStoreById(storeId)?.name);
      const consumerSubs = listPushSubscriptionsForConsumerOrder({
        receiptNumber,
        whatsappNumber: updated.whatsappNumber,
      });
      dispatchWebPushToSubscriptions(consumerSubs, () => ({
        title: `Pesanan ${printedDisplayNum} Selesai Diambil`,
        body: 'Terima kasih telah berbelanja lewat Jalur Prioritas Duluin!',
        tag: `duluin-printed-${receiptNumber}`,
        data: {
          targetRole: 'consumer',
          storeId,
          receiptNumber,
          status: 'printed',
          url: `/?notifRole=consumer&storeId=${storeId}&receipt=${encodeURIComponent(receiptNumber)}`,
        },
      }));

      res.json({ ok: true, order: updated });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memperbarui status cetak order.' });
    }
  });

  // --- DEVELOPER / SUPER ADMIN ("PENGEMBANG") ROUTES ---

  app.post('/api/dev/login', (req, res) => {
    try {
      const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
      const envDevPass = (process.env.DEVELOPER_PASSWORD || '').trim();
      const valid = envDevPass
        ? timingSafeComparePlain(password, envDevPass)
        : verifyDeveloperPassword(password);

      if (!valid) {
        res.status(401).json({ error: 'Password pengembang salah.' });
        return;
      }

      const token = signToken({ role: 'developer' });
      res.json({ token });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memverifikasi akses pengembang.' });
    }
  });

  app.get('/api/dev/sync', requireDevAuth, (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        stores: listAllStoresForAdmin(),
        categories: listBusinessCategories(),
        videos: listAdVideos('developer', null),
        banners: listAdBanners('developer', null),
        state: getDeveloperState(),
        storeBackupRows: exportDeveloperStoreBackupRows(),
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menyinkronkan data pengembang.' });
    }
  });

  app.put('/api/dev/activity', requireDevAuth, (req, res) => {
    try {
      const lastTab = typeof req.body?.lastTab === 'string' ? req.body.lastTab.trim() : undefined;
      const lastActivityText =
        typeof req.body?.lastActivityText === 'string'
          ? req.body.lastActivityText.trim()
          : undefined;
      const state = updateDeveloperState({ lastTab, lastActivityText });
      res.json({ state });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menyimpan aktivitas pengembang.' });
    }
  });

  app.post('/api/dev/restore-snapshot', requireDevAuth, (req, res) => {
    try {
      const rows = Array.isArray(req.body?.storeBackupRows) ? req.body.storeBackupRows : [];
      const restoredStoresCount = restoreDeveloperStoreRows(rows);
      let state = getDeveloperState();
      if (req.body?.state && typeof req.body.state === 'object') {
        state = updateDeveloperState({
          lastTab:
            typeof req.body.state.lastTab === 'string' ? req.body.state.lastTab : undefined,
          lastActivityText:
            typeof req.body.state.lastActivityText === 'string'
              ? req.body.state.lastActivityText
              : `Memulihkan ${restoredStoresCount} data toko dari perangkat pengembang`,
          lastUpdatedAt:
            typeof req.body.state.lastUpdatedAt === 'string'
              ? req.body.state.lastUpdatedAt
              : undefined,
        });
      }
      res.json({
        restoredStoresCount,
        stores: listAllStoresForAdmin(),
        state,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memulihkan snapshot pengembang.' });
    }
  });

  app.get('/api/dev/stores', requireDevAuth, (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ stores: listAllStoresForAdmin() });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat daftar toko pelanggan.' });
    }
  });

  app.put('/api/dev/stores/:id', requireDevAuth, (req, res) => {
    try {
      const storeId = Number(req.params.id);
      if (!Number.isInteger(storeId) || storeId <= 0) {
        res.status(400).json({ error: 'ID toko tidak valid.' });
        return;
      }
      const name = String(req.body?.name || '').trim();
      if (!name) {
        res.status(400).json({ error: 'Nama toko wajib diisi.' });
        return;
      }
      const newStaffPassword =
        typeof req.body?.newStaffPassword === 'string' ? req.body.newStaffPassword.trim() : '';
      const newOwnerPassword =
        typeof req.body?.newOwnerPassword === 'string' ? req.body.newOwnerPassword.trim() : '';
      if (newStaffPassword && newStaffPassword.length < 4) {
        res.status(400).json({ error: 'Password pegawai baru minimal 4 karakter.' });
        return;
      }
      if (newOwnerPassword && newOwnerPassword.length < 4) {
        res.status(400).json({ error: 'Password Menu Owner baru minimal 4 karakter.' });
        return;
      }

      const updated = updateStoreDetails(storeId, {
        name,
        userId: typeof req.body?.userId === 'string' ? req.body.userId.trim() : undefined,
        newStaffPassword,
        ownerUserId:
          typeof req.body?.ownerUserId === 'string' ? req.body.ownerUserId.trim() : undefined,
        newOwnerPassword,
        ownerName: typeof req.body?.ownerName === 'string' ? req.body.ownerName.trim() : undefined,
        address: typeof req.body?.address === 'string' ? req.body.address.trim() : undefined,
        province: typeof req.body?.province === 'string' ? req.body.province.trim() : undefined,
        city: typeof req.body?.city === 'string' ? req.body.city.trim() : undefined,
        businessCategory:
          typeof req.body?.businessCategory === 'string'
            ? req.body.businessCategory.trim()
            : undefined,
        latitude: req.body?.latitude,
        longitude: req.body?.longitude,
        isActive: typeof req.body?.isActive === 'boolean' ? req.body.isActive : undefined,
      });
      if (!updated) {
        res.status(404).json({ error: 'Toko tidak ditemukan.' });
        return;
      }
      const state = updateDeveloperState({
        lastTab: 'pelanggan',
        lastActivityText: `Memperbarui data toko "${updated.name}"`,
      });
      broadcastStoreEvent(storeId, 'store');
      broadcastPublicStoresEvent({ storeId });
      res.json({ store: updated, state });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal memperbarui data toko.' });
    }
  });

  app.patch('/api/dev/stores/:id/status', requireDevAuth, (req, res) => {
    try {
      const storeId = Number(req.params.id);
      if (!Number.isInteger(storeId) || storeId <= 0) {
        res.status(400).json({ error: 'ID toko tidak valid.' });
        return;
      }
      const isActive = Boolean(req.body?.isActive);
      const updated = setStoreActiveStatus(storeId, isActive);
      if (!updated) {
        res.status(404).json({ error: 'Toko tidak ditemukan.' });
        return;
      }
      const state = updateDeveloperState({
        lastTab: 'pelanggan',
        lastActivityText: updated.isActive
          ? `Mengaktifkan kembali toko "${updated.name}"`
          : `Menonaktifkan sementara toko "${updated.name}"`,
      });
      broadcastStoreEvent(storeId, 'store');
      broadcastPublicStoresEvent({ storeId, isActive });
      res.json({ store: updated, state });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mengubah status toko.' });
    }
  });

  app.post('/api/dev/categories', requireDevAuth, (req, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const category = createBusinessCategory(name);
      const state = updateDeveloperState({
        lastTab: 'kategori',
        lastActivityText: `Menambahkan kategori usaha "${category.name}"`,
      });
      res.status(201).json({ category, categories: listBusinessCategories(), state });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal menambah kategori usaha.' });
    }
  });

  app.delete('/api/dev/categories/:id', requireDevAuth, (req, res) => {
    try {
      const deleted = deleteBusinessCategory(String(req.params.id || ''));
      if (!deleted) {
        res.status(404).json({ error: 'Kategori usaha tidak ditemukan.' });
        return;
      }
      const state = updateDeveloperState({
        lastTab: 'kategori',
        lastActivityText: `Menghapus kategori usaha`,
      });
      res.json({ ok: true, categories: listBusinessCategories(), state });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menghapus kategori usaha.' });
    }
  });

  app.get('/api/dev/ads/videos', requireDevAuth, (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        videos: listAdVideos('developer', null),
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat video iklan pengembang.' });
    }
  });

  app.post('/api/dev/ads/upload/:slot', requireDevAuth, videoUploadParser, (req, res) => {
    try {
      handleVideoUpload(req, res);
      if (res.statusCode >= 200 && res.statusCode < 300) {
        updateDeveloperState({
          lastTab: 'iklan',
          lastActivityText: `Mengunggah video Iklan Aplikasi slot #${Number(req.params.slot)}`,
        });
        broadcastAllStoresEvent('ads');
      }
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mengunggah video iklan pengembang.' });
    }
  });

  app.put('/api/dev/ads/videos/:slot/targeting', requireDevAuth, (req, res) => {
    try {
      const slot = Number(req.params.slot);
      if (!Number.isInteger(slot) || slot < 1 || slot > 200) {
        res.status(400).json({ error: 'Nomor slot tidak valid.' });
        return;
      }
      const targeting = parseAdTargetingInput(req.body ?? {});
      const updated = updateAdVideoTargeting(slot, targeting);
      if (!updated) {
        res.status(404).json({ error: 'Slot video iklan belum terisi.' });
        return;
      }
      broadcastAllStoresEvent('ads');
      res.json({ video: updated });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memperbarui target video iklan.' });
    }
  });

  app.delete('/api/dev/ads/videos/:slot', requireDevAuth, (req, res) => {
    try {
      const slot = Number(req.params.slot);
      if (!Number.isInteger(slot) || slot < 1 || slot > 200) {
        res.status(400).json({ error: 'Nomor baris tidak valid.' });
        return;
      }
      deleteAdVideoSlot('developer', null, slot);
      const state = updateDeveloperState({
        lastTab: 'iklan',
        lastActivityText: `Menghapus video Iklan Aplikasi slot #${slot}`,
      });
      broadcastAllStoresEvent('ads');
      res.json({ ok: true, state });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menghapus video iklan pengembang.' });
    }
  });

  app.get('/api/dev/ads/banners', requireDevAuth, (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ banners: listAdBanners('developer', null) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat banner iklan pengembang.' });
    }
  });

  app.post('/api/dev/ads/banners/upload/:slot', requireDevAuth, bannerUploadParser, (req, res) => {
    try {
      handleBannerUpload(req, res);
      if (res.statusCode >= 200 && res.statusCode < 300) {
        updateDeveloperState({
          lastTab: 'iklan',
          lastActivityText: `Mengunggah banner Iklan Aplikasi slot #${Number(req.params.slot)}`,
        });
        broadcastAllStoresEvent('ads');
      }
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mengunggah banner iklan pengembang.' });
    }
  });

  app.put('/api/dev/ads/banners/:slot/targeting', requireDevAuth, (req, res) => {
    try {
      const slot = Number(req.params.slot);
      if (!Number.isInteger(slot) || slot < 1 || slot > 200) {
        res.status(400).json({ error: 'Nomor slot tidak valid.' });
        return;
      }
      const targeting = parseAdTargetingInput(req.body ?? {});
      const updated = updateAdBannerTargeting(slot, targeting);
      if (!updated) {
        res.status(404).json({ error: 'Slot banner iklan belum terisi.' });
        return;
      }
      broadcastAllStoresEvent('ads');
      res.json({ banner: updated });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memperbarui target banner iklan.' });
    }
  });

  app.delete('/api/dev/ads/banners/:slot', requireDevAuth, (req, res) => {
    try {
      const slot = Number(req.params.slot);
      if (!Number.isInteger(slot) || slot < 1 || slot > 200) {
        res.status(400).json({ error: 'Nomor baris tidak valid.' });
        return;
      }
      deleteAdBannerSlot('developer', null, slot);
      const state = updateDeveloperState({
        lastTab: 'iklan',
        lastActivityText: `Menghapus banner Iklan Aplikasi slot #${slot}`,
      });
      broadcastAllStoresEvent('ads');
      res.json({ ok: true, state });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menghapus banner iklan pengembang.' });
    }
  });

  app.delete('/api/dev/stores/:id', requireDevAuth, (req, res) => {
    try {
      const storeId = Number(req.params.id);
      if (!Number.isInteger(storeId) || storeId <= 0) {
        res.status(400).json({ error: 'ID toko tidak valid.' });
        return;
      }
      const existingStore = getStoreById(storeId);
      const deleted = deleteStorePermanently(storeId);
      if (!deleted) {
        res.status(404).json({ error: 'Toko tidak ditemukan.' });
        return;
      }
      const state = updateDeveloperState({
        lastTab: 'hapus',
        lastActivityText: `Menghapus permanen data toko "${existingStore?.name || `#${storeId}`}"`,
      });
      res.json({ ok: true, state });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menghapus toko secara permanen.' });
    }
  });

  app.get('/api/dev/service-fee', requireDevAuth, (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ config: getServiceFeeConfig() });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat konfigurasi biaya layanan.' });
    }
  });

  app.put('/api/dev/service-fee', requireDevAuth, (req, res) => {
    try {
      const totalFee = Math.round(Number(req.body?.totalFee));
      const developerShare = Math.round(Number(req.body?.developerShare));
      const storeShare = Math.round(Number(req.body?.storeShare));
      const maxLateDays = Math.round(Number(req.body?.maxLateDays ?? 30));

      if (!Number.isFinite(totalFee) || totalFee < 0) {
        res.status(400).json({ error: 'Total biaya layanan tidak valid.' });
        return;
      }
      if (!Number.isFinite(developerShare) || developerShare < 0 || !Number.isFinite(storeShare) || storeShare < 0) {
        res.status(400).json({ error: 'Rincian pembagian pengembang dan toko tidak valid.' });
        return;
      }
      if (developerShare + storeShare !== totalFee) {
        res.status(400).json({
          error: `Total pembagian (Rp${developerShare.toLocaleString('id-ID')} + Rp${storeShare.toLocaleString('id-ID')}) harus sama dengan Total Biaya Layanan (Rp${totalFee.toLocaleString('id-ID')}).`,
        });
        return;
      }
      if (!Number.isInteger(maxLateDays) || maxLateDays < 1 || maxLateDays > 365) {
        res.status(400).json({ error: 'Batas keterlambatan harus antara 1 sampai 365 hari.' });
        return;
      }

      const saved = saveServiceFeeConfig(
        normalizeServiceFeeConfig({
          totalFee,
          developerShare,
          storeShare,
          maxLateDays,
        })
      );
      const state = updateDeveloperState({
        lastTab: 'tagihan',
        lastActivityText: `Memperbarui tarif biaya layanan: Rp${saved.totalFee.toLocaleString('id-ID')} (Pengembang Rp${saved.developerShare.toLocaleString('id-ID')} + Toko Rp${saved.storeShare.toLocaleString('id-ID')})`,
      });
      res.json({ ok: true, config: saved, state });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menyimpan konfigurasi biaya layanan.' });
    }
  });

  app.get('/api/dev/billing-recap', requireDevAuth, (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json(buildBillingRecapGroups());
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat rekap tagihan toko.' });
    }
  });

  app.post('/api/dev/billing-settle', requireDevAuth, (req, res) => {
    try {
      const rootStoreId = Number(req.body?.rootStoreId);
      if (!Number.isInteger(rootStoreId) || rootStoreId <= 0) {
        res.status(400).json({ error: 'ID toko utama tidak valid.' });
        return;
      }
      const action = req.body?.action === 'reopen' ? 'reopen' : 'mark_paid';
      const nowIso = new Date().toISOString();
      const current = buildBillingRecapGroups({ rootStoreId }).groups[0];

      const settlement =
        action === 'mark_paid'
          ? upsertBillingSettlement({
              rootStoreId,
              storeId: current?.mainStore?.id ?? rootStoreId,
              status: 'paid',
              settledUntilAt: nowIso,
              lastOrderCount: current?.totalTransactions ?? 0,
              lastTotalFee: current?.totalServiceFee ?? 0,
              lastDeveloperShare: current?.totalDeveloperShare ?? 0,
              lastStoreShare: current?.totalStoreShare ?? 0,
              verifiedAt: nowIso,
            })
          : upsertBillingSettlement({
              rootStoreId,
              storeId: current?.mainStore?.id ?? rootStoreId,
              status: 'unpaid',
              verifiedAt: null,
            });

      const refreshed = buildBillingRecapGroups({ rootStoreId });
      const state = updateDeveloperState({
        lastTab: 'tagihan',
        lastActivityText:
          action === 'mark_paid'
            ? `Menandai lunas biaya aplikasi untuk "${current?.mainStore?.name || `Toko #${rootStoreId}`}"`
            : `Membuka kembali status tagihan "${current?.mainStore?.name || `Toko #${rootStoreId}`}"`,
      });
      res.json({
        ok: true,
        settlement,
        recap: refreshed.groups[0] || null,
        state,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memperbarui status pelunasan toko.' });
    }
  });

  // --- VITE / STATIC FRONTEND SERVING ---

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Duluin multi-store server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
