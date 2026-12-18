import { resolveCategoryName, slugifyStoreCategoryName } from '../constants/categories';
import { safeParseJsonResponse } from '../services/apiClient';
import { isFirebaseConfigured } from '../services/firebase';
import {
  fetchDeveloperAdsFromFirestore,
  fetchStoreActivityFromFirestore,
  fetchStoreOrdersFromFirestore,
  fetchStoreReviewsFromFirestore,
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
  OrderItemPrepStatus,
  OrderStatus,
  PriceTier,
  ProductRecord,
  ReportDateFilter,
  SalesOrderRecord,
  StaffAccountRole,
  StoreCategoryRecord,
  StorePublicInfo,
  StoreStaffAccount,
} from '../types';
import {
  doesDeveloperAdMatchStore,
  interleaveAdsFairlyByBrand,
  isSafeAdBannerUrl,
  normalizeAdBrandKey,
  resolveRecordBrandKey,
} from '../utils/adBrandUtils';

const DB_NAME = 'DuluinDeviceDB';
const DB_VERSION = 2;

const STORE_META = 'meta';
const STORE_PRODUCTS = 'products';
const STORE_CATEGORIES = 'storeCategories';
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
  staffRole?: StaffAccountRole;
  staffAccount?: StoreStaffAccount;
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

interface DeviceActivityRow {
  id?: number;
  storeId: number;
  sessionId: string;
  eventType: 'app_session_start' | 'browse_category' | 'search_product' | 'product_view';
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

export function revokeDeviceMediaUrls(): void {
  // Maintained as no-op hook for cleanup lifecycle compatibility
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
      if (!db.objectStoreNames.contains(STORE_CATEGORIES)) {
        const cs = db.createObjectStore(STORE_CATEGORIES, { keyPath: 'id' });
        cs.createIndex('byStoreId', 'storeId', { unique: false });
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
  tx.objectStore(STORE_META).put({
    ...meta,
    key: 'device_binding',
    updatedAt: new Date().toISOString(),
  });
  await txDone(tx);
}

/**
 * Clears all store-specific data on this device so Toko A and Toko B remain strictly isolated.
 */
export async function clearStoreDataOnDevice(): Promise<void> {
  revokeDeviceMediaUrls();
  const db = await openDeviceDb();
  const tx = db.transaction(
    [STORE_PRODUCTS, STORE_CATEGORIES, STORE_ACTIVITY, STORE_SEARCHES, STORE_RATINGS, STORE_SALES],
    'readwrite'
  );
  tx.objectStore(STORE_PRODUCTS).clear();
  tx.objectStore(STORE_CATEGORIES).clear();
  tx.objectStore(STORE_ACTIVITY).clear();
  tx.objectStore(STORE_SEARCHES).clear();
  tx.objectStore(STORE_RATINGS).clear();
  tx.objectStore(STORE_SALES).clear();
  await txDone(tx);
}

/**
 * Binds this device exclusively to `store`.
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
            os.put({ ...item, storeId: store.id, store_id: store.id });
          }
          await txDone(tx);
        }
      }
      nextSeededIds.push(store.id);
    } catch {
      // Offline on first bind — keep working seamlessly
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
  plainPassword: string,
  overrideUserId?: string,
  options?: {
    staffRole?: StaffAccountRole;
    staffAccount?: StoreStaffAccount;
  }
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
      userId: (overrideUserId || options?.staffAccount?.userId || store.userId).trim(),
      salt,
      hash,
      algo,
      staffRole: options?.staffRole || options?.staffAccount?.role || 'staff',
      ...(options?.staffAccount ? { staffAccount: options.staffAccount } : {}),
    },
  });
}

export async function verifyOfflineStoreLogin(
  userId: string,
  password: string
): Promise<{
  ok: boolean;
  store?: StorePublicInfo;
  staffRole?: StaffAccountRole;
  staffAccount?: StoreStaffAccount;
  error?: string;
}> {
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
  if (store.isActive === false) {
    return {
      ok: false,
      error: store.blockReason || 'Toko sedang dinonaktifkan.',
    };
  }
  return {
    ok: true,
    store,
    staffRole: verifier.staffRole || verifier.staffAccount?.role || 'staff',
    staffAccount: verifier.staffAccount,
  };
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
  if (store.isActive === false) {
    return {
      ok: false,
      error: store.blockReason || 'Toko sedang dinonaktifkan.',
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
    os.put({ ...p, storeId, store_id: storeId });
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
      priceTier: p.priceTier || fallbackTier,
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
    (p) => (p.storeId ?? p.store_id) === storeId && (includeInactive || p.isActive !== false)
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

interface DeviceStoreCategoryRow {
  id: string;
  storeId: number;
  store_id: number;
  slug: string;
  name: string;
  subtitle: string;
  createdAt: string;
  updatedAt: string;
}

const DEVICE_CATEGORY_SLUG_REGEX = /^[a-z0-9_-]{1,64}$/;

function normalizeDeviceCategorySlug(rawSlug?: string, rawName?: string): string {
  const fromSlug = String(rawSlug || '').trim().toLowerCase();
  if (fromSlug && DEVICE_CATEGORY_SLUG_REGEX.test(fromSlug)) return fromSlug;
  const fromName = slugifyStoreCategoryName(String(rawName || ''));
  if (fromName && DEVICE_CATEGORY_SLUG_REGEX.test(fromName)) return fromName;
  return '';
}

export async function getDeviceStoreCategories(storeId: number): Promise<StoreCategoryRecord[]> {
  const db = await openDeviceDb();
  const tx = db.transaction(STORE_CATEGORIES, 'readonly');
  const rows = (await reqToPromise(
    tx.objectStore(STORE_CATEGORIES).getAll()
  )) as DeviceStoreCategoryRow[];
  return rows
    .filter((r) => (r.storeId ?? r.store_id) === storeId && Boolean(r.slug))
    .map((r) => ({
      store_id: storeId,
      slug: String(r.slug).trim().toLowerCase(),
      name: String(r.name || '').trim() || resolveCategoryName(r.slug) || r.slug,
      subtitle: String(r.subtitle || '').trim(),
      productCount: 0,
      availableCount: 0,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

export async function upsertDeviceStoreCategory(
  storeId: number,
  input: { slug?: string; name: string; subtitle?: string; createdAt?: string; updatedAt?: string }
): Promise<StoreCategoryRecord> {
  const cleanName = String(input.name || '').trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Nama kategori wajib diisi.');
  }
  const slug = normalizeDeviceCategorySlug(input.slug, cleanName);
  if (!slug) {
    throw new Error('Nama kategori harus mengandung huruf atau angka.');
  }
  const cleanSubtitle = String(input.subtitle || '').trim().slice(0, 200);
  const db = await openDeviceDb();
  const id = `${storeId}:${slug}`;
  const now = new Date().toISOString();

  const readTx = db.transaction(STORE_CATEGORIES, 'readonly');
  const existing = (await reqToPromise(readTx.objectStore(STORE_CATEGORIES).get(id))) as
    | DeviceStoreCategoryRow
    | undefined;

  const row: DeviceStoreCategoryRow = {
    id,
    storeId,
    store_id: storeId,
    slug,
    name: cleanName,
    subtitle: cleanSubtitle,
    createdAt: existing?.createdAt || input.createdAt || now,
    updatedAt: input.updatedAt || now,
  };

  const writeTx = db.transaction(STORE_CATEGORIES, 'readwrite');
  writeTx.objectStore(STORE_CATEGORIES).put(row);
  await txDone(writeTx);

  return {
    store_id: storeId,
    slug,
    name: cleanName,
    subtitle: cleanSubtitle,
    productCount: 0,
    availableCount: 0,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function renameDeviceStoreCategory(
  storeId: number,
  currentSlugInput: string,
  input: { name: string; subtitle?: string }
): Promise<{ category: StoreCategoryRecord; oldSlug: string; newSlug: string }> {
  const oldSlug = normalizeDeviceCategorySlug(currentSlugInput);
  if (!oldSlug) {
    throw new Error('Kategori yang akan diubah tidak valid.');
  }
  const cleanName = String(input.name || '').trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Nama kategori wajib diisi.');
  }
  const newSlug = slugifyStoreCategoryName(cleanName);
  if (!newSlug || !DEVICE_CATEGORY_SLUG_REGEX.test(newSlug)) {
    throw new Error('Nama kategori harus mengandung huruf atau angka.');
  }
  const cleanSubtitle = String(input.subtitle || '').trim().slice(0, 200);

  const db = await openDeviceDb();
  const existingCats = await getDeviceStoreCategories(storeId);
  const existingProducts = await getAllDeviceProducts(storeId, true);
  const hasOld =
    existingCats.some((c) => c.slug === oldSlug) ||
    existingProducts.some((p) => p.categorySlug === oldSlug);
  if (!hasOld) {
    throw new Error('Kategori tidak ditemukan di toko ini.');
  }

  if (newSlug !== oldSlug) {
    const conflict =
      existingCats.some((c) => c.slug === newSlug) ||
      existingProducts.some((p) => p.isActive !== false && p.categorySlug === newSlug);
    if (conflict) {
      throw new Error(`Kategori "${cleanName}" sudah ada di toko ini.`);
    }
  }

  const oldCat = existingCats.find((c) => c.slug === oldSlug);
  const now = new Date().toISOString();
  const createdAt = oldCat?.createdAt || now;

  const tx = db.transaction([STORE_CATEGORIES, STORE_PRODUCTS], 'readwrite');
  const catOs = tx.objectStore(STORE_CATEGORIES);
  const prodOs = tx.objectStore(STORE_PRODUCTS);

  catOs.put({
    id: `${storeId}:${newSlug}`,
    storeId,
    store_id: storeId,
    slug: newSlug,
    name: cleanName,
    subtitle: cleanSubtitle,
    createdAt,
    updatedAt: now,
  } satisfies DeviceStoreCategoryRow);

  if (newSlug !== oldSlug) {
    catOs.delete(`${storeId}:${oldSlug}`);
    for (const prod of existingProducts) {
      if ((prod.storeId ?? prod.store_id) === storeId && prod.categorySlug === oldSlug) {
        prodOs.put({
          ...prod,
          categorySlug: newSlug,
          updatedAt: now,
        });
      }
    }
  }

  await txDone(tx);

  return {
    category: {
      store_id: storeId,
      slug: newSlug,
      name: cleanName,
      subtitle: cleanSubtitle,
      productCount: existingProducts.filter(
        (p) => p.isActive !== false && p.categorySlug === oldSlug
      ).length,
      availableCount: existingProducts.filter(
        (p) => p.isActive !== false && p.stockQty > 0 && p.categorySlug === oldSlug
      ).length,
      createdAt,
      updatedAt: now,
    },
    oldSlug,
    newSlug,
  };
}

export async function deleteDeviceStoreCategory(
  storeId: number,
  slugInput: string,
  options?: {
    reassignToSlug?: string;
    reassignToName?: string;
    reassignToSubtitle?: string;
  }
): Promise<{
  deletedSlug: string;
  reassignedToSlug?: string;
  reassignedCount: number;
  targetCategory?: StoreCategoryRecord;
}> {
  const targetSlug = normalizeDeviceCategorySlug(slugInput);
  if (!targetSlug) {
    throw new Error('Slug kategori tidak valid.');
  }

  const allProducts = await getAllDeviceProducts(storeId, true);
  const matchingProducts = allProducts.filter(
    (p) => (p.storeId ?? p.store_id) === storeId && p.isActive !== false && p.categorySlug === targetSlug
  );

  let destSlug = '';
  const destName = String(options?.reassignToName || '').trim().slice(0, 80);
  const destSubtitle = String(options?.reassignToSubtitle || '').trim().slice(0, 200);

  if (matchingProducts.length > 0) {
    destSlug = normalizeDeviceCategorySlug(options?.reassignToSlug, destName);
    if (!destSlug) {
      throw new Error(
        `Kategori ini masih memiliki ${matchingProducts.length} produk. Pilih atau tulis kategori tujuan sebelum menghapus.`
      );
    }
    if (destSlug === targetSlug) {
      throw new Error('Kategori tujuan pemindahan produk harus berbeda dari kategori yang dihapus.');
    }
  }

  const existingCats = await getDeviceStoreCategories(storeId);
  let targetCategory: StoreCategoryRecord | undefined;
  const now = new Date().toISOString();
  const db = await openDeviceDb();
  const tx = db.transaction([STORE_CATEGORIES, STORE_PRODUCTS], 'readwrite');
  const catOs = tx.objectStore(STORE_CATEGORIES);
  const prodOs = tx.objectStore(STORE_PRODUCTS);

  if (matchingProducts.length > 0 && destSlug) {
    const existingDest = existingCats.find((c) => c.slug === destSlug);
    const resolvedDestName =
      destName || existingDest?.name || resolveCategoryName(destSlug) || destSlug;
    const resolvedDestSub = existingDest ? existingDest.subtitle : destSubtitle;
    catOs.put({
      id: `${storeId}:${destSlug}`,
      storeId,
      store_id: storeId,
      slug: destSlug,
      name: resolvedDestName,
      subtitle: resolvedDestSub,
      createdAt: existingDest?.createdAt || now,
      updatedAt: now,
    } satisfies DeviceStoreCategoryRow);
    targetCategory = {
      store_id: storeId,
      slug: destSlug,
      name: resolvedDestName,
      subtitle: resolvedDestSub,
      productCount: 0,
      availableCount: 0,
      createdAt: existingDest?.createdAt || now,
      updatedAt: now,
    };

    for (const prod of allProducts) {
      if ((prod.storeId ?? prod.store_id) === storeId && prod.categorySlug === targetSlug) {
        prodOs.put({
          ...prod,
          categorySlug: destSlug,
          updatedAt: now,
        });
      }
    }
  }

  catOs.delete(`${storeId}:${targetSlug}`);
  await txDone(tx);

  return {
    deletedSlug: targetSlug,
    reassignedToSlug: destSlug || undefined,
    reassignedCount: matchingProducts.length,
    targetCategory,
  };
}

export async function syncServerCategoriesToDevice(
  storeId: number,
  categories: StoreCategoryRecord[]
): Promise<void> {
  const db = await openDeviceDb();
  const readTx = db.transaction(STORE_CATEGORIES, 'readonly');
  const existingRows = (await reqToPromise(
    readTx.objectStore(STORE_CATEGORIES).getAll()
  )) as DeviceStoreCategoryRow[];

  const now = new Date().toISOString();
  const writeTx = db.transaction(STORE_CATEGORIES, 'readwrite');
  const os = writeTx.objectStore(STORE_CATEGORIES);

  for (const row of existingRows) {
    if ((row.storeId ?? row.store_id) === storeId) {
      os.delete(row.id);
    }
  }

  for (const cat of categories) {
    const slug = normalizeDeviceCategorySlug(cat.slug, cat.name);
    if (!slug) continue;
    os.put({
      id: `${storeId}:${slug}`,
      storeId,
      store_id: storeId,
      slug,
      name: String(cat.name || '').trim() || resolveCategoryName(slug) || slug,
      subtitle: String(cat.subtitle || '').trim(),
      createdAt: cat.createdAt || now,
      updatedAt: cat.updatedAt || now,
    } satisfies DeviceStoreCategoryRow);
  }

  await txDone(writeTx);
}

export async function searchDeviceProducts(
  storeId: number,
  query: string
): Promise<ProductRecord[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const [all, categories] = await Promise.all([
    getAllDeviceProducts(storeId, false),
    getDeviceStoreCategories(storeId),
  ]);
  const catNameBySlug = new Map(categories.map((c) => [c.slug, c.name]));
  const matched = all.filter((p) => {
    const catName = (
      catNameBySlug.get(p.categorySlug) || resolveCategoryName(p.categorySlug)
    ).toLowerCase();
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
  categoryName?: string;
  categorySubtitle?: string;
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
  const categorySlug = normalizeDeviceCategorySlug(input.categorySlug, input.categoryName);
  if (!categorySlug) {
    throw new Error('Kategori produk wajib dipilih atau ditulis terlebih dahulu.');
  }

  const existingCategories = await getDeviceStoreCategories(input.storeId);
  const hasCat = existingCategories.some((c) => c.slug === categorySlug);
  if (!hasCat) {
    await upsertDeviceStoreCategory(input.storeId, {
      slug: categorySlug,
      name: String(input.categoryName || '').trim() || resolveCategoryName(categorySlug) || categorySlug,
      subtitle: input.categorySubtitle || '',
    });
  }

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
    store_id: input.storeId,
    categorySlug,
    name: input.name.trim(),
    brand: input.brand.trim() || 'Umum',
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

export async function bulkUpsertDeviceProducts(
  storeId: number,
  rows: Array<{ name: string; barcode: string; price: number }>,
  options?: {
    categorySlug?: string;
    categoryName?: string;
    categorySubtitle?: string;
    brand?: string;
  }
): Promise<{ imported: ProductRecord[] }> {
  const categorySlug = normalizeDeviceCategorySlug(
    options?.categorySlug,
    options?.categoryName
  );
  if (!categorySlug) {
    throw new Error('Kategori produk tujuan impor wajib dipilih atau ditulis terlebih dahulu.');
  }
  const cleanBrand = String(options?.brand || 'Umum').trim().slice(0, 100) || 'Umum';

  const existingCats = await getDeviceStoreCategories(storeId);
  if (!existingCats.some((c) => c.slug === categorySlug)) {
    await upsertDeviceStoreCategory(storeId, {
      slug: categorySlug,
      name: String(options?.categoryName || '').trim() || resolveCategoryName(categorySlug) || categorySlug,
      subtitle: options?.categorySubtitle || '',
    });
  }

  const db = await openDeviceDb();
  const existingList = await getAllDeviceProducts(storeId, true);
  const byBarcode = new Map<string, ProductRecord>();
  const byName = new Map<string, ProductRecord>();
  let nextId = Math.max(1000, Date.now(), ...existingList.map((p) => Number(p.id) || 0)) + 1;

  for (const item of existingList) {
    if (item.barcode?.trim()) {
      byBarcode.set(item.barcode.trim().toLowerCase(), item);
    }
    byName.set(item.name.trim().toLowerCase(), item);
  }

  const now = new Date().toISOString();
  const imported: ProductRecord[] = [];
  const tx = db.transaction(STORE_PRODUCTS, 'readwrite');
  const os = tx.objectStore(STORE_PRODUCTS);

  for (const row of rows) {
    const cleanName = String(row.name || '').trim();
    const cleanCode = String(row.barcode || '').trim();
    const cleanPrice = Math.max(0, Math.round(Number(row.price) || 0));
    if (!cleanName || cleanPrice < 0) continue;

    const existing =
      (cleanCode ? byBarcode.get(cleanCode.toLowerCase()) : undefined) ||
      byName.get(cleanName.toLowerCase());

    const id = existing ? existing.id : nextId++;
    const record: ProductRecord = existing
      ? {
          ...existing,
          categorySlug,
          name: cleanName,
          barcode: cleanCode || existing.barcode,
          originalPrice: cleanPrice,
          discountType: 'none',
          discountValue: 0,
          storePrice: cleanPrice,
          isActive: true,
          updatedAt: now,
        }
      : {
          id,
          storeId,
          store_id: storeId,
          categorySlug,
          name: cleanName,
          brand: cleanBrand,
          variant: '',
          sizeVolume: '',
          barcode: cleanCode,
          isActive: true,
          createdAt: now,
          updatedAt: now,
          description: '',
          composition: '',
          specifications: '',
          benefits: '',
          usageInstructions: '',
          ageRecommendation: '',
          verifiedSource: 'Import Excel',
          primaryPhotoUrl: '',
          frontPackagingUrl: '',
          backPackagingUrl: '',
          originalPrice: cleanPrice,
          discountType: 'none',
          discountValue: 0,
          storePrice: cleanPrice,
          stockQty: 100,
        };

    os.put(record);
    if (record.barcode) byBarcode.set(record.barcode.toLowerCase(), record);
    byName.set(record.name.toLowerCase(), record);
    imported.push(record);
  }

  await txDone(tx);
  return { imported };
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
  if (!existing || (existing.storeId ?? existing.store_id) !== storeId) return null;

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
  if (!existing || (existing.storeId ?? existing.store_id) !== storeId) return false;

  const tx = db.transaction(STORE_PRODUCTS, 'readwrite');
  tx.objectStore(STORE_PRODUCTS).delete(productId);
  await txDone(tx);
  return true;
}

export async function adjustDeviceProductsStock(
  storeId: number,
  items: Array<{ productId?: number; quantity?: number; prepStatus?: string }>,
  direction: 'decrement' | 'restore'
): Promise<ProductRecord[]> {
  if (!Array.isArray(items) || items.length === 0) return [];
  const deltaByProductId = new Map<number, number>();
  for (const item of items) {
    if (item.prepStatus === 'empty') continue;
    const pid = Number(item.productId) || 0;
    const qty = Math.max(0, Math.round(Number(item.quantity) || 0));
    if (pid <= 0 || qty <= 0) continue;
    deltaByProductId.set(pid, (deltaByProductId.get(pid) || 0) + qty);
  }
  if (deltaByProductId.size === 0) return [];

  const db = await openDeviceDb();
  const txRead = db.transaction(STORE_PRODUCTS, 'readonly');
  const all = (await reqToPromise(txRead.objectStore(STORE_PRODUCTS).getAll())) as ProductRecord[];
  const now = new Date().toISOString();
  const modified: ProductRecord[] = [];

  for (const prod of all) {
    if ((prod.storeId ?? prod.store_id) !== storeId) continue;
    const delta = deltaByProductId.get(Number(prod.id));
    if (!delta) continue;
    const currentStock = Math.max(0, Math.round(Number(prod.stockQty) || 0));
    const nextStock =
      direction === 'decrement'
        ? Math.max(0, currentStock - delta)
        : Math.min(1_000_000, currentStock + delta);
    if (nextStock !== currentStock) {
      modified.push({
        ...prod,
        stockQty: nextStock,
        updatedAt: now,
      });
    }
  }

  if (modified.length === 0) return [];

  const txWrite = db.transaction(STORE_PRODUCTS, 'readwrite');
  const os = txWrite.objectStore(STORE_PRODUCTS);
  for (const prod of modified) {
    os.put(prod);
  }
  await txDone(txWrite);
  return modified;
}

// --- TARGETED DEVELOPER HOME ADS ---

function splitVideos(videos: AdVideoRecord[]): {
  topVideos: AdVideoRecord[];
  bottomVideos: AdVideoRecord[];
} {
  if (videos.length === 0) return { topVideos: [], bottomVideos: [] };
  if (videos.length === 1) return { topVideos: videos, bottomVideos: [] };
  const topVideos: AdVideoRecord[] = [];
  const bottomVideos: AdVideoRecord[] = [];
  videos.forEach((v, idx) => {
    if (idx % 2 === 0) topVideos.push(v);
    else bottomVideos.push(v);
  });
  return { topVideos, bottomVideos };
}

export async function getHomeAdsForDevice(
  store: StorePublicInfo | null,
  options?: { preferServer?: boolean }
): Promise<HomeAdsPayload> {
  const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
  let serverVideos: AdVideoRecord[] = [];
  let serverBanners: AdBannerRecord[] = [];
  let hasServerJson = false;

  if (options?.preferServer !== false && isOnlineNow) {
    try {
      const qs = store?.id ? `?storeId=${store.id}` : '';
      const res = await fetch(`/api/ads/home${qs}`);
      if (res.ok) {
        const parsed = await safeParseJsonResponse<HomeAdsPayload>(res);
        if (parsed.isJson && parsed.data) {
          hasServerJson = true;
          serverVideos = [...(parsed.data.topVideos || []), ...(parsed.data.bottomVideos || [])];
          serverBanners = parsed.data.banners || [];
        }
      }
    } catch {
      // Fallback to developer endpoint / Firestore
    }

    if (!hasServerJson) {
      try {
        const res = await fetch('/api/ads/developer');
        if (res.ok) {
          const parsed = await safeParseJsonResponse<{
            videos?: AdVideoRecord[];
            banners?: AdBannerRecord[];
          }>(res);
          if (parsed.isJson && parsed.data) {
            hasServerJson = true;
            serverVideos = (parsed.data.videos || []).filter((v) =>
              doesDeveloperAdMatchStore(v, store)
            );
            serverBanners = (parsed.data.banners || []).filter((b) =>
              doesDeveloperAdMatchStore(b, store)
            );
          }
        }
      } catch {
        // Fallback below
      }
    }
  }

  const fsDev =
    isOnlineNow && isFirebaseConfigured
      ? await fetchDeveloperAdsFromFirestore().catch(() => ({
          videos: [] as AdVideoRecord[],
          banners: [] as AdBannerRecord[],
        }))
      : { videos: [] as AdVideoRecord[], banners: [] as AdBannerRecord[] };

  const fsFilteredVideos = fsDev.videos.filter((v) => doesDeveloperAdMatchStore(v, store));
  const fsFilteredBanners = fsDev.banners.filter((b) => doesDeveloperAdMatchStore(b, store));

  if (
    hasServerJson ||
    fsFilteredVideos.length > 0 ||
    fsFilteredBanners.length > 0 ||
    fsDev.videos.length > 0 ||
    fsDev.banners.length > 0
  ) {
    const vidMap = new Map<string, AdVideoRecord>();
    for (const v of fsFilteredVideos) {
      vidMap.set(`${resolveRecordBrandKey(v)}::${v.slotNumber}`, v);
    }
    for (const v of serverVideos) {
      if (doesDeveloperAdMatchStore(v, store)) {
        vidMap.set(`${resolveRecordBrandKey(v)}::${v.slotNumber}`, v);
      }
    }
    const videos = interleaveAdsFairlyByBrand(Array.from(vidMap.values()));

    const banMap = new Map<string, AdBannerRecord>();
    for (const b of fsFilteredBanners) {
      banMap.set(`${resolveRecordBrandKey(b)}::${b.slotNumber}`, b);
    }
    for (const b of serverBanners) {
      if (doesDeveloperAdMatchStore(b, store)) {
        banMap.set(`${resolveRecordBrandKey(b)}::${b.slotNumber}`, b);
      }
    }
    const banners = interleaveAdsFairlyByBrand(Array.from(banMap.values()));

    const meta = await getDeviceMeta().catch(() => null);
    if (meta) {
      const allDevV = new Map<string, AdVideoRecord>();
      for (const v of fsDev.videos) allDevV.set(`${normalizeAdBrandKey(v.brandKey, v.brandName)}::${v.slotNumber}`, v);
      for (const v of serverVideos) allDevV.set(`${normalizeAdBrandKey(v.brandKey, v.brandName)}::${v.slotNumber}`, v);

      const allDevB = new Map<string, AdBannerRecord>();
      for (const b of fsDev.banners) allDevB.set(`${normalizeAdBrandKey(b.brandKey, b.brandName)}::${b.slotNumber}`, b);
      for (const b of serverBanners) allDevB.set(`${normalizeAdBrandKey(b.brandKey, b.brandName)}::${b.slotNumber}`, b);

      await saveDeviceMeta({
        ...meta,
        cachedDevAds: {
          videos: Array.from(allDevV.values()),
          banners: Array.from(allDevB.values()),
        },
      }).catch(() => {});
    }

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

  // Offline fallback from cached developer ads filtered for active store
  const meta = await getDeviceMeta();
  if (meta.cachedDevAds) {
    const activeVideos = interleaveAdsFairlyByBrand(
      (meta.cachedDevAds.videos || []).filter((v) => doesDeveloperAdMatchStore(v, store))
    );
    const activeBanners = interleaveAdsFairlyByBrand(
      (meta.cachedDevAds.banners || []).filter((b) => doesDeveloperAdMatchStore(b, store))
    );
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

/**
 * Fetches all active developer banner ads (from Firestore, API, or offline cache)
 * with strict URL null-safety so Beranda Konsumen can filter them live by
 * category, province, city, and store targeting inside the single hero banner slot.
 */
export async function getAllDeveloperBannersForConsumer(options?: {
  preferServer?: boolean;
}): Promise<AdBannerRecord[]> {
  const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
  let serverBanners: AdBannerRecord[] = [];
  let hasServerJson = false;

  if (options?.preferServer !== false && isOnlineNow) {
    try {
      const res = await fetch('/api/ads/developer');
      if (res.ok) {
        const parsed = await safeParseJsonResponse<{ banners?: AdBannerRecord[] }>(res);
        if (parsed.isJson && parsed.data && Array.isArray(parsed.data.banners)) {
          hasServerJson = true;
          serverBanners = parsed.data.banners.filter((b) => Boolean(b && isSafeAdBannerUrl(b.imageUrl)));
        }
      }
    } catch {
      // Fallback to Firestore / cached banners
    }
  }

  const fsDev =
    isOnlineNow && isFirebaseConfigured
      ? await fetchDeveloperAdsFromFirestore().catch(() => ({
          videos: [] as AdVideoRecord[],
          banners: [] as AdBannerRecord[],
        }))
      : { videos: [] as AdVideoRecord[], banners: [] as AdBannerRecord[] };

  const fsBanners = (fsDev.banners || []).filter((b) => Boolean(b && isSafeAdBannerUrl(b.imageUrl)));

  if (hasServerJson || fsBanners.length > 0) {
    const merged = new Map<string, AdBannerRecord>();
    for (const b of fsBanners) {
      merged.set(`${resolveRecordBrandKey(b)}::${b.slotNumber}`, b);
    }
    for (const b of serverBanners) {
      merged.set(`${resolveRecordBrandKey(b)}::${b.slotNumber}`, b);
    }
    const list = interleaveAdsFairlyByBrand(Array.from(merged.values()));

    const meta = await getDeviceMeta().catch(() => null);
    if (meta) {
      await saveDeviceMeta({
        ...meta,
        cachedDevAds: {
          videos: meta.cachedDevAds?.videos || [],
          banners: list,
        },
      }).catch(() => {});
    }
    return list;
  }

  const meta = await getDeviceMeta().catch(() => null);
  const cached = Array.isArray(meta?.cachedDevAds?.banners) ? meta.cachedDevAds.banners : [];
  return interleaveAdsFairlyByBrand(
    cached.filter((b) => Boolean(b && isSafeAdBannerUrl(b.imageUrl)))
  );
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

function normalizeDeviceOrderStatus(raw: unknown): OrderStatus {
  if (
    raw === 'incoming' ||
    raw === 'preparing' ||
    raw === 'ready_for_pickup' ||
    raw === 'printed' ||
    raw === 'cancelled'
  ) {
    return raw;
  }
  return 'incoming';
}

function getOrderStatusRank(status: OrderStatus): number {
  switch (status) {
    case 'cancelled':
      return 5;
    case 'printed':
      return 4;
    case 'ready_for_pickup':
      return 3;
    case 'preparing':
      return 2;
    default:
      return 1;
  }
}

function mergeDeviceOrderPair(prev: SalesOrderRecord, next: SalesOrderRecord): SalesOrderRecord {
  const prevStatus = normalizeDeviceOrderStatus(prev.status);
  const nextStatus = normalizeDeviceOrderStatus(next.status);
  const resolvedStatus =
    prevStatus === 'cancelled' || nextStatus === 'cancelled'
      ? 'cancelled'
      : prevStatus === 'printed' || nextStatus === 'printed'
        ? 'printed'
        : getOrderStatusRank(nextStatus) >= getOrderStatusRank(prevStatus)
          ? nextStatus
          : prevStatus;
  const takeIncomingDetails = getOrderStatusRank(nextStatus) >= getOrderStatusRank(prevStatus);
  const isPaid = prev.paymentStatus === 'paid' || next.paymentStatus === 'paid';

  return {
    ...prev,
    ...next,
    id: prev.id ?? next.id,
    status: resolvedStatus,
    items: takeIncomingDetails && next.items?.length ? next.items : prev.items,
    subtotalAmount: takeIncomingDetails ? next.subtotalAmount : prev.subtotalAmount,
    originalSubtotalAmount:
      next.originalSubtotalAmount ?? prev.originalSubtotalAmount ?? next.subtotalAmount,
    serviceFee: takeIncomingDetails ? next.serviceFee ?? prev.serviceFee : prev.serviceFee ?? next.serviceFee,
    developerFeeShare: takeIncomingDetails
      ? next.developerFeeShare ?? prev.developerFeeShare
      : prev.developerFeeShare ?? next.developerFeeShare,
    storeFeeShare: takeIncomingDetails
      ? next.storeFeeShare ?? prev.storeFeeShare
      : prev.storeFeeShare ?? next.storeFeeShare,
    totalAmount: takeIncomingDetails ? next.totalAmount : prev.totalAmount,
    assignedSprinterId: next.assignedSprinterId || prev.assignedSprinterId || '',
    assignedSprinterUserId: next.assignedSprinterUserId || prev.assignedSprinterUserId || '',
    assignedSprinterName: next.assignedSprinterName || prev.assignedSprinterName || '',
    claimedAt: next.claimedAt || prev.claimedAt || null,
    preparingStartedAt: next.preparingStartedAt || prev.preparingStartedAt || null,
    readyAt: next.readyAt || prev.readyAt || null,
    cancelledAt: next.cancelledAt || prev.cancelledAt || null,
    cancelReason: next.cancelReason || prev.cancelReason || '',
    printedAt:
      resolvedStatus === 'printed' ? next.printedAt || prev.printedAt || new Date().toISOString() : null,
    printerName: resolvedStatus === 'printed' ? next.printerName || prev.printerName || '' : '',
    paymentStatus: isPaid ? 'paid' : next.paymentStatus,
    paidAt: next.paidAt || prev.paidAt || null,
    paymentVerifiedSource: next.paymentVerifiedSource || prev.paymentVerifiedSource || '',
  };
}

function normalizeDeviceSaleOrder(order: SalesOrderRecord): SalesOrderRecord {
  const status = normalizeDeviceOrderStatus(order.status);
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
  const resolvedServiceFee =
    typeof order.serviceFee === 'number' && Number.isFinite(order.serviceFee)
      ? Math.max(0, Math.round(order.serviceFee))
      : typeof order.priorityFee === 'number' && Number.isFinite(order.priorityFee) && order.priorityFee > 0
        ? Math.max(0, Math.round(order.priorityFee))
        : undefined;
  const normalizedItems = (order.items || []).map((it) => {
    const qty = Math.max(1, Math.round(Number(it.quantity) || 1));
    const unitPrice = Math.max(0, Math.round(Number(it.unitPrice) || 0));
    const prepStatus: OrderItemPrepStatus =
      it.prepStatus === 'ready' || it.prepStatus === 'empty' ? it.prepStatus : 'pending';
    const baseLine = qty * unitPrice;
    const originalLineTotal = Math.max(
      0,
      Math.round(Number(it.originalLineTotal) || (prepStatus === 'empty' ? baseLine : Number(it.lineTotal) || baseLine))
    );
    const lineTotal =
      prepStatus === 'empty'
        ? 0
        : Math.max(0, Math.round(Number(it.lineTotal) || originalLineTotal || baseLine));
    return {
      ...it,
      quantity: qty,
      unitPrice,
      lineTotal,
      originalLineTotal,
      prepStatus,
    };
  });

  return {
    ...order,
    store_id: order.storeId,
    receiptNumber: order.receiptNumber.trim(),
    note: (order.note || '').trim(),
    items: normalizedItems,
    originalSubtotalAmount: Math.max(
      0,
      Math.round(
        Number(order.originalSubtotalAmount) ||
          normalizedItems.reduce((sum, it) => sum + (Number(it.originalLineTotal) || 0), 0) ||
          Number(order.subtotalAmount) ||
          0
      )
    ),
    ...(resolvedServiceFee !== undefined ? { serviceFee: resolvedServiceFee } : {}),
    ...(typeof order.developerFeeShare === 'number'
      ? { developerFeeShare: Math.max(0, Math.round(order.developerFeeShare)) }
      : {}),
    ...(typeof order.storeFeeShare === 'number'
      ? { storeFeeShare: Math.max(0, Math.round(order.storeFeeShare)) }
      : {}),
    status,
    printedAt: status === 'printed' ? order.printedAt || new Date().toISOString() : null,
    printerName: status === 'printed' ? (order.printerName || '').trim() : '',
    assignedSprinterId: order.assignedSprinterId || '',
    assignedSprinterUserId: order.assignedSprinterUserId || '',
    assignedSprinterName: order.assignedSprinterName || '',
    claimedAt: order.claimedAt || null,
    preparingStartedAt: order.preparingStartedAt || null,
    readyAt: order.readyAt || null,
    cancelledAt: order.cancelledAt || null,
    cancelReason: order.cancelReason || '',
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
    const merged = mergeDeviceOrderPair(prevNorm, normalized);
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
  if (prevNorm.status === 'cancelled') {
    throw new Error('Orderan ini telah dibatalkan oleh konsumen dan tidak dapat dicetak.');
  }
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

  const cutoffMs = Date.now() - 48 * 60 * 60 * 1000;
  for (const existing of existingByReceipt.values()) {
    const existingNorm = normalizeDeviceSaleOrder(existing);
    const isActiveStatus =
      existingNorm.status === 'incoming' ||
      existingNorm.status === 'preparing' ||
      existingNorm.status === 'ready_for_pickup';
    const createdMs = Date.parse(existingNorm.createdAt || '');
    const isRecent = !Number.isNaN(createdMs) && createdMs >= cutoffMs;
    if (
      !remoteReceipts.has(existingNorm.receiptNumber) &&
      !isActiveStatus &&
      !isRecent &&
      typeof existing.id === 'number'
    ) {
      store.delete(existing.id);
    }
  }

  for (const remote of remoteOrders) {
    const normalized = normalizeDeviceSaleOrder({ ...remote, storeId, store_id: storeId });
    const prev = existingByReceipt.get(normalized.receiptNumber);
    if (prev && typeof prev.id === 'number') {
      const prevNorm = normalizeDeviceSaleOrder(prev);
      store.put(mergeDeviceOrderPair(prevNorm, normalized));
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
  let activeTransactionCount = 0;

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
    if (order.status === 'cancelled') continue;
    activeTransactionCount += 1;
    if (order.isPriorityOrder) {
      totalPriorityOrders += 1;
    }
    for (const item of order.items || []) {
      if (item.prepStatus === 'empty') continue;
      const brandLabel = (item.brand || '').trim() || 'Umum';
      const brandKey = brandLabel.toLowerCase();
      const qty = Math.max(0, Number(item.quantity) || 0);
      const lineRev = Math.max(0, Number(item.lineTotal) ?? qty * (Number(item.unitPrice) || 0));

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
      totalTransactions: activeTransactionCount,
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

  const storeProducts = products.filter(
    (p) => (p.storeId ?? p.store_id) === storeId && p.isActive !== false
  );

  const rangedActivities = activities.filter((a) => a.storeId === storeId && inRange(a.createdAt));
  const rangedSearches = searches.filter((s) => s.storeId === storeId && inRange(s.createdAt));
  const rangedRatings = ratings.filter((r) => r.storeId === storeId && inRange(r.createdAt));
  const rangedLocalSales = localSales.filter((s) => s.storeId === storeId && inRange(s.createdAt));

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
    queryText?: string;
    resultCount?: number;
    createdAt: string;
  }> = [];

  if (isOnlineNow && isFirebaseConfigured) {
    const [fsOrders, fsReviews, fsActivities] = await Promise.all([
      fetchStoreOrdersFromFirestore(storeId),
      fetchStoreReviewsFromFirestore(storeId),
      fetchStoreActivityFromFirestore(storeId).catch(() => []),
    ]);
    for (const remoteOrder of fsOrders) {
      if (remoteOrder.receiptNumber && inRange(remoteOrder.createdAt)) {
        const prev = mergedOrdersMap.get(remoteOrder.receiptNumber);
        mergedOrdersMap.set(
          remoteOrder.receiptNumber,
          prev ? mergeDeviceOrderPair(prev, remoteOrder) : remoteOrder
        );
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
      .filter((a) => inRange(a.created_at) && a.event_type !== ('compare_ai' as string))
      .map((a) => ({
        sessionId: a.session_id,
        eventType: a.event_type as DeviceActivityRow['eventType'],
        productId: a.product_id ?? null,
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
            if (remoteOrder.receiptNumber) {
              const prev = mergedOrdersMap.get(remoteOrder.receiptNumber);
              mergedOrdersMap.set(
                remoteOrder.receiptNumber,
                prev ? mergeDeviceOrderPair(prev, remoteOrder) : remoteOrder
              );
            }
          }
        }
      }
    } catch {
      // Offline fallback
    }
  }
  const { brandSalesSummary, brandSalesReport } = aggregateBrandSalesClient(
    Array.from(mergedOrdersMap.values())
  );

  const sessionSet = new Set<string>();
  let totalProductViews = 0;
  const viewCountMap = new Map<number, number>();

  const remoteEventFingerprints = new Set(
    remoteActivitiesCounted.map(
      (a) => `${a.sessionId}:${a.eventType}:${a.productId || 0}:${a.createdAt.slice(0, 16)}`
    )
  );

  const applyActivityEvent = (
    sessionId: string,
    eventType: DeviceActivityRow['eventType'],
    productId: number | null
  ) => {
    if (eventType === 'app_session_start') {
      sessionSet.add(sessionId);
    } else if (eventType === 'product_view' && productId) {
      totalProductViews += 1;
      viewCountMap.set(productId, (viewCountMap.get(productId) || 0) + 1);
    }
  };

  for (const act of remoteActivitiesCounted) {
    applyActivityEvent(act.sessionId, act.eventType, act.productId);
  }

  for (const act of rangedActivities) {
    const fp = `${act.sessionId}:${act.eventType}:${act.productId || 0}:${act.createdAt.slice(0, 16)}`;
    if (remoteEventFingerprints.has(fp)) continue;
    applyActivityEvent(act.sessionId, act.eventType, act.productId);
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
    }))
    .sort((a, b) => b.viewCount - a.viewCount);

  return {
    filter,
    customDate,
    consumerActivity: {
      totalAppSessions: sessionSet.size,
      totalSearches: totalMergedSearches,
      totalProductViews,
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
  const tx = db.transaction([STORE_PRODUCTS], 'readonly');
  const products = (await reqToPromise(tx.objectStore(STORE_PRODUCTS).getAll())) as ProductRecord[];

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
    productCount: products.filter((p) => (p.storeId ?? p.store_id) === storeId && p.isActive !== false).length,
    videoCount: 0,
    bannerCount: 0,
    usedMB,
    quotaMB,
  };
}

export async function exportStoreBackupJson(store: StorePublicInfo): Promise<string> {
  const db = await openDeviceDb();
  const tx = db.transaction(
    [STORE_PRODUCTS, STORE_CATEGORIES, STORE_ACTIVITY, STORE_SEARCHES, STORE_RATINGS, STORE_SALES],
    'readonly'
  );
  const [products, categories, activities, searches, ratings, sales] = await Promise.all([
    reqToPromise(tx.objectStore(STORE_PRODUCTS).getAll()) as Promise<ProductRecord[]>,
    reqToPromise(tx.objectStore(STORE_CATEGORIES).getAll()) as Promise<DeviceStoreCategoryRow[]>,
    reqToPromise(tx.objectStore(STORE_ACTIVITY).getAll()) as Promise<DeviceActivityRow[]>,
    reqToPromise(tx.objectStore(STORE_SEARCHES).getAll()) as Promise<DeviceSearchRow[]>,
    reqToPromise(tx.objectStore(STORE_RATINGS).getAll()) as Promise<DeviceRatingRow[]>,
    reqToPromise(tx.objectStore(STORE_SALES).getAll()) as Promise<SalesOrderRecord[]>,
  ]);

  const customBg = await getDeviceCustomBackground(store.id);

  return JSON.stringify(
    {
      format: 'duluin-device-backup-v1',
      exportedAt: new Date().toISOString(),
      storeId: store.id,
      storeName: store.name,
      userId: store.userId,
      customBackgroundDataUrl: customBg || undefined,
      categories: categories.filter((c) => (c.storeId ?? c.store_id) === store.id),
      products: products.filter((p) => (p.storeId ?? p.store_id) === store.id),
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
  const parsed = JSON.parse(jsonText) as Record<string, unknown>;
  if (
    parsed?.format !== 'duluin-device-backup-v1' &&
    parsed?.format !== 'smart-baby-assistant-device-backup-v1'
  ) {
    throw new Error('Format file backup tidak dikenali.');
  }

  await clearStoreDataOnDevice();
  const db = await openDeviceDb();

  const categories = Array.isArray(parsed.categories)
    ? (parsed.categories as DeviceStoreCategoryRow[])
    : [];
  const products = Array.isArray(parsed.products) ? (parsed.products as ProductRecord[]) : [];
  const activities = Array.isArray(parsed.activities) ? (parsed.activities as DeviceActivityRow[]) : [];
  const searches = Array.isArray(parsed.searches) ? (parsed.searches as DeviceSearchRow[]) : [];
  const ratings = Array.isArray(parsed.ratings) ? (parsed.ratings as DeviceRatingRow[]) : [];
  const sales = Array.isArray(parsed.sales) ? (parsed.sales as SalesOrderRecord[]) : [];

  const tx = db.transaction(
    [STORE_PRODUCTS, STORE_CATEGORIES, STORE_ACTIVITY, STORE_SEARCHES, STORE_RATINGS, STORE_SALES],
    'readwrite'
  );
  for (const c of categories) {
    const slug = normalizeDeviceCategorySlug(c.slug, c.name);
    if (!slug) continue;
    tx.objectStore(STORE_CATEGORIES).put({
      ...c,
      id: `${store.id}:${slug}`,
      storeId: store.id,
      store_id: store.id,
      slug,
    });
  }
  for (const p of products) {
    tx.objectStore(STORE_PRODUCTS).put({ ...p, storeId: store.id, store_id: store.id });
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
    tx.objectStore(STORE_SALES).put({ ...rest, storeId: store.id, store_id: store.id });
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
    importedAds: 0,
  };
}
