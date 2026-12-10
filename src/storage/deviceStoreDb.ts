import { CATEGORY_MAP } from '../constants/categories';
import { safeParseJsonResponse } from '../services/apiClient';
import { isFirebaseConfigured } from '../services/firebase';
import {
  fetchDeveloperAdsFromFirestore,
  fetchStoreActivityFromFirestore,
  fetchStoreAdsFromFirestore,
  fetchStoreOrdersFromFirestore,
  fetchStoreReviewsFromFirestore,
  isTrialStore,
} from '../services/firestoreSync';
import {
  MAX_AD_BRANDS,
  type AdBannerRecord,
  type AdBrandCampaignSummary,
  type AdVideoRecord,
  type BrandSalesRow,
  type BrandSalesSummary,
  type CategorySlug,
  type DashboardReport,
  type DiscountType,
  type HomeAdsPayload,
  type PriceTier,
  type ProductRecord,
  type ReportDateFilter,
  type SalesOrderRecord,
  type StorePublicInfo,
} from '../types';
import {
  computeAdExpiryIsoClient,
  interleaveAdsFairlyByBrand,
  normalizeAdBrandKey,
  normalizeAdMonthsClient,
  resolveRecordBrandKey,
  summarizeAdBrandCampaigns,
} from '../utils/adBrandUtils';

const DB_NAME = 'SmartBabyAssistantDeviceDB';
const DB_VERSION = 3;

const STORE_META = 'meta';
const STORE_PRODUCTS = 'products';
const STORE_AD_VIDEOS = 'adVideos';
const STORE_AD_BANNERS = 'adBanners';
const STORE_ACTIVITY = 'activityLogs';
const STORE_SEARCHES = 'searchLogs';
const STORE_RATINGS = 'ratings';
const STORE_SALES = 'sales';

interface OfflineAuthVerifier {
  storeId: number;
  userId: string;
  salt: string;
  hash: string;
  algo: 'pbkdf2' | 'iter-fnv';
}

interface DeviceMetaRecord {
  key: 'device_binding';
  boundStoreId: number | null;
  storeInfo: StorePublicInfo | null;
  seededStoreIds: number[];
  cachedDevAds?: {
    videos: AdVideoRecord[];
    banners: AdBannerRecord[];
  };
  storeAdBrands?: Record<number, AdBrandCampaignSummary[]>;
  customBackgrounds?: Record<number, string>;
  offlineAuth?: OfflineAuthVerifier;
  offlineOwnerAuth?: OfflineAuthVerifier;
  updatedAt: string;
}

interface DeviceAdVideoRow {
  adKey: string;
  brandKey: string;
  slotNumber: number;
  storeId: number;
  blob: Blob;
  mimeType: string;
  durationSeconds: number;
  fileSizeBytes: number;
  brandName?: string;
  packageMonths?: number;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

interface DeviceAdBannerRow {
  adKey: string;
  brandKey: string;
  slotNumber: number;
  storeId: number;
  blob: Blob;
  mimeType: string;
  fileSizeBytes: number;
  brandName?: string;
  packageMonths?: number;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

function normalizeMonths(months?: number): number {
  return normalizeAdMonthsClient(months);
}

function makeDeviceAdKey(storeId: number, brandKey: string, slotNumber: number): string {
  return `${storeId}::${normalizeAdBrandKey(brandKey)}::${slotNumber}`;
}

function computeClientAdExpiryIso(months?: number): string {
  const m = normalizeMonths(months);
  const d = new Date();
  d.setMonth(d.getMonth() + m);
  return d.toISOString();
}

function isAdExpired(expiresAt?: string | null): boolean {
  if (!expiresAt) return false;
  const ts = Date.parse(expiresAt);
  return !Number.isNaN(ts) && ts <= Date.now();
}

interface DeviceActivityRow {
  id?: number;
  storeId: number;
  sessionId: string;
  eventType: 'app_session_start' | 'browse_category' | 'search_product' | 'product_view' | 'compare_ai';
  productId: number | null;
  metadataJson: string;
  createdAt: string;
}

interface DeviceSearchRow {
  id?: number;
  storeId: number;
  sessionId: string;
  queryText: string;
  categorySlug: string;
  resultCount: number;
  createdAt: string;
}

interface DeviceRatingRow {
  id?: number;
  storeId: number;
  sessionId: string;
  rating: 1 | 2 | 3;
  createdAt: string;
}

let dbPromise: Promise<IDBDatabase> | null = null;
const blobObjectUrlCache = new WeakMap<Blob, string>();
const keyedObjectUrls = new Map<string, string>();

export function revokeDeviceMediaUrls(): void {
  for (const url of keyedObjectUrls.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore revoke error
    }
  }
  keyedObjectUrls.clear();
}

function trackObjectUrl(blob: Blob, cacheKey?: string): string {
  if (cacheKey) {
    const existingKeyedUrl = keyedObjectUrls.get(cacheKey);
    if (existingKeyedUrl) {
      blobObjectUrlCache.set(blob, existingKeyedUrl);
      return existingKeyedUrl;
    }
  }
  const existingBlobUrl = blobObjectUrlCache.get(blob);
  if (existingBlobUrl) {
    if (cacheKey) keyedObjectUrls.set(cacheKey, existingBlobUrl);
    return existingBlobUrl;
  }
  const url = URL.createObjectURL(blob);
  blobObjectUrlCache.set(blob, url);
  if (cacheKey) {
    keyedObjectUrls.set(cacheKey, url);
  }
  return url;
}

function openDeviceDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Penyimpanan perangkat (IndexedDB) tidak didukung oleh browser ini.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      const upgradeTx = req.transaction;
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_PRODUCTS)) {
        const ps = db.createObjectStore(STORE_PRODUCTS, { keyPath: 'id', autoIncrement: true });
        ps.createIndex('byCategory', 'categorySlug', { unique: false });
        ps.createIndex('byStoreId', 'storeId', { unique: false });
      }
      for (const adStoreName of [STORE_AD_VIDEOS, STORE_AD_BANNERS]) {
        if (db.objectStoreNames.contains(adStoreName) && upgradeTx) {
          const existingOs = upgradeTx.objectStore(adStoreName);
          if (existingOs.keyPath !== 'adKey') {
            const readReq = existingOs.getAll();
            readReq.onsuccess = () => {
              const rows = Array.isArray(readReq.result) ? readReq.result : [];
              db.deleteObjectStore(adStoreName);
              const nextOs = db.createObjectStore(adStoreName, { keyPath: 'adKey' });
              for (const row of rows as Array<Record<string, unknown>>) {
                const sid = Number(row.storeId) || 0;
                const slot = Number(row.slotNumber) || 1;
                const bKey = normalizeAdBrandKey(
                  typeof row.brandKey === 'string' ? row.brandKey : undefined,
                  typeof row.brandName === 'string' ? row.brandName : undefined
                );
                nextOs.put({
                  ...row,
                  brandKey: bKey,
                  adKey: makeDeviceAdKey(sid, bKey, slot),
                });
              }
            };
          }
        } else if (!db.objectStoreNames.contains(adStoreName)) {
          db.createObjectStore(adStoreName, { keyPath: 'adKey' });
        }
      }
      if (!db.objectStoreNames.contains(STORE_ACTIVITY)) {
        const act = db.createObjectStore(STORE_ACTIVITY, { keyPath: 'id', autoIncrement: true });
        act.createIndex('byCreatedAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_SEARCHES)) {
        db.createObjectStore(STORE_SEARCHES, { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains(STORE_RATINGS)) {
        const rs = db.createObjectStore(STORE_RATINGS, { keyPath: 'id', autoIncrement: true });
        rs.createIndex('bySession', ['storeId', 'sessionId'], { unique: true });
      }
      if (!db.objectStoreNames.contains(STORE_SALES)) {
        const ss = db.createObjectStore(STORE_SALES, { keyPath: 'id', autoIncrement: true });
        ss.createIndex('byStoreReceipt', ['storeId', 'receiptNumber'], { unique: true });
        ss.createIndex('byCreatedAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka penyimpanan perangkat.'));
  });
  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Operasi penyimpanan perangkat gagal.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Transaksi penyimpanan perangkat gagal.'));
    tx.onabort = () => reject(tx.error || new Error('Transaksi penyimpanan perangkat dibatalkan.'));
  });
}

export async function getDeviceMeta(): Promise<DeviceMetaRecord> {
  const db = await openDeviceDb();
  const tx = db.transaction(STORE_META, 'readonly');
  const existing = (await reqToPromise(tx.objectStore(STORE_META).get('device_binding'))) as
    | DeviceMetaRecord
    | undefined;
  if (existing) return existing;
  return {
    key: 'device_binding',
    boundStoreId: null,
    storeInfo: null,
    seededStoreIds: [],
    updatedAt: new Date().toISOString(),
  };
}

async function saveDeviceMeta(meta: DeviceMetaRecord): Promise<void> {
  const db = await openDeviceDb();
  const tx = db.transaction(STORE_META, 'readwrite');
  tx.objectStore(STORE_META).put({ ...meta, key: 'device_binding', updatedAt: new Date().toISOString() });
  await txDone(tx);
}

/**
 * Clears all store-specific data on this device so Toko A and Toko B remain strictly isolated.
 */
export async function clearStoreDataOnDevice(): Promise<void> {
  revokeDeviceMediaUrls();
  const db = await openDeviceDb();
  const tx = db.transaction(
    [STORE_PRODUCTS, STORE_AD_VIDEOS, STORE_AD_BANNERS, STORE_ACTIVITY, STORE_SEARCHES, STORE_RATINGS, STORE_SALES],
    'readwrite'
  );
  tx.objectStore(STORE_PRODUCTS).clear();
  tx.objectStore(STORE_AD_VIDEOS).clear();
  tx.objectStore(STORE_AD_BANNERS).clear();
  tx.objectStore(STORE_ACTIVITY).clear();
  tx.objectStore(STORE_SEARCHES).clear();
  tx.objectStore(STORE_RATINGS).clear();
  tx.objectStore(STORE_SALES).clear();
  await txDone(tx);
}

/**
 * Cleans up Trial Account session data from IndexedDB so no lingering trial session remains after logout/expiry.
 */
export async function clearTrialDeviceSession(trialStoreId?: number): Promise<void> {
  const meta = await getDeviceMeta().catch(() => null);
  const matchesTrial =
    Boolean(meta?.storeInfo?.isTrial) ||
    (typeof trialStoreId === 'number' && meta?.boundStoreId === trialStoreId);

  if (matchesTrial || typeof trialStoreId === 'number') {
    await clearStoreDataOnDevice().catch(() => {});
  }

  if (meta && matchesTrial) {
    const nextBgs = { ...(meta.customBackgrounds || {}) };
    if (typeof trialStoreId === 'number') {
      delete nextBgs[trialStoreId];
    }
    if (meta.boundStoreId !== null) {
      delete nextBgs[meta.boundStoreId];
    }
    await saveDeviceMeta({
      key: 'device_binding',
      boundStoreId: null,
      storeInfo: null,
      seededStoreIds: [],
      customBackgrounds: nextBgs,
      cachedDevAds: meta.cachedDevAds,
      updatedAt: new Date().toISOString(),
    }).catch(() => {});
  }
}

/**
 * Binds this device exclusively to `store`.
 * If the device was previously bound to another store ID, all previous store data is wiped cleanly
 * so Toko A's device only holds Toko A's data and Toko B's device only holds Toko B's data.
 */
export async function bindDeviceToStore(
  store: StorePublicInfo,
  options?: { seedFromServerIfEmpty?: boolean }
): Promise<StorePublicInfo> {
  const meta = await getDeviceMeta();
  const isSwitchingStore = meta.boundStoreId !== null && meta.boundStoreId !== store.id;

  if (isSwitchingStore) {
    await clearStoreDataOnDevice();
  }

  const nextSeededIds = isSwitchingStore ? [] : [...(meta.seededStoreIds || [])];
  const alreadySeeded = nextSeededIds.includes(store.id);

  // Check if this device currently has zero products for this store
  const existingProducts = await getAllDeviceProducts(store.id, true);

  if (options?.seedFromServerIfEmpty !== false && !alreadySeeded && existingProducts.length === 0) {
    try {
      const res = await fetch(`/api/products?storeId=${store.id}`);
      if (res.ok) {
        const parsed = await safeParseJsonResponse<{ products?: ProductRecord[] }>(res);
        const serverProducts = parsed.isJson ? parsed.data?.products || [] : [];
        if (serverProducts.length > 0) {
          const db = await openDeviceDb();
          const tx = db.transaction(STORE_PRODUCTS, 'readwrite');
          const os = tx.objectStore(STORE_PRODUCTS);
          for (const item of serverProducts) {
            os.put({ ...item, storeId: store.id });
          }
          await txDone(tx);
        }
      }
      nextSeededIds.push(store.id);
    } catch {
      // Offline on first bind — keep working seamlessly with local empty catalog
    }
  } else if (!alreadySeeded) {
    nextSeededIds.push(store.id);
  }

  await saveDeviceMeta({
    ...meta,
    boundStoreId: store.id,
    storeInfo: store,
    seededStoreIds: Array.from(new Set(nextSeededIds)),
    customBackgrounds: isSwitchingStore ? {} : meta.customBackgrounds || {},
  });

  return store;
}

export async function getDeviceCustomBackground(storeId: number): Promise<string> {
  const meta = await getDeviceMeta();
  return meta.customBackgrounds?.[storeId] || '';
}

export async function saveDeviceCustomBackground(
  storeId: number,
  dataUrl: string
): Promise<void> {
  const meta = await getDeviceMeta();
  await saveDeviceMeta({
    ...meta,
    customBackgrounds: {
      ...(meta.customBackgrounds || {}),
      [storeId]: dataUrl,
    },
  });
}

export async function clearDeviceCustomBackground(storeId: number): Promise<void> {
  const meta = await getDeviceMeta();
  const next = { ...(meta.customBackgrounds || {}) };
  delete next[storeId];
  await saveDeviceMeta({
    ...meta,
    customBackgrounds: next,
  });
}

export async function refreshBoundStoreInfo(latestStore: StorePublicInfo): Promise<void> {
  const meta = await getDeviceMeta();
  if (meta.boundStoreId === latestStore.id || meta.boundStoreId === null) {
    await saveDeviceMeta({
      ...meta,
      boundStoreId: latestStore.id,
      storeInfo: latestStore,
    });
  }
}

async function computeSaltedVerifier(
  password: string,
  salt: string,
  algo: 'pbkdf2' | 'iter-fnv'
): Promise<string> {
  if (algo === 'pbkdf2' && typeof crypto !== 'undefined' && crypto.subtle) {
    const enc = new TextEncoder();
    const keyMat = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
      'deriveBits',
    ]);
    const bits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(salt),
        iterations: 50000,
        hash: 'SHA-256',
      },
      keyMat,
      256
    );
    return Array.from(new Uint8Array(bits))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Iterative salted mixing fallback for non-secure contexts
  let acc = `${salt}:${password}`;
  for (let round = 0; round < 500; round += 1) {
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < acc.length; i += 1) {
      const c = acc.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= (c + i) & 0xff;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    acc = `${(h1 >>> 0).toString(16)}:${(h2 >>> 0).toString(16)}:${salt}`;
  }
  return acc;
}

export async function saveOfflineStoreVerifier(
  store: StorePublicInfo,
  plainPassword: string
): Promise<void> {
  const randomBytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(randomBytes);
  } else {
    for (let i = 0; i < randomBytes.length; i += 1) {
      randomBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const salt = Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const algo: 'pbkdf2' | 'iter-fnv' =
    typeof crypto !== 'undefined' && Boolean(crypto.subtle) ? 'pbkdf2' : 'iter-fnv';
  const hash = await computeSaltedVerifier(plainPassword, salt, algo);

  const meta = await getDeviceMeta();
  await saveDeviceMeta({
    ...meta,
    boundStoreId: store.id,
    storeInfo: store,
    offlineAuth: {
      storeId: store.id,
      userId: store.userId,
      salt,
      hash,
      algo,
    },
  });
}

export async function verifyOfflineStoreLogin(
  userId: string,
  password: string
): Promise<{ ok: boolean; store?: StorePublicInfo; error?: string }> {
  const meta = await getDeviceMeta();
  const verifier = meta.offlineAuth;
  const store = meta.storeInfo;
  if (!verifier || !store || store.id !== verifier.storeId) {
    return {
      ok: false,
      error: 'Perangkat sedang offline dan belum memiliki riwayat login toko di perangkat ini.',
    };
  }
  if (verifier.userId.trim().toLowerCase() !== userId.trim().toLowerCase()) {
    return {
      ok: false,
      error: 'User ID tidak cocok dengan toko yang tersimpan di perangkat ini saat offline.',
    };
  }
  const candidate = await computeSaltedVerifier(password, verifier.salt, verifier.algo);
  if (candidate.length !== verifier.hash.length) {
    return { ok: false, error: 'Password salah.' };
  }
  let diff = 0;
  for (let i = 0; i < candidate.length; i += 1) {
    diff |= candidate.charCodeAt(i) ^ verifier.hash.charCodeAt(i);
  }
  if (diff !== 0) {
    return { ok: false, error: 'Password toko salah.' };
  }
  if (!store.isSubscriptionValid) {
    return {
      ok: false,
      error: store.blockReason || 'Masa paket toko tidak aktif.',
    };
  }
  return { ok: true, store };
}

export async function saveOfflineOwnerVerifier(
  store: StorePublicInfo,
  ownerUserId: string,
  plainPassword: string
): Promise<void> {
  const cleanOwnerId = ownerUserId.trim() || store.ownerUserId?.trim() || '';
  if (!cleanOwnerId || !plainPassword) return;
  const randomBytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(randomBytes);
  } else {
    for (let i = 0; i < randomBytes.length; i += 1) {
      randomBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const salt = Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const algo: 'pbkdf2' | 'iter-fnv' =
    typeof crypto !== 'undefined' && Boolean(crypto.subtle) ? 'pbkdf2' : 'iter-fnv';
  const hash = await computeSaltedVerifier(plainPassword, salt, algo);

  const meta = await getDeviceMeta();
  await saveDeviceMeta({
    ...meta,
    boundStoreId: store.id,
    storeInfo: store,
    offlineOwnerAuth: {
      storeId: store.id,
      userId: cleanOwnerId,
      salt,
      hash,
      algo,
    },
  });
}

export async function verifyOfflineOwnerLogin(
  userId: string,
  password: string,
  expectedStoreId?: number
): Promise<{ ok: boolean; store?: StorePublicInfo; error?: string }> {
  const meta = await getDeviceMeta();
  const verifier = meta.offlineOwnerAuth;
  const store = meta.storeInfo;
  if (!verifier || !store || store.id !== verifier.storeId) {
    return {
      ok: false,
      error: 'Perangkat sedang offline dan belum memiliki riwayat login Menu Owner di perangkat ini.',
    };
  }
  if (expectedStoreId && store.id !== expectedStoreId) {
    return {
      ok: false,
      error: 'User ID Owner bukan milik toko pada perangkat ini.',
    };
  }
  if (verifier.userId.trim().toLowerCase() !== userId.trim().toLowerCase()) {
    return {
      ok: false,
      error: 'User ID Owner tidak cocok dengan toko yang tersimpan di perangkat ini.',
    };
  }
  const candidate = await computeSaltedVerifier(password, verifier.salt, verifier.algo);
  if (candidate.length !== verifier.hash.length) {
    return { ok: false, error: 'Password Owner salah.' };
  }
  let diff = 0;
  for (let i = 0; i < candidate.length; i += 1) {
    diff |= candidate.charCodeAt(i) ^ verifier.hash.charCodeAt(i);
  }
  if (diff !== 0) {
    return { ok: false, error: 'Password Owner salah.' };
  }
  if (!store.isSubscriptionValid) {
    return {
      ok: false,
      error: store.blockReason || 'Masa paket toko tidak aktif.',
    };
  }
  return { ok: true, store };
}

export async function replaceDeviceProductRecord(
  oldLocalId: number,
  serverProduct: ProductRecord
): Promise<void> {
  const db = await openDeviceDb();
  const tx = db.transaction(STORE_PRODUCTS, 'readwrite');
  const os = tx.objectStore(STORE_PRODUCTS);
  if (oldLocalId !== serverProduct.id) {
    os.delete(oldLocalId);
  }
  os.put(serverProduct);
  await txDone(tx);
}

export async function syncServerProductsToDevice(
  storeId: number,
  serverProducts: ProductRecord[]
): Promise<void> {
  const db = await openDeviceDb();
  const existing = await getAllDeviceProducts(storeId, true);
  const tx = db.transaction(STORE_PRODUCTS, 'readwrite');
  const os = tx.objectStore(STORE_PRODUCTS);
  for (const oldItem of existing) {
    os.delete(oldItem.id);
  }
  for (const p of serverProducts) {
    os.put({ ...p, storeId });
  }
  await txDone(tx);
}

function assignTierLabels(products: ProductRecord[]): ProductRecord[] {
  const sorted = [...products].sort((a, b) => a.storePrice - b.storePrice || a.id - b.id);
  const count = sorted.length;
  return sorted.map((p, idx) => {
    let fallbackTier: PriceTier = 'PLATINUM';
    if (count === 1) {
      fallbackTier = 'GOLD';
    } else if (count === 2) {
      fallbackTier = idx === 0 ? 'GOLD' : 'PREMIUM';
    } else {
      const ratio = idx / Math.max(1, count - 1);
      if (ratio < 1 / 3) fallbackTier = 'GOLD';
      else if (ratio < 2 / 3) fallbackTier = 'PLATINUM';
      else fallbackTier = 'PREMIUM';
    }
    return {
      ...p,
      priceTier: p.aiPriceTier || fallbackTier,
    };
  });
}

export async function getAllDeviceProducts(
  storeId: number,
  includeInactive = true
): Promise<ProductRecord[]> {
  const db = await openDeviceDb();
  const tx = db.transaction(STORE_PRODUCTS, 'readonly');
  const all = (await reqToPromise(tx.objectStore(STORE_PRODUCTS).getAll())) as ProductRecord[];
  const filtered = all.filter(
    (p) => p.storeId === storeId && (includeInactive || p.isActive !== false)
  );
  return filtered.sort((a, b) => a.storePrice - b.storePrice || a.id - b.id);
}

export async function getDeviceProductsByCategory(
  storeId: number,
  categorySlug: CategorySlug
): Promise<ProductRecord[]> {
  const all = await getAllDeviceProducts(storeId, false);
  const byCategory = all.filter((p) => p.categorySlug === categorySlug);
  return assignTierLabels(byCategory);
}

export async function searchDeviceProducts(
  storeId: number,
  query: string
): Promise<ProductRecord[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const all = await getAllDeviceProducts(storeId, false);
  const matched = all.filter((p) => {
    const catName = (CATEGORY_MAP[p.categorySlug]?.name || '').toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.variant.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.benefits.toLowerCase().includes(q) ||
      p.barcode.toLowerCase().includes(q) ||
      catName.includes(q)
    );
  });
  return assignTierLabels(matched);
}

export interface UpsertDeviceProductInput {
  id?: number;
  storeId: number;
  categorySlug: CategorySlug;
  name: string;
  brand: string;
  variant: string;
  sizeVolume: string;
  barcode: string;
  description: string;
  composition: string;
  specifications: string;
  benefits: string;
  usageInstructions: string;
  ageRecommendation: string;
  verifiedSource: string;
  aiVerified: boolean;
  aiPriceTier: PriceTier | null;
  competitorPriceNote: string;
  primaryPhotoUrl: string;
  frontPackagingUrl: string;
  backPackagingUrl: string;
  originalPrice?: number;
  discountType?: DiscountType;
  discountValue?: number;
  storePrice: number;
  stockQty: number;
}

export function computeClientDiscountedPricing(input: {
  originalPrice?: number;
  discountType?: DiscountType;
  discountValue?: number;
  storePriceFallback?: number;
}): {
  originalPrice: number;
  discountType: DiscountType;
  discountValue: number;
  storePrice: number;
} {
  const baseOriginal = Math.max(
    0,
    Math.round(Number(input.originalPrice ?? input.storePriceFallback ?? 0) || 0)
  );
  const rawType = input.discountType;
  const discountType: DiscountType =
    rawType === 'percent' || rawType === 'nominal' ? rawType : 'none';
  const rawVal = Math.max(0, Math.round(Number(input.discountValue) || 0));

  if (discountType === 'percent') {
    const pct = Math.min(100, rawVal);
    return {
      originalPrice: baseOriginal,
      discountType: pct > 0 ? 'percent' : 'none',
      discountValue: pct,
      storePrice: Math.max(0, Math.round((baseOriginal * (100 - pct)) / 100)),
    };
  }
  if (discountType === 'nominal') {
    const nom = Math.min(baseOriginal, rawVal);
    return {
      originalPrice: baseOriginal,
      discountType: nom > 0 ? 'nominal' : 'none',
      discountValue: nom,
      storePrice: Math.max(0, baseOriginal - nom),
    };
  }
  return {
    originalPrice: baseOriginal,
    discountType: 'none',
    discountValue: 0,
    storePrice: baseOriginal,
  };
}

export async function upsertDeviceProduct(
  input: UpsertDeviceProductInput
): Promise<ProductRecord> {
  const db = await openDeviceDb();
  const now = new Date().toISOString();
  const existingList = await getAllDeviceProducts(input.storeId, true);
  const existing = input.id ? existingList.find((p) => p.id === input.id) : undefined;

  const id =
    existing?.id ??
    input.id ??
    Math.max(1000, Date.now(), ...existingList.map((p) => Number(p.id) || 0)) + 1;

  const pricing = computeClientDiscountedPricing({
    originalPrice: input.originalPrice,
    discountType: input.discountType,
    discountValue: input.discountValue,
    storePriceFallback: input.storePrice,
  });

  const record: ProductRecord = {
    id,
    storeId: input.storeId,
    categorySlug: input.categorySlug,
    name: input.name.trim(),
    brand: input.brand.trim(),
    variant: input.variant.trim(),
    sizeVolume: input.sizeVolume.trim(),
    barcode: input.barcode.trim(),
    isActive: true,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    description: input.description.trim(),
    composition: input.composition.trim(),
    specifications: input.specifications.trim(),
    benefits: input.benefits.trim(),
    usageInstructions: input.usageInstructions.trim(),
    ageRecommendation: input.ageRecommendation.trim(),
    verifiedSource: input.verifiedSource.trim(),
    aiVerified: Boolean(input.aiVerified),
    aiPriceTier: input.aiPriceTier || null,
    competitorPriceNote: input.competitorPriceNote.trim(),
    primaryPhotoUrl: input.primaryPhotoUrl.trim(),
    frontPackagingUrl: input.frontPackagingUrl.trim(),
    backPackagingUrl: input.backPackagingUrl.trim(),
    originalPrice: pricing.originalPrice,
    discountType: pricing.discountType,
    discountValue: pricing.discountValue,
    storePrice: pricing.storePrice,
    stockQty: Math.max(0, Math.round(Number(input.stockQty) || 0)),
  };

  const tx = db.transaction(STORE_PRODUCTS, 'readwrite');
  tx.objectStore(STORE_PRODUCTS).put(record);
  await txDone(tx);
  return record;
}

export async function updateDeviceProductInventory(
  storeId: number,
  productId: number,
  storePrice: number,
  stockQty: number,
  discountInput?: {
    originalPrice?: number;
    discountType?: DiscountType;
    discountValue?: number;
  }
): Promise<ProductRecord | null> {
  const db = await openDeviceDb();
  const txRead = db.transaction(STORE_PRODUCTS, 'readonly');
  const existing = (await reqToPromise(txRead.objectStore(STORE_PRODUCTS).get(productId))) as
    | ProductRecord
    | undefined;
  if (!existing || existing.storeId !== storeId) return null;

  const pricing = computeClientDiscountedPricing({
    originalPrice: discountInput?.originalPrice ?? storePrice,
    discountType: discountInput?.discountType ?? 'none',
    discountValue: discountInput?.discountValue ?? 0,
    storePriceFallback: storePrice,
  });

  const updated: ProductRecord = {
    ...existing,
    originalPrice: pricing.originalPrice,
    discountType: pricing.discountType,
    discountValue: pricing.discountValue,
    storePrice: pricing.storePrice,
    stockQty: Math.max(0, Math.round(Number(stockQty) || 0)),
    updatedAt: new Date().toISOString(),
  };

  const txWrite = db.transaction(STORE_PRODUCTS, 'readwrite');
  txWrite.objectStore(STORE_PRODUCTS).put(updated);
  await txDone(txWrite);
  return updated;
}

export async function deleteDeviceProduct(storeId: number, productId: number): Promise<boolean> {
  const db = await openDeviceDb();
  const txRead = db.transaction(STORE_PRODUCTS, 'readonly');
  const existing = (await reqToPromise(txRead.objectStore(STORE_PRODUCTS).get(productId))) as
    | ProductRecord
    | undefined;
  if (!existing || existing.storeId !== storeId) return false;

  const tx = db.transaction(STORE_PRODUCTS, 'readwrite');
  tx.objectStore(STORE_PRODUCTS).delete(productId);
  await txDone(tx);
  return true;
}

// --- DEVICE VIDEO ADS (UP TO 10 BRANDS x 10 SLOTS IN DEVICE INDEXEDDB) ---

async function assertDeviceBrandCapacity(storeId: number, brandKey: string): Promise<void> {
  const [videos, banners, campaigns] = await Promise.all([
    listDeviceAdVideos(storeId),
    listDeviceAdBanners(storeId),
    listDeviceAdBrandCampaigns(storeId),
  ]);
  const existingKeys = new Set<string>();
  for (const c of campaigns) existingKeys.add(normalizeAdBrandKey(c.brandKey, c.brandName));
  for (const v of videos) existingKeys.add(resolveRecordBrandKey(v));
  for (const b of banners) existingKeys.add(resolveRecordBrandKey(b));

  const targetKey = normalizeAdBrandKey(brandKey);
  if (!existingKeys.has(targetKey) && existingKeys.size >= MAX_AD_BRANDS) {
    throw new Error(`Maksimal ${MAX_AD_BRANDS} brand iklan aktif secara bersamaan.`);
  }
}

export async function listDeviceAdBrandCampaigns(
  storeId: number
): Promise<AdBrandCampaignSummary[]> {
  const meta = await getDeviceMeta();
  const saved = meta.storeAdBrands?.[storeId] || [];
  const active = saved.filter((c) => !isAdExpired(c.expiresAt));
  if (active.length !== saved.length) {
    await saveDeviceMeta({
      ...meta,
      storeAdBrands: {
        ...(meta.storeAdBrands || {}),
        [storeId]: active,
      },
    }).catch(() => {});
  }
  return active;
}

export async function saveDeviceAdBrandCampaign(
  storeId: number,
  input: {
    brandKey?: string;
    brandName: string;
    packageMonths?: number;
    expiresAt?: string | null;
  }
): Promise<{
  campaign: AdBrandCampaignSummary;
  updatedVideos: AdVideoRecord[];
  updatedBanners: AdBannerRecord[];
}> {
  const cleanName = input.brandName.trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Nama brand wajib diisi.');
  }
  const bKey = normalizeAdBrandKey(input.brandKey, cleanName);
  await assertDeviceBrandCapacity(storeId, bKey);

  const packageMonths = normalizeMonths(input.packageMonths);
  const expiresAt = input.expiresAt || computeAdExpiryIsoClient(packageMonths);
  const now = new Date().toISOString();

  const db = await openDeviceDb();
  const tx = db.transaction([STORE_AD_VIDEOS, STORE_AD_BANNERS], 'readwrite');
  const vOs = tx.objectStore(STORE_AD_VIDEOS);
  const bOs = tx.objectStore(STORE_AD_BANNERS);

  const [allV, allB] = await Promise.all([
    reqToPromise(vOs.getAll()) as Promise<DeviceAdVideoRow[]>,
    reqToPromise(bOs.getAll()) as Promise<DeviceAdBannerRow[]>,
  ]);

  let vCount = 0;
  for (const v of allV) {
    if (v.storeId !== storeId) continue;
    const rowBKey = normalizeAdBrandKey(v.brandKey, v.brandName);
    if (rowBKey === bKey && !isAdExpired(v.expiresAt)) {
      vCount += 1;
      vOs.put({
        ...v,
        adKey: makeDeviceAdKey(storeId, bKey, v.slotNumber),
        brandKey: bKey,
        brandName: cleanName,
        packageMonths,
        expiresAt,
        updatedAt: now,
      });
    }
  }

  let bCount = 0;
  for (const b of allB) {
    if (b.storeId !== storeId) continue;
    const rowBKey = normalizeAdBrandKey(b.brandKey, b.brandName);
    if (rowBKey === bKey && !isAdExpired(b.expiresAt)) {
      bCount += 1;
      bOs.put({
        ...b,
        adKey: makeDeviceAdKey(storeId, bKey, b.slotNumber),
        brandKey: bKey,
        brandName: cleanName,
        packageMonths,
        expiresAt,
        updatedAt: now,
      });
    }
  }

  await txDone(tx);

  const meta = await getDeviceMeta();
  const prevList = (meta.storeAdBrands?.[storeId] || []).filter(
    (c) => normalizeAdBrandKey(c.brandKey, c.brandName) !== bKey && !isAdExpired(c.expiresAt)
  );
  const campaign: AdBrandCampaignSummary = {
    brandKey: bKey,
    brandName: cleanName,
    packageMonths,
    expiresAt,
    videoCount: vCount,
    bannerCount: bCount,
    updatedAt: now,
  };
  await saveDeviceMeta({
    ...meta,
    storeAdBrands: {
      ...(meta.storeAdBrands || {}),
      [storeId]: [...prevList, campaign].slice(0, MAX_AD_BRANDS),
    },
  });

  const [updatedVideos, updatedBanners] = await Promise.all([
    listDeviceAdVideos(storeId),
    listDeviceAdBanners(storeId),
  ]);

  return {
    campaign,
    updatedVideos: updatedVideos.filter((v) => resolveRecordBrandKey(v) === bKey),
    updatedBanners: updatedBanners.filter((b) => resolveRecordBrandKey(b) === bKey),
  };
}

export async function deleteDeviceAdBrandCampaign(
  storeId: number,
  brandKey: string
): Promise<{ videoSlots: number[]; bannerSlots: number[] }> {
  const bKey = normalizeAdBrandKey(brandKey);
  const db = await openDeviceDb();
  const tx = db.transaction([STORE_AD_VIDEOS, STORE_AD_BANNERS], 'readwrite');
  const vOs = tx.objectStore(STORE_AD_VIDEOS);
  const bOs = tx.objectStore(STORE_AD_BANNERS);

  const [allV, allB] = await Promise.all([
    reqToPromise(vOs.getAll()) as Promise<DeviceAdVideoRow[]>,
    reqToPromise(bOs.getAll()) as Promise<DeviceAdBannerRow[]>,
  ]);

  const videoSlots: number[] = [];
  for (const v of allV) {
    if (v.storeId === storeId && normalizeAdBrandKey(v.brandKey, v.brandName) === bKey) {
      videoSlots.push(v.slotNumber);
      vOs.delete(v.adKey || makeDeviceAdKey(storeId, bKey, v.slotNumber));
    }
  }

  const bannerSlots: number[] = [];
  for (const b of allB) {
    if (b.storeId === storeId && normalizeAdBrandKey(b.brandKey, b.brandName) === bKey) {
      bannerSlots.push(b.slotNumber);
      bOs.delete(b.adKey || makeDeviceAdKey(storeId, bKey, b.slotNumber));
    }
  }

  await txDone(tx);

  const meta = await getDeviceMeta();
  const remaining = (meta.storeAdBrands?.[storeId] || []).filter(
    (c) => normalizeAdBrandKey(c.brandKey, c.brandName) !== bKey
  );
  await saveDeviceMeta({
    ...meta,
    storeAdBrands: {
      ...(meta.storeAdBrands || {}),
      [storeId]: remaining,
    },
  });

  return { videoSlots, bannerSlots };
}

export async function listDeviceAdVideos(storeId: number): Promise<AdVideoRecord[]> {
  const db = await openDeviceDb();
  const tx = db.transaction(STORE_AD_VIDEOS, 'readonly');
  const rows = (await reqToPromise(tx.objectStore(STORE_AD_VIDEOS).getAll())) as DeviceAdVideoRow[];
  const storeRows = rows.filter((r) => r.storeId === storeId);
  const expiredKeys = storeRows
    .filter((r) => isAdExpired(r.expiresAt))
    .map((r) => r.adKey || makeDeviceAdKey(storeId, normalizeAdBrandKey(r.brandKey, r.brandName), r.slotNumber));

  if (expiredKeys.length > 0) {
    const cleanTx = db.transaction(STORE_AD_VIDEOS, 'readwrite');
    const os = cleanTx.objectStore(STORE_AD_VIDEOS);
    for (const k of expiredKeys) {
      os.delete(k);
    }
    await txDone(cleanTx);
  }

  return storeRows
    .filter((r) => !isAdExpired(r.expiresAt))
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber)
    .map((r) => {
      const bKey = normalizeAdBrandKey(r.brandKey, r.brandName);
      return {
        id: `dev-vid-${r.storeId}-${bKey}-${r.slotNumber}`,
        ownerType: 'store' as const,
        storeId: r.storeId,
        slotNumber: r.slotNumber,
        videoUrl: trackObjectUrl(r.blob, `vid-${r.storeId}-${bKey}-${r.slotNumber}-${r.updatedAt}`),
        mimeType: r.mimeType,
        durationSeconds: r.durationSeconds,
        fileSizeBytes: r.fileSizeBytes,
        brandKey: bKey,
        brandName: r.brandName || '',
        packageMonths: normalizeMonths(r.packageMonths),
        expiresAt: r.expiresAt || null,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      };
    });
}

export async function saveDeviceAdVideo(
  storeId: number,
  slotNumber: number,
  file: Blob,
  mimeType: string,
  durationSeconds: number,
  options?: { brandKey?: string; brandName?: string; packageMonths?: number; expiresAt?: string | null }
): Promise<AdVideoRecord> {
  const brandName = (options?.brandName || '').trim().slice(0, 80);
  const bKey = normalizeAdBrandKey(options?.brandKey, brandName);
  await assertDeviceBrandCapacity(storeId, bKey);

  const adKey = makeDeviceAdKey(storeId, bKey, slotNumber);
  const db = await openDeviceDb();
  const now = new Date().toISOString();
  const txRead = db.transaction(STORE_AD_VIDEOS, 'readonly');
  const existing = (await reqToPromise(txRead.objectStore(STORE_AD_VIDEOS).get(adKey))) as
    | DeviceAdVideoRow
    | undefined;

  const packageMonths = normalizeMonths(options?.packageMonths);
  const expiresAt = options?.expiresAt || computeClientAdExpiryIso(packageMonths);

  const resolvedMime = mimeType || file.type || 'video/mp4';
  const storedBlob = new Blob([await file.arrayBuffer()], { type: resolvedMime });

  const row: DeviceAdVideoRow = {
    adKey,
    brandKey: bKey,
    slotNumber,
    storeId,
    blob: storedBlob,
    mimeType: resolvedMime,
    durationSeconds: Math.round(durationSeconds * 10) / 10,
    fileSizeBytes: storedBlob.size,
    brandName,
    packageMonths,
    expiresAt,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  const txWrite = db.transaction(STORE_AD_VIDEOS, 'readwrite');
  txWrite.objectStore(STORE_AD_VIDEOS).put(row);
  await txDone(txWrite);

  return {
    id: `dev-vid-${storeId}-${bKey}-${slotNumber}`,
    ownerType: 'store',
    storeId,
    slotNumber,
    videoUrl: trackObjectUrl(storedBlob, `vid-${storeId}-${bKey}-${slotNumber}-${row.updatedAt}`),
    mimeType: row.mimeType,
    durationSeconds: row.durationSeconds,
    fileSizeBytes: row.fileSizeBytes,
    brandKey: bKey,
    brandName: row.brandName,
    packageMonths: row.packageMonths,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function deleteDeviceAdVideo(
  storeId: number,
  slotNumber: number,
  brandKey = 'default'
): Promise<void> {
  const bKey = normalizeAdBrandKey(brandKey);
  const adKey = makeDeviceAdKey(storeId, bKey, slotNumber);
  const db = await openDeviceDb();
  const txRead = db.transaction(STORE_AD_VIDEOS, 'readonly');
  const existing = (await reqToPromise(txRead.objectStore(STORE_AD_VIDEOS).get(adKey))) as
    | DeviceAdVideoRow
    | undefined;
  if (!existing || existing.storeId !== storeId) return;

  const tx = db.transaction(STORE_AD_VIDEOS, 'readwrite');
  tx.objectStore(STORE_AD_VIDEOS).delete(adKey);
  await txDone(tx);
}

// --- DEVICE BANNER IMAGE ADS (UP TO 10 BRANDS x 10 SLOTS IN DEVICE INDEXEDDB) ---

export async function listDeviceAdBanners(storeId: number): Promise<AdBannerRecord[]> {
  const db = await openDeviceDb();
  const tx = db.transaction(STORE_AD_BANNERS, 'readonly');
  const rows = (await reqToPromise(
    tx.objectStore(STORE_AD_BANNERS).getAll()
  )) as DeviceAdBannerRow[];
  const storeRows = rows.filter((r) => r.storeId === storeId);
  const expiredKeys = storeRows
    .filter((r) => isAdExpired(r.expiresAt))
    .map((r) => r.adKey || makeDeviceAdKey(storeId, normalizeAdBrandKey(r.brandKey, r.brandName), r.slotNumber));

  if (expiredKeys.length > 0) {
    const cleanTx = db.transaction(STORE_AD_BANNERS, 'readwrite');
    const os = cleanTx.objectStore(STORE_AD_BANNERS);
    for (const k of expiredKeys) {
      os.delete(k);
    }
    await txDone(cleanTx);
  }

  return storeRows
    .filter((r) => !isAdExpired(r.expiresAt))
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber)
    .map((r) => {
      const bKey = normalizeAdBrandKey(r.brandKey, r.brandName);
      return {
        id: `dev-ban-${r.storeId}-${bKey}-${r.slotNumber}`,
        ownerType: 'store' as const,
        storeId: r.storeId,
        slotNumber: r.slotNumber,
        imageUrl: trackObjectUrl(r.blob, `ban-${r.storeId}-${bKey}-${r.slotNumber}-${r.updatedAt}`),
        mimeType: r.mimeType,
        fileSizeBytes: r.fileSizeBytes,
        brandKey: bKey,
        brandName: r.brandName || '',
        packageMonths: normalizeMonths(r.packageMonths),
        expiresAt: r.expiresAt || null,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      };
    });
}

export async function saveDeviceAdBanner(
  storeId: number,
  slotNumber: number,
  file: Blob,
  mimeType: string,
  options?: { brandKey?: string; brandName?: string; packageMonths?: number; expiresAt?: string | null }
): Promise<AdBannerRecord> {
  const brandName = (options?.brandName || '').trim().slice(0, 80);
  const bKey = normalizeAdBrandKey(options?.brandKey, brandName);
  await assertDeviceBrandCapacity(storeId, bKey);

  const adKey = makeDeviceAdKey(storeId, bKey, slotNumber);
  const db = await openDeviceDb();
  const now = new Date().toISOString();
  const txRead = db.transaction(STORE_AD_BANNERS, 'readonly');
  const existing = (await reqToPromise(txRead.objectStore(STORE_AD_BANNERS).get(adKey))) as
    | DeviceAdBannerRow
    | undefined;

  const packageMonths = normalizeMonths(options?.packageMonths);
  const expiresAt = options?.expiresAt || computeClientAdExpiryIso(packageMonths);

  const resolvedMime = mimeType || file.type || 'image/jpeg';
  const storedBlob = new Blob([await file.arrayBuffer()], { type: resolvedMime });

  const row: DeviceAdBannerRow = {
    adKey,
    brandKey: bKey,
    slotNumber,
    storeId,
    blob: storedBlob,
    mimeType: resolvedMime,
    fileSizeBytes: storedBlob.size,
    brandName,
    packageMonths,
    expiresAt,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  const txWrite = db.transaction(STORE_AD_BANNERS, 'readwrite');
  txWrite.objectStore(STORE_AD_BANNERS).put(row);
  await txDone(txWrite);

  return {
    id: `dev-ban-${storeId}-${bKey}-${slotNumber}`,
    ownerType: 'store',
    storeId,
    slotNumber,
    imageUrl: trackObjectUrl(storedBlob, `ban-${storeId}-${bKey}-${slotNumber}-${row.updatedAt}`),
    mimeType: row.mimeType,
    fileSizeBytes: row.fileSizeBytes,
    brandKey: bKey,
    brandName: row.brandName,
    packageMonths: row.packageMonths,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function deleteDeviceAdBanner(
  storeId: number,
  slotNumber: number,
  brandKey = 'default'
): Promise<void> {
  const bKey = normalizeAdBrandKey(brandKey);
  const adKey = makeDeviceAdKey(storeId, bKey, slotNumber);
  const db = await openDeviceDb();
  const txRead = db.transaction(STORE_AD_BANNERS, 'readonly');
  const existing = (await reqToPromise(txRead.objectStore(STORE_AD_BANNERS).get(adKey))) as
    | DeviceAdBannerRow
    | undefined;
  if (!existing || existing.storeId !== storeId) return;

  const tx = db.transaction(STORE_AD_BANNERS, 'readwrite');
  tx.objectStore(STORE_AD_BANNERS).delete(adKey);
  await txDone(tx);
}

export async function listDeviceAdBrandSummaries(
  storeId: number
): Promise<AdBrandCampaignSummary[]> {
  const [videos, banners, campaigns] = await Promise.all([
    listDeviceAdVideos(storeId),
    listDeviceAdBanners(storeId),
    listDeviceAdBrandCampaigns(storeId),
  ]);
  return summarizeAdBrandCampaigns(videos, banners, campaigns);
}

// --- HOME ADS RESOLUTION (DEVICE STORE ADS vs DEVELOPER ADS) ---

function splitVideos(videos: AdVideoRecord[]): {
  topVideos: AdVideoRecord[];
  bottomVideos: AdVideoRecord[];
} {
  return {
    topVideos: videos.filter((v) => v.slotNumber >= 1 && v.slotNumber <= 5),
    bottomVideos: videos.filter((v) => v.slotNumber >= 6 && v.slotNumber <= 10),
  };
}

export async function getHomeAdsForDevice(
  store: StorePublicInfo | null,
  options?: { preferServer?: boolean }
): Promise<HomeAdsPayload> {
  const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
  const isStoreAdOwner = Boolean(
    store && (isTrialStore(store) || (store.adMode === 'store' && store.isAdPackageValid))
  );

  // When store manages its own ads (or Trial Mode), merge local device ads + Firestore + server store ads first
  if (store && isStoreAdOwner) {
    const serverStorePromise =
      options?.preferServer !== false && isOnlineNow && !isTrialStore(store)
        ? fetch(`/api/ads/home?storeId=${store.id}`)
            .then((res) => (res.ok ? safeParseJsonResponse<HomeAdsPayload>(res) : null))
            .then((parsed) =>
              parsed?.isJson && parsed.data?.adSource === 'store' ? parsed.data : null
            )
            .catch(() => null)
        : Promise.resolve(null);

    const [storeVideos, storeBanners, fsStoreAds, serverStoreAds] = await Promise.all([
      listDeviceAdVideos(store.id),
      listDeviceAdBanners(store.id),
      isOnlineNow && isFirebaseConfigured && !isTrialStore(store)
        ? fetchStoreAdsFromFirestore(store.id)
        : Promise.resolve({ videos: [] as AdVideoRecord[], banners: [] as AdBannerRecord[] }),
      serverStorePromise,
    ]);

    const videoMap = new Map<string, AdVideoRecord>();
    for (const v of fsStoreAds.videos) videoMap.set(`${resolveRecordBrandKey(v)}::${v.slotNumber}`, v);
    if (serverStoreAds) {
      for (const v of [...serverStoreAds.topVideos, ...serverStoreAds.bottomVideos]) {
        videoMap.set(`${resolveRecordBrandKey(v)}::${v.slotNumber}`, v);
      }
    }
    for (const v of storeVideos) videoMap.set(`${resolveRecordBrandKey(v)}::${v.slotNumber}`, v);
    const mergedVideos = interleaveAdsFairlyByBrand(Array.from(videoMap.values()));

    const bannerMap = new Map<string, AdBannerRecord>();
    for (const b of fsStoreAds.banners) bannerMap.set(`${resolveRecordBrandKey(b)}::${b.slotNumber}`, b);
    if (serverStoreAds) {
      for (const b of serverStoreAds.banners) {
        bannerMap.set(`${resolveRecordBrandKey(b)}::${b.slotNumber}`, b);
      }
    }
    for (const b of storeBanners) bannerMap.set(`${resolveRecordBrandKey(b)}::${b.slotNumber}`, b);
    const mergedBanners = interleaveAdsFairlyByBrand(Array.from(bannerMap.values()));

    const hasVideoAds = mergedVideos.length > 0;
    const hasBannerAds = mergedBanners.length > 0;
    if (hasVideoAds || hasBannerAds) {
      const { topVideos, bottomVideos } = splitVideos(mergedVideos);
      return {
        hasAds: true,
        hasVideoAds,
        hasBannerAds,
        adSource: 'store',
        topVideos,
        bottomVideos,
        banners: mergedBanners,
      };
    }
  } else if (Boolean(store?.id) && options?.preferServer !== false && isOnlineNow && store?.id) {
    try {
      const res = await fetch(`/api/ads/home?storeId=${store.id}`);
      if (res.ok) {
        const parsed = await safeParseJsonResponse<HomeAdsPayload>(res);
        if (parsed.isJson && parsed.data && parsed.data.hasAds) {
          return {
            ...parsed.data,
            topVideos: interleaveAdsFairlyByBrand(parsed.data.topVideos || []),
            bottomVideos: interleaveAdsFairlyByBrand(parsed.data.bottomVideos || []),
            banners: interleaveAdsFairlyByBrand(parsed.data.banners || []),
          };
        }
      }
    } catch {
      // Fallback to Firestore / local device storage if offline
    }
  }

  // Developer ads mode (or default fallback when adMode === 'developer')
  const shouldShowDeveloperAds = !store || store.adMode === 'developer' || store.adMode === 'none';
  if (shouldShowDeveloperAds) {
    let serverVideos: AdVideoRecord[] = [];
    let serverBanners: AdBannerRecord[] = [];
    let hasServerJson = false;

    try {
      const res = await fetch('/api/ads/developer');
      if (res.ok) {
        const parsed = await safeParseJsonResponse<{
          videos?: AdVideoRecord[];
          banners?: AdBannerRecord[];
        }>(res);
        if (parsed.isJson && parsed.data) {
          hasServerJson = true;
          serverVideos = parsed.data.videos || [];
          serverBanners = parsed.data.banners || [];
        }
      }
    } catch {
      // Fall through to Firestore / offline cache
    }

    const fsDev =
      isOnlineNow && isFirebaseConfigured
        ? await fetchDeveloperAdsFromFirestore().catch(() => ({
            videos: [] as AdVideoRecord[],
            banners: [] as AdBannerRecord[],
          }))
        : { videos: [] as AdVideoRecord[], banners: [] as AdBannerRecord[] };

    if (hasServerJson || fsDev.videos.length > 0 || fsDev.banners.length > 0) {
      const vidMap = new Map<string, AdVideoRecord>();
      for (const v of fsDev.videos) vidMap.set(`${resolveRecordBrandKey(v)}::${v.slotNumber}`, v);
      for (const v of serverVideos) vidMap.set(`${resolveRecordBrandKey(v)}::${v.slotNumber}`, v);
      const videos = interleaveAdsFairlyByBrand(Array.from(vidMap.values()));

      const banMap = new Map<string, AdBannerRecord>();
      for (const b of fsDev.banners) banMap.set(`${resolveRecordBrandKey(b)}::${b.slotNumber}`, b);
      for (const b of serverBanners) banMap.set(`${resolveRecordBrandKey(b)}::${b.slotNumber}`, b);
      const banners = interleaveAdsFairlyByBrand(Array.from(banMap.values()));

      // Cache developer ads metadata for offline fallback
      const meta = await getDeviceMeta();
      await saveDeviceMeta({
        ...meta,
        cachedDevAds: { videos, banners },
      }).catch(() => {});

      const hasVideoAds = videos.length > 0;
      const hasBannerAds = banners.length > 0;
      const { topVideos, bottomVideos } = splitVideos(videos);
      return {
        hasAds: hasVideoAds || hasBannerAds,
        hasVideoAds,
        hasBannerAds,
        adSource: hasVideoAds || hasBannerAds ? 'developer' : 'none',
        topVideos,
        bottomVideos,
        banners,
      };
    }

    if (isOnlineNow && isFirebaseConfigured) {
      const fsDev = await fetchDeveloperAdsFromFirestore();
      if (fsDev.videos.length > 0 || fsDev.banners.length > 0) {
        const meta = await getDeviceMeta();
        await saveDeviceMeta({
          ...meta,
          cachedDevAds: { videos: fsDev.videos, banners: fsDev.banners },
        }).catch(() => {});
        const hasVideoAds = fsDev.videos.length > 0;
        const hasBannerAds = fsDev.banners.length > 0;
        const { topVideos, bottomVideos } = splitVideos(fsDev.videos);
        return {
          hasAds: hasVideoAds || hasBannerAds,
          hasVideoAds,
          hasBannerAds,
          adSource: 'developer',
          topVideos,
          bottomVideos,
          banners: fsDev.banners,
        };
      }
    }

    // Offline fallback from cached developer ads (auto-purging expired ads)
    const meta = await getDeviceMeta();
    if (meta.cachedDevAds) {
      const activeVideos = (meta.cachedDevAds.videos || []).filter((v) => !isAdExpired(v.expiresAt));
      const activeBanners = (meta.cachedDevAds.banners || []).filter((b) => !isAdExpired(b.expiresAt));
      if (
        activeVideos.length !== (meta.cachedDevAds.videos || []).length ||
        activeBanners.length !== (meta.cachedDevAds.banners || []).length
      ) {
        await saveDeviceMeta({
          ...meta,
          cachedDevAds: { videos: activeVideos, banners: activeBanners },
        }).catch(() => {});
      }
      const hasVideoAds = activeVideos.length > 0;
      const hasBannerAds = activeBanners.length > 0;
      const { topVideos, bottomVideos } = splitVideos(activeVideos);
      return {
        hasAds: hasVideoAds || hasBannerAds,
        hasVideoAds,
        hasBannerAds,
        adSource: hasVideoAds || hasBannerAds ? 'developer' : 'none',
        topVideos,
        bottomVideos,
        banners: activeBanners,
      };
    }
  }

  return {
    hasAds: false,
    hasVideoAds: false,
    hasBannerAds: false,
    adSource: 'none',
    topVideos: [],
    bottomVideos: [],
    banners: [],
  };
}

// --- DEVICE ACTIVITY, SEARCHES, RATINGS & REPORTS ---

export async function logDeviceActivity(
  storeId: number,
  sessionId: string,
  eventType: DeviceActivityRow['eventType'],
  productId: number | null,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  if (!sessionId) return;
  const db = await openDeviceDb();

  if (eventType === 'app_session_start') {
    const txRead = db.transaction(STORE_ACTIVITY, 'readonly');
    const all = (await reqToPromise(txRead.objectStore(STORE_ACTIVITY).getAll())) as DeviceActivityRow[];
    const exists = all.some(
      (r) => r.storeId === storeId && r.sessionId === sessionId && r.eventType === 'app_session_start'
    );
    if (exists) return;
  }

  const tx = db.transaction(STORE_ACTIVITY, 'readwrite');
  tx.objectStore(STORE_ACTIVITY).add({
    storeId,
    sessionId,
    eventType,
    productId,
    metadataJson: JSON.stringify(metadata),
    createdAt: new Date().toISOString(),
  } satisfies DeviceActivityRow);
  await txDone(tx);
}

export async function logDeviceSearch(
  storeId: number,
  sessionId: string,
  queryText: string,
  categorySlug: string,
  resultCount: number
): Promise<void> {
  if (!sessionId || !queryText.trim()) return;
  const db = await openDeviceDb();
  const tx = db.transaction(STORE_SEARCHES, 'readwrite');
  tx.objectStore(STORE_SEARCHES).add({
    storeId,
    sessionId,
    queryText: queryText.trim(),
    categorySlug,
    resultCount,
    createdAt: new Date().toISOString(),
  } satisfies DeviceSearchRow);
  await txDone(tx);
}

export async function hasDeviceSessionRated(storeId: number, sessionId: string): Promise<boolean> {
  if (!sessionId) return false;
  const db = await openDeviceDb();
  const tx = db.transaction(STORE_RATINGS, 'readonly');
  const idx = tx.objectStore(STORE_RATINGS).index('bySession');
  const row = await reqToPromise(idx.get([storeId, sessionId]));
  return Boolean(row);
}

export async function saveDeviceRating(
  storeId: number,
  sessionId: string,
  rating: 1 | 2 | 3
): Promise<{ duplicate: boolean }> {
  const already = await hasDeviceSessionRated(storeId, sessionId);
  if (already) return { duplicate: true };

  const db = await openDeviceDb();
  const tx = db.transaction(STORE_RATINGS, 'readwrite');
  tx.objectStore(STORE_RATINGS).add({
    storeId,
    sessionId,
    rating,
    createdAt: new Date().toISOString(),
  } satisfies DeviceRatingRow);
  await txDone(tx);
  return { duplicate: false };
}

function getDateRange(filter: ReportDateFilter, customDate: string): { startIso: string; endIso: string } {
  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);

  if (filter === 'today') {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (filter === 'week') {
    const day = now.getDay();
    const diffToMonday = day === 0 ? 6 : day - 1;
    start.setDate(now.getDate() - diffToMonday);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (filter === 'month') {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else {
    const parsed = customDate ? new Date(`${customDate}T00:00:00`) : new Date();
    const safe = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    start.setTime(safe.getTime());
    start.setHours(0, 0, 0, 0);
    end.setTime(safe.getTime());
    end.setHours(23, 59, 59, 999);
  }

  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

function normalizeDeviceSaleOrder(order: SalesOrderRecord): SalesOrderRecord {
  const status = order.status === 'printed' ? 'printed' : 'incoming';
  const paymentMethod =
    order.paymentMethod === 'bank_transfer' || order.paymentMethod === 'ewallet_qris'
      ? order.paymentMethod
      : 'cash';
  const paymentStatus =
    order.paymentStatus === 'waiting_cash' ||
    order.paymentStatus === 'pending_online' ||
    order.paymentStatus === 'paid' ||
    order.paymentStatus === 'failed' ||
    order.paymentStatus === 'expired'
      ? order.paymentStatus
      : paymentMethod === 'cash'
        ? 'waiting_cash'
        : 'pending_online';
  return {
    ...order,
    store_id: order.storeId,
    receiptNumber: order.receiptNumber.trim(),
    note: (order.note || '').trim(),
    status,
    printedAt: status === 'printed' ? order.printedAt || new Date().toISOString() : null,
    printerName: status === 'printed' ? (order.printerName || '').trim() : '',
    paymentMethod,
    paymentStatus,
    paymentChannel: order.paymentChannel || (paymentMethod === 'cash' ? 'Tunai Kasir' : ''),
    paymentReference: order.paymentReference || '',
    paymentTargetSummary: order.paymentTargetSummary || '',
    qrisPayload: order.qrisPayload || '',
    paymentVerifiedSource: order.paymentVerifiedSource || '',
    paymentCommitHash: order.paymentCommitHash || '',
    paidAt: order.paidAt || null,
    paymentUpdatedAt: order.paymentUpdatedAt || null,
    paymentExpiresAt: order.paymentExpiresAt || null,
    createdAt: order.createdAt || new Date().toISOString(),
  };
}

export async function saveDeviceSaleOrder(
  order: Omit<SalesOrderRecord, 'id'>
): Promise<{ duplicate: boolean; order: SalesOrderRecord | null }> {
  const receiptNumber = order.receiptNumber.trim();
  if (!receiptNumber || !order.items.length) return { duplicate: false, order: null };

  const db = await openDeviceDb();
  const txRead = db.transaction(STORE_SALES, 'readonly');
  const idx = txRead.objectStore(STORE_SALES).index('byStoreReceipt');
  const existing = (await reqToPromise(idx.get([order.storeId, receiptNumber]))) as
    | SalesOrderRecord
    | undefined;
  if (existing) {
    return { duplicate: true, order: normalizeDeviceSaleOrder(existing) };
  }

  const record = normalizeDeviceSaleOrder(order);
  const tx = db.transaction(STORE_SALES, 'readwrite');
  const insertedKey = await reqToPromise(tx.objectStore(STORE_SALES).add(record));
  await txDone(tx);
  return {
    duplicate: false,
    order: { ...record, id: typeof insertedKey === 'number' ? insertedKey : record.id },
  };
}

export async function getDeviceSaleOrdersByStore(storeId: number): Promise<SalesOrderRecord[]> {
  const db = await openDeviceDb();
  const tx = db.transaction(STORE_SALES, 'readonly');
  const all = (await reqToPromise(tx.objectStore(STORE_SALES).getAll())) as SalesOrderRecord[];
  return all
    .filter((o) => Number(o.storeId) === storeId)
    .map((o) => normalizeDeviceSaleOrder(o))
    .sort((a, b) =>
      String(b.printedAt || b.createdAt).localeCompare(String(a.printedAt || a.createdAt))
    );
}

export async function upsertDeviceSaleOrder(order: SalesOrderRecord): Promise<SalesOrderRecord> {
  const receiptNumber = order.receiptNumber.trim();
  const normalized = normalizeDeviceSaleOrder(order);
  if (!receiptNumber) return normalized;

  const db = await openDeviceDb();
  const txRead = db.transaction(STORE_SALES, 'readonly');
  const idx = txRead.objectStore(STORE_SALES).index('byStoreReceipt');
  const existing = (await reqToPromise(idx.get([order.storeId, receiptNumber]))) as
    | SalesOrderRecord
    | undefined;

  const tx = db.transaction(STORE_SALES, 'readwrite');
  const store = tx.objectStore(STORE_SALES);
  if (existing && typeof existing.id === 'number') {
    const prevNorm = normalizeDeviceSaleOrder(existing);
    const isPaid =
      prevNorm.paymentStatus === 'paid' || normalized.paymentStatus === 'paid';
    const merged: SalesOrderRecord = {
      ...prevNorm,
      ...normalized,
      id: existing.id,
      // Never revert a printed or paid order during sync merge
      status:
        prevNorm.status === 'printed' || normalized.status === 'printed' ? 'printed' : 'incoming',
      printedAt: prevNorm.printedAt || normalized.printedAt || null,
      printerName: prevNorm.printerName || normalized.printerName || '',
      paymentStatus: isPaid ? 'paid' : normalized.paymentStatus,
      paidAt: normalized.paidAt || prevNorm.paidAt || null,
      paymentVerifiedSource:
        normalized.paymentVerifiedSource || prevNorm.paymentVerifiedSource || '',
    };
    store.put(merged);
    await txDone(tx);
    return merged;
  }

  const insertedKey = await reqToPromise(store.add(normalized));
  await txDone(tx);
  return {
    ...normalized,
    id: typeof insertedKey === 'number' ? insertedKey : normalized.id,
  };
}

export async function markDeviceOrderPrinted(
  storeId: number,
  receiptNumber: string,
  printerName: string,
  printedAt?: string
): Promise<SalesOrderRecord | null> {
  const cleanReceipt = receiptNumber.trim();
  if (!cleanReceipt) return null;

  const db = await openDeviceDb();
  const txRead = db.transaction(STORE_SALES, 'readonly');
  const idx = txRead.objectStore(STORE_SALES).index('byStoreReceipt');
  const existing = (await reqToPromise(idx.get([storeId, cleanReceipt]))) as
    | SalesOrderRecord
    | undefined;

  if (!existing || typeof existing.id !== 'number') {
    return null;
  }

  const prevNorm = normalizeDeviceSaleOrder(existing);
  if (prevNorm.paymentMethod !== 'cash' && prevNorm.paymentStatus !== 'paid') {
    throw new Error('Pembayaran online untuk order ini belum terverifikasi LUNAS.');
  }

  const cleanPrinter = printerName.trim() || 'Struk Digital / Browser Print';
  const resolvedPrintedAt =
    existing.status === 'printed' && existing.printedAt
      ? existing.printedAt
      : printedAt && !Number.isNaN(Date.parse(printedAt))
        ? new Date(printedAt).toISOString()
        : new Date().toISOString();

  const updated: SalesOrderRecord = {
    ...prevNorm,
    id: existing.id,
    status: 'printed',
    printedAt: resolvedPrintedAt,
    printerName: cleanPrinter,
    paymentStatus: prevNorm.paymentMethod === 'cash' ? 'paid' : prevNorm.paymentStatus,
    paidAt:
      prevNorm.paymentMethod === 'cash'
        ? prevNorm.paidAt || resolvedPrintedAt
        : prevNorm.paidAt || null,
    paymentVerifiedSource:
      prevNorm.paymentMethod === 'cash'
        ? prevNorm.paymentVerifiedSource || 'cashier_cash'
        : prevNorm.paymentVerifiedSource || '',
    paymentUpdatedAt:
      prevNorm.paymentMethod === 'cash' ? new Date().toISOString() : prevNorm.paymentUpdatedAt,
  };

  const tx = db.transaction(STORE_SALES, 'readwrite');
  tx.objectStore(STORE_SALES).put(updated);
  await txDone(tx);
  return updated;
}

export async function syncDeviceOrdersSnapshot(
  storeId: number,
  remoteOrders: SalesOrderRecord[]
): Promise<void> {
  const db = await openDeviceDb();
  const txRead = db.transaction(STORE_SALES, 'readonly');
  const existingAll = (await reqToPromise(txRead.objectStore(STORE_SALES).getAll())) as SalesOrderRecord[];
  const existingByReceipt = new Map<string, SalesOrderRecord>();
  const remoteReceipts = new Set(remoteOrders.map((o) => o.receiptNumber.trim()).filter(Boolean));

  for (const row of existingAll) {
    if (Number(row.storeId) === storeId && row.receiptNumber) {
      existingByReceipt.set(row.receiptNumber.trim(), row);
    }
  }

  const tx = db.transaction(STORE_SALES, 'readwrite');
  const store = tx.objectStore(STORE_SALES);

  for (const existing of existingByReceipt.values()) {
    if (!remoteReceipts.has(existing.receiptNumber.trim()) && typeof existing.id === 'number') {
      store.delete(existing.id);
    }
  }

  for (const remote of remoteOrders) {
    const normalized = normalizeDeviceSaleOrder({ ...remote, storeId, store_id: storeId });
    const prev = existingByReceipt.get(normalized.receiptNumber);
    if (prev && typeof prev.id === 'number') {
      const prevNorm = normalizeDeviceSaleOrder(prev);
      const isPrinted = prevNorm.status === 'printed' || normalized.status === 'printed';
      const isPaid = prevNorm.paymentStatus === 'paid' || normalized.paymentStatus === 'paid';
      store.put({
        ...prevNorm,
        ...normalized,
        id: prev.id,
        status: isPrinted ? 'printed' : 'incoming',
        printedAt: normalized.printedAt || prevNorm.printedAt || null,
        printerName: normalized.printerName || prevNorm.printerName || '',
        paymentStatus: isPaid ? 'paid' : normalized.paymentStatus,
        paidAt: normalized.paidAt || prevNorm.paidAt || null,
        paymentVerifiedSource:
          normalized.paymentVerifiedSource || prevNorm.paymentVerifiedSource || '',
      });
    } else {
      store.add(normalized);
    }
  }

  await txDone(tx);
}

function aggregateBrandSalesClient(orders: SalesOrderRecord[]): {
  brandSalesSummary: BrandSalesSummary;
  brandSalesReport: BrandSalesRow[];
} {
  let totalUnitsSold = 0;
  let totalRevenue = 0;
  let totalPriorityOrders = 0;

  const brandMap = new Map<
    string,
    {
      brand: string;
      unitsSold: number;
      totalRevenue: number;
      receipts: Set<string>;
      products: Map<
        string,
        {
          productId: number;
          productName: string;
          categorySlug: string;
          unitsSold: number;
          totalRevenue: number;
        }
      >;
    }
  >();

  for (const order of orders) {
    if (order.isPriorityOrder) {
      totalPriorityOrders += 1;
    }
    for (const item of order.items || []) {
      const brandLabel = (item.brand || '').trim() || 'Tanpa Merek';
      const brandKey = brandLabel.toLowerCase();
      const qty = Math.max(0, Number(item.quantity) || 0);
      const lineRev = Math.max(0, Number(item.lineTotal) || qty * (Number(item.unitPrice) || 0));

      totalUnitsSold += qty;
      totalRevenue += lineRev;

      let bEntry = brandMap.get(brandKey);
      if (!bEntry) {
        bEntry = {
          brand: brandLabel,
          unitsSold: 0,
          totalRevenue: 0,
          receipts: new Set<string>(),
          products: new Map(),
        };
        brandMap.set(brandKey, bEntry);
      }

      bEntry.unitsSold += qty;
      bEntry.totalRevenue += lineRev;
      bEntry.receipts.add(order.receiptNumber);

      const pKey = `${item.productId || 0}:${(item.productName || '').trim().toLowerCase()}`;
      let pEntry = bEntry.products.get(pKey);
      if (!pEntry) {
        pEntry = {
          productId: Number(item.productId) || 0,
          productName: item.productName || 'Produk',
          categorySlug: String(item.categorySlug || ''),
          unitsSold: 0,
          totalRevenue: 0,
        };
        bEntry.products.set(pKey, pEntry);
      }
      pEntry.unitsSold += qty;
      pEntry.totalRevenue += lineRev;
    }
  }

  const brandSalesReport: BrandSalesRow[] = Array.from(brandMap.values())
    .map((entry) => ({
      brand: entry.brand,
      unitsSold: entry.unitsSold,
      transactionCount: entry.receipts.size,
      totalRevenue: entry.totalRevenue,
      sharePct: totalUnitsSold > 0 ? Math.round((entry.unitsSold / totalUnitsSold) * 1000) / 10 : 0,
      products: Array.from(entry.products.values()).sort(
        (a, b) => b.unitsSold - a.unitsSold || b.totalRevenue - a.totalRevenue
      ),
    }))
    .sort((a, b) => b.unitsSold - a.unitsSold || b.totalRevenue - a.totalRevenue);

  const topBrand = brandSalesReport[0];
  return {
    brandSalesSummary: {
      totalTransactions: orders.length,
      totalUnitsSold,
      totalRevenue,
      totalPriorityOrders,
      topBrandName: topBrand ? topBrand.brand : '-',
      topBrandUnits: topBrand ? topBrand.unitsSold : 0,
    },
    brandSalesReport,
  };
}

export async function getDeviceDashboardReport(
  storeId: number,
  filter: ReportDateFilter,
  customDate: string,
  staffToken?: string
): Promise<DashboardReport> {
  const db = await openDeviceDb();
  const { startIso, endIso } = getDateRange(filter, customDate);
  const inRange = (iso: string) => iso >= startIso && iso <= endIso;

  const tx = db.transaction(
    [STORE_PRODUCTS, STORE_ACTIVITY, STORE_SEARCHES, STORE_RATINGS, STORE_SALES],
    'readonly'
  );
  const [products, activities, searches, ratings, localSales] = await Promise.all([
    reqToPromise(tx.objectStore(STORE_PRODUCTS).getAll()) as Promise<ProductRecord[]>,
    reqToPromise(tx.objectStore(STORE_ACTIVITY).getAll()) as Promise<DeviceActivityRow[]>,
    reqToPromise(tx.objectStore(STORE_SEARCHES).getAll()) as Promise<DeviceSearchRow[]>,
    reqToPromise(tx.objectStore(STORE_RATINGS).getAll()) as Promise<DeviceRatingRow[]>,
    reqToPromise(tx.objectStore(STORE_SALES).getAll()) as Promise<SalesOrderRecord[]>,
  ]);

  const storeProducts = products.filter((p) => p.storeId === storeId && p.isActive !== false);
  const productMap = new Map(storeProducts.map((p) => [p.id, p]));

  const rangedActivities = activities.filter((a) => a.storeId === storeId && inRange(a.createdAt));
  const rangedSearches = searches.filter((s) => s.storeId === storeId && inRange(s.createdAt));
  const rangedRatings = ratings.filter((r) => r.storeId === storeId && inRange(r.createdAt));
  const rangedLocalSales = localSales.filter((s) => s.storeId === storeId && inRange(s.createdAt));

  // Merge remote QR / mobile consumer orders & ratings (deduplicated by receiptNumber / sessionId)
  const mergedOrdersMap = new Map<string, SalesOrderRecord>();
  for (const s of rangedLocalSales) {
    mergedOrdersMap.set(s.receiptNumber, s);
  }

  const mergedRatingsBySession = new Map<string, { rating: 1 | 2 | 3 }>();
  for (const r of rangedRatings) {
    mergedRatingsBySession.set(`${storeId}:${r.sessionId}`, { rating: r.rating });
  }

  const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
  let remoteActivitiesCounted: Array<{
    sessionId: string;
    eventType: DeviceActivityRow['eventType'];
    productId: number | null;
    productIds?: number[];
    queryText?: string;
    resultCount?: number;
    createdAt: string;
  }> = [];

  if (isOnlineNow && isFirebaseConfigured && storeId !== 999901) {
    const [fsOrders, fsReviews, fsActivities] = await Promise.all([
      fetchStoreOrdersFromFirestore(storeId),
      fetchStoreReviewsFromFirestore(storeId),
      fetchStoreActivityFromFirestore(storeId).catch(() => []),
    ]);
    for (const remoteOrder of fsOrders) {
      if (remoteOrder.receiptNumber && inRange(remoteOrder.createdAt)) {
        if (!mergedOrdersMap.has(remoteOrder.receiptNumber)) {
          mergedOrdersMap.set(remoteOrder.receiptNumber, remoteOrder);
        }
      }
    }
    for (const remoteRating of fsReviews.appRatings) {
      if (remoteRating.session_id && inRange(remoteRating.created_at)) {
        const k = `${storeId}:${remoteRating.session_id}`;
        if (!mergedRatingsBySession.has(k)) {
          mergedRatingsBySession.set(k, { rating: remoteRating.rating });
        }
      }
    }
    remoteActivitiesCounted = fsActivities
      .filter((a) => inRange(a.created_at))
      .map((a) => ({
        sessionId: a.session_id,
        eventType: a.event_type,
        productId: a.product_id ?? null,
        productIds: a.product_ids,
        queryText: a.query_text,
        resultCount: a.result_count,
        createdAt: a.created_at,
      }));
  }

  if (
    staffToken &&
    staffToken !== 'offline-staff' &&
    staffToken !== 'offline-owner' &&
    isOnlineNow
  ) {
    try {
      const qs = new URLSearchParams({ filter, date: customDate || '' });
      const res = await fetch(`/api/staff/sales-orders?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${staffToken}` },
      });
      if (res.ok) {
        const parsed = await safeParseJsonResponse<{ orders?: SalesOrderRecord[] }>(res);
        if (parsed.isJson && parsed.data) {
          for (const remoteOrder of parsed.data.orders || []) {
            if (remoteOrder.receiptNumber && !mergedOrdersMap.has(remoteOrder.receiptNumber)) {
              mergedOrdersMap.set(remoteOrder.receiptNumber, remoteOrder);
            }
          }
        }
      }
    } catch {
      // Offline fallback: local IndexedDB sales still remain intact
    }
  }
  const { brandSalesSummary, brandSalesReport } = aggregateBrandSalesClient(
    Array.from(mergedOrdersMap.values())
  );

  const sessionSet = new Set<string>();
  let totalProductViews = 0;
  let totalComparisons = 0;
  const viewCountMap = new Map<number, number>();
  const compareCountMap = new Map<number, number>();

  const remoteEventFingerprints = new Set(
    remoteActivitiesCounted.map(
      (a) => `${a.sessionId}:${a.eventType}:${a.productId || 0}:${a.createdAt.slice(0, 16)}`
    )
  );

  const applyActivityEvent = (
    sessionId: string,
    eventType: DeviceActivityRow['eventType'],
    productId: number | null,
    productIds: number[]
  ) => {
    if (eventType === 'app_session_start') {
      sessionSet.add(sessionId);
    } else if (eventType === 'product_view' && productId) {
      totalProductViews += 1;
      viewCountMap.set(productId, (viewCountMap.get(productId) || 0) + 1);
    } else if (eventType === 'compare_ai') {
      totalComparisons += 1;
      for (const pid of productIds) {
        compareCountMap.set(pid, (compareCountMap.get(pid) || 0) + 1);
      }
    }
  };

  for (const act of remoteActivitiesCounted) {
    applyActivityEvent(act.sessionId, act.eventType, act.productId, act.productIds || []);
  }

  for (const act of rangedActivities) {
    const fp = `${act.sessionId}:${act.eventType}:${act.productId || 0}:${act.createdAt.slice(0, 16)}`;
    if (remoteEventFingerprints.has(fp)) continue;
    let parsedPids: number[] = [];
    if (act.eventType === 'compare_ai') {
      try {
        const meta = JSON.parse(act.metadataJson || '{}') as { productIds?: number[] };
        parsedPids = meta.productIds || [];
      } catch {
        parsedPids = [];
      }
    }
    applyActivityEvent(act.sessionId, act.eventType, act.productId, parsedPids);
  }

  const zeroMap = new Map<string, { queryText: string; searchCount: number; lastSearchedAt: string }>();
  const remoteSearchFingerprints = new Set<string>();
  let remoteSearchesCount = 0;

  for (const act of remoteActivitiesCounted) {
    if (act.eventType !== 'search_product' || !act.queryText) continue;
    remoteSearchesCount += 1;
    const fp = `${act.sessionId}:${act.queryText.trim().toLowerCase()}:${act.createdAt.slice(0, 16)}`;
    remoteSearchFingerprints.add(fp);
    if ((act.resultCount ?? 0) === 0) {
      const key = act.queryText.trim().toLowerCase();
      const prev = zeroMap.get(key);
      if (!prev) {
        zeroMap.set(key, {
          queryText: act.queryText,
          searchCount: 1,
          lastSearchedAt: act.createdAt,
        });
      } else {
        prev.searchCount += 1;
        if (act.createdAt > prev.lastSearchedAt) prev.lastSearchedAt = act.createdAt;
      }
    }
  }

  let extraLocalSearchesCount = 0;
  for (const s of rangedSearches) {
    const fp = `${s.sessionId}:${s.queryText.trim().toLowerCase()}:${s.createdAt.slice(0, 16)}`;
    if (remoteSearchFingerprints.has(fp)) continue;
    extraLocalSearchesCount += 1;
    if (s.resultCount === 0) {
      const key = s.queryText.trim().toLowerCase();
      const prev = zeroMap.get(key);
      if (!prev) {
        zeroMap.set(key, {
          queryText: s.queryText,
          searchCount: 1,
          lastSearchedAt: s.createdAt,
        });
      } else {
        prev.searchCount += 1;
        if (s.createdAt > prev.lastSearchedAt) prev.lastSearchedAt = s.createdAt;
      }
    }
  }
  const totalMergedSearches = remoteSearchesCount + extraLocalSearchesCount;

  const mostComparedProducts = Array.from(compareCountMap.entries())
    .map(([productId, compareCount]) => {
      const p = productMap.get(productId);
      return {
        productId,
        name: p?.name || `Produk #${productId}`,
        brand: p?.brand || '-',
        compareCount,
      };
    })
    .sort((a, b) => b.compareCount - a.compareCount)
    .slice(0, 8);

  const mergedRatings = Array.from(mergedRatingsBySession.values());
  const star1Count = mergedRatings.filter((r) => r.rating === 1).length;
  const star2Count = mergedRatings.filter((r) => r.rating === 2).length;
  const star3Count = mergedRatings.filter((r) => r.rating === 3).length;
  const totalRatings = mergedRatings.length;
  const sumStars = star1Count * 1 + star2Count * 2 + star3Count * 3;
  const pct = (n: number) => (totalRatings > 0 ? Math.round((n / totalRatings) * 100) : 0);

  const productReport = storeProducts
    .map((p) => ({
      productId: p.id,
      name: p.name,
      brand: p.brand,
      categorySlug: p.categorySlug,
      storePrice: p.storePrice,
      stockQty: p.stockQty,
      viewCount: viewCountMap.get(p.id) || 0,
      compareCount: compareCountMap.get(p.id) || 0,
    }))
    .sort((a, b) => b.viewCount + b.compareCount - (a.viewCount + a.compareCount));

  return {
    filter,
    customDate,
    consumerActivity: {
      totalAppSessions: sessionSet.size,
      totalSearches: totalMergedSearches,
      totalProductViews,
      totalComparisons,
      mostComparedProducts,
      zeroResultSearches: Array.from(zeroMap.values())
        .sort((a, b) => b.searchCount - a.searchCount)
        .slice(0, 10),
    },
    satisfaction: {
      totalRatings,
      star1Count,
      star2Count,
      star3Count,
      star1Pct: pct(star1Count),
      star2Pct: pct(star2Count),
      star3Pct: pct(star3Count),
      averageRating: totalRatings > 0 ? Math.round((sumStars / totalRatings) * 100) / 100 : 0,
    },
    productReport,
    brandSalesSummary,
    brandSalesReport,
  };
}

export async function getDeviceStorageSummary(storeId: number): Promise<{
  productCount: number;
  videoCount: number;
  bannerCount: number;
  usedMB: number;
  quotaMB: number;
}> {
  const db = await openDeviceDb();
  const tx = db.transaction([STORE_PRODUCTS, STORE_AD_VIDEOS, STORE_AD_BANNERS], 'readonly');
  const [products, videos, banners] = await Promise.all([
    reqToPromise(tx.objectStore(STORE_PRODUCTS).getAll()) as Promise<ProductRecord[]>,
    reqToPromise(tx.objectStore(STORE_AD_VIDEOS).getAll()) as Promise<DeviceAdVideoRow[]>,
    reqToPromise(tx.objectStore(STORE_AD_BANNERS).getAll()) as Promise<DeviceAdBannerRow[]>,
  ]);

  let usedMB = 0;
  let quotaMB = 0;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      usedMB = Math.round(((est.usage || 0) / (1024 * 1024)) * 10) / 10;
      quotaMB = Math.round((est.quota || 0) / (1024 * 1024));
    } catch {
      // ignore storage estimate error
    }
  }

  return {
    productCount: products.filter((p) => p.storeId === storeId && p.isActive !== false).length,
    videoCount: videos.filter((v) => v.storeId === storeId).length,
    bannerCount: banners.filter((b) => b.storeId === storeId).length,
    usedMB,
    quotaMB,
  };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file media perangkat.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string, fallbackMime: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return blob.type ? blob : new Blob([blob], { type: fallbackMime });
}

export async function exportStoreBackupJson(store: StorePublicInfo): Promise<string> {
  const db = await openDeviceDb();
  const tx = db.transaction(
    [STORE_PRODUCTS, STORE_AD_VIDEOS, STORE_AD_BANNERS, STORE_ACTIVITY, STORE_SEARCHES, STORE_RATINGS, STORE_SALES],
    'readonly'
  );
  const [products, videos, banners, activities, searches, ratings, sales] = await Promise.all([
    reqToPromise(tx.objectStore(STORE_PRODUCTS).getAll()) as Promise<ProductRecord[]>,
    reqToPromise(tx.objectStore(STORE_AD_VIDEOS).getAll()) as Promise<DeviceAdVideoRow[]>,
    reqToPromise(tx.objectStore(STORE_AD_BANNERS).getAll()) as Promise<DeviceAdBannerRow[]>,
    reqToPromise(tx.objectStore(STORE_ACTIVITY).getAll()) as Promise<DeviceActivityRow[]>,
    reqToPromise(tx.objectStore(STORE_SEARCHES).getAll()) as Promise<DeviceSearchRow[]>,
    reqToPromise(tx.objectStore(STORE_RATINGS).getAll()) as Promise<DeviceRatingRow[]>,
    reqToPromise(tx.objectStore(STORE_SALES).getAll()) as Promise<SalesOrderRecord[]>,
  ]);

  const serializedVideos = await Promise.all(
    videos
      .filter((v) => v.storeId === store.id && !isAdExpired(v.expiresAt))
      .map(async (v) => ({
        brandKey: normalizeAdBrandKey(v.brandKey, v.brandName),
        slotNumber: v.slotNumber,
        mimeType: v.mimeType,
        durationSeconds: v.durationSeconds,
        fileSizeBytes: v.fileSizeBytes,
        brandName: v.brandName || '',
        packageMonths: normalizeMonths(v.packageMonths),
        expiresAt: v.expiresAt || null,
        dataUrl: await blobToDataUrl(v.blob),
        createdAt: v.createdAt,
        updatedAt: v.updatedAt,
      }))
  );

  const serializedBanners = await Promise.all(
    banners
      .filter((b) => b.storeId === store.id && !isAdExpired(b.expiresAt))
      .map(async (b) => ({
        brandKey: normalizeAdBrandKey(b.brandKey, b.brandName),
        slotNumber: b.slotNumber,
        mimeType: b.mimeType,
        fileSizeBytes: b.fileSizeBytes,
        brandName: b.brandName || '',
        packageMonths: normalizeMonths(b.packageMonths),
        expiresAt: b.expiresAt || null,
        dataUrl: await blobToDataUrl(b.blob),
        createdAt: b.createdAt,
        updatedAt: b.updatedAt,
      }))
  );

  const customBg = await getDeviceCustomBackground(store.id);
  const meta = await getDeviceMeta();
  const adBrands = (meta.storeAdBrands?.[store.id] || []).filter((c) => !isAdExpired(c.expiresAt));

  return JSON.stringify(
    {
      format: 'smart-baby-assistant-device-backup-v1',
      exportedAt: new Date().toISOString(),
      storeId: store.id,
      storeName: store.name,
      userId: store.userId,
      customBackgroundDataUrl: customBg || undefined,
      adBrands,
      products: products.filter((p) => p.storeId === store.id),
      adVideos: serializedVideos,
      adBanners: serializedBanners,
      activities: activities.filter((a) => a.storeId === store.id),
      searches: searches.filter((s) => s.storeId === store.id),
      ratings: ratings.filter((r) => r.storeId === store.id),
      sales: sales.filter((s) => s.storeId === store.id),
    },
    null,
    2
  );
}

export async function importStoreBackupJson(
  store: StorePublicInfo,
  jsonText: string
): Promise<{ importedProducts: number; importedAds: number }> {
  const parsed = JSON.parse(jsonText) as Record<string, any>;
  if (parsed?.format !== 'smart-baby-assistant-device-backup-v1') {
    throw new Error('Format file backup tidak dikenali.');
  }

  await clearStoreDataOnDevice();
  const db = await openDeviceDb();

  const products = Array.isArray(parsed.products) ? (parsed.products as ProductRecord[]) : [];
  const videos = Array.isArray(parsed.adVideos) ? parsed.adVideos : [];
  const banners = Array.isArray(parsed.adBanners) ? parsed.adBanners : [];
  const activities = Array.isArray(parsed.activities) ? parsed.activities : [];
  const searches = Array.isArray(parsed.searches) ? parsed.searches : [];
  const ratings = Array.isArray(parsed.ratings) ? parsed.ratings : [];
  const sales = Array.isArray(parsed.sales) ? parsed.sales : [];

  const videoRows: DeviceAdVideoRow[] = [];
  for (const v of videos) {
    if (typeof v?.dataUrl === 'string' && !isAdExpired(v.expiresAt)) {
      const blob = await dataUrlToBlob(v.dataUrl, v.mimeType || 'video/mp4');
      const slot = Number(v.slotNumber);
      const bKey = normalizeAdBrandKey(v.brandKey, v.brandName);
      videoRows.push({
        adKey: makeDeviceAdKey(store.id, bKey, slot),
        brandKey: bKey,
        slotNumber: slot,
        storeId: store.id,
        blob,
        mimeType: v.mimeType || 'video/mp4',
        durationSeconds: Number(v.durationSeconds) || 0,
        fileSizeBytes: blob.size,
        brandName: typeof v.brandName === 'string' ? v.brandName : '',
        packageMonths: normalizeMonths(v.packageMonths),
        expiresAt: typeof v.expiresAt === 'string' ? v.expiresAt : null,
        createdAt: v.createdAt || new Date().toISOString(),
        updatedAt: v.updatedAt || new Date().toISOString(),
      });
    }
  }

  const bannerRows: DeviceAdBannerRow[] = [];
  for (const b of banners) {
    if (typeof b?.dataUrl === 'string' && !isAdExpired(b.expiresAt)) {
      const blob = await dataUrlToBlob(b.dataUrl, b.mimeType || 'image/jpeg');
      const slot = Number(b.slotNumber);
      const bKey = normalizeAdBrandKey(b.brandKey, b.brandName);
      bannerRows.push({
        adKey: makeDeviceAdKey(store.id, bKey, slot),
        brandKey: bKey,
        slotNumber: slot,
        storeId: store.id,
        blob,
        mimeType: b.mimeType || 'image/jpeg',
        fileSizeBytes: blob.size,
        brandName: typeof b.brandName === 'string' ? b.brandName : '',
        packageMonths: normalizeMonths(b.packageMonths),
        expiresAt: typeof b.expiresAt === 'string' ? b.expiresAt : null,
        createdAt: b.createdAt || new Date().toISOString(),
        updatedAt: b.updatedAt || new Date().toISOString(),
      });
    }
  }

  const tx = db.transaction(
    [STORE_PRODUCTS, STORE_AD_VIDEOS, STORE_AD_BANNERS, STORE_ACTIVITY, STORE_SEARCHES, STORE_RATINGS, STORE_SALES],
    'readwrite'
  );
  for (const p of products) {
    tx.objectStore(STORE_PRODUCTS).put({ ...p, storeId: store.id });
  }
  for (const v of videoRows) {
    tx.objectStore(STORE_AD_VIDEOS).put(v);
  }
  for (const b of bannerRows) {
    tx.objectStore(STORE_AD_BANNERS).put(b);
  }
  for (const a of activities) {
    const { id: _ignore, ...rest } = a;
    tx.objectStore(STORE_ACTIVITY).add({ ...rest, storeId: store.id });
  }
  for (const s of searches) {
    const { id: _ignore, ...rest } = s;
    tx.objectStore(STORE_SEARCHES).add({ ...rest, storeId: store.id });
  }
  for (const r of ratings) {
    const { id: _ignore, ...rest } = r;
    tx.objectStore(STORE_RATINGS).add({ ...rest, storeId: store.id });
  }
  for (const sl of sales) {
    const { id: _ignore, ...rest } = sl;
    tx.objectStore(STORE_SALES).put({ ...rest, storeId: store.id });
  }
  await txDone(tx);

  const meta = await getDeviceMeta();
  const restoredBackground =
    typeof parsed.customBackgroundDataUrl === 'string' &&
    parsed.customBackgroundDataUrl.startsWith('data:image/')
      ? { [store.id]: parsed.customBackgroundDataUrl }
      : {};
  const importedAdBrands = Array.isArray(parsed.adBrands)
    ? (parsed.adBrands as AdBrandCampaignSummary[]).filter((c) => !isAdExpired(c.expiresAt))
    : [];
  await saveDeviceMeta({
    ...meta,
    boundStoreId: store.id,
    storeInfo: store,
    seededStoreIds: Array.from(new Set([...(meta.seededStoreIds || []), store.id])),
    customBackgrounds: restoredBackground,
    storeAdBrands: {
      ...(meta.storeAdBrands || {}),
      [store.id]: importedAdBrands,
    },
  });

  return {
    importedProducts: products.length,
    importedAds: videoRows.length + bannerRows.length,
  };
}
