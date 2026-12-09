import {
  MAX_AD_BRANDS,
  type AdBannerRecord,
  type AdBrandCampaignSummary,
  type AdVideoRecord,
  type DeveloperStateRecord,
  type DeveloperStoreBackupRow,
  type DevTab,
  type StoreAdminRecord,
} from '../types';
import {
  computeAdExpiryIsoClient,
  normalizeAdBrandKey,
  normalizeAdMonthsClient,
  resolveRecordBrandKey,
} from '../utils/adBrandUtils';

const DEV_DB_NAME = 'SmartBabyAssistantDevDB';
const DEV_DB_VERSION = 2;

const STORE_DEV_META = 'devMeta';
const STORE_DEV_STORES = 'devStores';
const STORE_DEV_BACKUP_ROWS = 'devBackupRows';
const STORE_DEV_AD_VIDEOS = 'devAdVideos';
const STORE_DEV_AD_BANNERS = 'devAdBanners';

interface OfflineDevAuthVerifier {
  userId: string;
  salt: string;
  hash: string;
  algo: 'pbkdf2' | 'iter-fnv';
}

export interface DeveloperDeviceMetaRecord {
  key: 'dev_profile';
  lastTab: DevTab;
  lastActivityText: string;
  lastUpdatedAt: string;
  lastSyncedAt: string;
  devAdBrands?: AdBrandCampaignSummary[];
  offlineAuth?: OfflineDevAuthVerifier;
}

export interface DeveloperDeviceAdVideoRow {
  adKey: string;
  brandKey: string;
  slotNumber: number;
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

export interface DeveloperDeviceAdBannerRow {
  adKey: string;
  brandKey: string;
  slotNumber: number;
  blob: Blob;
  mimeType: string;
  fileSizeBytes: number;
  brandName?: string;
  packageMonths?: number;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

function makeDevAdKey(brandKey: string, slotNumber: number): string {
  return `${normalizeAdBrandKey(brandKey)}::${slotNumber}`;
}

function normalizeDevMonths(months?: number): number {
  return normalizeAdMonthsClient(months);
}

function computeDevAdExpiryIso(months?: number): string {
  return computeAdExpiryIsoClient(months);
}

function isDevAdExpired(expiresAt?: string | null): boolean {
  if (!expiresAt) return false;
  const ts = Date.parse(expiresAt);
  return !Number.isNaN(ts) && ts <= Date.now();
}

export interface DeveloperDeviceSnapshot {
  stores: StoreAdminRecord[];
  storeBackupRows: DeveloperStoreBackupRow[];
  videos: AdVideoRecord[];
  banners: AdBannerRecord[];
  brands: AdBrandCampaignSummary[];
  state: DeveloperStateRecord;
  lastSyncedAt: string;
}

let devDbPromise: Promise<IDBDatabase> | null = null;
const devBlobUrlCache = new WeakMap<Blob, string>();
const devKeyedMediaUrls = new Map<string, string>();

export function revokeDevMediaUrls(): void {
  for (const url of devKeyedMediaUrls.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore revoke error
    }
  }
  devKeyedMediaUrls.clear();
}

function trackDevObjectUrl(blob: Blob, cacheKey?: string): string {
  if (cacheKey) {
    const existingKeyed = devKeyedMediaUrls.get(cacheKey);
    if (existingKeyed) {
      devBlobUrlCache.set(blob, existingKeyed);
      return existingKeyed;
    }
  }
  const cached = devBlobUrlCache.get(blob);
  if (cached) {
    if (cacheKey) devKeyedMediaUrls.set(cacheKey, cached);
    return cached;
  }
  const url = URL.createObjectURL(blob);
  devBlobUrlCache.set(blob, url);
  if (cacheKey) {
    devKeyedMediaUrls.set(cacheKey, url);
  }
  return url;
}

function openDevDb(): Promise<IDBDatabase> {
  if (devDbPromise) return devDbPromise;
  devDbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Penyimpanan perangkat Pengembang (IndexedDB) tidak didukung.'));
      return;
    }
    const req = indexedDB.open(DEV_DB_NAME, DEV_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      const upgradeTx = req.transaction;
      if (!db.objectStoreNames.contains(STORE_DEV_META)) {
        db.createObjectStore(STORE_DEV_META, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_DEV_STORES)) {
        db.createObjectStore(STORE_DEV_STORES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_DEV_BACKUP_ROWS)) {
        db.createObjectStore(STORE_DEV_BACKUP_ROWS, { keyPath: 'user_id' });
      }
      for (const adStoreName of [STORE_DEV_AD_VIDEOS, STORE_DEV_AD_BANNERS]) {
        if (db.objectStoreNames.contains(adStoreName) && upgradeTx) {
          const existingOs = upgradeTx.objectStore(adStoreName);
          if (existingOs.keyPath !== 'adKey') {
            const readReq = existingOs.getAll();
            readReq.onsuccess = () => {
              const rows = Array.isArray(readReq.result) ? readReq.result : [];
              db.deleteObjectStore(adStoreName);
              const nextOs = db.createObjectStore(adStoreName, { keyPath: 'adKey' });
              for (const row of rows as Array<Record<string, unknown>>) {
                const slot = Number(row.slotNumber) || 1;
                const bKey = normalizeAdBrandKey(
                  typeof row.brandKey === 'string' ? row.brandKey : undefined,
                  typeof row.brandName === 'string' ? row.brandName : undefined
                );
                nextOs.put({
                  ...row,
                  brandKey: bKey,
                  adKey: makeDevAdKey(bKey, slot),
                });
              }
            };
          }
        } else if (!db.objectStoreNames.contains(adStoreName)) {
          db.createObjectStore(adStoreName, { keyPath: 'adKey' });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error || new Error('Gagal membuka penyimpanan perangkat Pengembang.'));
  });
  return devDbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Operasi penyimpanan Pengembang gagal.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Transaksi penyimpanan Pengembang gagal.'));
    tx.onabort = () =>
      reject(tx.error || new Error('Transaksi penyimpanan Pengembang dibatalkan.'));
  });
}

async function getDevMeta(): Promise<DeveloperDeviceMetaRecord> {
  const db = await openDevDb();
  const tx = db.transaction(STORE_DEV_META, 'readonly');
  const existing = (await reqToPromise(tx.objectStore(STORE_DEV_META).get('dev_profile'))) as
    | DeveloperDeviceMetaRecord
    | undefined;
  if (existing) return existing;
  return {
    key: 'dev_profile',
    lastTab: 'pelanggan',
    lastActivityText: '',
    lastUpdatedAt: new Date(0).toISOString(),
    lastSyncedAt: '',
  };
}

async function saveDevMeta(meta: DeveloperDeviceMetaRecord): Promise<void> {
  const db = await openDevDb();
  const tx = db.transaction(STORE_DEV_META, 'readwrite');
  tx.objectStore(STORE_DEV_META).put({ ...meta, key: 'dev_profile' });
  await txDone(tx);
}

// --- SALTED PBKDF2 OFFLINE VERIFIER FOR DEVELOPER DEVICE ---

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

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function saveOfflineDevVerifier(plainPassword: string): Promise<void> {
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
  const hash = await computeSaltedVerifier(plainPassword.trim(), salt, algo);

  const meta = await getDevMeta();
  await saveDevMeta({
    ...meta,
    offlineAuth: {
      userId: '280308',
      salt,
      hash,
      algo,
    },
  });
}

export async function verifyOfflineDevLogin(
  userId: string,
  password: string
): Promise<{ ok: boolean; error?: string }> {
  if (userId.trim() !== '280308') {
    return { ok: false, error: 'User ID Pengembang tidak sesuai.' };
  }
  const meta = await getDevMeta();
  if (!meta.offlineAuth || meta.offlineAuth.userId !== '280308') {
    return {
      ok: false,
      error:
        'Akun Pengembang belum pernah login online di perangkat ini. Sambungkan internet saat login pertama kali.',
    };
  }
  const computed = await computeSaltedVerifier(
    password.trim(),
    meta.offlineAuth.salt,
    meta.offlineAuth.algo
  );
  if (!constantTimeEquals(computed, meta.offlineAuth.hash)) {
    return { ok: false, error: 'Password Pengembang salah.' };
  }
  return { ok: true };
}

// --- DEVELOPER ACTIVITY & MEDIA SYNC ON DEVELOPER DEVICE ---

export async function recordLocalDeveloperActivity(
  lastTab: DevTab,
  lastActivityText: string,
  lastUpdatedAt?: string
): Promise<DeveloperStateRecord> {
  const meta = await getDevMeta();
  const nextUpdated = lastUpdatedAt || new Date().toISOString();
  await saveDevMeta({
    ...meta,
    lastTab,
    lastActivityText,
    lastUpdatedAt: nextUpdated,
  });
  return {
    lastTab,
    lastActivityText,
    lastUpdatedAt: nextUpdated,
  };
}

export async function syncDeveloperDataToDevice(payload: {
  stores: StoreAdminRecord[];
  storeBackupRows: DeveloperStoreBackupRow[];
  videos: AdVideoRecord[];
  banners: AdBannerRecord[];
  brands?: AdBrandCampaignSummary[];
  state?: DeveloperStateRecord;
}): Promise<void> {
  const db = await openDevDb();

  // Fetch video & banner Blobs concurrently from server media endpoints so offline mode works cleanly
  const videoRows: DeveloperDeviceAdVideoRow[] = [];
  for (const v of payload.videos || []) {
    if (isDevAdExpired(v.expiresAt)) continue;
    try {
      const resp = await fetch(v.videoUrl);
      if (resp.ok) {
        const blob = await resp.blob();
        const bKey = resolveRecordBrandKey(v);
        videoRows.push({
          adKey: makeDevAdKey(bKey, v.slotNumber),
          brandKey: bKey,
          slotNumber: v.slotNumber,
          blob,
          mimeType: v.mimeType || blob.type || 'video/mp4',
          durationSeconds: v.durationSeconds,
          fileSizeBytes: blob.size || v.fileSizeBytes,
          brandName: v.brandName || '',
          packageMonths: normalizeDevMonths(v.packageMonths),
          expiresAt: v.expiresAt || null,
          createdAt: v.createdAt,
          updatedAt: v.updatedAt,
        });
      }
    } catch {
      // keep going if a single media fetch temporarily fails
    }
  }

  const bannerRows: DeveloperDeviceAdBannerRow[] = [];
  for (const b of payload.banners || []) {
    if (isDevAdExpired(b.expiresAt)) continue;
    try {
      const resp = await fetch(b.imageUrl);
      if (resp.ok) {
        const blob = await resp.blob();
        const bKey = resolveRecordBrandKey(b);
        bannerRows.push({
          adKey: makeDevAdKey(bKey, b.slotNumber),
          brandKey: bKey,
          slotNumber: b.slotNumber,
          blob,
          mimeType: b.mimeType || blob.type || 'image/jpeg',
          fileSizeBytes: blob.size || b.fileSizeBytes,
          brandName: b.brandName || '',
          packageMonths: normalizeDevMonths(b.packageMonths),
          expiresAt: b.expiresAt || null,
          createdAt: b.createdAt,
          updatedAt: b.updatedAt,
        });
      }
    } catch {
      // keep going
    }
  }

  const tx = db.transaction(
    [STORE_DEV_STORES, STORE_DEV_BACKUP_ROWS, STORE_DEV_AD_VIDEOS, STORE_DEV_AD_BANNERS],
    'readwrite'
  );

  const storesOs = tx.objectStore(STORE_DEV_STORES);
  storesOs.clear();
  for (const s of payload.stores || []) {
    storesOs.put(s);
  }

  const backupOs = tx.objectStore(STORE_DEV_BACKUP_ROWS);
  backupOs.clear();
  for (const r of payload.storeBackupRows || []) {
    backupOs.put(r);
  }

  const videoOs = tx.objectStore(STORE_DEV_AD_VIDEOS);
  videoOs.clear();
  for (const vr of videoRows) {
    videoOs.put(vr);
  }

  const bannerOs = tx.objectStore(STORE_DEV_AD_BANNERS);
  bannerOs.clear();
  for (const br of bannerRows) {
    bannerOs.put(br);
  }

  await txDone(tx);

  const meta = await getDevMeta();
  const nextState = payload.state;
  const localTime = Date.parse(meta.lastUpdatedAt || '') || 0;
  const serverTime = Date.parse(nextState?.lastUpdatedAt || '') || 0;

  await saveDevMeta({
    ...meta,
    devAdBrands: Array.isArray(payload.brands) ? payload.brands : meta.devAdBrands || [],
    lastTab:
      nextState && serverTime >= localTime ? nextState.lastTab : meta.lastTab || 'pelanggan',
    lastActivityText:
      nextState && serverTime >= localTime
        ? nextState.lastActivityText
        : meta.lastActivityText || '',
    lastUpdatedAt:
      nextState && serverTime >= localTime
        ? nextState.lastUpdatedAt
        : meta.lastUpdatedAt || new Date().toISOString(),
    lastSyncedAt: new Date().toISOString(),
  });
}

export async function loadDeveloperDeviceSnapshot(): Promise<DeveloperDeviceSnapshot> {
  const db = await openDevDb();
  const tx = db.transaction(
    [
      STORE_DEV_META,
      STORE_DEV_STORES,
      STORE_DEV_BACKUP_ROWS,
      STORE_DEV_AD_VIDEOS,
      STORE_DEV_AD_BANNERS,
    ],
    'readonly'
  );

  const [metaRow, storeRows, backupRows, videoRows, bannerRows] = await Promise.all([
    reqToPromise(tx.objectStore(STORE_DEV_META).get('dev_profile')) as Promise<
      DeveloperDeviceMetaRecord | undefined
    >,
    reqToPromise(tx.objectStore(STORE_DEV_STORES).getAll()) as Promise<StoreAdminRecord[]>,
    reqToPromise(tx.objectStore(STORE_DEV_BACKUP_ROWS).getAll()) as Promise<
      DeveloperStoreBackupRow[]
    >,
    reqToPromise(tx.objectStore(STORE_DEV_AD_VIDEOS).getAll()) as Promise<
      DeveloperDeviceAdVideoRow[]
    >,
    reqToPromise(tx.objectStore(STORE_DEV_AD_BANNERS).getAll()) as Promise<
      DeveloperDeviceAdBannerRow[]
    >,
  ]);

  const expiredVideoKeys = (videoRows || [])
    .filter((v) => isDevAdExpired(v.expiresAt))
    .map((v) => v.adKey || makeDevAdKey(normalizeAdBrandKey(v.brandKey, v.brandName), v.slotNumber));
  const expiredBannerKeys = (bannerRows || [])
    .filter((b) => isDevAdExpired(b.expiresAt))
    .map((b) => b.adKey || makeDevAdKey(normalizeAdBrandKey(b.brandKey, b.brandName), b.slotNumber));

  if (expiredVideoKeys.length > 0 || expiredBannerKeys.length > 0) {
    const cleanTx = db.transaction([STORE_DEV_AD_VIDEOS, STORE_DEV_AD_BANNERS], 'readwrite');
    const vidOs = cleanTx.objectStore(STORE_DEV_AD_VIDEOS);
    for (const k of expiredVideoKeys) vidOs.delete(k);
    const banOs = cleanTx.objectStore(STORE_DEV_AD_BANNERS);
    for (const k of expiredBannerKeys) banOs.delete(k);
    await txDone(cleanTx);
  }

  const videos: AdVideoRecord[] = (videoRows || [])
    .filter((v) => !isDevAdExpired(v.expiresAt))
    .slice()
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber)
    .map((v) => {
      const bKey = normalizeAdBrandKey(v.brandKey, v.brandName);
      return {
        id: `dev-vid-${bKey}-${v.slotNumber}`,
        ownerType: 'developer',
        storeId: null,
        slotNumber: v.slotNumber,
        videoUrl: trackDevObjectUrl(v.blob, `dev-vid-${bKey}-${v.slotNumber}-${v.updatedAt}`),
        mimeType: v.mimeType,
        durationSeconds: v.durationSeconds,
        fileSizeBytes: v.fileSizeBytes,
        brandKey: bKey,
        brandName: v.brandName || '',
        packageMonths: normalizeDevMonths(v.packageMonths),
        expiresAt: v.expiresAt || null,
        createdAt: v.createdAt,
        updatedAt: v.updatedAt,
      };
    });

  const banners: AdBannerRecord[] = (bannerRows || [])
    .filter((b) => !isDevAdExpired(b.expiresAt))
    .slice()
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber)
    .map((b) => {
      const bKey = normalizeAdBrandKey(b.brandKey, b.brandName);
      return {
        id: `dev-ban-${bKey}-${b.slotNumber}`,
        ownerType: 'developer',
        storeId: null,
        slotNumber: b.slotNumber,
        imageUrl: trackDevObjectUrl(b.blob, `dev-ban-${bKey}-${b.slotNumber}-${b.updatedAt}`),
        mimeType: b.mimeType,
        fileSizeBytes: b.fileSizeBytes,
        brandKey: bKey,
        brandName: b.brandName || '',
        packageMonths: normalizeDevMonths(b.packageMonths),
        expiresAt: b.expiresAt || null,
        createdAt: b.createdAt,
        updatedAt: b.updatedAt,
      };
    });

  const stores = (storeRows || []).slice().sort((a, b) => a.id - b.id);
  const activeBrands = (metaRow?.devAdBrands || []).filter((c) => !isDevAdExpired(c.expiresAt));

  return {
    stores,
    storeBackupRows: backupRows || [],
    videos,
    banners,
    brands: activeBrands,
    state: {
      lastTab: metaRow?.lastTab || 'pelanggan',
      lastActivityText: metaRow?.lastActivityText || '',
      lastUpdatedAt: metaRow?.lastUpdatedAt || '',
    },
    lastSyncedAt: metaRow?.lastSyncedAt || '',
  };
}

export async function findDevBackupRowByUserId(
  userId: string
): Promise<DeveloperStoreBackupRow | null> {
  const target = userId.trim().toLowerCase();
  if (!target) return null;
  try {
    const db = await openDevDb();
    const tx = db.transaction(STORE_DEV_BACKUP_ROWS, 'readonly');
    const rows = (await reqToPromise(
      tx.objectStore(STORE_DEV_BACKUP_ROWS).getAll()
    )) as DeveloperStoreBackupRow[];
    const match = (rows || []).find(
      (r) =>
        (typeof r?.user_id === 'string' && r.user_id.trim().toLowerCase() === target) ||
        (typeof r?.owner_user_id === 'string' && r.owner_user_id.trim().toLowerCase() === target)
    );
    return match || null;
  } catch {
    return null;
  }
}

export async function getDevMediaBlobsForRestore(): Promise<{
  videos: DeveloperDeviceAdVideoRow[];
  banners: DeveloperDeviceAdBannerRow[];
}> {
  const db = await openDevDb();
  const tx = db.transaction([STORE_DEV_AD_VIDEOS, STORE_DEV_AD_BANNERS], 'readonly');
  const [videos, banners] = await Promise.all([
    reqToPromise(tx.objectStore(STORE_DEV_AD_VIDEOS).getAll()) as Promise<
      DeveloperDeviceAdVideoRow[]
    >,
    reqToPromise(tx.objectStore(STORE_DEV_AD_BANNERS).getAll()) as Promise<
      DeveloperDeviceAdBannerRow[]
    >,
  ]);
  const activeVideos = (videos || []).filter((v) => !isDevAdExpired(v.expiresAt));
  const activeBanners = (banners || []).filter((b) => !isDevAdExpired(b.expiresAt));

  return {
    videos: activeVideos
      .slice()
      .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber),
    banners: activeBanners
      .slice()
      .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber),
  };
}

async function assertDevBrandCapacity(brandKey: string): Promise<void> {
  const snapshot = await loadDeveloperDeviceSnapshot();
  const existingKeys = new Set<string>();
  for (const c of snapshot.brands) existingKeys.add(normalizeAdBrandKey(c.brandKey, c.brandName));
  for (const v of snapshot.videos) existingKeys.add(resolveRecordBrandKey(v));
  for (const b of snapshot.banners) existingKeys.add(resolveRecordBrandKey(b));
  const target = normalizeAdBrandKey(brandKey);
  if (!existingKeys.has(target) && existingKeys.size >= MAX_AD_BRANDS) {
    throw new Error(`Maksimal ${MAX_AD_BRANDS} brand iklan aktif secara bersamaan.`);
  }
}

export async function saveDevAdBrandCampaignToDevice(input: {
  brandKey?: string;
  brandName: string;
  packageMonths?: number;
  expiresAt?: string | null;
}): Promise<{
  campaign: AdBrandCampaignSummary;
  updatedVideos: AdVideoRecord[];
  updatedBanners: AdBannerRecord[];
}> {
  const cleanName = input.brandName.trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Nama brand wajib diisi.');
  }
  const bKey = normalizeAdBrandKey(input.brandKey, cleanName);
  await assertDevBrandCapacity(bKey);

  const packageMonths = normalizeDevMonths(input.packageMonths);
  const expiresAt = input.expiresAt || computeDevAdExpiryIso(packageMonths);
  const now = new Date().toISOString();

  const db = await openDevDb();
  const tx = db.transaction([STORE_DEV_AD_VIDEOS, STORE_DEV_AD_BANNERS], 'readwrite');
  const vOs = tx.objectStore(STORE_DEV_AD_VIDEOS);
  const bOs = tx.objectStore(STORE_DEV_AD_BANNERS);

  const [allV, allB] = await Promise.all([
    reqToPromise(vOs.getAll()) as Promise<DeveloperDeviceAdVideoRow[]>,
    reqToPromise(bOs.getAll()) as Promise<DeveloperDeviceAdBannerRow[]>,
  ]);

  let vCount = 0;
  for (const v of allV) {
    const rowBKey = normalizeAdBrandKey(v.brandKey, v.brandName);
    if (rowBKey === bKey && !isDevAdExpired(v.expiresAt)) {
      vCount += 1;
      vOs.put({
        ...v,
        adKey: makeDevAdKey(bKey, v.slotNumber),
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
    const rowBKey = normalizeAdBrandKey(b.brandKey, b.brandName);
    if (rowBKey === bKey && !isDevAdExpired(b.expiresAt)) {
      bCount += 1;
      bOs.put({
        ...b,
        adKey: makeDevAdKey(bKey, b.slotNumber),
        brandKey: bKey,
        brandName: cleanName,
        packageMonths,
        expiresAt,
        updatedAt: now,
      });
    }
  }

  await txDone(tx);

  const meta = await getDevMeta();
  const prevList = (meta.devAdBrands || []).filter(
    (c) => normalizeAdBrandKey(c.brandKey, c.brandName) !== bKey && !isDevAdExpired(c.expiresAt)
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
  await saveDevMeta({
    ...meta,
    devAdBrands: [...prevList, campaign].slice(0, MAX_AD_BRANDS),
  });

  const snap = await loadDeveloperDeviceSnapshot();
  return {
    campaign,
    updatedVideos: snap.videos.filter((v) => resolveRecordBrandKey(v) === bKey),
    updatedBanners: snap.banners.filter((b) => resolveRecordBrandKey(b) === bKey),
  };
}

export async function deleteDevAdBrandCampaignFromDevice(
  brandKey: string
): Promise<{ videoSlots: number[]; bannerSlots: number[] }> {
  const bKey = normalizeAdBrandKey(brandKey);
  const db = await openDevDb();
  const tx = db.transaction([STORE_DEV_AD_VIDEOS, STORE_DEV_AD_BANNERS], 'readwrite');
  const vOs = tx.objectStore(STORE_DEV_AD_VIDEOS);
  const bOs = tx.objectStore(STORE_DEV_AD_BANNERS);

  const [allV, allB] = await Promise.all([
    reqToPromise(vOs.getAll()) as Promise<DeveloperDeviceAdVideoRow[]>,
    reqToPromise(bOs.getAll()) as Promise<DeveloperDeviceAdBannerRow[]>,
  ]);

  const videoSlots: number[] = [];
  for (const v of allV) {
    if (normalizeAdBrandKey(v.brandKey, v.brandName) === bKey) {
      videoSlots.push(v.slotNumber);
      vOs.delete(v.adKey || makeDevAdKey(bKey, v.slotNumber));
    }
  }

  const bannerSlots: number[] = [];
  for (const b of allB) {
    if (normalizeAdBrandKey(b.brandKey, b.brandName) === bKey) {
      bannerSlots.push(b.slotNumber);
      bOs.delete(b.adKey || makeDevAdKey(bKey, b.slotNumber));
    }
  }

  await txDone(tx);

  const meta = await getDevMeta();
  await saveDevMeta({
    ...meta,
    devAdBrands: (meta.devAdBrands || []).filter(
      (c) => normalizeAdBrandKey(c.brandKey, c.brandName) !== bKey
    ),
  });

  return { videoSlots, bannerSlots };
}

export async function saveDevAdVideoToDevice(
  slotNumber: number,
  blob: Blob,
  mimeType: string,
  durationSeconds: number,
  options?: { brandKey?: string; brandName?: string; packageMonths?: number; expiresAt?: string | null }
): Promise<AdVideoRecord> {
  const brandName = (options?.brandName || '').trim().slice(0, 80);
  const bKey = normalizeAdBrandKey(options?.brandKey, brandName);
  await assertDevBrandCapacity(bKey);

  const adKey = makeDevAdKey(bKey, slotNumber);
  const db = await openDevDb();
  const now = new Date().toISOString();
  const packageMonths = normalizeDevMonths(options?.packageMonths);
  const expiresAt = options?.expiresAt || computeDevAdExpiryIso(packageMonths);

  const resolvedMime = mimeType || blob.type || 'video/mp4';
  const storedBlob = new Blob([await blob.arrayBuffer()], { type: resolvedMime });

  const row: DeveloperDeviceAdVideoRow = {
    adKey,
    brandKey: bKey,
    slotNumber,
    blob: storedBlob,
    mimeType: resolvedMime,
    durationSeconds: Math.round(durationSeconds * 10) / 10,
    fileSizeBytes: storedBlob.size,
    brandName,
    packageMonths,
    expiresAt,
    createdAt: now,
    updatedAt: now,
  };

  const tx = db.transaction(STORE_DEV_AD_VIDEOS, 'readwrite');
  tx.objectStore(STORE_DEV_AD_VIDEOS).put(row);
  await txDone(tx);

  return {
    id: `dev-vid-${bKey}-${slotNumber}`,
    ownerType: 'developer',
    storeId: null,
    slotNumber,
    videoUrl: trackDevObjectUrl(storedBlob, `dev-vid-${bKey}-${slotNumber}-${now}`),
    mimeType: row.mimeType,
    durationSeconds: row.durationSeconds,
    fileSizeBytes: row.fileSizeBytes,
    brandKey: bKey,
    brandName,
    packageMonths,
    expiresAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function deleteDevAdVideoFromDevice(
  slotNumber: number,
  brandKey = 'default'
): Promise<void> {
  const db = await openDevDb();
  const tx = db.transaction(STORE_DEV_AD_VIDEOS, 'readwrite');
  tx.objectStore(STORE_DEV_AD_VIDEOS).delete(makeDevAdKey(brandKey, slotNumber));
  await txDone(tx);
}

export async function saveDevAdBannerToDevice(
  slotNumber: number,
  blob: Blob,
  mimeType: string,
  options?: { brandKey?: string; brandName?: string; packageMonths?: number; expiresAt?: string | null }
): Promise<AdBannerRecord> {
  const brandName = (options?.brandName || '').trim().slice(0, 80);
  const bKey = normalizeAdBrandKey(options?.brandKey, brandName);
  await assertDevBrandCapacity(bKey);

  const adKey = makeDevAdKey(bKey, slotNumber);
  const db = await openDevDb();
  const now = new Date().toISOString();
  const packageMonths = normalizeDevMonths(options?.packageMonths);
  const expiresAt = options?.expiresAt || computeDevAdExpiryIso(packageMonths);

  const resolvedMime = mimeType || blob.type || 'image/jpeg';
  const storedBlob = new Blob([await blob.arrayBuffer()], { type: resolvedMime });

  const row: DeveloperDeviceAdBannerRow = {
    adKey,
    brandKey: bKey,
    slotNumber,
    blob: storedBlob,
    mimeType: resolvedMime,
    fileSizeBytes: storedBlob.size,
    brandName,
    packageMonths,
    expiresAt,
    createdAt: now,
    updatedAt: now,
  };

  const tx = db.transaction(STORE_DEV_AD_BANNERS, 'readwrite');
  tx.objectStore(STORE_DEV_AD_BANNERS).put(row);
  await txDone(tx);

  return {
    id: `dev-ban-${bKey}-${slotNumber}`,
    ownerType: 'developer',
    storeId: null,
    slotNumber,
    imageUrl: trackDevObjectUrl(storedBlob, `dev-ban-${bKey}-${slotNumber}-${now}`),
    mimeType: row.mimeType,
    fileSizeBytes: row.fileSizeBytes,
    brandKey: bKey,
    brandName,
    packageMonths,
    expiresAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function deleteDevAdBannerFromDevice(
  slotNumber: number,
  brandKey = 'default'
): Promise<void> {
  const db = await openDevDb();
  const tx = db.transaction(STORE_DEV_AD_BANNERS, 'readwrite');
  tx.objectStore(STORE_DEV_AD_BANNERS).delete(makeDevAdKey(brandKey, slotNumber));
  await txDone(tx);
}

// --- MANUAL JSON BACKUP / RESTORE ACROSS DEVELOPER DEVICES ---

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca media pengembang.'));
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string, fallbackMime: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  if (!blob.type && fallbackMime) {
    return blob.slice(0, blob.size, fallbackMime);
  }
  return blob;
}

export async function exportDeveloperBackupJson(): Promise<string> {
  const db = await openDevDb();
  const tx = db.transaction(
    [
      STORE_DEV_META,
      STORE_DEV_STORES,
      STORE_DEV_BACKUP_ROWS,
      STORE_DEV_AD_VIDEOS,
      STORE_DEV_AD_BANNERS,
    ],
    'readonly'
  );

  const [meta, stores, backupRows, videos, banners] = await Promise.all([
    reqToPromise(tx.objectStore(STORE_DEV_META).get('dev_profile')) as Promise<
      DeveloperDeviceMetaRecord | undefined
    >,
    reqToPromise(tx.objectStore(STORE_DEV_STORES).getAll()) as Promise<StoreAdminRecord[]>,
    reqToPromise(tx.objectStore(STORE_DEV_BACKUP_ROWS).getAll()) as Promise<
      DeveloperStoreBackupRow[]
    >,
    reqToPromise(tx.objectStore(STORE_DEV_AD_VIDEOS).getAll()) as Promise<
      DeveloperDeviceAdVideoRow[]
    >,
    reqToPromise(tx.objectStore(STORE_DEV_AD_BANNERS).getAll()) as Promise<
      DeveloperDeviceAdBannerRow[]
    >,
  ]);

  const serializedVideos = await Promise.all(
    (videos || [])
      .filter((v) => !isDevAdExpired(v.expiresAt))
      .map(async (v) => ({
        brandKey: normalizeAdBrandKey(v.brandKey, v.brandName),
        slotNumber: v.slotNumber,
        mimeType: v.mimeType,
        durationSeconds: v.durationSeconds,
        brandName: v.brandName || '',
        packageMonths: normalizeDevMonths(v.packageMonths),
        expiresAt: v.expiresAt || null,
        dataUrl: await blobToDataUrl(v.blob),
        createdAt: v.createdAt,
        updatedAt: v.updatedAt,
      }))
  );

  const serializedBanners = await Promise.all(
    (banners || [])
      .filter((b) => !isDevAdExpired(b.expiresAt))
      .map(async (b) => ({
        brandKey: normalizeAdBrandKey(b.brandKey, b.brandName),
        slotNumber: b.slotNumber,
        mimeType: b.mimeType,
        brandName: b.brandName || '',
        packageMonths: normalizeDevMonths(b.packageMonths),
        expiresAt: b.expiresAt || null,
        dataUrl: await blobToDataUrl(b.blob),
        createdAt: b.createdAt,
        updatedAt: b.updatedAt,
      }))
  );

  return JSON.stringify(
    {
      format: 'smart-baby-assistant-developer-backup-v1',
      exportedAt: new Date().toISOString(),
      state: {
        lastTab: meta?.lastTab || 'pelanggan',
        lastActivityText: meta?.lastActivityText || '',
        lastUpdatedAt: meta?.lastUpdatedAt || new Date().toISOString(),
      },
      stores: stores || [],
      storeBackupRows: backupRows || [],
      adBrands: (meta?.devAdBrands || []).filter((c) => !isDevAdExpired(c.expiresAt)),
      adVideos: serializedVideos,
      adBanners: serializedBanners,
    },
    null,
    2
  );
}

export async function importDeveloperBackupJson(jsonText: string): Promise<{
  storesCount: number;
  mediaCount: number;
  state: DeveloperStateRecord;
  backupRows: DeveloperStoreBackupRow[];
}> {
  const parsed = JSON.parse(jsonText) as Record<string, any>;
  if (parsed?.format !== 'smart-baby-assistant-developer-backup-v1') {
    throw new Error('Format file backup Pengembang tidak dikenali.');
  }

  const stores = Array.isArray(parsed.stores) ? (parsed.stores as StoreAdminRecord[]) : [];
  const backupRows = Array.isArray(parsed.storeBackupRows)
    ? (parsed.storeBackupRows as DeveloperStoreBackupRow[])
    : [];
  const rawVideos = Array.isArray(parsed.adVideos) ? parsed.adVideos : [];
  const rawBanners = Array.isArray(parsed.adBanners) ? parsed.adBanners : [];

  const videoRows: DeveloperDeviceAdVideoRow[] = [];
  for (const v of rawVideos) {
    if (typeof v?.dataUrl === 'string' && !isDevAdExpired(v.expiresAt)) {
      const blob = await dataUrlToBlob(v.dataUrl, v.mimeType || 'video/mp4');
      const slot = Number(v.slotNumber);
      const bKey = normalizeAdBrandKey(v.brandKey, v.brandName);
      videoRows.push({
        adKey: makeDevAdKey(bKey, slot),
        brandKey: bKey,
        slotNumber: slot,
        blob,
        mimeType: v.mimeType || 'video/mp4',
        durationSeconds: Number(v.durationSeconds) || 0,
        fileSizeBytes: blob.size,
        brandName: typeof v.brandName === 'string' ? v.brandName : '',
        packageMonths: normalizeDevMonths(v.packageMonths),
        expiresAt: typeof v.expiresAt === 'string' ? v.expiresAt : null,
        createdAt: v.createdAt || new Date().toISOString(),
        updatedAt: v.updatedAt || new Date().toISOString(),
      });
    }
  }

  const bannerRows: DeveloperDeviceAdBannerRow[] = [];
  for (const b of rawBanners) {
    if (typeof b?.dataUrl === 'string' && !isDevAdExpired(b.expiresAt)) {
      const blob = await dataUrlToBlob(b.dataUrl, b.mimeType || 'image/jpeg');
      const slot = Number(b.slotNumber);
      const bKey = normalizeAdBrandKey(b.brandKey, b.brandName);
      bannerRows.push({
        adKey: makeDevAdKey(bKey, slot),
        brandKey: bKey,
        slotNumber: slot,
        blob,
        mimeType: b.mimeType || 'image/jpeg',
        fileSizeBytes: blob.size,
        brandName: typeof b.brandName === 'string' ? b.brandName : '',
        packageMonths: normalizeDevMonths(b.packageMonths),
        expiresAt: typeof b.expiresAt === 'string' ? b.expiresAt : null,
        createdAt: b.createdAt || new Date().toISOString(),
        updatedAt: b.updatedAt || new Date().toISOString(),
      });
    }
  }

  const db = await openDevDb();
  const tx = db.transaction(
    [STORE_DEV_STORES, STORE_DEV_BACKUP_ROWS, STORE_DEV_AD_VIDEOS, STORE_DEV_AD_BANNERS],
    'readwrite'
  );
  tx.objectStore(STORE_DEV_STORES).clear();
  for (const s of stores) tx.objectStore(STORE_DEV_STORES).put(s);

  tx.objectStore(STORE_DEV_BACKUP_ROWS).clear();
  for (const r of backupRows) tx.objectStore(STORE_DEV_BACKUP_ROWS).put(r);

  tx.objectStore(STORE_DEV_AD_VIDEOS).clear();
  for (const vr of videoRows) tx.objectStore(STORE_DEV_AD_VIDEOS).put(vr);

  tx.objectStore(STORE_DEV_AD_BANNERS).clear();
  for (const br of bannerRows) tx.objectStore(STORE_DEV_AD_BANNERS).put(br);
  await txDone(tx);

  const importedState: DeveloperStateRecord = {
    lastTab: parsed.state?.lastTab || 'pelanggan',
    lastActivityText:
      parsed.state?.lastActivityText || `Memulihkan backup Pengembang (${stores.length} toko)`,
    lastUpdatedAt: parsed.state?.lastUpdatedAt || new Date().toISOString(),
  };

  const importedAdBrands = Array.isArray(parsed.adBrands)
    ? (parsed.adBrands as AdBrandCampaignSummary[]).filter((c) => !isDevAdExpired(c.expiresAt))
    : [];

  const meta = await getDevMeta();
  await saveDevMeta({
    ...meta,
    devAdBrands: importedAdBrands,
    lastTab: importedState.lastTab,
    lastActivityText: importedState.lastActivityText,
    lastUpdatedAt: importedState.lastUpdatedAt,
    lastSyncedAt: new Date().toISOString(),
  });

  return {
    storesCount: backupRows.length || stores.length,
    mediaCount: videoRows.length + bannerRows.length,
    state: importedState,
    backupRows,
  };
}
