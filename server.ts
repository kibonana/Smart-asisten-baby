import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  classifyProductTierWithAI,
  compareProductsWithAI,
  lookupProductInfoWithAI,
} from './server/ai.ts';
import {
  activateStoreAdPlan,
  assignDeveloperAdMode,
  BANNER_UPLOAD_DIR,
  createPaymentIntentRecord,
  createProduct,
  deleteAdBannerSlot,
  deleteAdBrandCampaign,
  deleteAdVideoSlot,
  deleteProduct,
  deleteStorePermanently,
  expireStoreSubscriptionNow,
  exportDeveloperStoreBackupRows,
  getAllProducts,
  getDashboardReport,
  getDeveloperState,
  getHomeAdVideos,
  getOrCreateSessionSecret,
  getPaymentIntentByReference,
  getPaymentIntentSecret,
  getProductById,
  getProductsByCategory,
  getProductsByIds,
  getStoreById,
  getStoreCustomBackground,
  getStorePaymentSettings,
  getStoreSalesOrdersForPeriod,
  hasSessionRated,
  initDatabase,
  listAdBanners,
  listAdBrandCampaigns,
  listAdVideos,
  listAllStoresForAdmin,
  listPublicStores,
  listStoreOrdersByStatus,
  logActivity,
  logComparisonHistory,
  logSearchHistory,
  markStoreOrderPrinted,
  normalizeAdPackageMonths,
  purgeExpiredAds,
  recordStoreSale,
  registerStoreWithPlan,
  renewStoreSubscription,
  reprovisionStoreFromDeviceIfAbsent,
  resolveSafeBannerPath,
  resolveSafeVideoPath,
  restoreDeveloperStoreRows,
  restoreSingleStoreBackupIfAbsent,
  saveCustomerRating,
  searchProducts,
  setStoreActiveStatus,
  setStoreCustomBackground,
  settleOnlinePaymentRecord,
  updateDeveloperState,
  updateProduct,
  updateProductInventory,
  updateStoreDetails,
  updateStoreStaffPassword,
  upsertAdBanner,
  upsertAdBrandCampaign,
  upsertAdVideo,
  upsertStorePaymentSettings,
  verifyDeveloperPassword,
  verifyStoreOwnerLogin,
  verifyStoreStaffLogin,
  verifyTrialAccountLogin,
  VIDEO_UPLOAD_DIR,
} from './server/db.ts';
import { getFirestoreDoc, patchFirestoreDoc } from './server/firestoreRest.ts';
import { normalizeAdBrandKey } from './src/utils/adBrandUtils.ts';
import type {
  CategorySlug,
  DiscountType,
  OrderHistoryPeriod,
  OrderPaymentStatus,
  OrderStatus,
  PaymentMethodId,
  PriceTier,
  ProductRecord,
  ReportDateFilter,
  StorePaymentSettings,
  SubscriptionPlanId,
} from './src/types.ts';

dotenv.config();

initDatabase();
setInterval(() => {
  try {
    purgeExpiredAds();
  } catch {
    // ignore background ad expiry cleanup errors
  }
}, 60 * 60 * 1000);

const PORT = 3000;
const SESSION_SECRET =
  (process.env.SESSION_SECRET || '').trim() || getOrCreateSessionSecret();

const VALID_CATEGORIES = new Set<CategorySlug>([
  'susu-bayi',
  'popok',
  'skincare-bayi',
  'botol-susu',
  'dot-bayi',
  'perlengkapan-makan',
  'perlengkapan-ibu-bayi',
  'perlengkapan-jalan-bayi',
]);

const VALID_PLANS = new Set<SubscriptionPlanId>(['3_months', '6_months', '12_months']);

const CATEGORY_LABELS: Record<CategorySlug, string> = {
  'susu-bayi': 'Susu Bayi',
  popok: 'Popok',
  'skincare-bayi': 'Skincare Bayi',
  'botol-susu': 'Botol Susu',
  'dot-bayi': 'Dot Bayi',
  'perlengkapan-makan': 'Perlengkapan Makan Bayi',
  'perlengkapan-ibu-bayi': 'Perlengkapan Ibu dan Bayi',
  'perlengkapan-jalan-bayi': 'Perlengkapan Jalan Bayi',
};

interface StaffRequest extends Request {
  staffStoreId?: number;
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
  | 'payment_settings';

const storeEventClients = new Map<number, Set<Response>>();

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
  ttlMs = 12 * 60 * 60 * 1000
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
    (data.role !== 'staff' && data.role !== 'owner') ||
    !Number.isInteger(data.storeId)
  ) {
    res.status(401).json({ error: 'Sesi pegawai telah berakhir. Silakan masuk kembali.' });
    return;
  }
  const store = getStoreById(Number(data.storeId));
  if (!store || !store.isSubscriptionValid) {
    res.status(403).json({
      error: store?.blockReason || 'Akses toko saat ini tidak aktif atau paket telah habis.',
    });
    return;
  }
  req.staffStoreId = store.id;
  next();
}

function requireStaffOrFirestoreAiAuth(
  req: StaffRequest,
  res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Sesi pegawai tidak ditemukan. Silakan masuk terlebih dahulu.' });
    return;
  }

  const data = verifyToken(token);
  if (
    data &&
    (data.role === 'staff' || data.role === 'owner') &&
    Number.isInteger(data.storeId)
  ) {
    const store = getStoreById(Number(data.storeId));
    if (!store || !store.isSubscriptionValid) {
      res.status(403).json({
        error: store?.blockReason || 'Akses toko saat ini tidak aktif atau paket telah habis.',
      });
      return;
    }
    req.staffStoreId = store.id;
    next();
    return;
  }

  const isCloudOrTrialSession =
    token.startsWith('firestore-staff-') ||
    token.startsWith('firestore-owner-') ||
    token === 'offline-staff' ||
    token === 'offline-owner' ||
    token === 'offline-trial' ||
    token === 'trial-token';

  if (!isCloudOrTrialSession) {
    res.status(401).json({ error: 'Sesi pegawai telah berakhir. Silakan masuk kembali.' });
    return;
  }

  const rawStoreId = Number(req.body?.storeId ?? req.body?.store_id);
  const resolvedStoreId =
    Number.isInteger(rawStoreId) && rawStoreId > 0
      ? rawStoreId
      : token === 'offline-trial' || token === 'trial-token'
        ? 999901
        : 0;

  if (!resolvedStoreId) {
    res.status(400).json({ error: 'ID toko tidak valid untuk permintaan AI.' });
    return;
  }

  const store = getStoreById(resolvedStoreId);
  if (store && !store.isSubscriptionValid) {
    res.status(403).json({
      error: store.blockReason || 'Akses toko saat ini tidak aktif atau paket telah habis.',
    });
    return;
  }

  req.staffStoreId = resolvedStoreId;
  next();
}

function requireOwnerAuth(req: OwnerRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Akses Menu Owner diperlukan.' });
    return;
  }
  const data = verifyToken(header.slice(7).trim());
  if (!data || data.isTrial || data.role !== 'owner' || !Number.isInteger(data.storeId)) {
    res.status(403).json({
      error: data?.isTrial
        ? 'Fitur ubah password pegawai terkunci pada mode Trial Account.'
        : 'Hanya akun Menu Owner toko yang diizinkan mengubah password login pegawai.',
    });
    return;
  }
  const store = getStoreById(Number(data.storeId));
  if (!store || !store.isSubscriptionValid || store.isTrial) {
    res.status(403).json({
      error: store?.isTrial
        ? 'Password Trial Account tidak dapat diubah.'
        : store?.blockReason || 'Akses toko saat ini tidak aktif atau paket telah habis.',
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
  if (!data || data.isTrial || data.role !== 'developer') {
    res.status(403).json({
      error: data?.isTrial
        ? 'Fitur Pengembang diblokir pada mode Trial Account.'
        : 'Sesi Pengembang telah berakhir. Silakan masuk kembali.',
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
  if (!store.isSubscriptionValid) {
    res.status(403).json({ error: store.blockReason });
    return null;
  }
  return store.id;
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
    isTrial?: boolean;
    blockReason?: string;
  }> {
    const localStore = getStoreById(storeId);
    if (localStore) {
      return {
        exists: true,
        isActive: Boolean(localStore.isSubscriptionValid),
        name: localStore.name,
        isTrial: localStore.isTrial,
        blockReason: localStore.blockReason,
      };
    }
    const fsStore = await getFirestoreDoc(`stores/${storeId}`);
    if (fsStore && Number(fsStore.store_id) === storeId) {
      return {
        exists: true,
        isActive: Boolean(fsStore.isActive) && Boolean(fsStore.isSubscriptionValid),
        name: String(fsStore.name || `Toko #${storeId}`),
        isTrial: false,
        blockReason: String(fsStore.blockReason || ''),
      };
    }
    return { exists: false, isActive: false, name: '' };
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

  // --- PUBLIC STORES & HOME ADS ---

  app.get('/api/stores', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ stores: listPublicStores() });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat daftar toko.' });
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
        if (!VALID_CATEGORIES.has(category as CategorySlug)) {
          res.status(400).json({ error: 'Kategori tidak valid.' });
          return;
        }
        const products = getProductsByCategory(storeId, category, false);
        if (sessionId) {
          logActivity(storeId, sessionId, 'browse_category', null, { category });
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

  app.post('/api/ai/compare', async (req, res) => {
    try {
      const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
      const rawProducts = Array.isArray(req.body?.products) ? req.body.products : null;

      let storeId: number | null = null;
      let storeExistsInSqlite = false;

      if (rawProducts && rawProducts.length >= 2 && rawProducts.length <= 10) {
        const parsedId = Number(req.body?.storeId ?? req.body?.store_id);
        if (!Number.isInteger(parsedId) || parsedId <= 0) {
          res.status(400).json({ error: 'Toko belum dipilih atau ID toko tidak valid.' });
          return;
        }
        const sqliteStore = getStoreById(parsedId);
        if (sqliteStore) {
          storeExistsInSqlite = true;
          if (!sqliteStore.isSubscriptionValid) {
            res.status(403).json({
              error: sqliteStore.blockReason || 'Paket layanan toko telah habis.',
            });
            return;
          }
        }
        storeId = parsedId;
      } else {
        storeId = validateStoreForConsumer(req.body?.storeId, res);
        if (!storeId) return;
        storeExistsInSqlite = true;
      }

      const compactStr = (val: unknown, maxLen = 220): string => {
        const clean = String(val || '')
          .replace(/\s+/g, ' ')
          .trim();
        if (!clean) return '';
        return clean.length <= maxLen ? clean : `${clean.slice(0, maxLen - 1).trimEnd()}…`;
      };

      let products: ProductRecord[] = [];
      let productIds: number[] = [];

      if (rawProducts && rawProducts.length >= 2 && rawProducts.length <= 10) {
        products = rawProducts
          .filter((p: any) => {
            const itemStoreId = p?.store_id ?? p?.storeId;
            if (itemStoreId !== undefined && itemStoreId !== null && Number(itemStoreId) !== storeId) {
              return false;
            }
            if (p?.isActive === false) return false;
            return Math.max(0, Number(p?.stockQty) || 0) > 0;
          })
          .slice(0, 10)
          .map((p: any, idx: number) => ({
            id: Number(p?.id) || idx + 1,
            storeId,
            store_id: storeId,
            categorySlug: String(p?.categorySlug || 'susu-bayi') as CategorySlug,
            name: compactStr(p?.name || 'Produk', 100),
            brand: compactStr(p?.brand || '-', 60),
            variant: compactStr(p?.variant || '', 60),
            sizeVolume: compactStr(p?.sizeVolume || '', 40),
            barcode: compactStr(p?.barcode || '', 40),
            isActive: true,
            createdAt: '',
            updatedAt: '',
            description: compactStr(p?.description || ''),
            composition: compactStr(p?.composition || ''),
            specifications: compactStr(p?.specifications || ''),
            benefits: compactStr(p?.benefits || ''),
            usageInstructions: compactStr(p?.usageInstructions || ''),
            ageRecommendation: compactStr(p?.ageRecommendation || '', 80),
            verifiedSource: compactStr(p?.verifiedSource || '', 80),
            aiVerified: Boolean(p?.aiVerified),
            aiPriceTier: (p?.aiPriceTier || p?.priceTier || null) as PriceTier | null,
            competitorPriceNote: compactStr(p?.competitorPriceNote || '', 140),
            primaryPhotoUrl: '',
            frontPackagingUrl: '',
            backPackagingUrl: '',
            storePrice: Math.max(0, Number(p?.storePrice) || 0),
            stockQty: Math.max(0, Number(p?.stockQty) || 0),
            priceTier: (p?.priceTier || p?.aiPriceTier || undefined) as PriceTier | undefined,
          }));
        if (products.length < 2) {
          res.status(400).json({
            error:
              'Pilih minimal 2 produk aktif dengan stok tersedia di toko ini untuk dibandingkan.',
          });
          return;
        }
        productIds = products.map((p) => p.id);
      } else {
        const rawIds = Array.isArray(req.body?.productIds) ? req.body.productIds : [];
        productIds = Array.from(
          new Set(rawIds.map((v: unknown) => Number(v)).filter((n: number) => Number.isInteger(n) && n > 0))
        ).slice(0, 10) as number[];

        if (productIds.length < 2 || productIds.length > 10) {
          res.status(400).json({ error: 'Pilih minimal 2 dan maksimal 10 produk untuk dibandingkan.' });
          return;
        }
        products = getProductsByIds(storeId, productIds)
          .filter((p) => p.storeId === storeId && p.isActive !== false && p.stockQty > 0)
          .slice(0, 10);
        if (products.length < 2) {
          res.status(400).json({
            error: 'Produk yang dipilih tidak ditemukan atau stok habis pada toko ini.',
          });
          return;
        }
      }

      const priorities = Array.isArray(req.body?.priorities)
        ? req.body.priorities.filter((x: unknown): x is string => typeof x === 'string')
        : [];
      const customNeed = typeof req.body?.customNeed === 'string' ? req.body.customNeed : '';

      const result = await compareProductsWithAI(products, priorities, customNeed);

      if (sessionId && !rawProducts && storeExistsInSqlite) {
        logComparisonHistory(
          storeId,
          sessionId,
          productIds,
          { priorities, customNeed },
          result.recommendedProductName
        );
        logActivity(storeId, sessionId, 'compare_ai', result.recommendedProductId, {
          productIds,
          priorities,
        });
      }

      res.json({ comparison: result });
    } catch (err: any) {
      const msg = String(err?.message || 'Gagal memproses perbandingan AI. Silakan coba lagi.');
      const statusCode = /GEMINI_API_KEY/i.test(msg)
        ? 503
        : /429|batas|limit|sibuk/i.test(msg)
          ? 429
          : 500;
      res.status(statusCode).json({ error: msg });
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

  app.post('/api/orders/record', (req, res) => {
    try {
      const storeId = validateStoreForConsumer(req.body?.storeId, res);
      if (!storeId) return;

      const receiptNumber =
        typeof req.body?.receiptNumber === 'string' ? req.body.receiptNumber.trim() : '';
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      if (!receiptNumber || rawItems.length === 0) {
        res.status(400).json({ error: 'Nomor struk dan item belanja wajib diisi.' });
        return;
      }

      const items = rawItems.slice(0, 100).map((it: any) => {
        const qty = Math.max(1, Math.min(999, Math.round(Number(it?.quantity) || 1)));
        const unitPrice = Math.max(0, Math.round(Number(it?.unitPrice) || 0));
        const lineTotal = Math.max(0, Math.round(Number(it?.lineTotal) || qty * unitPrice));
        return {
          productId: Math.max(0, Math.round(Number(it?.productId) || 0)),
          productName: String(it?.productName || 'Produk').trim().slice(0, 160),
          brand: String(it?.brand || 'Tanpa Merek').trim().slice(0, 100) || 'Tanpa Merek',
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
      const priorityFee = Math.max(0, Math.round(Number(req.body?.priorityFee) || 0));
      const isPriorityReq = Boolean(req.body?.isPriorityOrder) || priorityFee > 0;
      const activeStore = getStoreById(storeId);
      if (activeStore?.isTrial && isPriorityReq) {
        res.status(403).json({
          error: 'Fitur Orderan Prioritas terkunci pada mode Trial Account.',
        });
        return;
      }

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

      const totalAmount = Math.max(0, Math.round(Number(req.body?.totalAmount) || subtotalAmount + priorityFee));
      const createdAt =
        typeof req.body?.createdAt === 'string' && !Number.isNaN(Date.parse(req.body.createdAt))
          ? new Date(req.body.createdAt).toISOString()
          : new Date().toISOString();

      const result = recordStoreSale({
        storeId,
        receiptNumber,
        sessionId: typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '',
        customerName: typeof req.body?.customerName === 'string' ? req.body.customerName.trim().slice(0, 100) : '',
        whatsappNumber: typeof req.body?.whatsappNumber === 'string' ? req.body.whatsappNumber.trim().slice(0, 40) : '',
        note: typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : '',
        subtotalAmount,
        priorityFee,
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

      broadcastStoreEvent(storeId, 'orders', {
        receiptNumber,
        isPriorityOrder: isPriorityReq,
        paymentMethod,
        paymentStatus,
      });
      res.json({ ok: true, duplicate: result.duplicate, order: result.order });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mencatat pesanan.' });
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
      if (storeCheck.isTrial) {
        res.status(403).json({ error: 'Pembayaran online tidak tersedia pada akun Trial.' });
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

  app.post('/api/payments/sandbox-simulate-webhook', requireStaffAuth, async (req: StaffRequest, res) => {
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

  // --- UNIFIED STARTUP AUTH & STAFF AUTHENTICATION (USER ID + PASSWORD) ---

  app.post('/api/auth/login', (req, res) => {
    try {
      const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!userId || !password) {
        res.status(400).json({ error: 'User ID dan password wajib diisi.' });
        return;
      }

      if (userId.toLowerCase() === 'trial account') {
        const trialResult = verifyTrialAccountLogin(userId, password);
        if (!trialResult.ok || !trialResult.store) {
          res.status(401).json({
            error: trialResult.error || 'Password Trial Account salah.',
            code: 'AUTH_FAILED',
          });
          return;
        }
        const token = signToken(
          {
            role: 'staff',
            storeId: trialResult.store.id,
            userId: 'trial account',
            isTrial: true,
          },
          30 * 60 * 1000
        );
        res.json({
          role: 'trial',
          token,
          store: trialResult.store,
          expiresInSeconds: 30 * 60,
        });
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

      let resolvedRole: 'staff' | 'owner' = 'staff';
      let authResult: { ok: boolean; notFound?: boolean; role?: 'staff' | 'owner'; store?: any; error?: string } =
        verifyStoreStaffLogin(userId, password);

      if (!authResult.ok && authResult.notFound) {
        const ownerResult = verifyStoreOwnerLogin(userId, password);
        if (ownerResult.ok || !ownerResult.notFound) {
          authResult = { ...ownerResult, role: 'owner' };
          resolvedRole = 'owner';
        }
      }

      if (!authResult.ok && authResult.notFound) {
        if (req.body?.deviceBackupRow && typeof req.body.deviceBackupRow === 'object') {
          const backupRow = req.body.deviceBackupRow;
          const isOwnerIdMatch =
            typeof backupRow.owner_user_id === 'string' &&
            backupRow.owner_user_id.trim().toLowerCase() === userId.toLowerCase();
          const roleHint = isOwnerIdMatch ? 'owner' : 'staff';
          authResult = restoreSingleStoreBackupIfAbsent(backupRow, password, roleHint);
          if (authResult.role) resolvedRole = authResult.role;
        } else if (req.body?.deviceStoreInfo && typeof req.body.deviceStoreInfo === 'object') {
          const storeObj = req.body.deviceStoreInfo as any;
          const isOwnerMatch =
            typeof storeObj.ownerUserId === 'string' &&
            storeObj.ownerUserId.trim().toLowerCase() === userId.toLowerCase();
          const roleHint = isOwnerMatch ? 'owner' : 'staff';
          authResult = reprovisionStoreFromDeviceIfAbsent(storeObj, password, roleHint);
          if (authResult.role) resolvedRole = authResult.role;
        }
      }

      if (!authResult.ok || !authResult.store) {
        const status =
          authResult.error?.includes('habis') || authResult.error?.includes('dinonaktifkan')
            ? 403
            : 401;
        res.status(status).json({
          error: authResult.error || 'User ID atau password salah.',
          code: authResult.notFound ? 'USER_NOT_FOUND' : 'AUTH_FAILED',
        });
        return;
      }

      const token = signToken({
        role: resolvedRole,
        storeId: authResult.store.id,
        userId:
          resolvedRole === 'owner'
            ? authResult.store.ownerUserId || authResult.store.userId
            : authResult.store.userId,
      });
      res.json({ role: resolvedRole, token, store: authResult.store });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memproses login.' });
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
        const status =
          authResult.error?.includes('habis') || authResult.error?.includes('dinonaktifkan')
            ? 403
            : 401;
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
      const storeId = req.ownerStoreId!;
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

      const saved = upsertStorePaymentSettings(storeId, {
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

      broadcastStoreEvent(storeId, 'payment_settings');
      res.json({ ok: true, settings: saved });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menyimpan pengaturan pembayaran toko.' });
    }
  });

  app.post('/api/staff/login', (req, res) => {
    try {
      const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!userId || !password) {
        res.status(400).json({ error: 'User ID toko dan password wajib diisi.' });
        return;
      }

      let authResult = verifyStoreStaffLogin(userId, password);
      if (!authResult.ok && authResult.notFound) {
        if (req.body?.deviceBackupRow && typeof req.body.deviceBackupRow === 'object') {
          authResult = restoreSingleStoreBackupIfAbsent(req.body.deviceBackupRow, password);
        } else if (req.body?.deviceStoreInfo && typeof req.body.deviceStoreInfo === 'object') {
          authResult = reprovisionStoreFromDeviceIfAbsent(req.body.deviceStoreInfo, password);
        }
      }

      if (!authResult.ok || !authResult.store) {
        const status =
          authResult.error?.includes('habis') || authResult.error?.includes('dinonaktifkan')
            ? 403
            : 401;
        res.status(status).json({
          error: authResult.error || 'Gagal masuk.',
          code: authResult.notFound ? 'USER_NOT_FOUND' : 'AUTH_FAILED',
        });
        return;
      }

      const token = signToken({
        role: 'staff',
        storeId: authResult.store.id,
        userId: authResult.store.userId,
      });
      res.json({ token, store: authResult.store });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal melakukan verifikasi pegawai.' });
    }
  });

  app.put('/api/staff/background', requireStaffAuth, (req: StaffRequest, res) => {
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

  app.delete('/api/staff/background', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      setStoreCustomBackground(req.staffStoreId!, '');
      broadcastStoreEvent(req.staffStoreId!, 'background');
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mereset background toko.' });
    }
  });

  // --- STORE-SCOPED PROTECTED STAFF & OWNER ROUTES ---

  app.get('/api/staff/products', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      res.json({ products: getAllProducts(req.staffStoreId!, true) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat produk.' });
    }
  });

  app.post('/api/staff/products', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const body = req.body ?? {};
      const categorySlug = String(body.categorySlug || '').trim() as CategorySlug;
      const name = String(body.name || '').trim();
      const brand = String(body.brand || '').trim();

      if (!VALID_CATEGORIES.has(categorySlug)) {
        res.status(400).json({ error: 'Kategori produk tidak valid.' });
        return;
      }
      if (!name || !brand) {
        res.status(400).json({ error: 'Nama produk dan merek wajib diisi.' });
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

      const rawTier = String(body.aiPriceTier || '').trim().toUpperCase();
      const aiPriceTier: PriceTier | null =
        rawTier === 'GOLD' || rawTier === 'PLATINUM' || rawTier === 'PREMIUM'
          ? (rawTier as PriceTier)
          : null;

      const created = createProduct({
        storeId,
        categorySlug,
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
        aiVerified: Boolean(body.aiVerified),
        aiPriceTier,
        competitorPriceNote: String(body.competitorPriceNote || '').trim(),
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

  app.put('/api/staff/products/:id', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      const storeId = req.staffStoreId!;
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID produk tidak valid.' });
        return;
      }
      const body = req.body ?? {};
      const categorySlug = String(body.categorySlug || '').trim() as CategorySlug;
      const name = String(body.name || '').trim();
      const brand = String(body.brand || '').trim();

      if (!VALID_CATEGORIES.has(categorySlug) || !name || !brand) {
        res.status(400).json({ error: 'Kategori, nama produk, dan merek wajib diisi.' });
        return;
      }

      const rawTier = String(body.aiPriceTier || '').trim().toUpperCase();
      const aiPriceTier: PriceTier | undefined =
        rawTier === 'GOLD' || rawTier === 'PLATINUM' || rawTier === 'PREMIUM'
          ? (rawTier as PriceTier)
          : undefined;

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
        aiVerified: Boolean(body.aiVerified),
        aiPriceTier,
        competitorPriceNote:
          typeof body.competitorPriceNote === 'string'
            ? body.competitorPriceNote.trim()
            : undefined,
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

  app.patch('/api/staff/products/:id/inventory', requireStaffAuth, (req: StaffRequest, res) => {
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

  app.delete('/api/staff/products/:id', requireStaffAuth, (req: StaffRequest, res) => {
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

  app.post('/api/ai/staff-lookup', requireStaffOrFirestoreAiAuth, async (req: StaffRequest, res) => {
    try {
      const body = req.body ?? {};
      const name = String(body.name || '').trim();
      const brand = String(body.brand || '').trim();
      const categorySlug = String(body.categorySlug || 'susu-bayi') as CategorySlug;
      const categoryName = CATEGORY_LABELS[categorySlug] || 'Perlengkapan Bayi';
      const storePrice = Math.max(0, Math.round(Number(body.storePrice) || 0));

      const extractBase64 = (dataUrl: unknown): { base64?: string; mime?: string } => {
        if (typeof dataUrl !== 'string') return {};
        const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
        if (!match) return {};
        const mime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
        return { mime, base64: match[2] };
      };

      const primary = extractBase64(body.primaryPhotoUrl);
      const front = extractBase64(body.frontPackagingUrl);
      const back = extractBase64(body.backPackagingUrl);

      if (!name && !brand && !primary.base64 && !front.base64 && !back.base64) {
        res.status(400).json({
          error:
            'Masukkan nama/merek produk atau unggah foto produk/kemasan terlebih dahulu.',
        });
        return;
      }

      const result = await lookupProductInfoWithAI({
        name,
        brand,
        variant: String(body.variant || '').trim(),
        categoryName,
        barcode: String(body.barcode || '').trim(),
        storePrice,
        primaryPhotoBase64: primary.base64,
        primaryPhotoMime: primary.mime,
        frontPackagingBase64: front.base64,
        frontPackagingMime: front.mime,
        backPackagingBase64: back.base64,
        backPackagingMime: back.mime,
      });

      res.json({ lookup: result });
    } catch (err: any) {
      const msg = String(err?.message || 'Pencarian informasi AI gagal. Silakan coba lagi.');
      const statusCode = /GEMINI_API_KEY/i.test(msg)
        ? 503
        : /429|batas|limit|sibuk/i.test(msg)
          ? 429
          : 500;
      res.status(statusCode).json({ error: msg });
    }
  });

  app.post('/api/ai/classify-tier', requireStaffOrFirestoreAiAuth, async (req: StaffRequest, res) => {
    try {
      const body = req.body ?? {};
      const name = String(body.name || '').trim();
      const brand = String(body.brand || '').trim();
      const categorySlug = String(body.categorySlug || 'susu-bayi') as CategorySlug;
      const categoryName = CATEGORY_LABELS[categorySlug] || 'Perlengkapan Bayi';
      const storePrice = Math.max(0, Math.round(Number(body.storePrice) || 0));

      if (!name || !brand) {
        res.status(400).json({ error: 'Nama produk dan merek diperlukan untuk klasifikasi AI.' });
        return;
      }

      const classification = await classifyProductTierWithAI({
        name,
        brand,
        categoryName,
        sizeVolume: String(body.sizeVolume || '').trim(),
        storePrice,
      });
      res.json({ classification });
    } catch (err: any) {
      const msg = String(err?.message || 'Klasifikasi tier harga kompetitor AI gagal.');
      const statusCode = /GEMINI_API_KEY/i.test(msg)
        ? 503
        : /429|batas|limit|sibuk/i.test(msg)
          ? 429
          : 500;
      res.status(statusCode).json({ error: msg });
    }
  });

  // --- STAFF PAID ADS (IKLAN BERBAYAR TOKO - 10 SLOTS) ---

  app.get('/api/staff/ads/videos', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      const store = getStoreById(req.staffStoreId!);
      if (!store || !store.isAdPackageValid) {
        res.status(403).json({ error: 'Paket Iklan Berbayar toko belum aktif.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        videos: listAdVideos('store', store.id),
        brands: listAdBrandCampaigns('store', store.id),
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat video iklan toko.' });
    }
  });

  app.get('/api/staff/ads/brands', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      const store = getStoreById(req.staffStoreId!);
      if (!store || !store.isAdPackageValid) {
        res.status(403).json({ error: 'Paket Iklan Berbayar toko belum aktif.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json({ brands: listAdBrandCampaigns('store', store.id) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat daftar brand iklan toko.' });
    }
  });

  app.post('/api/staff/ads/brands', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      const store = getStoreById(req.staffStoreId!);
      if (!store || !store.isAdPackageValid) {
        res.status(403).json({ error: 'Paket Iklan Toko belum aktif.' });
        return;
      }
      const brandName = String(req.body?.brandName || '').trim().slice(0, 80);
      const brandKey = typeof req.body?.brandKey === 'string' ? req.body.brandKey.trim() : '';
      const packageMonths = normalizeAdPackageMonths(req.body?.packageMonths);
      const expiresAt = typeof req.body?.expiresAt === 'string' ? req.body.expiresAt.trim() : undefined;
      const brand = upsertAdBrandCampaign({
        ownerType: 'store',
        storeId: store.id,
        brandKey,
        brandName,
        packageMonths,
        expiresAt,
      });
      broadcastStoreEvent(store.id, 'ads');
      const targetBrandKey = brand.brandKey;
      res.json({
        brand,
        brands: listAdBrandCampaigns('store', store.id),
        videos: listAdVideos('store', store.id).filter(
          (v) => normalizeAdBrandKey(v.brandKey, v.brandName) === targetBrandKey
        ),
        banners: listAdBanners('store', store.id).filter(
          (b) => normalizeAdBrandKey(b.brandKey, b.brandName) === targetBrandKey
        ),
      });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal menyimpan pengaturan iklan brand.' });
    }
  });

  app.delete('/api/staff/ads/brands/:brandKey', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      const store = getStoreById(req.staffStoreId!);
      if (!store || !store.isAdPackageValid) {
        res.status(403).json({ error: 'Paket Iklan Toko belum aktif.' });
        return;
      }
      const brandKey = String(req.params.brandKey || '').trim();
      deleteAdBrandCampaign('store', store.id, brandKey);
      broadcastStoreEvent(store.id, 'ads');
      res.json({ ok: true, brands: listAdBrandCampaigns('store', store.id) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menghapus brand iklan toko.' });
    }
  });

  const videoUploadParser = express.raw({
    type: ['video/*', 'application/octet-stream'],
    limit: '100mb',
  });

  function parseAdUploadMetadata(req: Request): {
    brandKey: string;
    brandName: string;
    packageMonths: number;
    expiresAt: string | undefined;
  } {
    const packageMonths = normalizeAdPackageMonths(req.headers['x-package-months']);
    const rawBrand = String(req.headers['x-brand-name'] || '');
    let brandName = rawBrand;
    try {
      brandName = decodeURIComponent(rawBrand);
    } catch {
      brandName = rawBrand;
    }
    brandName = brandName.trim().slice(0, 80);

    const rawBrandKey = String(req.headers['x-brand-key'] || '');
    let decodedBrandKey = rawBrandKey;
    try {
      decodedBrandKey = decodeURIComponent(rawBrandKey);
    } catch {
      decodedBrandKey = rawBrandKey;
    }
    const brandKey = normalizeAdBrandKey(decodedBrandKey, brandName);

    const rawExpiresAt = String(req.headers['x-expires-at'] || '').trim();
    let expiresAt: string | undefined;
    if (rawExpiresAt) {
      const parsed = Date.parse(rawExpiresAt);
      if (!Number.isNaN(parsed)) {
        expiresAt = new Date(parsed).toISOString();
      }
    }
    return { brandKey, brandName, packageMonths, expiresAt };
  }

  function handleVideoUpload(
    ownerType: 'store' | 'developer',
    storeId: number | null,
    req: Request,
    res: Response
  ) {
    const slotNumber = Number(req.params.slot);
    if (!Number.isInteger(slotNumber) || slotNumber < 1 || slotNumber > 10) {
      res.status(400).json({ error: 'Nomor baris video harus antara 1 sampai 10.' });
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

    const { brandKey, brandName, packageMonths, expiresAt } = parseAdUploadMetadata(req);

    const fileName = `${ownerType}-${storeId ?? 'dev'}-${brandKey}-slot${slotNumber}-${crypto.randomUUID()}${ext}`;
    const targetPath = path.resolve(VIDEO_UPLOAD_DIR, fileName);
    if (!targetPath.startsWith(VIDEO_UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Nama file tidak valid.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);

    try {
      const record = upsertAdVideo({
        ownerType,
        storeId,
        brandKey,
        slotNumber,
        title,
        fileName,
        mimeType,
        durationSeconds: Math.round(durationSeconds * 10) / 10,
        fileSizeBytes: buffer.length,
        brandName,
        packageMonths,
        expiresAt,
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

  app.post(
    '/api/staff/ads/upload/:slot',
    requireStaffAuth,
    videoUploadParser,
    (req: StaffRequest, res) => {
      try {
        const store = getStoreById(req.staffStoreId!);
        if (!store || !store.isAdPackageValid) {
          res.status(403).json({ error: 'Paket Iklan Toko belum aktif untuk mengunggah video.' });
          return;
        }
        handleVideoUpload('store', store.id, req, res);
        if (res.statusCode >= 200 && res.statusCode < 300) {
          broadcastStoreEvent(store.id, 'ads');
        }
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Gagal mengunggah video iklan toko.' });
      }
    }
  );

  const bannerUploadParser = express.raw({
    type: ['image/*', 'application/octet-stream'],
    limit: '15mb',
  });

  function handleBannerUpload(
    ownerType: 'store' | 'developer',
    storeId: number | null,
    req: Request,
    res: Response
  ) {
    const slotNumber = Number(req.params.slot);
    if (!Number.isInteger(slotNumber) || slotNumber < 1 || slotNumber > 10) {
      res.status(400).json({ error: 'Nomor baris banner harus antara 1 sampai 10.' });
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

    const { brandKey, brandName, packageMonths, expiresAt } = parseAdUploadMetadata(req);

    const fileName = `${ownerType}-${storeId ?? 'dev'}-${brandKey}-banner${slotNumber}-${crypto.randomUUID()}${ext}`;
    const targetPath = path.resolve(BANNER_UPLOAD_DIR, fileName);
    if (!targetPath.startsWith(BANNER_UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Nama file banner tidak valid.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);

    try {
      const record = upsertAdBanner({
        ownerType,
        storeId,
        brandKey,
        slotNumber,
        fileName,
        mimeType,
        fileSizeBytes: buffer.length,
        brandName,
        packageMonths,
        expiresAt,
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

  app.get('/api/staff/ads/banners', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      const store = getStoreById(req.staffStoreId!);
      if (!store || !store.isAdPackageValid) {
        res.status(403).json({ error: 'Paket Iklan Berbayar toko belum aktif.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json({ banners: listAdBanners('store', store.id) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat banner iklan toko.' });
    }
  });

  app.post(
    '/api/staff/ads/banners/upload/:slot',
    requireStaffAuth,
    bannerUploadParser,
    (req: StaffRequest, res) => {
      try {
        const store = getStoreById(req.staffStoreId!);
        if (!store || !store.isAdPackageValid) {
          res.status(403).json({ error: 'Paket Iklan Toko belum aktif untuk mengunggah banner.' });
          return;
        }
        handleBannerUpload('store', store.id, req, res);
        if (res.statusCode >= 200 && res.statusCode < 300) {
          broadcastStoreEvent(store.id, 'ads');
        }
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Gagal mengunggah banner iklan toko.' });
      }
    }
  );

  app.delete('/api/staff/ads/banners/:slot', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      const store = getStoreById(req.staffStoreId!);
      if (!store || !store.isAdPackageValid) {
        res.status(403).json({ error: 'Paket Iklan Toko belum aktif.' });
        return;
      }
      const slot = Number(req.params.slot);
      if (!Number.isInteger(slot) || slot < 1 || slot > 10) {
        res.status(400).json({ error: 'Nomor baris tidak valid.' });
        return;
      }
      const brandKey = typeof req.query.brandKey === 'string' ? req.query.brandKey : undefined;
      deleteAdBannerSlot('store', store.id, slot, brandKey);
      broadcastStoreEvent(store.id, 'ads');
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menghapus banner iklan.' });
    }
  });

  app.delete('/api/staff/ads/videos/:slot', requireStaffAuth, (req: StaffRequest, res) => {
    try {
      const store = getStoreById(req.staffStoreId!);
      if (!store || !store.isAdPackageValid) {
        res.status(403).json({ error: 'Paket Iklan Toko belum aktif.' });
        return;
      }
      const slot = Number(req.params.slot);
      if (!Number.isInteger(slot) || slot < 1 || slot > 10) {
        res.status(400).json({ error: 'Nomor baris tidak valid.' });
        return;
      }
      const brandKey = typeof req.query.brandKey === 'string' ? req.query.brandKey : undefined;
      deleteAdVideoSlot('store', store.id, slot, brandKey);
      broadcastStoreEvent(store.id, 'ads');
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menghapus video iklan.' });
    }
  });

  app.get('/api/dashboard/report', requireStaffAuth, (req: StaffRequest, res) => {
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

  app.get('/api/staff/sales-orders', requireStaffAuth, (req: StaffRequest, res) => {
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
      const status: OrderStatus | 'all' =
        rawStatus === 'incoming' || rawStatus === 'printed' ? rawStatus : 'all';

      const rawPeriod = String(req.query.period || 'all').trim().toLowerCase();
      const period: OrderHistoryPeriod | 'all' =
        rawPeriod === 'daily' || rawPeriod === 'weekly' || rawPeriod === 'monthly'
          ? (rawPeriod as OrderHistoryPeriod)
          : 'all';

      const startIso = typeof req.query.startIso === 'string' ? req.query.startIso.trim() : undefined;
      const endIso = typeof req.query.endIso === 'string' ? req.query.endIso.trim() : undefined;

      const orders = listStoreOrdersByStatus(storeId, { status, period, startIso, endIso });
      const totalRevenue = orders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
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

  app.post('/api/staff/orders/:receiptNumber/verify-payment', requireStaffAuth, async (req: StaffRequest, res) => {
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

  app.post('/api/staff/orders/:receiptNumber/print', requireStaffAuth, (req: StaffRequest, res) => {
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

      // Sync fallback if order originated offline and was passed in snapshot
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
            priorityFee: Math.max(0, Math.round(Number(snap.priorityFee) || 0)),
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
              brand: String(it?.brand || 'Tanpa Merek').trim().slice(0, 100) || 'Tanpa Merek',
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

  app.post('/api/dev/stores/register', requireDevAuth, (req, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const userId = String(req.body?.userId || '').trim();
      const staffPassword = String(req.body?.staffPassword || '').trim();
      const ownerUserId = String(req.body?.ownerUserId || '').trim();
      const ownerPassword = String(req.body?.ownerPassword || '').trim();
      const planId = String(req.body?.planId || '').trim() as SubscriptionPlanId;

      if (!name || !userId || !staffPassword) {
        res.status(400).json({ error: 'Nama toko, User ID pegawai, dan password pegawai wajib diisi.' });
        return;
      }
      if (staffPassword.length < 4) {
        res.status(400).json({ error: 'Password pegawai minimal 4 karakter.' });
        return;
      }
      if (!ownerUserId || !ownerPassword) {
        res.status(400).json({ error: 'User ID Menu Owner dan password Menu Owner wajib diisi.' });
        return;
      }
      if (ownerPassword.length < 4) {
        res.status(400).json({ error: 'Password Menu Owner minimal 4 karakter.' });
        return;
      }
      if (!VALID_PLANS.has(planId)) {
        res.status(400).json({ error: 'Pilih paket berlangganan yang valid (3, 6, atau 12 bulan).' });
        return;
      }

      const subscriptionPriceOverride =
        typeof req.body?.subscriptionPriceOverride === 'number' &&
        Number.isFinite(req.body.subscriptionPriceOverride) &&
        req.body.subscriptionPriceOverride >= 0
          ? req.body.subscriptionPriceOverride
          : undefined;
      const adModeRaw = String(req.body?.adMode || 'none').trim();
      const adMode: 'none' | 'store' | 'developer' =
        adModeRaw === 'store' || adModeRaw === 'developer' ? adModeRaw : 'none';
      const adPlanRaw = String(req.body?.adPlan || '').trim() as SubscriptionPlanId;
      const adPlan = VALID_PLANS.has(adPlanRaw) ? adPlanRaw : null;
      const adPriceOverride =
        typeof req.body?.adPriceOverride === 'number' &&
        Number.isFinite(req.body.adPriceOverride) &&
        req.body.adPriceOverride >= 0
          ? req.body.adPriceOverride
          : undefined;

      const store = registerStoreWithPlan({
        name,
        userId,
        staffPassword,
        ownerUserId,
        ownerPassword,
        planId,
        subscriptionPriceOverride,
        adMode,
        adPlan,
        adPriceOverride,
      });
      const state = updateDeveloperState({
        lastTab: 'pelanggan',
        lastActivityText: `Mendaftarkan toko baru "${store.name}" (${store.userId})`,
      });
      res.status(201).json({ store, state });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal mendaftarkan toko baru.' });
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
      const userId = String(req.body?.userId || '').trim();
      const newStaffPassword =
        typeof req.body?.newStaffPassword === 'string' ? req.body.newStaffPassword.trim() : '';
      const ownerUserId =
        typeof req.body?.ownerUserId === 'string' ? req.body.ownerUserId.trim() : undefined;
      const newOwnerPassword =
        typeof req.body?.newOwnerPassword === 'string' ? req.body.newOwnerPassword.trim() : '';
      const isActive = typeof req.body?.isActive === 'boolean' ? req.body.isActive : undefined;

      if (!name || !userId) {
        res.status(400).json({ error: 'Nama toko dan User ID pegawai wajib diisi.' });
        return;
      }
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
        userId,
        newStaffPassword,
        ownerUserId,
        newOwnerPassword,
        isActive,
      });
      if (!updated) {
        res.status(404).json({ error: 'Toko tidak ditemukan.' });
        return;
      }
      const state = updateDeveloperState({
        lastTab: 'pelanggan',
        lastActivityText: `Memperbarui data toko "${updated.name}" (${updated.userId})`,
      });
      broadcastStoreEvent(storeId, 'store');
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
      res.json({ store: updated, state });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mengubah status toko.' });
    }
  });

  app.post('/api/dev/stores/:id/expire', requireDevAuth, (req, res) => {
    try {
      const storeId = Number(req.params.id);
      if (!Number.isInteger(storeId) || storeId <= 0) {
        res.status(400).json({ error: 'ID toko tidak valid.' });
        return;
      }
      const updated = expireStoreSubscriptionNow(storeId);
      if (!updated) {
        res.status(404).json({ error: 'Toko tidak ditemukan.' });
        return;
      }
      const state = updateDeveloperState({
        lastTab: 'berhenti',
        lastActivityText: `Menghentikan masa paket berlangganan "${updated.name}"`,
      });
      res.json({ store: updated, state });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menghentikan paket langganan.' });
    }
  });

  app.post('/api/dev/stores/:id/renew', requireDevAuth, (req, res) => {
    try {
      const storeId = Number(req.params.id);
      if (!Number.isInteger(storeId) || storeId <= 0) {
        res.status(400).json({ error: 'ID toko tidak valid.' });
        return;
      }
      const planId = String(req.body?.planId || '').trim() as SubscriptionPlanId;
      if (!VALID_PLANS.has(planId)) {
        res.status(400).json({ error: 'Pilih paket perpanjangan yang valid.' });
        return;
      }
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : undefined;
      const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : undefined;
      const newStaffPassword =
        typeof req.body?.newStaffPassword === 'string' ? req.body.newStaffPassword.trim() : undefined;
      const ownerUserId =
        typeof req.body?.ownerUserId === 'string' ? req.body.ownerUserId.trim() : undefined;
      const newOwnerPassword =
        typeof req.body?.newOwnerPassword === 'string' ? req.body.newOwnerPassword.trim() : undefined;

      if (newStaffPassword && newStaffPassword.length < 4) {
        res.status(400).json({ error: 'Password pegawai baru minimal 4 karakter.' });
        return;
      }
      if (newOwnerPassword && newOwnerPassword.length < 4) {
        res.status(400).json({ error: 'Password Menu Owner baru minimal 4 karakter.' });
        return;
      }

      const updated = renewStoreSubscription(storeId, {
        name,
        userId,
        newStaffPassword,
        ownerUserId,
        newOwnerPassword,
        planId,
      });
      if (!updated) {
        res.status(404).json({ error: 'Toko tidak ditemukan.' });
        return;
      }
      const state = updateDeveloperState({
        lastTab: 'berlangganan',
        lastActivityText: `Memperpanjang langganan toko "${updated.name}"`,
      });
      res.json({ store: updated, state });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal memperpanjang berlangganan.' });
    }
  });

  app.post('/api/dev/stores/:id/ad-plan', requireDevAuth, (req, res) => {
    try {
      const storeId = Number(req.params.id);
      if (!Number.isInteger(storeId) || storeId <= 0) {
        res.status(400).json({ error: 'ID toko tidak valid.' });
        return;
      }
      const mode = String(req.body?.mode || '').trim();
      if (mode === 'developer') {
        const updated = assignDeveloperAdMode(storeId);
        if (!updated) {
          res.status(404).json({ error: 'Toko tidak ditemukan.' });
          return;
        }
        const state = updateDeveloperState({
          lastTab: 'iklan',
          lastActivityText: `Mengaktifkan Iklan Pengembang untuk "${updated.name}"`,
        });
        res.json({ store: updated, state });
        return;
      }
      if (mode === 'store') {
        const planId = String(req.body?.planId || '').trim() as SubscriptionPlanId;
        if (!VALID_PLANS.has(planId)) {
          res.status(400).json({ error: 'Pilih paket iklan toko 3, 6, atau 12 bulan.' });
          return;
        }
        const updated = activateStoreAdPlan(storeId, planId);
        if (!updated) {
          res.status(404).json({ error: 'Toko tidak ditemukan.' });
          return;
        }
        const state = updateDeveloperState({
          lastTab: 'iklan',
          lastActivityText: `Mengaktifkan paket Iklan Toko untuk "${updated.name}"`,
        });
        res.json({ store: updated, state });
        return;
      }
      res.status(400).json({ error: 'Pilihan mode iklan harus store atau developer.' });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal mengatur paket iklan berbayar.' });
    }
  });

  app.get('/api/dev/ads/videos', requireDevAuth, (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        videos: listAdVideos('developer', null),
        brands: listAdBrandCampaigns('developer', null),
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat video iklan pengembang.' });
    }
  });

  app.get('/api/dev/ads/brands', requireDevAuth, (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ brands: listAdBrandCampaigns('developer', null) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal memuat daftar brand iklan pengembang.' });
    }
  });

  app.post('/api/dev/ads/brands', requireDevAuth, (req, res) => {
    try {
      const brandName = String(req.body?.brandName || '').trim().slice(0, 80);
      const brandKey = typeof req.body?.brandKey === 'string' ? req.body.brandKey.trim() : '';
      const packageMonths = normalizeAdPackageMonths(req.body?.packageMonths);
      const expiresAt = typeof req.body?.expiresAt === 'string' ? req.body.expiresAt.trim() : undefined;
      const brand = upsertAdBrandCampaign({
        ownerType: 'developer',
        storeId: null,
        brandKey,
        brandName,
        packageMonths,
        expiresAt,
      });
      const state = updateDeveloperState({
        lastTab: 'iklan',
        lastActivityText: `Menyimpan pengaturan iklan brand "${brand.brandName}" (${brand.packageMonths} bulan)`,
      });
      broadcastAllStoresEvent('ads');
      const targetBrandKey = brand.brandKey;
      res.json({
        brand,
        brands: listAdBrandCampaigns('developer', null),
        videos: listAdVideos('developer', null).filter(
          (v) => normalizeAdBrandKey(v.brandKey, v.brandName) === targetBrandKey
        ),
        banners: listAdBanners('developer', null).filter(
          (b) => normalizeAdBrandKey(b.brandKey, b.brandName) === targetBrandKey
        ),
        state,
      });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal menyimpan pengaturan iklan brand.' });
    }
  });

  app.delete('/api/dev/ads/brands/:brandKey', requireDevAuth, (req, res) => {
    try {
      const brandKey = String(req.params.brandKey || '').trim();
      deleteAdBrandCampaign('developer', null, brandKey);
      const state = updateDeveloperState({
        lastTab: 'iklan',
        lastActivityText: `Menghapus campaign brand iklan "${brandKey}"`,
      });
      broadcastAllStoresEvent('ads');
      res.json({ ok: true, brands: listAdBrandCampaigns('developer', null), state });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal menghapus campaign brand iklan.' });
    }
  });

  app.post('/api/dev/ads/upload/:slot', requireDevAuth, videoUploadParser, (req, res) => {
    try {
      handleVideoUpload('developer', null, req, res);
      if (res.statusCode >= 200 && res.statusCode < 300) {
        updateDeveloperState({
          lastTab: 'iklan',
          lastActivityText: `Mengunggah video Iklan Pengembang baris #${Number(req.params.slot)}`,
        });
        broadcastAllStoresEvent('ads');
      }
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mengunggah video iklan pengembang.' });
    }
  });

  app.delete('/api/dev/ads/videos/:slot', requireDevAuth, (req, res) => {
    try {
      const slot = Number(req.params.slot);
      if (!Number.isInteger(slot) || slot < 1 || slot > 10) {
        res.status(400).json({ error: 'Nomor baris tidak valid.' });
        return;
      }
      const brandKey = typeof req.query.brandKey === 'string' ? req.query.brandKey : undefined;
      deleteAdVideoSlot('developer', null, slot, brandKey);
      const state = updateDeveloperState({
        lastTab: 'iklan',
        lastActivityText: `Menghapus video Iklan Pengembang baris #${slot}`,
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
      handleBannerUpload('developer', null, req, res);
      if (res.statusCode >= 200 && res.statusCode < 300) {
        updateDeveloperState({
          lastTab: 'iklan',
          lastActivityText: `Mengunggah banner Iklan Pengembang baris #${Number(req.params.slot)}`,
        });
        broadcastAllStoresEvent('ads');
      }
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gagal mengunggah banner iklan pengembang.' });
    }
  });

  app.delete('/api/dev/ads/banners/:slot', requireDevAuth, (req, res) => {
    try {
      const slot = Number(req.params.slot);
      if (!Number.isInteger(slot) || slot < 1 || slot > 10) {
        res.status(400).json({ error: 'Nomor baris tidak valid.' });
        return;
      }
      const brandKey = typeof req.query.brandKey === 'string' ? req.query.brandKey : undefined;
      deleteAdBannerSlot('developer', null, slot, brandKey);
      const state = updateDeveloperState({
        lastTab: 'iklan',
        lastActivityText: `Menghapus banner Iklan Pengembang baris #${slot}`,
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
    console.log(`Smart Baby Assistant multi-store server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
