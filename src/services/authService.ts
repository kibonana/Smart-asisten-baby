import type { ProductRecord, SalesAccountRecord, StorePublicInfo } from '../types';
import {
  saveOfflineOwnerVerifier,
  saveOfflineStoreVerifier,
  verifyOfflineOwnerLogin,
  verifyOfflineStoreLogin,
} from '../storage/deviceStoreDb';
import {
  findDevBackupRowByUserId,
  saveOfflineDevVerifier,
  verifyOfflineDevLogin,
} from '../storage/developerDeviceDb';
import {
  saveOfflineSalesVerifier,
  verifyOfflineSalesLogin,
} from '../storage/salesDeviceDb';
import { safeFetchJson } from './apiClient';
import { dataRepository } from './dataRepository';
import { isFirebaseConfigured, isFirestoreOfflineError, isFirestorePermissionError } from './firebase';
import {
  ensureCredentialVerifierSyncedInFirestore,
  fetchSalesAccountWithVerifierFromFirestore,
  fetchStoreCredentialVerifierFromFirestore,
  fetchStoreProductsFromFirestore,
  findStoreByLoginUserIdInFirestore,
  isTrialStore,
  upsertStoreInFirestore,
  verifySaltedVerifierHash,
} from './firestoreSync';
import { verifyNodeScryptHash } from './scryptVerify';

// Precomputed salted scrypt hash matching initial developer credential (no plaintext stored)
const STANDALONE_DEV_SCRYPT_HASH =
  'e94e0e9720679e375f0eec6a7c79115d:2e818542d8d56da808c55bb78a1d97af5d9684392ed9567a94f2ed1c6e64fb8856cbf7c83c207841a0b5aec98f66fc5855dce78dc63060c5b1e4d40ac8abe117';

export const TRIAL_STORE_ID = 999901;
export const TRIAL_USER_ID = 'trial account';
export const TRIAL_PASSWORD = '1111';
export const DEVELOPER_USER_ID = '280308';

export type UnifiedLoginResult =
  | {
      role: 'trial';
      store: StorePublicInfo;
      token: string;
    }
  | {
      role: 'developer';
      token: string;
    }
  | {
      role: 'staff' | 'owner';
      store: StorePublicInfo;
      token: string;
    }
  | {
      role: 'sales';
      account: SalesAccountRecord;
    };

export interface StaffPortalLoginResult {
  role: 'staff' | 'owner';
  store: StorePublicInfo;
  staffToken: string;
  ownerToken: string | null;
}

interface BackendAuthResponse {
  role?: 'developer' | 'trial' | 'staff' | 'owner';
  token?: string;
  store?: StorePublicInfo;
  error?: string;
  code?: string;
}

export function buildTrialStore(): StorePublicInfo {
  const now = new Date();
  const plusOneYear = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString();
  return {
    id: TRIAL_STORE_ID,
    store_id: TRIAL_STORE_ID,
    name: 'Toko Trial Smart Baby',
    userId: TRIAL_USER_ID,
    ownerUserId: TRIAL_USER_ID,
    subscriptionPlan: '12_months',
    subscriptionEndAt: plusOneYear,
    adMode: 'store',
    adPlan: '12_months',
    adEndAt: plusOneYear,
    isActive: true,
    isRegistered: false,
    isTrial: true,
    isSubscriptionValid: true,
    isAdPackageValid: true,
    blockReason: '',
  };
}

export function buildTrialProducts(storeId = TRIAL_STORE_ID): ProductRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 9901,
      storeId,
      store_id: storeId,
      categorySlug: 'susu-bayi',
      name: 'Lactogen 1 Gold Formula Bayi',
      brand: 'Nestle',
      variant: '0–6 Bulan',
      sizeVolume: '750 g',
      barcode: '8992696410121',
      description: 'Susu formula bayi awal dengan probiotik L. reuteri, zat besi, dan prebiotik FOS/GOS.',
      composition: 'Laktosa, minyak nabati, protein whey, DHA, ARA, L. reuteri, vitamin & mineral.',
      specifications: 'Kemasan kotak 750 gram, usia 0–6 bulan.',
      benefits: 'Membantu memenuhi kebutuhan nutrisi awal si kecil.',
      usageInstructions: 'Larutkan 3 sendok takar ke dalam 90 ml air matang hangat.',
      ageRecommendation: 'Bayi 0–6 bulan',
      verifiedSource: 'Data Demo Trial',
      aiVerified: true,
      aiPriceTier: 'GOLD',
      competitorPriceNote: 'Ekonomis di kelas susu bayi 750 g',
      primaryPhotoUrl: '',
      frontPackagingUrl: '',
      backPackagingUrl: '',
      originalPrice: 125000,
      discountType: 'percent',
      discountValue: 10,
      storePrice: 112500,
      stockQty: 14,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 9902,
      storeId,
      store_id: storeId,
      categorySlug: 'susu-bayi',
      name: 'Morinaga Chil-Mil PHP',
      brand: 'Morinaga',
      variant: '6–12 Bulan',
      sizeVolume: '800 g',
      barcode: '8992802410104',
      description: 'Formula lanjutan dengan protein terhidrolisis parsial untuk bayi sensitif.',
      composition: 'Whey terhidrolisis parsial, laktosa, AA, DHA, prebiotik GOS, nukleotida.',
      specifications: 'Kaleng 800 gram, mudah larut.',
      benefits: 'Ramah pencernaan bayi sensitif dan mendukung tumbuh kembang optimal.',
      usageInstructions: 'Gunakan sendok takar bawaan dengan air matang hangat 70°C.',
      ageRecommendation: 'Bayi 6–12 bulan',
      verifiedSource: 'Data Demo Trial',
      aiVerified: true,
      aiPriceTier: 'PREMIUM',
      competitorPriceNote: 'Varian sensitif kelas premium',
      primaryPhotoUrl: '',
      frontPackagingUrl: '',
      backPackagingUrl: '',
      originalPrice: 285000,
      discountType: 'none',
      discountValue: 0,
      storePrice: 285000,
      stockQty: 9,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 9903,
      storeId,
      store_id: storeId,
      categorySlug: 'popok',
      name: 'MamyPoko Royal Soft Pants M42',
      brand: 'MamyPoko',
      variant: 'Celana Size M',
      sizeVolume: '42 pcs',
      barcode: '8993189270019',
      description: 'Popok celana berbahan kapas organik lembut dengan daya serap hingga 12 jam.',
      composition: 'Pulp kayu lembut, lapisan kapas organik, gel penyerap super.',
      specifications: 'Isi 42 lembar, ukuran M (7–12 kg), indikator pipis.',
      benefits: 'Mencegah ruam popok dan menjaga kulit bayi tetap kering semalaman.',
      usageInstructions: 'Ganti popok setiap 4–6 jam atau saat garis indikator berubah warna.',
      ageRecommendation: 'Berat bayi 7–12 kg',
      verifiedSource: 'Data Demo Trial',
      aiVerified: true,
      aiPriceTier: 'PLATINUM',
      competitorPriceNote: 'Harga menengah untuk popok celana isi 42',
      primaryPhotoUrl: '',
      frontPackagingUrl: '',
      backPackagingUrl: '',
      originalPrice: 118000,
      discountType: 'nominal',
      discountValue: 12000,
      storePrice: 106000,
      stockQty: 20,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 9904,
      storeId,
      store_id: storeId,
      categorySlug: 'botol-susu',
      name: 'Pigeon Wide Neck PPSU SoftTouch',
      brand: 'Pigeon',
      variant: 'Botol Anti-Kolik',
      sizeVolume: '240 ml',
      barcode: '4902508003490',
      description: 'Botol susu PPSU bebas BPA tahan panas dengan dot silikon peristaltik.',
      composition: 'Polyphenylsulfone (PPSU) Food Grade, dot silikon lembut bebas BPA.',
      specifications: 'Kapasitas 240 ml, tahan sterilisasi hingga 180°C.',
      benefits: 'Mengurangi risiko kolik dan memudahkan transisi menyusui.',
      usageInstructions: 'Cuci dan sterilkan botol serta dot selama 5 menit sebelum pemakaian.',
      ageRecommendation: 'Bayi 3+ bulan',
      verifiedSource: 'Data Demo Trial',
      aiVerified: true,
      aiPriceTier: 'PLATINUM',
      competitorPriceNote: 'Pilihan utama kategori botol PPSU 240 ml',
      primaryPhotoUrl: '',
      frontPackagingUrl: '',
      backPackagingUrl: '',
      originalPrice: 149000,
      discountType: 'none',
      discountValue: 0,
      storePrice: 149000,
      stockQty: 12,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

/**
 * Converts low-level network, HTML-doctype, JSON syntax, or Firebase technical errors
 * into clear, friendly user-facing messages.
 */
export function toFriendlyAuthError(
  err: unknown,
  fallback = 'User ID atau password tidak sesuai.'
): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const clean = raw.trim();
  if (!clean) return fallback;

  const lower = clean.toLowerCase();

  if (
    lower.includes('<!doctype') ||
    lower.includes('<html') ||
    lower.includes('unexpected token') ||
    lower.includes('is not valid json') ||
    lower.includes('json.parse') ||
    lower.includes('syntaxerror')
  ) {
    return 'Layanan autentikasi lokal/cloud sedang diproses. Silakan coba masuk kembali.';
  }

  if (clean.startsWith('{') && clean.endsWith('}')) {
    try {
      const parsed = JSON.parse(clean) as { error?: string };
      if (parsed?.error) {
        if (isFirestorePermissionError(parsed.error)) {
          return 'Akses ke data cloud belum diizinkan. Periksa koneksi atau konfigurasi Firebase.';
        }
        return toFriendlyAuthError(parsed.error, fallback);
      }
    } catch {
      return fallback;
    }
  }

  if (isFirestorePermissionError(clean)) {
    return 'Akses ke data cloud belum diizinkan. Periksa konfigurasi Firebase.';
  }

  if (
    isFirestoreOfflineError(clean) ||
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('aborterror')
  ) {
    return 'Koneksi internet tidak stabil atau server tidak terjangkau. Pastikan perangkat terhubung atau gunakan akun yang pernah masuk di perangkat ini.';
  }

  return clean;
}

async function syncStoreCloudAfterLogin(
  store: StorePublicInfo,
  role: 'staff' | 'owner',
  cleanUserId: string,
  rawPassword: string
): Promise<void> {
  if (!isFirebaseConfigured || isTrialStore(store)) return;
  await upsertStoreInFirestore(store).catch(() => {});
  await ensureCredentialVerifierSyncedInFirestore(store, role, cleanUserId, rawPassword).catch(
    () => {}
  );
  const fsProducts = await fetchStoreProductsFromFirestore(store.id).catch(() => []);
  if (fsProducts.length > 0) {
    await dataRepository.syncProductsSnapshot(store.id, fsProducts).catch(() => {});
  }
}

export async function authenticateTrialAccount(
  rawPassword = TRIAL_PASSWORD,
  _isOnline = true
): Promise<{ role: 'trial'; store: StorePublicInfo; token: string }> {
  if (rawPassword !== TRIAL_PASSWORD) {
    throw new Error('Password Trial Account salah. Gunakan password demo: 1111.');
  }

  // Built-in 15-minute trial simulation works directly from app data without requiring APP_WEB_URL or /api/auth/login
  const resolvedStore = buildTrialStore();
  const boundStore = await dataRepository.bindActiveStore(resolvedStore, {
    seedFromServerIfEmpty: false,
  });

  const existingProducts = await dataRepository.listProducts(boundStore.id, {
    includeInactive: true,
    preferServer: false,
  });
  if (existingProducts.length === 0) {
    await dataRepository.syncProductsSnapshot(boundStore.id, buildTrialProducts(boundStore.id));
  }

  return {
    role: 'trial',
    store: boundStore,
    token: 'offline-trial',
  };
}

export async function authenticateDeveloperAccount(
  rawPassword: string,
  isOnline = typeof navigator === 'undefined' || navigator.onLine !== false,
  endpoint: '/api/auth/login' | '/api/dev/login' = '/api/auth/login'
): Promise<{ role: 'developer'; token: string }> {
  const cleanPass = rawPassword.trim();
  if (!cleanPass) {
    throw new Error('Password Pengembang wajib diisi.');
  }

  if (isOnline) {
    const bodyPayload =
      endpoint === '/api/dev/login'
        ? { password: cleanPass }
        : { userId: DEVELOPER_USER_ID, password: cleanPass };

    const res = await safeFetchJson<{ token?: string; error?: string }>(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyPayload),
      timeoutMs: 5000,
    });

    if (res.backendAvailable) {
      if (res.ok && res.data?.token) {
        await saveOfflineDevVerifier(cleanPass).catch(() => {});
        return { role: 'developer', token: String(res.data.token) };
      }
      throw new Error(res.error || 'Password Pengembang salah.');
    }
  }

  // Standalone APK / static frontend / offline mode: verify against device verifier or initial salted scrypt hash
  const offlineDev = await verifyOfflineDevLogin(DEVELOPER_USER_ID, cleanPass);
  if (offlineDev.ok) {
    return { role: 'developer', token: 'offline-dev' };
  }

  const isNotInitializedYet = (offlineDev.error || '').includes('belum pernah login');
  if (isNotInitializedYet) {
    const matchedInitial = await verifyNodeScryptHash(cleanPass, STANDALONE_DEV_SCRYPT_HASH);
    if (matchedInitial) {
      await saveOfflineDevVerifier(cleanPass).catch(() => {});
      return { role: 'developer', token: 'offline-dev' };
    }
    throw new Error('Password Pengembang salah.');
  }

  throw new Error(offlineDev.error || 'Gagal masuk akun Pengembang. Periksa password Anda.');
}

export async function authenticateUnifiedLogin(params: {
  userId: string;
  password: string;
  isOnline: boolean;
}): Promise<UnifiedLoginResult> {
  const cleanUserId = params.userId.trim();
  const rawPassword = params.password;

  if (!cleanUserId || !rawPassword) {
    throw new Error('User ID dan password wajib diisi.');
  }

  if (cleanUserId.toLowerCase() === TRIAL_USER_ID) {
    return authenticateTrialAccount(rawPassword, params.isOnline);
  }

  if (cleanUserId === DEVELOPER_USER_ID) {
    return authenticateDeveloperAccount(rawPassword, params.isOnline, '/api/auth/login');
  }

  // 1. Authoritative Cloud Authentication via Firebase Firestore (works regardless of APP_WEB_URL)
  if (params.isOnline && isFirebaseConfigured) {
    let firestoreMatchedUserButWrongPassword = false;

    const fsMatch = await findStoreByLoginUserIdInFirestore(cleanUserId).catch((err) => {
      if (isFirestorePermissionError(err)) throw err;
      return null;
    });

    if (fsMatch && !isTrialStore(fsMatch.store)) {
      const fsVerifier = await fetchStoreCredentialVerifierFromFirestore(
        fsMatch.store.id,
        fsMatch.matchedRole
      ).catch(() => null);

      if (fsVerifier) {
        const passwordValid = await verifySaltedVerifierHash(rawPassword, fsVerifier);
        if (!passwordValid) {
          firestoreMatchedUserButWrongPassword = true;
        } else {
          if (!fsMatch.store.isActive || !fsMatch.store.isSubscriptionValid) {
            throw new Error(
              fsMatch.store.blockReason ||
                'Masa paket toko tidak aktif atau telah dinonaktifkan Pengembang.'
            );
          }

          let resolvedToken =
            fsMatch.matchedRole === 'owner' ? 'offline-owner' : 'offline-staff';

          const serverSyncRes = await safeFetchJson<BackendAuthResponse>('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: cleanUserId,
              password: rawPassword,
              deviceStoreInfo: fsMatch.store,
            }),
            timeoutMs: 3500,
          });
          if (serverSyncRes.backendAvailable && serverSyncRes.ok && serverSyncRes.data?.token) {
            resolvedToken = String(serverSyncRes.data.token);
          }

          const boundStore = await dataRepository.bindActiveStore(fsMatch.store, {
            seedFromServerIfEmpty: false,
          });
          const fsProducts = await fetchStoreProductsFromFirestore(boundStore.id).catch(() => []);
          if (fsProducts.length > 0) {
            await dataRepository.syncProductsSnapshot(boundStore.id, fsProducts).catch(() => {});
          }

          if (fsMatch.matchedRole === 'owner') {
            await saveOfflineOwnerVerifier(boundStore, cleanUserId, rawPassword);
          } else {
            await saveOfflineStoreVerifier(boundStore, rawPassword);
          }

          return {
            role: fsMatch.matchedRole,
            store: boundStore,
            token: resolvedToken,
          };
        }
      }
    }

    if (firestoreMatchedUserButWrongPassword) {
      throw new Error('User ID atau password salah.');
    }

    const fsSales = await fetchSalesAccountWithVerifierFromFirestore(cleanUserId).catch((err) => {
      if (isFirestorePermissionError(err)) throw err;
      return null;
    });

    if (fsSales) {
      const salesPassOk = await verifySaltedVerifierHash(rawPassword, fsSales.verifier);
      if (!salesPassOk) {
        throw new Error('User ID atau password salah.');
      }
      if (!fsSales.account.isActive) {
        throw new Error('Akun Sales Anda sedang dinonaktifkan oleh Pengembang.');
      }
      await saveOfflineSalesVerifier(fsSales.account, rawPassword).catch(() => {});
      return {
        role: 'sales',
        account: fsSales.account,
      };
    }
  }

  let backendAvailable = false;
  let backendRejectCode: string | undefined;
  let backendRejectError: string | null = null;

  // 2. Optional Express JSON backend check (for legacy SQLite-only stores when Express server is running; cleanly skipped if HTML is returned)
  if (params.isOnline) {
    let res = await safeFetchJson<BackendAuthResponse>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: cleanUserId, password: rawPassword }),
    });

    if (res.backendAvailable && !res.ok && res.data?.code === 'USER_NOT_FOUND') {
      const devBackupRow = await findDevBackupRowByUserId(cleanUserId).catch(() => null);
      if (devBackupRow) {
        res = await safeFetchJson<BackendAuthResponse>('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: cleanUserId,
            password: rawPassword,
            deviceBackupRow: devBackupRow,
          }),
        });
      } else {
        const offlineStaffCheck = await verifyOfflineStoreLogin(cleanUserId, rawPassword).catch(
          () => ({ ok: false, store: undefined })
        );
        const offlineOwnerCheck = offlineStaffCheck.ok
          ? { ok: false, store: undefined }
          : await verifyOfflineOwnerLogin(cleanUserId, rawPassword).catch(() => ({
              ok: false,
              store: undefined,
            }));
        const matchedStore = offlineStaffCheck.store || offlineOwnerCheck.store;
        if ((offlineStaffCheck.ok || offlineOwnerCheck.ok) && matchedStore) {
          res = await safeFetchJson<BackendAuthResponse>('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: cleanUserId,
              password: rawPassword,
              deviceStoreInfo: matchedStore,
            }),
          });
        }
      }
    }

    if (res.backendAvailable) {
      backendAvailable = true;
      backendRejectCode = res.data?.code;
      backendRejectError = res.error;

      if (res.ok && res.data?.store && (res.data.role === 'staff' || res.data.role === 'owner')) {
        const role = res.data.role;
        const boundStore = await dataRepository.bindActiveStore(res.data.store, {
          seedFromServerIfEmpty: true,
        });
        if (role === 'owner') {
          await saveOfflineOwnerVerifier(boundStore, cleanUserId, rawPassword);
        } else {
          await saveOfflineStoreVerifier(boundStore, rawPassword);
        }
        await syncStoreCloudAfterLogin(boundStore, role, cleanUserId, rawPassword);
        return {
          role,
          store: boundStore,
          token: String(res.data.token || ''),
        };
      }
    }
  }

  if (backendAvailable && backendRejectError && backendRejectCode !== 'USER_NOT_FOUND') {
    throw new Error(backendRejectError);
  }

  // 3. Local Device Storage Fallback (salted PBKDF2 verifiers stored in IndexedDB / localStorage)
  const offlineStaff = await verifyOfflineStoreLogin(cleanUserId, rawPassword);
  if (offlineStaff.ok && offlineStaff.store) {
    return {
      role: 'staff',
      store: offlineStaff.store,
      token: 'offline-staff',
    };
  }

  const offlineOwner = await verifyOfflineOwnerLogin(cleanUserId, rawPassword);
  if (offlineOwner.ok && offlineOwner.store) {
    return {
      role: 'owner',
      store: offlineOwner.store,
      token: 'offline-owner',
    };
  }

  const offlineSales = await verifyOfflineSalesLogin(cleanUserId, rawPassword);
  if (offlineSales.ok && offlineSales.account) {
    return {
      role: 'sales',
      account: offlineSales.account,
    };
  }

  if (params.isOnline && backendAvailable) {
    throw new Error(backendRejectError || 'User ID atau password salah.');
  }

  const specificLocalErr =
    [offlineStaff.error, offlineOwner.error, offlineSales.error].find(
      (msg) => msg && (msg.includes('Password') || msg.includes('dinonaktifkan') || msg.includes('habis'))
    ) || null;

  if (specificLocalErr) {
    throw new Error(specificLocalErr);
  }

  if (params.isOnline) {
    throw new Error('User ID tidak ditemukan atau password salah. Periksa kembali kredensial Anda.');
  }

  throw new Error(
    offlineStaff.error ||
      offlineOwner.error ||
      offlineSales.error ||
      'Gagal masuk dalam mode offline. Periksa User ID & Password Anda.'
  );
}

export async function authenticateStaffPortalLogin(params: {
  userId: string;
  password: string;
  isOnline: boolean;
}): Promise<StaffPortalLoginResult> {
  const cleanUid = params.userId.trim();
  const passwordInput = params.password;
  if (!cleanUid || !passwordInput) {
    throw new Error('User ID dan password wajib diisi.');
  }

  let backendAvailable = false;
  let backendError: string | null = null;

  if (params.isOnline) {
    const staffRes = await safeFetchJson<{ token?: string; store?: StorePublicInfo; error?: string }>(
      '/api/staff/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: cleanUid, password: passwordInput }),
      }
    );

    if (staffRes.backendAvailable) {
      backendAvailable = true;
      if (staffRes.ok && staffRes.data?.store) {
        const boundStore = await dataRepository.bindActiveStore(staffRes.data.store);
        await dataRepository.saveOfflineStoreVerifier(boundStore, passwordInput);
        await syncStoreCloudAfterLogin(boundStore, 'staff', cleanUid, passwordInput);
        return {
          role: 'staff',
          store: boundStore,
          staffToken: String(staffRes.data.token || ''),
          ownerToken: null,
        };
      }
      backendError = staffRes.error;
    }

    if (backendAvailable || !staffRes.backendAvailable) {
      const ownerRes = await safeFetchJson<{ token?: string; store?: StorePublicInfo; error?: string }>(
        '/api/owner/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: cleanUid, password: passwordInput }),
        }
      );

      if (ownerRes.backendAvailable) {
        backendAvailable = true;
        if (ownerRes.ok && ownerRes.data?.store) {
          const boundStore = await dataRepository.bindActiveStore(ownerRes.data.store);
          await dataRepository.saveOfflineOwnerVerifier(boundStore, cleanUid, passwordInput);
          await syncStoreCloudAfterLogin(boundStore, 'owner', cleanUid, passwordInput);
          return {
            role: 'owner',
            store: boundStore,
            staffToken: String(ownerRes.data.token || ''),
            ownerToken: String(ownerRes.data.token || ''),
          };
        }
        backendError = backendError || ownerRes.error;
      }
    }

    if (
      isFirebaseConfigured &&
      cleanUid !== DEVELOPER_USER_ID &&
      cleanUid.toLowerCase() !== TRIAL_USER_ID
    ) {
      const fsMatch = await findStoreByLoginUserIdInFirestore(cleanUid).catch(() => null);
      if (fsMatch && !isTrialStore(fsMatch.store)) {
        const fsVerifier = await fetchStoreCredentialVerifierFromFirestore(
          fsMatch.store.id,
          fsMatch.matchedRole
        ).catch(() => null);
        if (fsVerifier) {
          const matched = await verifySaltedVerifierHash(passwordInput, fsVerifier);
          if (!matched) {
            throw new Error('User ID atau password salah.');
          }
          if (!fsMatch.store.isActive || !fsMatch.store.isSubscriptionValid) {
            throw new Error(fsMatch.store.blockReason || 'Masa paket toko tidak aktif.');
          }
          const boundStore = await dataRepository.bindActiveStore(fsMatch.store, {
            seedFromServerIfEmpty: false,
          });
          const fsProducts = await fetchStoreProductsFromFirestore(boundStore.id).catch(() => []);
          if (fsProducts.length > 0) {
            await dataRepository.syncProductsSnapshot(boundStore.id, fsProducts).catch(() => {});
          }
          if (fsMatch.matchedRole === 'owner') {
            await dataRepository.saveOfflineOwnerVerifier(boundStore, cleanUid, passwordInput);
            return {
              role: 'owner',
              store: boundStore,
              staffToken: 'offline-owner',
              ownerToken: 'offline-owner',
            };
          }
          await dataRepository.saveOfflineStoreVerifier(boundStore, passwordInput);
          return {
            role: 'staff',
            store: boundStore,
            staffToken: 'offline-staff',
            ownerToken: null,
          };
        }
      }
    }

    if (backendAvailable && backendError) {
      throw new Error(backendError);
    }
  }

  const offlineStaff = await dataRepository.verifyOfflineStoreLogin(cleanUid, passwordInput);
  if (offlineStaff.ok && offlineStaff.store) {
    const boundOffline = await dataRepository.bindActiveStore(offlineStaff.store, {
      seedFromServerIfEmpty: false,
    });
    return {
      role: 'staff',
      store: boundOffline,
      staffToken: 'offline-staff',
      ownerToken: null,
    };
  }

  const offlineOwner = await dataRepository.verifyOfflineOwnerLogin(cleanUid, passwordInput);
  if (offlineOwner.ok && offlineOwner.store) {
    const boundOffline = await dataRepository.bindActiveStore(offlineOwner.store, {
      seedFromServerIfEmpty: false,
    });
    return {
      role: 'owner',
      store: boundOffline,
      staffToken: 'offline-owner',
      ownerToken: 'offline-owner',
    };
  }

  throw new Error(
    offlineStaff.error ||
      offlineOwner.error ||
      (params.isOnline
        ? 'User ID atau password pegawai/owner salah.'
        : 'Gagal masuk offline. Periksa User ID & Password Anda.')
  );
}

export async function unlockOwnerDashboard(params: {
  store: StorePublicInfo;
  userId: string;
  password: string;
  isOnline: boolean;
}): Promise<string> {
  const cleanUid = params.userId.trim();
  const passwordInput = params.password;
  if (!cleanUid || !passwordInput) {
    throw new Error('User ID Owner dan password wajib diisi.');
  }

  if (isTrialStore(params.store)) {
    if (cleanUid.toLowerCase() === TRIAL_USER_ID && passwordInput === TRIAL_PASSWORD) {
      return 'offline-owner';
    }
    throw new Error('Gunakan User ID "trial account" dan password "1111" untuk mode Trial.');
  }

  if (params.isOnline) {
    const res = await safeFetchJson<{ token?: string; error?: string }>('/api/owner/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeId: params.store.id,
        userId: cleanUid,
        password: passwordInput,
      }),
    });

    if (res.backendAvailable) {
      if (res.ok && res.data?.token) {
        await dataRepository.saveOfflineOwnerVerifier(params.store, cleanUid, passwordInput);
        await syncStoreCloudAfterLogin(params.store, 'owner', cleanUid, passwordInput);
        return String(res.data.token);
      }
      if (res.status === 401 || res.status === 403) {
        // Still allow Firestore verifier check in case password was synced across devices
        if (!isFirebaseConfigured) {
          throw new Error(res.error || 'User ID atau Password Owner salah.');
        }
      }
    }

    if (isFirebaseConfigured) {
      const fsVerifier = await fetchStoreCredentialVerifierFromFirestore(
        params.store.id,
        'owner'
      ).catch(() => null);
      if (fsVerifier) {
        const uidMatched = fsVerifier.userId.trim().toLowerCase() === cleanUid.toLowerCase();
        const passMatched = uidMatched && (await verifySaltedVerifierHash(passwordInput, fsVerifier));
        if (!passMatched) {
          throw new Error('User ID atau Password Owner salah.');
        }
        await dataRepository.saveOfflineOwnerVerifier(params.store, cleanUid, passwordInput);
        return 'offline-owner';
      }
    }

    if (res.backendAvailable && res.error) {
      throw new Error(res.error);
    }
  }

  const offlineOwner = await dataRepository.verifyOfflineOwnerLogin(
    cleanUid,
    passwordInput,
    params.store.id
  );
  if (!offlineOwner.ok || !offlineOwner.store || offlineOwner.store.id !== params.store.id) {
    throw new Error(
      offlineOwner.error || 'Kredensial Owner tidak sesuai dengan toko di perangkat ini.'
    );
  }
  return 'offline-owner';
}
