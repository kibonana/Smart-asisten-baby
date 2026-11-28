import type {
  AdBannerRecord,
  AdVideoRecord,
  DeveloperStateRecord,
  DeveloperStoreBackupRow,
  DevTab,
  StoreAdminRecord,
} from '../types';

const DEV_DB_NAME = 'SmartBabyAssistantDevDB';
const DEV_DB_VERSION = 1;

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
  offlineAuth?: OfflineDevAuthVerifier;
}

export interface DeveloperDeviceAdVideoRow {
  slotNumber: number;
  blob: Blob;
  mimeType: string;
  durationSeconds: number;
  fileSizeBytes: number;
  createdAt: string;
  updatedAt: string;
}

export interface DeveloperDeviceAdBannerRow {
  slotNumber: number;
  blob: Blob;
  mimeType: string;
  fileSizeBytes: number;
  createdAt: string;
  updatedAt: string;
}

export interface DeveloperDeviceSnapshot {
  stores: StoreAdminRecord[];
  storeBackupRows: DeveloperStoreBackupRow[];
  videos: AdVideoRecord[];
  banners: AdBannerRecord[];
  state: DeveloperStateRecord;
  lastSyncedAt: string;
}

let devDbPromise: Promise<IDBDatabase> | null = null;
let activeDevMediaUrls: string[] = [];

export function revokeDevMediaUrls(): void {
  for (const url of activeDevMediaUrls) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore revoke error
    }
  }
  activeDevMediaUrls = [];
}

function trackDevObjectUrl(blob: Blob): string {
  const url = URL.createObjectURL(blob);
  activeDevMediaUrls.push(url);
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
      if (!db.objectStoreNames.contains(STORE_DEV_META)) {
        db.createObjectStore(STORE_DEV_META, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_DEV_STORES)) {
        db.createObjectStore(STORE_DEV_STORES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_DEV_BACKUP_ROWS)) {
        db.createObjectStore(STORE_DEV_BACKUP_ROWS, { keyPath: 'user_id' });
      }
      if (!db.objectStoreNames.contains(STORE_DEV_AD_VIDEOS)) {
        db.createObjectStore(STORE_DEV_AD_VIDEOS, { keyPath: 'slotNumber' });
      }
      if (!db.objectStoreNames.contains(STORE_DEV_AD_BANNERS)) {
        db.createObjectStore(STORE_DEV_AD_BANNERS, { keyPath: 'slotNumber' });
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
  state?: DeveloperStateRecord;
}): Promise<void> {
  const db = await openDevDb();

  // Fetch video & banner Blobs concurrently from server media endpoints so offline mode works cleanly
  const videoRows: DeveloperDeviceAdVideoRow[] = [];
  for (const v of payload.videos || []) {
    try {
      const resp = await fetch(v.videoUrl);
      if (resp.ok) {
        const blob = await resp.blob();
        videoRows.push({
          slotNumber: v.slotNumber,
          blob,
          mimeType: v.mimeType || blob.type || 'video/mp4',
          durationSeconds: v.durationSeconds,
          fileSizeBytes: blob.size || v.fileSizeBytes,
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
    try {
      const resp = await fetch(b.imageUrl);
      if (resp.ok) {
        const blob = await resp.blob();
        bannerRows.push({
          slotNumber: b.slotNumber,
          blob,
          mimeType: b.mimeType || blob.type || 'image/jpeg',
          fileSizeBytes: blob.size || b.fileSizeBytes,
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
  revokeDevMediaUrls();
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

  const videos: AdVideoRecord[] = (videoRows || [])
    .slice()
    .sort((a, b) => a.slotNumber - b.slotNumber)
    .map((v) => ({
      id: `dev-vid-${v.slotNumber}`,
      ownerType: 'developer',
      storeId: null,
      slotNumber: v.slotNumber,
      videoUrl: trackDevObjectUrl(v.blob),
      mimeType: v.mimeType,
      durationSeconds: v.durationSeconds,
      fileSizeBytes: v.fileSizeBytes,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    }));

  const banners: AdBannerRecord[] = (bannerRows || [])
    .slice()
    .sort((a, b) => a.slotNumber - b.slotNumber)
    .map((b) => ({
      id: `dev-ban-${b.slotNumber}`,
      ownerType: 'developer',
      storeId: null,
      slotNumber: b.slotNumber,
      imageUrl: trackDevObjectUrl(b.blob),
      mimeType: b.mimeType,
      fileSizeBytes: b.fileSizeBytes,
      createdAt: b.createdAt,
      updatedAt: b.updatedAt,
    }));

  const stores = (storeRows || []).slice().sort((a, b) => a.id - b.id);

  return {
    stores,
    storeBackupRows: backupRows || [],
    videos,
    banners,
    state: {
      lastTab: metaRow?.lastTab || 'pelanggan',
      lastActivityText: metaRow?.lastActivityText || '',
      lastUpdatedAt: metaRow?.lastUpdatedAt || '',
    },
    lastSyncedAt: metaRow?.lastSyncedAt || '',
  };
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
  return {
    videos: (videos || []).slice().sort((a, b) => a.slotNumber - b.slotNumber),
    banners: (banners || []).slice().sort((a, b) => a.slotNumber - b.slotNumber),
  };
}

export async function saveDevAdVideoToDevice(
  slotNumber: number,
  blob: Blob,
  mimeType: string,
  durationSeconds: number
): Promise<void> {
  const db = await openDevDb();
  const now = new Date().toISOString();
  const tx = db.transaction(STORE_DEV_AD_VIDEOS, 'readwrite');
  tx.objectStore(STORE_DEV_AD_VIDEOS).put({
    slotNumber,
    blob,
    mimeType: mimeType || blob.type || 'video/mp4',
    durationSeconds: Math.round(durationSeconds * 10) / 10,
    fileSizeBytes: blob.size,
    createdAt: now,
    updatedAt: now,
  });
  await txDone(tx);
}

export async function deleteDevAdVideoFromDevice(slotNumber: number): Promise<void> {
  const db = await openDevDb();
  const tx = db.transaction(STORE_DEV_AD_VIDEOS, 'readwrite');
  tx.objectStore(STORE_DEV_AD_VIDEOS).delete(slotNumber);
  await txDone(tx);
}

export async function saveDevAdBannerToDevice(
  slotNumber: number,
  blob: Blob,
  mimeType: string
): Promise<void> {
  const db = await openDevDb();
  const now = new Date().toISOString();
  const tx = db.transaction(STORE_DEV_AD_BANNERS, 'readwrite');
  tx.objectStore(STORE_DEV_AD_BANNERS).put({
    slotNumber,
    blob,
    mimeType: mimeType || blob.type || 'image/jpeg',
    fileSizeBytes: blob.size,
    createdAt: now,
    updatedAt: now,
  });
  await txDone(tx);
}

export async function deleteDevAdBannerFromDevice(slotNumber: number): Promise<void> {
  const db = await openDevDb();
  const tx = db.transaction(STORE_DEV_AD_BANNERS, 'readwrite');
  tx.objectStore(STORE_DEV_AD_BANNERS).delete(slotNumber);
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
    (videos || []).map(async (v) => ({
      slotNumber: v.slotNumber,
      mimeType: v.mimeType,
      durationSeconds: v.durationSeconds,
      dataUrl: await blobToDataUrl(v.blob),
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    }))
  );

  const serializedBanners = await Promise.all(
    (banners || []).map(async (b) => ({
      slotNumber: b.slotNumber,
      mimeType: b.mimeType,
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
    if (typeof v?.dataUrl === 'string') {
      const blob = await dataUrlToBlob(v.dataUrl, v.mimeType || 'video/mp4');
      videoRows.push({
        slotNumber: Number(v.slotNumber),
        blob,
        mimeType: v.mimeType || 'video/mp4',
        durationSeconds: Number(v.durationSeconds) || 0,
        fileSizeBytes: blob.size,
        createdAt: v.createdAt || new Date().toISOString(),
        updatedAt: v.updatedAt || new Date().toISOString(),
      });
    }
  }

  const bannerRows: DeveloperDeviceAdBannerRow[] = [];
  for (const b of rawBanners) {
    if (typeof b?.dataUrl === 'string') {
      const blob = await dataUrlToBlob(b.dataUrl, b.mimeType || 'image/jpeg');
      bannerRows.push({
        slotNumber: Number(b.slotNumber),
        blob,
        mimeType: b.mimeType || 'image/jpeg',
        fileSizeBytes: blob.size,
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

  const meta = await getDevMeta();
  await saveDevMeta({
    ...meta,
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
