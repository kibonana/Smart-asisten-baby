import type {
  ConsumerAccount,
  StorePublicInfo,
  StoreStaffAccount,
} from '../types';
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
import { safeFetchJson } from './apiClient';
import { dataRepository } from './dataRepository';
import { isFirebaseConfigured, isFirestoreOfflineError, isFirestorePermissionError } from './firebase';
import {
  ensureCredentialVerifierSyncedInFirestore,
  fetchStoreCredentialVerifierFromFirestore,
  fetchStoreFromFirestore,
  fetchStoreProductsFromFirestore,
  findStoreByLoginUserIdInFirestore,
  findStoreStaffAccountByUserIdInFirestore,
  registerConsumerInFirestore,
  registerFreeStoreInFirestore,
  upsertStoreInFirestore,
  verifyConsumerLoginInFirestore,
  verifySaltedVerifierHash,
} from './firestoreSync';
import { verifyNodeScryptHash } from './scryptVerify';

// Precomputed salted scrypt hash matching initial developer credential (no plaintext stored)
const STANDALONE_DEV_SCRYPT_HASH =
  'e94e0e9720679e375f0eec6a7c79115d:2e818542d8d56da808c55bb78a1d97af5d9684392ed9567a94f2ed1c6e64fb8856cbf7c83c207841a0b5aec98f66fc5855dce78dc63060c5b1e4d40ac8abe117';

export const DEVELOPER_USER_ID = '280308';

const CONSUMER_SESSION_KEY = 'duluin_consumer_session_v1';
const STORE_SESSION_KEY = 'duluin_store_session_v1';
const DEV_SESSION_KEY = 'duluin_dev_session_v1';

export interface SavedStoreSession {
  store: StorePublicInfo;
  role: 'staff' | 'sprinter' | 'owner';
  token: string;
  ownerToken: string | null;
  staffAccount?: StoreStaffAccount;
  savedAt: string;
}

export interface SavedDevSession {
  token: string;
  savedAt: string;
}

export type UnifiedLoginResult =
  | {
      role: 'developer';
      token: string;
    }
  | {
      role: 'staff' | 'sprinter' | 'owner';
      store: StorePublicInfo;
      staffAccount?: StoreStaffAccount;
      token: string;
    }
  | {
      role: 'consumer';
      consumer: ConsumerAccount;
      token: string;
    };

export interface StaffPortalLoginResult {
  role: 'staff' | 'sprinter' | 'owner';
  store: StorePublicInfo;
  staffAccount?: StoreStaffAccount;
  staffToken: string;
  ownerToken: string | null;
}

interface BackendAuthResponse {
  role?: 'developer' | 'staff' | 'sprinter' | 'owner' | 'consumer';
  token?: string;
  store?: StorePublicInfo;
  staffAccount?: StoreStaffAccount;
  consumer?: ConsumerAccount;
  error?: string;
  code?: string;
}

export function getSavedConsumerSession(): { consumer: ConsumerAccount; token: string } | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(CONSUMER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { consumer?: ConsumerAccount; token?: string };
    if (parsed?.consumer?.userId) {
      return {
        consumer: parsed.consumer,
        token: parsed.token || 'consumer-session',
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveConsumerSession(consumer: ConsumerAccount, token: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(STORE_SESSION_KEY);
    window.localStorage.removeItem(DEV_SESSION_KEY);
    window.localStorage.setItem(
      CONSUMER_SESSION_KEY,
      JSON.stringify({ consumer, token, savedAt: new Date().toISOString() })
    );
  } catch {
    // ignore quota errors
  }
}

export function clearConsumerSession(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(CONSUMER_SESSION_KEY);
  } catch {
    // ignore errors
  }
}

export function getSavedStoreSession(): SavedStoreSession | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(STORE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedStoreSession>;
    if (
      parsed?.store &&
      Number.isInteger(Number(parsed.store.id)) &&
      Number(parsed.store.id) > 0 &&
      (parsed.role === 'staff' || parsed.role === 'sprinter' || parsed.role === 'owner') &&
      typeof parsed.token === 'string' &&
      parsed.token.trim().length > 0
    ) {
      return {
        store: parsed.store,
        role: parsed.role,
        token: parsed.token,
        ownerToken:
          typeof parsed.ownerToken === 'string' && parsed.ownerToken.trim()
            ? parsed.ownerToken
            : parsed.role === 'owner'
              ? parsed.token
              : null,
        staffAccount: parsed.staffAccount,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveStoreSession(session: {
  store: StorePublicInfo;
  role: 'staff' | 'sprinter' | 'owner';
  token: string;
  ownerToken?: string | null;
  staffAccount?: StoreStaffAccount | null;
}): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(CONSUMER_SESSION_KEY);
    window.localStorage.removeItem(DEV_SESSION_KEY);
    const payload: SavedStoreSession = {
      store: session.store,
      role: session.role,
      token: session.token,
      ownerToken:
        session.ownerToken !== undefined
          ? session.ownerToken
          : session.role === 'owner'
            ? session.token
            : null,
      staffAccount: session.staffAccount || undefined,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORE_SESSION_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

export function updateSavedStoreSession(
  patch: Partial<Omit<SavedStoreSession, 'savedAt'>>
): SavedStoreSession | null {
  const current = getSavedStoreSession();
  if (!current) return null;
  const next: SavedStoreSession = {
    store: patch.store ?? current.store,
    role: patch.role ?? current.role,
    token: patch.token ?? current.token,
    ownerToken: patch.ownerToken !== undefined ? patch.ownerToken : current.ownerToken,
    staffAccount: patch.staffAccount !== undefined ? patch.staffAccount : current.staffAccount,
    savedAt: new Date().toISOString(),
  };
  saveStoreSession(next);
  return next;
}

export function clearStoreSession(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(STORE_SESSION_KEY);
  } catch {
    // ignore errors
  }
}

export function getSavedDevSession(): SavedDevSession | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(DEV_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedDevSession>;
    if (typeof parsed?.token === 'string' && parsed.token.trim().length > 0) {
      return {
        token: parsed.token,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveDevSession(token: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return;
  try {
    window.localStorage.removeItem(CONSUMER_SESSION_KEY);
    window.localStorage.removeItem(STORE_SESSION_KEY);
    window.localStorage.setItem(
      DEV_SESSION_KEY,
      JSON.stringify({ token: cleanToken, savedAt: new Date().toISOString() })
    );
  } catch {
    // ignore quota errors
  }
}

export function clearDevSession(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(DEV_SESSION_KEY);
  } catch {
    // ignore errors
  }
}

export function clearAllSavedSessions(): void {
  clearConsumerSession();
  clearStoreSession();
  clearDevSession();
}

export type SessionValidationResult =
  | { status: 'none' }
  | { status: 'offline_keep' }
  | {
      status: 'valid';
      consumerSession?: { consumer: ConsumerAccount; token: string };
      storeSession?: SavedStoreSession;
      devSession?: SavedDevSession;
    }
  | { status: 'invalid'; message: string };

export async function validatePersistedSession(params: {
  kind: 'consumer' | 'store' | 'developer';
  isOnline: boolean;
}): Promise<SessionValidationResult> {
  if (params.kind === 'consumer') {
    const saved = getSavedConsumerSession();
    if (!saved) return { status: 'none' };
    if (!params.isOnline) return { status: 'offline_keep' };

    const isLocalFallbackToken =
      !saved.token ||
      saved.token === 'consumer-session' ||
      saved.token === 'consumer-cloud';

    if (!isLocalFallbackToken) {
      const res = await safeFetchJson<{
        valid?: boolean;
        role?: string;
        token?: string;
        consumer?: ConsumerAccount;
        error?: string;
      }>('/api/auth/session', {
        method: 'GET',
        headers: { Authorization: `Bearer ${saved.token}` },
        timeoutMs: 5000,
      });

      if (res.backendAvailable) {
        if (res.ok && res.data?.valid && res.data.role === 'consumer' && res.data.consumer) {
          const nextToken = String(res.data.token || saved.token);
          saveConsumerSession(res.data.consumer, nextToken);
          return {
            status: 'valid',
            consumerSession: { consumer: res.data.consumer, token: nextToken },
          };
        }
        if (res.status === 401 || res.status === 403) {
          return {
            status: 'invalid',
            message:
              res.error || 'Sesi login konsumen Anda telah berakhir. Silakan masuk kembali.',
          };
        }
        return { status: 'offline_keep' };
      }
    }
    return { status: 'offline_keep' };
  }

  if (params.kind === 'developer') {
    const savedDev = getSavedDevSession();
    if (!savedDev) return { status: 'none' };
    if (!params.isOnline || savedDev.token === 'offline-dev') {
      return { status: 'offline_keep' };
    }
    const res = await safeFetchJson<{
      valid?: boolean;
      role?: string;
      token?: string;
      error?: string;
    }>('/api/auth/session', {
      method: 'GET',
      headers: { Authorization: `Bearer ${savedDev.token}` },
      timeoutMs: 5000,
    });

    if (res.backendAvailable) {
      if (res.ok && res.data?.valid && res.data.role === 'developer') {
        const nextToken = String(res.data.token || savedDev.token);
        saveDevSession(nextToken);
        return {
          status: 'valid',
          devSession: { token: nextToken, savedAt: new Date().toISOString() },
        };
      }
      if (res.status === 401 || res.status === 403) {
        return {
          status: 'invalid',
          message:
            res.error || 'Sesi Pengembang Anda telah berakhir. Silakan masuk kembali.',
        };
      }
      return { status: 'offline_keep' };
    }
    return { status: 'offline_keep' };
  }

  const savedStore = getSavedStoreSession();
  if (!savedStore) return { status: 'none' };
  if (!params.isOnline) return { status: 'offline_keep' };

  const isLocalFallbackToken =
    !savedStore.token || savedStore.token.startsWith('offline-');

  if (!isLocalFallbackToken) {
    const res = await safeFetchJson<{
      valid?: boolean;
      role?: 'staff' | 'sprinter' | 'owner';
      token?: string;
      store?: StorePublicInfo;
      staffAccount?: StoreStaffAccount;
      error?: string;
    }>('/api/auth/session', {
      method: 'GET',
      headers: { Authorization: `Bearer ${savedStore.token}` },
      timeoutMs: 5000,
    });

    if (res.backendAvailable) {
      if (res.ok && res.data?.valid && res.data.store) {
        const nextRole =
          res.data.role === 'owner'
            ? 'owner'
            : res.data.role === 'sprinter' || res.data.staffAccount?.role === 'sprinter'
              ? 'sprinter'
              : 'staff';
        const nextToken = String(res.data.token || savedStore.token);
        const updated = updateSavedStoreSession({
          store: res.data.store,
          role: nextRole,
          token: nextToken,
          ownerToken:
            nextRole === 'owner'
              ? nextToken
              : savedStore.ownerToken && !savedStore.ownerToken.startsWith('offline-')
                ? savedStore.ownerToken
                : savedStore.ownerToken,
          staffAccount: res.data.staffAccount ?? savedStore.staffAccount,
        });
        return {
          status: 'valid',
          storeSession: updated || savedStore,
        };
      }
      if (res.status === 401 || res.status === 403) {
        return {
          status: 'invalid',
          message:
            res.error || 'Sesi login toko Anda tidak lagi valid. Silakan masuk kembali.',
        };
      }
      return { status: 'offline_keep' };
    }
  }

  if (isFirebaseConfigured) {
    try {
      const fsStore = await fetchStoreFromFirestore(savedStore.store.id);
      if (fsStore && !fsStore.store.isActive) {
        return {
          status: 'invalid',
          message:
            fsStore.store.blockReason || 'Akses toko Anda saat ini sedang dinonaktifkan.',
        };
      }
      if (savedStore.staffAccount?.userId) {
        const fsStaff = await findStoreStaffAccountByUserIdInFirestore(
          savedStore.staffAccount.userId
        );
        if (fsStaff && !fsStaff.staffAccount.isActive) {
          return {
            status: 'invalid',
            message: 'Akun pegawai Anda telah dinonaktifkan oleh Owner toko.',
          };
        }
      }
      if (fsStore?.store) {
        const updated = updateSavedStoreSession({ store: fsStore.store });
        return { status: 'valid', storeSession: updated || savedStore };
      }
    } catch {
      return { status: 'offline_keep' };
    }
  }

  return { status: 'offline_keep' };
}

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
    return 'Layanan autentikasi cloud sedang diproses. Silakan coba masuk kembali.';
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
  role: 'staff' | 'sprinter' | 'owner',
  cleanUserId: string,
  rawPassword: string
): Promise<void> {
  if (!isFirebaseConfigured) return;
  await upsertStoreInFirestore(store).catch(() => {});
  if (role === 'staff' || role === 'owner') {
    await ensureCredentialVerifierSyncedInFirestore(store, role, cleanUserId, rawPassword).catch(
      () => {}
    );
  }
  const fsProducts = await fetchStoreProductsFromFirestore(store.id).catch(() => []);
  if (fsProducts.length > 0) {
    await dataRepository.syncProductsSnapshot(store.id, fsProducts).catch(() => {});
  }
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
        const token = String(res.data.token);
        await saveOfflineDevVerifier(cleanPass).catch(() => {});
        saveDevSession(token);
        return { role: 'developer', token };
      }
      throw new Error(res.error || 'Password Pengembang salah.');
    }
  }

  const offlineDev = await verifyOfflineDevLogin(DEVELOPER_USER_ID, cleanPass);
  if (offlineDev.ok) {
    saveDevSession('offline-dev');
    return { role: 'developer', token: 'offline-dev' };
  }

  const isNotInitializedYet = (offlineDev.error || '').includes('belum pernah login');
  if (isNotInitializedYet) {
    const matchedInitial = await verifyNodeScryptHash(cleanPass, STANDALONE_DEV_SCRYPT_HASH);
    if (matchedInitial) {
      await saveOfflineDevVerifier(cleanPass).catch(() => {});
      saveDevSession('offline-dev');
      return { role: 'developer', token: 'offline-dev' };
    }
    throw new Error('Password Pengembang salah.');
  }

  throw new Error(offlineDev.error || 'Gagal masuk akun Pengembang. Periksa password Anda.');
}

export async function registerConsumerAccount(input: {
  name: string;
  phone: string;
  userId: string;
  password: string;
  isOnline: boolean;
}): Promise<{ consumer: ConsumerAccount; token: string }> {
  const cleanName = input.name.trim();
  const cleanPhone = input.phone.trim();
  const cleanUserId = input.userId.trim();
  const password = input.password;

  if (!cleanName || !cleanPhone || cleanUserId.length < 2 || password.length < 4) {
    throw new Error('Nama, No. HP, User ID (min 2 karakter), dan Password (min 4 karakter) wajib diisi.');
  }
  if (cleanUserId === DEVELOPER_USER_ID) {
    throw new Error('User ID ini tidak dapat digunakan untuk akun konsumen.');
  }
  if (!input.isOnline) {
    throw new Error('Pendaftaran akun konsumen membutuhkan koneksi internet aktif.');
  }

  const serverRes = await safeFetchJson<BackendAuthResponse>('/api/consumers/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: cleanName,
      phone: cleanPhone,
      userId: cleanUserId,
      password,
    }),
    timeoutMs: 8000,
  });

  if (serverRes.backendAvailable) {
    if (!serverRes.ok || !serverRes.data?.consumer) {
      throw new Error(serverRes.error || 'Gagal mendaftarkan akun konsumen.');
    }
    const consumer = serverRes.data.consumer;
    const token = String(serverRes.data.token || 'consumer-session');
    if (isFirebaseConfigured) {
      await registerConsumerInFirestore({
        name: cleanName,
        phone: cleanPhone,
        userId: cleanUserId,
        password,
      }).catch(() => {});
    }
    saveConsumerSession(consumer, token);
    return { consumer, token };
  }

  if (!isFirebaseConfigured) {
    throw new Error('Layanan cloud belum tersedia. Pastikan koneksi internet aktif.');
  }

  const fsConsumer = await registerConsumerInFirestore({
    name: cleanName,
    phone: cleanPhone,
    userId: cleanUserId,
    password,
  });
  saveConsumerSession(fsConsumer, 'consumer-cloud');
  return { consumer: fsConsumer, token: 'consumer-cloud' };
}

export async function registerFreeStoreAccount(input: {
  name: string;
  ownerName: string;
  address: string;
  province: string;
  city: string;
  businessCategory: string;
  userId: string;
  password: string;
  latitude: number;
  longitude: number;
  isOnline: boolean;
}): Promise<{ store: StorePublicInfo; token: string }> {
  if (!input.isOnline) {
    throw new Error('Pendaftaran toko gratis membutuhkan koneksi internet aktif.');
  }

  const cleanUserId = input.userId.trim();
  const password = input.password;

  const serverRes = await safeFetchJson<BackendAuthResponse>('/api/stores/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    timeoutMs: 10000,
  });

  if (serverRes.backendAvailable) {
    if (!serverRes.ok || !serverRes.data?.store) {
      throw new Error(serverRes.error || 'Gagal mendaftarkan toko.');
    }
    const store = serverRes.data.store;
    const token = String(serverRes.data.token || 'offline-owner');
    const bound = await dataRepository.bindActiveStore(store, { seedFromServerIfEmpty: false });
    await saveOfflineOwnerVerifier(bound, cleanUserId, password);
    await saveOfflineStoreVerifier(bound, password);
    await syncStoreCloudAfterLogin(bound, 'owner', cleanUserId, password);
    await syncStoreCloudAfterLogin(bound, 'staff', cleanUserId, password);
    saveStoreSession({ store: bound, role: 'owner', token, ownerToken: token });
    return { store: bound, token };
  }

  if (!isFirebaseConfigured) {
    throw new Error('Layanan pendaftaran cloud belum tersedia.');
  }

  const fsStore = await registerFreeStoreInFirestore({
    name: input.name,
    ownerName: input.ownerName,
    address: input.address,
    province: input.province,
    city: input.city,
    businessCategory: input.businessCategory,
    userId: cleanUserId,
    password,
    latitude: input.latitude,
    longitude: input.longitude,
  });
  const bound = await dataRepository.bindActiveStore(fsStore, { seedFromServerIfEmpty: false });
  await saveOfflineOwnerVerifier(bound, cleanUserId, password);
  await saveOfflineStoreVerifier(bound, password);
  saveStoreSession({
    store: bound,
    role: 'owner',
    token: 'offline-owner',
    ownerToken: 'offline-owner',
  });
  return { store: bound, token: 'offline-owner' };
}

export async function authenticateUnifiedLogin(params: {
  userId: string;
  password: string;
  isOnline: boolean;
  context?: 'consumer' | 'store';
}): Promise<UnifiedLoginResult> {
  const cleanUserId = params.userId.trim();
  const rawPassword = params.password;
  const contextHint = params.context === 'consumer' ? 'consumer' : 'store';

  if (!cleanUserId || !rawPassword) {
    throw new Error('User ID dan password wajib diisi.');
  }

  if (cleanUserId === DEVELOPER_USER_ID) {
    return authenticateDeveloperAccount(rawPassword, params.isOnline, '/api/auth/login');
  }

  // 1. Authoritative Cloud Authentication via Firebase Firestore
  // Works seamlessly across Konsumen Login & Toko Login: valid Pegawai credentials always route to Staff Portal!
  if (params.isOnline && isFirebaseConfigured) {
    let matchedUserWrongPass = false;

    // 1a. Check dedicated Pegawai Toko accounts (/store_staff_accounts) FIRST (universal routing!)
    const staffAccMatch = await findStoreStaffAccountByUserIdInFirestore(cleanUserId).catch((err) => {
      if (isFirestorePermissionError(err)) throw err;
      return null;
    });

    if (staffAccMatch) {
      const passOk = await verifySaltedVerifierHash(rawPassword, staffAccMatch.verifier);
      if (!passOk) {
        matchedUserWrongPass = true;
      } else {
        if (!staffAccMatch.staffAccount.isActive) {
          throw new Error('Akun pegawai ini telah dinonaktifkan oleh Owner Toko.');
        }
        if (!staffAccMatch.store || !staffAccMatch.store.isActive) {
          throw new Error(
            staffAccMatch.store?.blockReason ||
              'Toko sedang tidak aktif atau dinonaktifkan Pengembang.'
          );
        }

        let resolvedToken = 'offline-staff';
        const serverSyncRes = await safeFetchJson<BackendAuthResponse>('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: cleanUserId,
            password: rawPassword,
            context: contextHint,
            deviceStoreInfo: staffAccMatch.store,
          }),
          timeoutMs: 3500,
        });
        if (serverSyncRes.backendAvailable && serverSyncRes.ok && serverSyncRes.data?.token) {
          resolvedToken = String(serverSyncRes.data.token);
        }

        const resolvedRole: 'staff' | 'sprinter' =
          staffAccMatch.staffAccount.role === 'sprinter' ? 'sprinter' : 'staff';
        const boundStore = await dataRepository.bindActiveStore(staffAccMatch.store, {
          seedFromServerIfEmpty: false,
        });
        const fsProducts = await fetchStoreProductsFromFirestore(boundStore.id).catch(() => []);
        if (fsProducts.length > 0) {
          await dataRepository.syncProductsSnapshot(boundStore.id, fsProducts).catch(() => {});
        }
        await saveOfflineStoreVerifier(
          { ...boundStore, userId: staffAccMatch.staffAccount.userId },
          rawPassword,
          staffAccMatch.staffAccount.userId,
          { staffRole: resolvedRole, staffAccount: staffAccMatch.staffAccount }
        ).catch(() => {});

        saveStoreSession({
          store: boundStore,
          role: resolvedRole,
          token: resolvedToken,
          ownerToken: null,
          staffAccount: staffAccMatch.staffAccount,
        });

        return {
          role: resolvedRole,
          store: boundStore,
          staffAccount: staffAccMatch.staffAccount,
          token: resolvedToken,
        };
      }
    }

    if (matchedUserWrongPass) {
      throw new Error('User ID atau password salah.');
    }

    // 1b. Check Store primary Owner / Staff credentials (/stores)
    const fsMatch = await findStoreByLoginUserIdInFirestore(cleanUserId).catch((err) => {
      if (isFirestorePermissionError(err)) throw err;
      return null;
    });

    if (fsMatch) {
      const fsVerifier = await fetchStoreCredentialVerifierFromFirestore(
        fsMatch.store.id,
        fsMatch.matchedRole
      ).catch(() => null);

      if (fsVerifier) {
        const passwordValid = await verifySaltedVerifierHash(rawPassword, fsVerifier);
        if (!passwordValid) {
          matchedUserWrongPass = true;
        } else {
          if (!fsMatch.store.isActive) {
            throw new Error(
              fsMatch.store.blockReason || 'Toko sedang dinonaktifkan oleh Pengembang.'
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
              context: contextHint,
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

          saveStoreSession({
            store: boundStore,
            role: fsMatch.matchedRole,
            token: resolvedToken,
            ownerToken: fsMatch.matchedRole === 'owner' ? resolvedToken : null,
          });

          return {
            role: fsMatch.matchedRole,
            store: boundStore,
            token: resolvedToken,
          };
        }
      }
    }

    if (matchedUserWrongPass) {
      throw new Error('User ID atau password salah.');
    }

    // 1c. If logging in via Konsumen screen, check /consumers collection
    if (contextHint === 'consumer') {
      const fsConsumer = await verifyConsumerLoginInFirestore(cleanUserId, rawPassword);
      if (fsConsumer) {
        let resolvedToken = 'consumer-cloud';
        const serverSyncRes = await safeFetchJson<BackendAuthResponse>('/api/consumers/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: cleanUserId, password: rawPassword }),
          timeoutMs: 3500,
        });
        if (serverSyncRes.backendAvailable && serverSyncRes.ok && serverSyncRes.data?.token) {
          resolvedToken = String(serverSyncRes.data.token);
        }
        saveConsumerSession(fsConsumer, resolvedToken);
        return {
          role: 'consumer',
          consumer: fsConsumer,
          token: resolvedToken,
        };
      }
    }
  }

  let backendAvailable = false;
  let backendRejectCode: string | undefined;
  let backendRejectError: string | null = null;

  // 2. Express JSON backend check (for SQLite server environments)
  if (params.isOnline) {
    const endpoint = contextHint === 'consumer' ? '/api/consumers/login' : '/api/auth/login';
    let res = await safeFetchJson<BackendAuthResponse>(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: cleanUserId,
        password: rawPassword,
        context: contextHint,
      }),
    });

    if (res.backendAvailable && !res.ok && res.data?.code === 'USER_NOT_FOUND' && contextHint === 'store') {
      const devBackupRow = await findDevBackupRowByUserId(cleanUserId).catch(() => null);
      if (devBackupRow) {
        res = await safeFetchJson<BackendAuthResponse>('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: cleanUserId,
            password: rawPassword,
            context: contextHint,
            deviceBackupRow: devBackupRow,
          }),
        });
      }
    }

    if (res.backendAvailable) {
      backendAvailable = true;
      backendRejectCode = res.data?.code;
      backendRejectError = res.error;

      if (res.ok && res.data?.role === 'consumer' && res.data.consumer) {
        const token = String(res.data.token || 'consumer-session');
        saveConsumerSession(res.data.consumer, token);
        return {
          role: 'consumer',
          consumer: res.data.consumer,
          token,
        };
      }

      if (
        res.ok &&
        res.data?.store &&
        (res.data.role === 'staff' || res.data.role === 'sprinter' || res.data.role === 'owner')
      ) {
        const resolvedRole =
          res.data.staffAccount?.role === 'sprinter' || res.data.role === 'sprinter'
            ? 'sprinter'
            : res.data.role === 'owner'
              ? 'owner'
              : 'staff';
        const boundStore = await dataRepository.bindActiveStore(res.data.store, {
          seedFromServerIfEmpty: true,
        });
        if (resolvedRole === 'owner') {
          await saveOfflineOwnerVerifier(boundStore, cleanUserId, rawPassword);
        } else {
          await saveOfflineStoreVerifier(boundStore, rawPassword, cleanUserId, {
            staffRole: resolvedRole,
            staffAccount: res.data.staffAccount,
          });
        }
        await syncStoreCloudAfterLogin(boundStore, resolvedRole, cleanUserId, rawPassword);
        const resolvedToken = String(res.data.token || '');
        saveStoreSession({
          store: boundStore,
          role: resolvedRole,
          token: resolvedToken,
          ownerToken: resolvedRole === 'owner' ? resolvedToken : null,
          staffAccount: res.data.staffAccount,
        });
        return {
          role: resolvedRole,
          store: boundStore,
          staffAccount: res.data.staffAccount,
          token: resolvedToken,
        };
      }
    }
  }

  if (backendAvailable && backendRejectError && backendRejectCode !== 'USER_NOT_FOUND') {
    throw new Error(backendRejectError);
  }

  // 3. Offline Device Fallback
  const offlineStaff = await verifyOfflineStoreLogin(cleanUserId, rawPassword);
  if (offlineStaff.ok && offlineStaff.store) {
    const offlineRole: 'staff' | 'sprinter' =
      offlineStaff.staffRole === 'sprinter' || offlineStaff.staffAccount?.role === 'sprinter'
        ? 'sprinter'
        : 'staff';
    saveStoreSession({
      store: offlineStaff.store,
      role: offlineRole,
      token: 'offline-staff',
      ownerToken: null,
      staffAccount: offlineStaff.staffAccount,
    });
    return {
      role: offlineRole,
      store: offlineStaff.store,
      staffAccount: offlineStaff.staffAccount,
      token: 'offline-staff',
    };
  }

  const offlineOwner = await verifyOfflineOwnerLogin(cleanUserId, rawPassword);
  if (offlineOwner.ok && offlineOwner.store) {
    saveStoreSession({
      store: offlineOwner.store,
      role: 'owner',
      token: 'offline-owner',
      ownerToken: 'offline-owner',
    });
    return {
      role: 'owner',
      store: offlineOwner.store,
      token: 'offline-owner',
    };
  }

  if (contextHint === 'consumer') {
    const cachedConsumer = getSavedConsumerSession();
    if (
      cachedConsumer &&
      cachedConsumer.consumer.userId.trim().toLowerCase() === cleanUserId.toLowerCase() &&
      !params.isOnline
    ) {
      return {
        role: 'consumer',
        consumer: cachedConsumer.consumer,
        token: cachedConsumer.token,
      };
    }
  }

  if (params.isOnline && backendAvailable) {
    throw new Error(backendRejectError || 'User ID atau password salah.');
  }

  const specificLocalErr =
    [offlineStaff.error, offlineOwner.error].find(
      (msg) => msg && (msg.includes('Password') || msg.includes('dinonaktifkan'))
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
    const staffRes = await safeFetchJson<{
      token?: string;
      role?: 'staff' | 'sprinter';
      store?: StorePublicInfo;
      staffAccount?: StoreStaffAccount;
      error?: string;
    }>('/api/staff/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: cleanUid, password: passwordInput }),
    });

    if (staffRes.backendAvailable) {
      backendAvailable = true;
      if (staffRes.ok && staffRes.data?.store) {
        const resolvedRole: 'staff' | 'sprinter' =
          staffRes.data.role === 'sprinter' || staffRes.data.staffAccount?.role === 'sprinter'
            ? 'sprinter'
            : 'staff';
        const boundStore = await dataRepository.bindActiveStore(staffRes.data.store);
        await dataRepository.saveOfflineStoreVerifier(
          boundStore,
          passwordInput,
          cleanUid,
          { staffRole: resolvedRole, staffAccount: staffRes.data.staffAccount }
        );
        await syncStoreCloudAfterLogin(boundStore, resolvedRole, cleanUid, passwordInput);
        const staffToken = String(staffRes.data.token || '');
        saveStoreSession({
          store: boundStore,
          role: resolvedRole,
          token: staffToken,
          ownerToken: null,
          staffAccount: staffRes.data.staffAccount,
        });
        return {
          role: resolvedRole,
          store: boundStore,
          staffAccount: staffRes.data.staffAccount,
          staffToken,
          ownerToken: null,
        };
      }
      backendError = staffRes.error;
    }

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
        const ownerToken = String(ownerRes.data.token || '');
        saveStoreSession({
          store: boundStore,
          role: 'owner',
          token: ownerToken,
          ownerToken,
        });
        return {
          role: 'owner',
          store: boundStore,
          staffToken: ownerToken,
          ownerToken,
        };
      }
      backendError = backendError || ownerRes.error;
    }

    if (isFirebaseConfigured && cleanUid !== DEVELOPER_USER_ID) {
      const staffAccMatch = await findStoreStaffAccountByUserIdInFirestore(cleanUid).catch(() => null);
      if (staffAccMatch) {
        const matched = await verifySaltedVerifierHash(passwordInput, staffAccMatch.verifier);
        if (!matched) {
          throw new Error('User ID atau password salah.');
        }
        if (!staffAccMatch.staffAccount.isActive) {
          throw new Error('Akun pegawai ini sedang dinonaktifkan.');
        }
        if (!staffAccMatch.store || !staffAccMatch.store.isActive) {
          throw new Error(staffAccMatch.store?.blockReason || 'Toko sedang tidak aktif.');
        }
        const resolvedRole: 'staff' | 'sprinter' =
          staffAccMatch.staffAccount.role === 'sprinter' ? 'sprinter' : 'staff';
        const boundStore = await dataRepository.bindActiveStore(staffAccMatch.store, {
          seedFromServerIfEmpty: false,
        });
        const fsProducts = await fetchStoreProductsFromFirestore(boundStore.id).catch(() => []);
        if (fsProducts.length > 0) {
          await dataRepository.syncProductsSnapshot(boundStore.id, fsProducts).catch(() => {});
        }
        await dataRepository.saveOfflineStoreVerifier(
          { ...boundStore, userId: staffAccMatch.staffAccount.userId },
          passwordInput,
          staffAccMatch.staffAccount.userId,
          { staffRole: resolvedRole, staffAccount: staffAccMatch.staffAccount }
        );
        saveStoreSession({
          store: boundStore,
          role: resolvedRole,
          token: 'offline-staff',
          ownerToken: null,
          staffAccount: staffAccMatch.staffAccount,
        });
        return {
          role: resolvedRole,
          store: boundStore,
          staffAccount: staffAccMatch.staffAccount,
          staffToken: 'offline-staff',
          ownerToken: null,
        };
      }

      const fsMatch = await findStoreByLoginUserIdInFirestore(cleanUid).catch(() => null);
      if (fsMatch) {
        const fsVerifier = await fetchStoreCredentialVerifierFromFirestore(
          fsMatch.store.id,
          fsMatch.matchedRole
        ).catch(() => null);
        if (fsVerifier) {
          const matched = await verifySaltedVerifierHash(passwordInput, fsVerifier);
          if (!matched) {
            throw new Error('User ID atau password salah.');
          }
          if (!fsMatch.store.isActive) {
            throw new Error(fsMatch.store.blockReason || 'Toko sedang dinonaktifkan.');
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
            saveStoreSession({
              store: boundStore,
              role: 'owner',
              token: 'offline-owner',
              ownerToken: 'offline-owner',
            });
            return {
              role: 'owner',
              store: boundStore,
              staffToken: 'offline-owner',
              ownerToken: 'offline-owner',
            };
          }
          await dataRepository.saveOfflineStoreVerifier(boundStore, passwordInput);
          saveStoreSession({
            store: boundStore,
            role: 'staff',
            token: 'offline-staff',
            ownerToken: null,
          });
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
    const offlineRole: 'staff' | 'sprinter' =
      offlineStaff.staffRole === 'sprinter' || offlineStaff.staffAccount?.role === 'sprinter'
        ? 'sprinter'
        : 'staff';
    saveStoreSession({
      store: boundOffline,
      role: offlineRole,
      token: 'offline-staff',
      ownerToken: null,
      staffAccount: offlineStaff.staffAccount,
    });
    return {
      role: offlineRole,
      store: boundOffline,
      staffAccount: offlineStaff.staffAccount,
      staffToken: 'offline-staff',
      ownerToken: null,
    };
  }

  const offlineOwner = await dataRepository.verifyOfflineOwnerLogin(cleanUid, passwordInput);
  if (offlineOwner.ok && offlineOwner.store) {
    const boundOffline = await dataRepository.bindActiveStore(offlineOwner.store, {
      seedFromServerIfEmpty: false,
    });
    saveStoreSession({
      store: boundOffline,
      role: 'owner',
      token: 'offline-owner',
      ownerToken: 'offline-owner',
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
        const token = String(res.data.token);
        updateSavedStoreSession({ ownerToken: token });
        return token;
      }
      if (res.status === 401 || res.status === 403) {
        if (!isFirebaseConfigured) {
          throw new Error(res.error || 'User ID atau Password Owner salah.');
        }
      }
    }

    if (isFirebaseConfigured) {
      const targetOwnerStoreId = params.store.parentStoreId || params.store.id;
      const fsVerifier =
        (await fetchStoreCredentialVerifierFromFirestore(params.store.id, 'owner').catch(
          () => null
        )) ||
        (targetOwnerStoreId !== params.store.id
          ? await fetchStoreCredentialVerifierFromFirestore(targetOwnerStoreId, 'owner').catch(
              () => null
            )
          : null);

      if (fsVerifier) {
        const uidMatched = fsVerifier.userId.trim().toLowerCase() === cleanUid.toLowerCase();
        const passMatched = uidMatched && (await verifySaltedVerifierHash(passwordInput, fsVerifier));
        if (!passMatched) {
          throw new Error('User ID atau Password Owner salah.');
        }
        await dataRepository.saveOfflineOwnerVerifier(params.store, cleanUid, passwordInput);
        updateSavedStoreSession({ ownerToken: 'offline-owner' });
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
  updateSavedStoreSession({ ownerToken: 'offline-owner' });
  return 'offline-owner';
}
