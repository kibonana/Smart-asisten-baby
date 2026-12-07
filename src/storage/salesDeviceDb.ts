import {
  computeSaltedVerifierHash,
  verifySaltedVerifierHash,
} from '../services/firestoreSync';
import type {
  PricingConfigRecord,
  SalesAccountRecord,
  SaltedCredentialVerifierPayload,
  StoreRegistrationRequestRecord,
} from '../types';
import { DEFAULT_PRICING_CONFIG, ensureCompletePricingConfig } from '../constants/categories';

const PRICING_CACHE_KEY = 'sba_pricing_config_cache_v1';
const SALES_VERIFIERS_CACHE_KEY = 'sba_sales_offline_verifiers_v1';
const SALES_REQUESTS_CACHE_PREFIX = 'sba_sales_requests_cache_v1_';

interface OfflineSalesVerifierEntry {
  account: SalesAccountRecord;
  verifier: SaltedCredentialVerifierPayload;
}

function readJson<T>(key: string): T | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedPricingConfig(): PricingConfigRecord {
  const cached = readJson<PricingConfigRecord>(PRICING_CACHE_KEY);
  if (!cached || !cached.storePlans || !cached.adPlans) {
    return DEFAULT_PRICING_CONFIG;
  }
  return ensureCompletePricingConfig(cached);
}

export function saveCachedPricingConfig(config: PricingConfigRecord): void {
  writeJson(PRICING_CACHE_KEY, config);
}

export async function saveOfflineSalesVerifier(
  account: SalesAccountRecord,
  plainPassword: string
): Promise<void> {
  if (!account?.userId || !plainPassword) return;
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
  const hash = await computeSaltedVerifierHash(plainPassword, salt, algo);

  const map = readJson<Record<string, OfflineSalesVerifierEntry>>(SALES_VERIFIERS_CACHE_KEY) || {};
  map[account.userId.trim().toLowerCase()] = {
    account,
    verifier: {
      userId: account.userId.trim(),
      salt,
      hash,
      algo,
      version: 1,
    },
  };
  writeJson(SALES_VERIFIERS_CACHE_KEY, map);
}

export async function verifyOfflineSalesLogin(
  userId: string,
  plainPassword: string
): Promise<{ ok: boolean; account?: SalesAccountRecord; error?: string }> {
  const cleanUser = userId.trim().toLowerCase();
  if (!cleanUser || !plainPassword) {
    return { ok: false, error: 'User ID dan password wajib diisi.' };
  }
  const map = readJson<Record<string, OfflineSalesVerifierEntry>>(SALES_VERIFIERS_CACHE_KEY) || {};
  const entry = map[cleanUser];
  if (!entry) {
    return { ok: false };
  }
  if (!entry.account.isActive) {
    return {
      ok: false,
      error: 'Akun Sales Anda sedang dinonaktifkan oleh Pengembang.',
    };
  }
  const matched = await verifySaltedVerifierHash(plainPassword, entry.verifier);
  if (!matched) {
    return { ok: false, error: 'Password Sales salah.' };
  }
  return { ok: true, account: entry.account };
}

export function loadCachedSalesRequests(salesUserId: string): StoreRegistrationRequestRecord[] {
  const clean = salesUserId.trim().toLowerCase();
  if (!clean) return [];
  return readJson<StoreRegistrationRequestRecord[]>(`${SALES_REQUESTS_CACHE_PREFIX}${clean}`) || [];
}

export function saveCachedSalesRequests(
  salesUserId: string,
  requests: StoreRegistrationRequestRecord[]
): void {
  const clean = salesUserId.trim().toLowerCase();
  if (!clean) return;
  writeJson(`${SALES_REQUESTS_CACHE_PREFIX}${clean}`, requests);
}
