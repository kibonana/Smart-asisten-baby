import { safeParseJsonResponse } from '../services/apiClient';
import { isFirebaseConfigured } from '../services/firebase';
import {
  fetchDeveloperAdsFromFirestore,
  fetchStoreAdsFromFirestore,
  fetchStoreOrdersFromFirestore,
  fetchStoreReviewsFromFirestore,
  isTrialStore,
} from '../services/firestoreSync';
import type {
  AdBannerRecord,
  AdVideoRecord,
  BrandSalesRow,
  BrandSalesSummary,
  CategorySlug,
  DashboardReport,
  DiscountType,
  HomeAdsPayload,
  PriceTier,
  ProductRecord,
  ReportDateFilter,
  SalesOrderRecord,
  StorePublicInfo,
} from '../types';

const DB_NAME = 'SmartBabyAssistantDeviceDB';
const DB_VERSION = 2;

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
  customBackgrounds?: Record<number, string>;
  offlineAuth?: OfflineAuthVerifier;
  offlineOwnerAuth?: OfflineAuthVerifier;
  updatedAt: string;
}

interface DeviceAdVideoRow {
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
  if (months === 1 || months === 3 || months === 6 || months === 12) return months;
  return 3;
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
  const existingBlobUrl = blobObjectUrlCache.get(blob);
  if (existingBlobUrl) {
    if (cacheKey) keyedObjectUrls.set(cacheKey, existingBlobUrl);
    return existingBlobUrl;
  }
  const url = URL.createObjectURL(blob);
  blobObjectUrlCache.set(blob, url);
  if (cacheKey) {
    const prevUrl = keyedObjectUrls.get(cacheKey);
    if (prevUrl && prevUrl !== url) {
      try {
        URL.revokeObjectURL(prevUrl);
      } catch {
        // ignore revoke error
      }
    }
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
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_PRODUCTS)) {
        const ps = db.createObjectStore(STORE_PRODUCTS, { keyPath: 'id', autoIncrement: true });
        ps.createIndex('byCategory', 'categorySlug', { unique: false });
        ps.createIndex('byStoreId', 'storeId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_AD_VIDEOS)) {
        db.createObjectStore(STORE_AD_VIDEOS, { keyPath: 'slotNumber' });
      }
      if (!db.objectStoreNames.contains(STORE_AD_BANNERS)) {
        db.createObjectStore(STORE_AD_BANNERS, { keyPath: 'slotNumber' });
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
  const matched = all.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.variant.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.benefits.toLowerCase().includes(q) ||
      p.barcode.toLowerCase().includes(q)
  );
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

// --- DEVICE VIDEO ADS (10 SLOTS, STORED IN DEVICE INDEXEDDB) ---

export async function listDeviceAdVideos(storeId: number): Promise<AdVideoRecord[]> {
  const db = await openDeviceDb();
  const tx = db.transaction(STORE_AD_VIDEOS, 'readonly');
  const rows = (await reqToPromise(tx.objectStore(STORE_AD_VIDEOS).getAll())) as DeviceAdVideoRow[];
  const storeRows = rows.filter((r) => r.storeId === storeId);
  const expiredSlots = storeRows.filter((r) => isAdExpired(r.expiresAt)).map((r) => r.slotNumber);

  if (expiredSlots.length > 0) {
    const cleanTx = db.transaction(STORE_AD_VIDEOS, 'readwrite');
    const os = cleanTx.objectStore(STORE_AD_VIDEOS);
    for (const slot of expiredSlots) {
      os.delete(slot);
    }
    await txDone(cleanTx);
  }

  return storeRows
    .filter((r) => !isAdExpired(r.expiresAt))
    .sort((a, b) => a.slotNumber - b.slotNumber)
    .map((r) => ({
      id: `dev-vid-${r.storeId}-${r.slotNumber}`,
      ownerType: 'store' as const,
      storeId: r.storeId,
      slotNumber: r.slotNumber,
      videoUrl: trackObjectUrl(r.blob, `vid-${r.storeId}-${r.slotNumber}-${r.updatedAt}`),
      mimeType: r.mimeType,
      durationSeconds: r.durationSeconds,
      fileSizeBytes: r.fileSizeBytes,
      brandName: r.brandName || '',
      packageMonths: normalizeMonths(r.packageMonths),
      expiresAt: r.expiresAt || null,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
}

export async function saveDeviceAdVideo(
  storeId: number,
  slotNumber: number,
  file: Blob,
  mimeType: string,
  durationSeconds: number,
  options?: { brandName?: string; packageMonths?: number; expiresAt?: string | null }
): Promise<AdVideoRecord> {
  const db = await openDeviceDb();
  const now = new Date().toISOString();
  const txRead = db.transaction(STORE_AD_VIDEOS, 'readonly');
  const existing = (await reqToPromise(txRead.objectStore(STORE_AD_VIDEOS).get(slotNumber))) as
    | DeviceAdVideoRow
    | undefined;

  const packageMonths = normalizeMonths(options?.packageMonths);
  const expiresAt = options?.expiresAt || computeClientAdExpiryIso(packageMonths);
  const brandName = (options?.brandName || '').trim().slice(0, 80);

  const row: DeviceAdVideoRow = {
    slotNumber,
    storeId,
    blob: file,
    mimeType: mimeType || 'video/mp4',
    durationSeconds: Math.round(durationSeconds * 10) / 10,
    fileSizeBytes: file.size,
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
    id: `dev-vid-${storeId}-${slotNumber}`,
    ownerType: 'store',
    storeId,
    slotNumber,
    videoUrl: trackObjectUrl(file, `vid-${storeId}-${slotNumber}-${row.updatedAt}`),
    mimeType: row.mimeType,
    durationSeconds: row.durationSeconds,
    fileSizeBytes: row.fileSizeBytes,
    brandName: row.brandName,
    packageMonths: row.packageMonths,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function deleteDeviceAdVideo(storeId: number, slotNumber: number): Promise<void> {
  const db = await openDeviceDb();
  const txRead = db.transaction(STORE_AD_VIDEOS, 'readonly');
  const existing = (await reqToPromise(txRead.objectStore(STORE_AD_VIDEOS).get(slotNumber))) as
    | DeviceAdVideoRow
    | undefined;
  if (!existing || existing.storeId !== storeId) return;

  const tx = db.transaction(STORE_AD_VIDEOS, 'readwrite');
  tx.objectStore(STORE_AD_VIDEOS).delete(slotNumber);
  await txDone(tx);
}

// --- DEVICE BANNER IMAGE ADS (10 SLOTS, STORED IN DEVICE INDEXEDDB) ---

export async function listDeviceAdBanners(storeId: number): Promise<AdBannerRecord[]> {
  const db = await openDeviceDb();
  const tx = db.transaction(STORE_AD_BANNERS, 'readonly');
  const rows = (await reqToPromise(
    tx.objectStore(STORE_AD_BANNERS).getAll()
  )) as DeviceAdBannerRow[];
  const storeRows = rows.filter((r) => r.storeId === storeId);
  const expiredSlots = storeRows.filter((r) => isAdExpired(r.expiresAt)).map((r) => r.slotNumber);

  if (expiredSlots.length > 0) {
    const cleanTx = db.transaction(STORE_AD_BANNERS, 'readwrite');
    const os = cleanTx.objectStore(STORE_AD_BANNERS);
    for (const slot of expiredSlots) {
      os.delete(slot);
    }
    await txDone(cleanTx);
  }

  return storeRows
    .filter((r) => !isAdExpired(r.expiresAt))
    .sort((a, b) => a.slotNumber - b.slotNumber)
    .map((r) => ({
      id: `dev-ban-${r.storeId}-${r.slotNumber}`,
      ownerType: 'store' as const,
      storeId: r.storeId,
      slotNumber: r.slotNumber,
      imageUrl: trackObjectUrl(r.blob, `ban-${r.storeId}-${r.slotNumber}-${r.updatedAt}`),
      mimeType: r.mimeType,
      fileSizeBytes: r.fileSizeBytes,
      brandName: r.brandName || '',
      packageMonths: normalizeMonths(r.packageMonths),
      expiresAt: r.expiresAt || null,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
}

export async function saveDeviceAdBanner(
  storeId: number,
  slotNumber: number,
  file: Blob,
  mimeType: string,
  options?: { brandName?: string; packageMonths?: number; expiresAt?: string | null }
): Promise<AdBannerRecord> {
  const db = await openDeviceDb();
  const now = new Date().toISOString();
  const txRead = db.transaction(STORE_AD_BANNERS, 'readonly');
  const existing = (await reqToPromise(txRead.objectStore(STORE_AD_BANNERS).get(slotNumber))) as
    | DeviceAdBannerRow
    | undefined;

  const packageMonths = normalizeMonths(options?.packageMonths);
  const expiresAt = options?.expiresAt || computeClientAdExpiryIso(packageMonths);
  const brandName = (options?.brandName || '').trim().slice(0, 80);

  const row: DeviceAdBannerRow = {
    slotNumber,
    storeId,
    blob: file,
    mimeType: mimeType || 'image/jpeg',
    fileSizeBytes: file.size,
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
    id: `dev-ban-${storeId}-${slotNumber}`,
    ownerType: 'store',
    storeId,
    slotNumber,
    imageUrl: trackObjectUrl(file, `ban-${storeId}-${slotNumber}-${row.updatedAt}`),
    mimeType: row.mimeType,
    fileSizeBytes: row.fileSizeBytes,
    brandName: row.brandName,
    packageMonths: row.packageMonths,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function deleteDeviceAdBanner(storeId: number, slotNumber: number): Promise<void> {
  const db = await openDeviceDb();
  const txRead = db.transaction(STORE_AD_BANNERS, 'readonly');
  const existing = (await reqToPromise(txRead.objectStore(STORE_AD_BANNERS).get(slotNumber))) as
    | DeviceAdBannerRow
    | undefined;
  if (!existing || existing.storeId !== storeId) return;

  const tx = db.transaction(STORE_AD_BANNERS, 'readwrite');
  tx.objectStore(STORE_AD_BANNERS).delete(slotNumber);
  await txDone(tx);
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
  const shouldCheckServerFirst =
    Boolean(store?.id) && options?.preferServer !== false && isOnlineNow;

  if (shouldCheckServerFirst && store?.id) {
    try {
      const res = await fetch(`/api/ads/home?storeId=${store.id}`);
      if (res.ok) {
        const parsed = await safeParseJsonResponse<HomeAdsPayload>(res);
        if (parsed.isJson && parsed.data && (parsed.data.hasAds || store.adMode !== 'store')) {
          return parsed.data;
        }
      }
    } catch {
      // Fallback to Firestore / local device storage if offline
    }
  }

  if (store && store.adMode === 'store' && store.isAdPackageValid) {
    const [storeVideos, storeBanners, fsStoreAds] = await Promise.all([
      listDeviceAdVideos(store.id),
      listDeviceAdBanners(store.id),
      isOnlineNow && isFirebaseConfigured && !isTrialStore(store)
        ? fetchStoreAdsFromFirestore(store.id)
        : Promise.resolve({ videos: [] as AdVideoRecord[], banners: [] as AdBannerRecord[] }),
    ]);

    const videoMap = new Map<number, AdVideoRecord>();
    for (const v of fsStoreAds.videos) videoMap.set(v.slotNumber, v);
    for (const v of storeVideos) videoMap.set(v.slotNumber, v);
    const mergedVideos = Array.from(videoMap.values()).sort((a, b) => a.slotNumber - b.slotNumber);

    const bannerMap = new Map<number, AdBannerRecord>();
    for (const b of fsStoreAds.banners) bannerMap.set(b.slotNumber, b);
    for (const b of storeBanners) bannerMap.set(b.slotNumber, b);
    const mergedBanners = Array.from(bannerMap.values()).sort(
      (a, b) => a.slotNumber - b.slotNumber
    );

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

    // Fallback: check server store ads (useful if store ads were synced to server or on secondary device)
    try {
      const res = await fetch(`/api/ads/home?storeId=${store.id}`);
      if (res.ok) {
        const parsed = await safeParseJsonResponse<HomeAdsPayload>(res);
        if (parsed.isJson && parsed.data?.hasAds) return parsed.data;
      }
    } catch {
      // Ignore offline error
    }
  }

  // Developer ads mode (or default fallback when adMode === 'developer')
  const shouldShowDeveloperAds = !store || store.adMode === 'developer' || store.adMode === 'none';
  if (shouldShowDeveloperAds) {
    try {
      const res = await fetch('/api/ads/developer');
      if (res.ok) {
        const parsed = await safeParseJsonResponse<{
          videos?: AdVideoRecord[];
          banners?: AdBannerRecord[];
        }>(res);
        if (parsed.isJson && parsed.data) {
          let videos = parsed.data.videos || [];
          let banners = parsed.data.banners || [];

          if (isOnlineNow && isFirebaseConfigured && videos.length === 0 && banners.length === 0) {
            const fsDev = await fetchDeveloperAdsFromFirestore();
            if (fsDev.videos.length > 0) videos = fsDev.videos;
            if (fsDev.banners.length > 0) banners = fsDev.banners;
          }

          // Cache developer ads metadata for offline fallback
          const meta = await getDeviceMeta();
          await saveDeviceMeta({
            ...meta,
            cachedDevAds: { videos, banners },
          });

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
      }
    } catch {
      // Fall through to Firestore / offline cache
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
  return {
    ...order,
    store_id: order.storeId,
    receiptNumber: order.receiptNumber.trim(),
    note: (order.note || '').trim(),
    status,
    printedAt: status === 'printed' ? order.printedAt || new Date().toISOString() : null,
    printerName: status === 'printed' ? (order.printerName || '').trim() : '',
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
    const merged: SalesOrderRecord = {
      ...normalized,
      id: existing.id,
      // Never revert a printed order back to incoming during sync merge
      status:
        existing.status === 'printed' || normalized.status === 'printed' ? 'printed' : 'incoming',
      printedAt: existing.printedAt || normalized.printedAt || null,
      printerName: existing.printerName || normalized.printerName || '',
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

  const cleanPrinter = printerName.trim() || 'Struk Digital / Browser Print';
  const resolvedPrintedAt =
    existing.status === 'printed' && existing.printedAt
      ? existing.printedAt
      : printedAt && !Number.isNaN(Date.parse(printedAt))
        ? new Date(printedAt).toISOString()
        : new Date().toISOString();

  const updated: SalesOrderRecord = {
    ...normalizeDeviceSaleOrder(existing),
    id: existing.id,
    status: 'printed',
    printedAt: resolvedPrintedAt,
    printerName: cleanPrinter,
  };

  const tx = db.transaction(STORE_SALES, 'readwrite');
  tx.objectStore(STORE_SALES).put(updated);
  await txDone(tx);
  return updated;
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
  if (isOnlineNow && isFirebaseConfigured && storeId !== 999901) {
    const [fsOrders, fsReviews] = await Promise.all([
      fetchStoreOrdersFromFirestore(storeId),
      fetchStoreReviewsFromFirestore(storeId),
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
        const data = (await res.json()) as { orders?: SalesOrderRecord[] };
        for (const remoteOrder of data.orders || []) {
          if (remoteOrder.receiptNumber && !mergedOrdersMap.has(remoteOrder.receiptNumber)) {
            mergedOrdersMap.set(remoteOrder.receiptNumber, remoteOrder);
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

  for (const act of rangedActivities) {
    if (act.eventType === 'app_session_start') {
      sessionSet.add(act.sessionId);
    } else if (act.eventType === 'product_view' && act.productId) {
      totalProductViews += 1;
      viewCountMap.set(act.productId, (viewCountMap.get(act.productId) || 0) + 1);
    } else if (act.eventType === 'compare_ai') {
      totalComparisons += 1;
      try {
        const meta = JSON.parse(act.metadataJson || '{}') as { productIds?: number[] };
        for (const pid of meta.productIds || []) {
          compareCountMap.set(pid, (compareCountMap.get(pid) || 0) + 1);
        }
      } catch {
        // ignore parse error
      }
    }
  }

  const zeroMap = new Map<string, { queryText: string; searchCount: number; lastSearchedAt: string }>();
  for (const s of rangedSearches) {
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
      totalSearches: rangedSearches.length,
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

  return JSON.stringify(
    {
      format: 'smart-baby-assistant-device-backup-v1',
      exportedAt: new Date().toISOString(),
      storeId: store.id,
      storeName: store.name,
      userId: store.userId,
      customBackgroundDataUrl: customBg || undefined,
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
      videoRows.push({
        slotNumber: Number(v.slotNumber),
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
      bannerRows.push({
        slotNumber: Number(b.slotNumber),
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
  await saveDeviceMeta({
    ...meta,
    boundStoreId: store.id,
    storeInfo: store,
    seededStoreIds: Array.from(new Set([...(meta.seededStoreIds || []), store.id])),
    customBackgrounds: restoredBackground,
  });

  return {
    importedProducts: products.length,
    importedAds: videoRows.length + bannerRows.length,
  };
}
