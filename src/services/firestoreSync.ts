import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  AdBannerRecord,
  AdOwnerType,
  AdVideoRecord,
  CategorySlug,
  DiscountType,
  OrderPaymentStatus,
  PaymentMethodId,
  PlanDiscountType,
  PlanPackageConfig,
  PriceTier,
  PricingConfigRecord,
  ProductRecord,
  ProductReviewRecord,
  SalesAccountRecord,
  SalesOrderRecord,
  SaltedCredentialVerifierPayload,
  StoreAdminRecord,
  StorePaymentSettings,
  StorePublicInfo,
  StoreRegistrationRequestRecord,
  StoreRequestStatus,
  SubscriptionPlanId,
} from '../types';
import {
  DEFAULT_PRICING_CONFIG,
  SUBSCRIPTION_PLANS,
  AD_SUBSCRIPTION_PLANS,
  ensureCompletePricingConfig,
  getPlanMonths,
} from '../constants/categories';
import {
  normalizeAdBrandKey,
  resolveRecordBrandKey,
} from '../utils/adBrandUtils';
import {
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  isFirestorePermissionError,
  OperationType,
} from './firebase';

const VALID_CATEGORY_SLUGS = new Set<CategorySlug>([
  'susu-bayi',
  'popok',
  'skincare-bayi',
  'botol-susu',
  'dot-bayi',
  'perlengkapan-makan',
  'perlengkapan-ibu-bayi',
  'perlengkapan-jalan-bayi',
]);

const MAX_PRODUCT_PHOTO_LENGTH = 220_000;
const MAX_BACKGROUND_PHOTO_LENGTH = 550_000;
const MAX_AD_MEDIA_URL_LENGTH = 2000;
const MAX_BANNER_DATA_URL_LENGTH = 260_000;

export interface StoreAuthSettingDoc {
  store_id: number;
  role: 'staff' | 'owner';
  userId: string;
  salt: string;
  hash: string;
  algo: 'pbkdf2' | 'iter-fnv';
  version: number;
  updatedAt: string;
}

export interface FirestoreAppRatingDoc {
  id: string;
  store_id: number;
  session_id: string;
  rating: 1 | 2 | 3;
  created_at: string;
}

export interface FirestoreStoreActivityDoc {
  id: string;
  store_id: number;
  session_id: string;
  event_type: 'app_session_start' | 'browse_category' | 'search_product' | 'product_view' | 'compare_ai';
  product_id?: number | null;
  product_ids?: number[];
  query_text?: string;
  category_slug?: string;
  result_count?: number;
  created_at: string;
}

function assertValidStoreId(storeId: number): number {
  const num = Number(storeId);
  if (!Number.isInteger(num) || num <= 0) {
    throw new Error('store_id tidak valid.');
  }
  return num;
}

export function isTrialStore(store?: Pick<StorePublicInfo, 'id' | 'isTrial'> | null): boolean {
  return Boolean(store?.isTrial) || store?.id === 999901;
}

function clampString(val: unknown, maxLen: number): string {
  const s = typeof val === 'string' ? val.trim() : '';
  return s.length <= maxLen ? s : s.slice(0, maxLen);
}

function ensureIsoTimestamp(val?: string | null): string {
  if (typeof val === 'string' && val.trim().length >= 10 && !Number.isNaN(Date.parse(val))) {
    return val.trim().slice(0, 64);
  }
  return new Date().toISOString();
}

function sanitizeId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-');
  const candidate = cleaned.length >= 3 ? cleaned : `${fallbackPrefix}-${Date.now()}`;
  return candidate.slice(0, 128);
}

async function recompressDataUrl(
  dataUrl: string,
  maxLength: number,
  initialMaxDim: number
): Promise<string> {
  if (!dataUrl || dataUrl.length <= maxLength) return dataUrl;
  if (!dataUrl.startsWith('data:image/') || typeof document === 'undefined') {
    return '';
  }

  const attempts: Array<{ maxDim: number; quality: number }> = [
    { maxDim: initialMaxDim, quality: 0.72 },
    { maxDim: Math.round(initialMaxDim * 0.75), quality: 0.6 },
    { maxDim: Math.round(initialMaxDim * 0.55), quality: 0.5 },
    { maxDim: 420, quality: 0.42 },
  ];

  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve('');
    img.onload = () => {
      for (const attempt of attempts) {
        const scale = Math.min(1, attempt.maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', attempt.quality);
        if (compressed.length <= maxLength) {
          resolve(compressed);
          return;
        }
      }
      resolve('');
    };
    img.src = dataUrl;
  });
}

async function fitImageUrlForFirestore(rawUrl: string | undefined, maxLength: number, maxDim: number): Promise<string> {
  const clean = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!clean) return '';
  if (clean.length <= maxLength) return clean;
  return recompressDataUrl(clean, maxLength, maxDim);
}

export async function fitBannerMediaUrlForFirestore(
  input: string | Blob | undefined
): Promise<string> {
  if (!input) return '';
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed || trimmed.startsWith('blob:')) return '';
    if (trimmed.startsWith('data:image/')) {
      return fitImageUrlForFirestore(trimmed, MAX_BANNER_DATA_URL_LENGTH, 1280);
    }
    return clampString(trimmed, MAX_AD_MEDIA_URL_LENGTH);
  }
  if (typeof FileReader === 'undefined') return '';
  const dataUrl = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve('');
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(input);
  });
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return '';
  return fitImageUrlForFirestore(dataUrl, MAX_BANNER_DATA_URL_LENGTH, 1280);
}

function checkFirestoreWritable(storeId?: number | null, store?: Pick<StorePublicInfo, 'id' | 'isTrial'> | null): boolean {
  if (!isFirebaseConfigured) return false;
  if (isTrialStore(store)) return false;
  if (storeId !== undefined && storeId !== null && storeId === 999901) return false;
  return true;
}

function handleOrFallback(error: unknown, op: OperationType, path: string): void {
  if (isFirestorePermissionError(error)) {
    handleFirestoreError(error, op, path);
  }
}

function logListenerError(error: unknown, op: OperationType, path: string): void {
  if (isFirestorePermissionError(error)) {
    console.warn(`[Firestore listener] ${op} ${path}:`, error);
  }
}

// --- CREDENTIAL VERIFIERS (PBKDF2-SHA256) ---

export async function computeSaltedVerifierHash(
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

export async function verifySaltedVerifierHash(
  password: string,
  verifier: Pick<StoreAuthSettingDoc, 'salt' | 'hash' | 'algo'>
): Promise<boolean> {
  const candidate = await computeSaltedVerifierHash(password, verifier.salt, verifier.algo);
  if (candidate.length !== verifier.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i += 1) {
    diff |= candidate.charCodeAt(i) ^ verifier.hash.charCodeAt(i);
  }
  return diff === 0;
}

// --- DTO SERIALIZERS & DESERIALIZERS ---

function serializeStoreForFirestore(
  store: StorePublicInfo | StoreAdminRecord,
  options?: {
    existingCreatedAt?: string;
    customBackgroundUrl?: string;
    staffPasswordVersion?: number;
  }
): Record<string, unknown> {
  const sid = assertValidStoreId(store.store_id ?? store.id);
  const now = new Date().toISOString();
  const adminRec = store as Partial<StoreAdminRecord>;
  const pubRec = store as Partial<StorePublicInfo>;
  const adMode =
    store.adMode === 'store' || store.adMode === 'developer' ? store.adMode : 'none';
  const discountType: DiscountType =
    pubRec.discountType === 'percent' || pubRec.discountType === 'nominal'
      ? pubRec.discountType
      : 'none';

  const payload: Record<string, unknown> = {
    store_id: sid,
    userId: clampString(store.userId, 80) || `toko${sid}`,
    ownerUserId: clampString(store.ownerUserId || '', 80),
    name: clampString(store.name, 120) || `Toko #${sid}`,
    isActive: Boolean(store.isActive),
    isRegistered: store.isRegistered !== false,
    isSubscriptionValid: Boolean(store.isSubscriptionValid),
    subscriptionPlan: store.subscriptionPlan ? clampString(store.subscriptionPlan, 32) : null,
    subscriptionPrice: Math.max(0, Math.round(Number(adminRec.subscriptionPrice) || 0)),
    subscriptionStartAt: adminRec.subscriptionStartAt
      ? clampString(adminRec.subscriptionStartAt, 64)
      : null,
    subscriptionEndAt: store.subscriptionEndAt ? clampString(store.subscriptionEndAt, 64) : null,
    blockReason: clampString(store.blockReason || '', 240),
    adMode,
    adPlan: store.adPlan ? clampString(store.adPlan, 32) : null,
    adPrice: Math.max(0, Math.round(Number(adminRec.adPrice) || 0)),
    adStartAt: adminRec.adStartAt ? clampString(adminRec.adStartAt, 64) : null,
    adEndAt: store.adEndAt ? clampString(store.adEndAt, 64) : null,
    isAdPackageValid: Boolean(store.isAdPackageValid),
    createdBySalesId: clampString(pubRec.createdBySalesId || '', 80),
    createdBySalesName: clampString(pubRec.createdBySalesName || '', 120),
    discountType,
    discountValue: Math.max(0, Math.round(Number(pubRec.discountValue) || 0)),
    finalTotalPrice: Math.max(
      0,
      Math.round(
        Number(
          pubRec.finalTotalPrice ??
            (Number(adminRec.subscriptionPrice) || 0) + (Number(adminRec.adPrice) || 0)
        ) || 0
      )
    ),
    paymentNote: clampString(pubRec.paymentNote || '', 500),
    createdAt: ensureIsoTimestamp(options?.existingCreatedAt || adminRec.createdAt || now),
    updatedAt: ensureIsoTimestamp(adminRec.updatedAt || now),
  };

  if (options?.customBackgroundUrl !== undefined) {
    payload.customBackgroundUrl = clampString(options.customBackgroundUrl, MAX_BACKGROUND_PHOTO_LENGTH);
  }
  if (typeof options?.staffPasswordVersion === 'number' && options.staffPasswordVersion >= 0) {
    payload.staffPasswordVersion = Math.floor(options.staffPasswordVersion);
  }
  return payload;
}

function deserializeStoreFromFirestore(raw: Record<string, unknown>): StoreAdminRecord {
  const sid = assertValidStoreId(Number(raw.store_id));
  const subEnd = typeof raw.subscriptionEndAt === 'string' ? raw.subscriptionEndAt : null;
  const subEndMs = subEnd ? Date.parse(subEnd) : NaN;
  const subStillTimeValid = !subEnd || (!Number.isNaN(subEndMs) && subEndMs > Date.now());
  const isActive = Boolean(raw.isActive);
  const isRegistered = raw.isRegistered !== false;
  const isSubscriptionValid = Boolean(raw.isSubscriptionValid) && isActive && isRegistered && subStillTimeValid;

  const adEnd = typeof raw.adEndAt === 'string' ? raw.adEndAt : null;
  const adEndMs = adEnd ? Date.parse(adEnd) : NaN;
  const adStillTimeValid = !adEnd || (!Number.isNaN(adEndMs) && adEndMs > Date.now());
  const adMode =
    raw.adMode === 'store' || raw.adMode === 'developer' ? raw.adMode : 'none';
  const isAdPackageValid =
    adMode === 'store'
      ? Boolean(raw.isAdPackageValid) && isSubscriptionValid && adStillTimeValid
      : adMode === 'developer' && isSubscriptionValid;
  const discountType: DiscountType =
    raw.discountType === 'percent' || raw.discountType === 'nominal' ? raw.discountType : 'none';

  return {
    id: sid,
    store_id: sid,
    userId: String(raw.userId || ''),
    ownerUserId: String(raw.ownerUserId || ''),
    name: String(raw.name || ''),
    isActive,
    isRegistered,
    isSubscriptionValid,
    subscriptionPlan: (raw.subscriptionPlan as StorePublicInfo['subscriptionPlan']) ?? null,
    subscriptionPrice: Number(raw.subscriptionPrice) || 0,
    subscriptionStartAt: typeof raw.subscriptionStartAt === 'string' ? raw.subscriptionStartAt : null,
    subscriptionEndAt: subEnd,
    blockReason: String(raw.blockReason || ''),
    adMode,
    adPlan: (raw.adPlan as StorePublicInfo['adPlan']) ?? null,
    adPrice: Number(raw.adPrice) || 0,
    adStartAt: typeof raw.adStartAt === 'string' ? raw.adStartAt : null,
    adEndAt: adEnd,
    isAdPackageValid,
    isTrial: false,
    createdBySalesId: typeof raw.createdBySalesId === 'string' ? raw.createdBySalesId : '',
    createdBySalesName: typeof raw.createdBySalesName === 'string' ? raw.createdBySalesName : '',
    discountType,
    discountValue: Number(raw.discountValue) || 0,
    finalTotalPrice: Number(raw.finalTotalPrice) || 0,
    paymentNote: typeof raw.paymentNote === 'string' ? raw.paymentNote : '',
    productCount: 0,
    createdAt: ensureIsoTimestamp(raw.createdAt as string),
    updatedAt: ensureIsoTimestamp(raw.updatedAt as string),
  };
}

async function serializeProductForFirestore(
  storeId: number,
  product: ProductRecord,
  existingCreatedAt?: string
): Promise<Record<string, unknown>> {
  const sid = assertValidStoreId(storeId);
  const pid = Number(product.id);
  if (!Number.isInteger(pid) || pid <= 0) {
    throw new Error('ID produk tidak valid.');
  }
  const categorySlug: CategorySlug = VALID_CATEGORY_SLUGS.has(product.categorySlug)
    ? product.categorySlug
    : 'susu-bayi';
  const discountType: DiscountType =
    product.discountType === 'percent' || product.discountType === 'nominal'
      ? product.discountType
      : 'none';
  const aiPriceTier: PriceTier | null =
    product.aiPriceTier === 'GOLD' ||
    product.aiPriceTier === 'PLATINUM' ||
    product.aiPriceTier === 'PREMIUM'
      ? product.aiPriceTier
      : null;

  const [primaryPhotoUrl, frontPackagingUrl, backPackagingUrl] = await Promise.all([
    fitImageUrlForFirestore(product.primaryPhotoUrl, MAX_PRODUCT_PHOTO_LENGTH, 720),
    fitImageUrlForFirestore(product.frontPackagingUrl, MAX_PRODUCT_PHOTO_LENGTH, 640),
    fitImageUrlForFirestore(product.backPackagingUrl, MAX_PRODUCT_PHOTO_LENGTH, 640),
  ]);

  const now = new Date().toISOString();
  return {
    id: pid,
    store_id: sid,
    categorySlug,
    name: clampString(product.name, 160) || `Produk #${pid}`,
    brand: clampString(product.brand, 100) || 'Umum',
    variant: clampString(product.variant, 120),
    sizeVolume: clampString(product.sizeVolume, 80),
    barcode: clampString(product.barcode, 64),
    isActive: product.isActive !== false,
    description: clampString(product.description, 2000),
    composition: clampString(product.composition, 2000),
    specifications: clampString(product.specifications, 2000),
    benefits: clampString(product.benefits, 2000),
    usageInstructions: clampString(product.usageInstructions, 2000),
    ageRecommendation: clampString(product.ageRecommendation, 240),
    verifiedSource: clampString(product.verifiedSource, 240),
    aiVerified: Boolean(product.aiVerified),
    aiPriceTier,
    competitorPriceNote: clampString(product.competitorPriceNote, 400),
    primaryPhotoUrl,
    frontPackagingUrl,
    backPackagingUrl,
    originalPrice: Math.max(
      0,
      Math.round(Number(product.originalPrice ?? product.storePrice) || 0)
    ),
    discountType,
    discountValue: Math.max(0, Math.round(Number(product.discountValue) || 0)),
    storePrice: Math.max(0, Math.round(Number(product.storePrice) || 0)),
    stockQty: Math.min(1_000_000, Math.max(0, Math.round(Number(product.stockQty) || 0))),
    createdAt: ensureIsoTimestamp(existingCreatedAt || product.createdAt || now),
    updatedAt: ensureIsoTimestamp(product.updatedAt || now),
  };
}

function deserializeProductFromFirestore(storeId: number, raw: Record<string, unknown>): ProductRecord {
  const sid = assertValidStoreId(Number(raw.store_id ?? storeId));
  return {
    id: Number(raw.id),
    storeId: sid,
    store_id: sid,
    categorySlug: VALID_CATEGORY_SLUGS.has(raw.categorySlug as CategorySlug)
      ? (raw.categorySlug as CategorySlug)
      : 'susu-bayi',
    name: String(raw.name || ''),
    brand: String(raw.brand || ''),
    variant: String(raw.variant || ''),
    sizeVolume: String(raw.sizeVolume || ''),
    barcode: String(raw.barcode || ''),
    isActive: raw.isActive !== false,
    description: String(raw.description || ''),
    composition: String(raw.composition || ''),
    specifications: String(raw.specifications || ''),
    benefits: String(raw.benefits || ''),
    usageInstructions: String(raw.usageInstructions || ''),
    ageRecommendation: String(raw.ageRecommendation || ''),
    verifiedSource: String(raw.verifiedSource || ''),
    aiVerified: Boolean(raw.aiVerified),
    aiPriceTier: (raw.aiPriceTier as PriceTier | null) ?? null,
    competitorPriceNote: String(raw.competitorPriceNote || ''),
    primaryPhotoUrl: String(raw.primaryPhotoUrl || ''),
    frontPackagingUrl: String(raw.frontPackagingUrl || ''),
    backPackagingUrl: String(raw.backPackagingUrl || ''),
    originalPrice: Number(raw.originalPrice ?? raw.storePrice) || 0,
    discountType: (raw.discountType as DiscountType) || 'none',
    discountValue: Number(raw.discountValue) || 0,
    storePrice: Math.max(0, Math.round(Number(raw.storePrice) || 0)),
    stockQty: Math.max(0, Math.round(Number(raw.stockQty) || 0)),
    createdAt: ensureIsoTimestamp(raw.createdAt as string),
    updatedAt: ensureIsoTimestamp(raw.updatedAt as string),
  };
}

function normalizePaymentMethodClient(raw: unknown): PaymentMethodId {
  if (raw === 'bank_transfer' || raw === 'ewallet_qris') return raw;
  return 'cash';
}

function normalizePaymentStatusClient(raw: unknown, method: PaymentMethodId): OrderPaymentStatus {
  if (
    raw === 'waiting_cash' ||
    raw === 'pending_online' ||
    raw === 'paid' ||
    raw === 'failed' ||
    raw === 'expired'
  ) {
    return raw;
  }
  return method === 'cash' ? 'waiting_cash' : 'pending_online';
}

function serializeOrderForFirestore(storeId: number, order: SalesOrderRecord): Record<string, unknown> {
  const sid = assertValidStoreId(storeId);
  const receiptNumber = sanitizeId(order.receiptNumber, 'SBA').slice(0, 64);
  const cleanItems = (order.items || []).slice(0, 100).map((it) => {
    const qty = Math.max(1, Math.min(999, Math.round(Number(it.quantity) || 1)));
    const unitPrice = Math.max(0, Math.round(Number(it.unitPrice) || 0));
    const lineTotal = Math.max(0, Math.round(Number(it.lineTotal) || qty * unitPrice));
    return {
      productId: Math.max(0, Math.round(Number(it.productId) || 0)),
      productName: clampString(it.productName, 160) || 'Produk Bayi',
      brand: clampString(it.brand, 100) || 'Tanpa Merek',
      variant: clampString(it.variant || '', 120),
      categorySlug: clampString(String(it.categorySlug || ''), 60),
      quantity: qty,
      unitPrice,
      lineTotal,
    };
  });

  if (cleanItems.length === 0) {
    throw new Error('Daftar item order tidak boleh kosong.');
  }

  const status = order.status === 'printed' ? 'printed' : 'incoming';
  const paymentMethod = normalizePaymentMethodClient(order.paymentMethod);
  const paymentStatus = normalizePaymentStatusClient(order.paymentStatus, paymentMethod);
  const now = new Date().toISOString();
  const payload: Record<string, unknown> = {
    store_id: sid,
    receiptNumber,
    sessionId: clampString(order.sessionId || '', 128),
    customerName: clampString(order.customerName, 100) || 'Konsumen',
    whatsappNumber: clampString(order.whatsappNumber || '', 40),
    note: clampString(order.note || '', 300),
    subtotalAmount: Math.max(0, Math.round(Number(order.subtotalAmount) || 0)),
    priorityFee: Math.max(0, Math.round(Number(order.priorityFee) || 0)),
    totalAmount: Math.max(0, Math.round(Number(order.totalAmount) || 0)),
    isPriorityOrder: Boolean(order.isPriorityOrder) || Number(order.priorityFee || 0) > 0,
    status,
    printedAt: status === 'printed' ? ensureIsoTimestamp(order.printedAt || now) : null,
    printerName: status === 'printed' ? clampString(order.printerName || '', 120) : '',
    paymentMethod,
    paymentStatus,
    paymentChannel: clampString(order.paymentChannel || (paymentMethod === 'cash' ? 'Tunai Kasir' : ''), 80),
    paymentReference: clampString(order.paymentReference || '', 80),
    paymentTargetSummary: clampString(order.paymentTargetSummary || '', 240),
    qrisPayload: clampString(order.qrisPayload || '', 1024),
    paymentVerifiedSource: clampString(order.paymentVerifiedSource || '', 80),
    paymentCommitHash: clampString(order.paymentCommitHash || '', 128),
    paidAt: order.paidAt ? ensureIsoTimestamp(order.paidAt) : null,
    paymentUpdatedAt: ensureIsoTimestamp(order.paymentUpdatedAt || now),
    paymentExpiresAt: order.paymentExpiresAt ? ensureIsoTimestamp(order.paymentExpiresAt) : null,
    items: cleanItems,
    createdAt: ensureIsoTimestamp(order.createdAt || now),
    updatedAt: now,
  };
  if (order.paymentVerificationProof) {
    payload.paymentVerificationProof = clampString(order.paymentVerificationProof, 128);
  }
  return payload;
}

function deserializeOrderFromFirestore(storeId: number, raw: Record<string, unknown>): SalesOrderRecord {
  const sid = assertValidStoreId(Number(raw.store_id ?? storeId));
  const status = raw.status === 'printed' ? 'printed' : 'incoming';
  const paymentMethod = normalizePaymentMethodClient(raw.paymentMethod);
  const paymentStatus = normalizePaymentStatusClient(raw.paymentStatus, paymentMethod);
  return {
    storeId: sid,
    store_id: sid,
    receiptNumber: String(raw.receiptNumber || ''),
    sessionId: String(raw.sessionId || ''),
    customerName: String(raw.customerName || ''),
    whatsappNumber: String(raw.whatsappNumber || ''),
    note: String(raw.note || ''),
    subtotalAmount: Math.max(0, Math.round(Number(raw.subtotalAmount) || 0)),
    priorityFee: Math.max(0, Math.round(Number(raw.priorityFee) || 0)),
    totalAmount: Math.max(0, Math.round(Number(raw.totalAmount) || 0)),
    isPriorityOrder: Boolean(raw.isPriorityOrder) || Number(raw.priorityFee || 0) > 0,
    status,
    printedAt: status === 'printed' && typeof raw.printedAt === 'string' ? raw.printedAt : null,
    printerName: status === 'printed' ? String(raw.printerName || '') : '',
    paymentMethod,
    paymentStatus,
    paymentChannel: typeof raw.paymentChannel === 'string' ? raw.paymentChannel : '',
    paymentReference: typeof raw.paymentReference === 'string' ? raw.paymentReference : '',
    paymentTargetSummary: typeof raw.paymentTargetSummary === 'string' ? raw.paymentTargetSummary : '',
    qrisPayload: typeof raw.qrisPayload === 'string' ? raw.qrisPayload : '',
    paymentVerifiedSource: typeof raw.paymentVerifiedSource === 'string' ? raw.paymentVerifiedSource : '',
    paymentCommitHash: typeof raw.paymentCommitHash === 'string' ? raw.paymentCommitHash : '',
    paymentVerificationProof: typeof raw.paymentVerificationProof === 'string' ? raw.paymentVerificationProof : '',
    paidAt: typeof raw.paidAt === 'string' ? raw.paidAt : null,
    paymentUpdatedAt: typeof raw.paymentUpdatedAt === 'string' ? raw.paymentUpdatedAt : null,
    paymentExpiresAt: typeof raw.paymentExpiresAt === 'string' ? raw.paymentExpiresAt : null,
    items: Array.isArray(raw.items) ? (raw.items as SalesOrderRecord['items']) : [],
    createdAt: ensureIsoTimestamp(raw.createdAt as string),
  };
}

// --- STORE OPERATIONS (/stores/{storeId}) ---

export async function ensureStoreDocInFirestore(store?: StorePublicInfo | null): Promise<void> {
  if (!store || !checkFirestoreWritable(store.id, store)) return;
  const sid = assertValidStoreId(store.store_id ?? store.id);
  const path = `stores/${sid}`;
  try {
    const ref = doc(db, 'stores', String(sid));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, serializeStoreForFirestore(store));
    }
  } catch (error) {
    handleOrFallback(error, OperationType.WRITE, path);
  }
}

export async function upsertStoreInFirestore(
  store: StorePublicInfo | StoreAdminRecord,
  options?: { customBackgroundUrl?: string; staffPasswordVersion?: number }
): Promise<void> {
  if (!checkFirestoreWritable(store.id, store)) return;
  const sid = assertValidStoreId(store.store_id ?? store.id);
  const path = `stores/${sid}`;
  try {
    const ref = doc(db, 'stores', String(sid));
    const snap = await getDoc(ref);
    const existingData = snap.exists() ? (snap.data() as Record<string, unknown>) : undefined;
    const bgUrl =
      options?.customBackgroundUrl !== undefined
        ? await fitImageUrlForFirestore(
            options.customBackgroundUrl,
            MAX_BACKGROUND_PHOTO_LENGTH,
            1440
          )
        : typeof existingData?.customBackgroundUrl === 'string'
          ? existingData.customBackgroundUrl
          : undefined;
    const payload = serializeStoreForFirestore(store, {
      existingCreatedAt:
        typeof existingData?.createdAt === 'string' ? existingData.createdAt : undefined,
      customBackgroundUrl: bgUrl,
      staffPasswordVersion:
        options?.staffPasswordVersion ??
        (typeof existingData?.staffPasswordVersion === 'number'
          ? existingData.staffPasswordVersion
          : undefined),
    });
    await setDoc(ref, payload);
  } catch (error) {
    handleOrFallback(error, OperationType.WRITE, path);
  }
}

export async function fetchStoreFromFirestore(
  storeId: number
): Promise<{ store: StoreAdminRecord; customBackgroundUrl: string } | null> {
  if (!checkFirestoreWritable(storeId)) return null;
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}`;
  try {
    const snap = await getDoc(doc(db, 'stores', String(sid)));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      store: deserializeStoreFromFirestore(data),
      customBackgroundUrl: typeof data.customBackgroundUrl === 'string' ? data.customBackgroundUrl : '',
    };
  } catch (error) {
    handleOrFallback(error, OperationType.GET, path);
    return null;
  }
}

export async function findStoreByLoginUserIdInFirestore(
  userIdInput: string
): Promise<{ store: StoreAdminRecord; matchedRole: 'staff' | 'owner' } | null> {
  if (!isFirebaseConfigured) return null;
  const target = userIdInput.trim().toLowerCase();
  if (!target) return null;
  const path = 'stores';
  try {
    const q = query(collection(db, 'stores'), where('isRegistered', '==', true));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const staffUid = String(data.userId || '').trim().toLowerCase();
      const ownerUid = String(data.ownerUserId || '').trim().toLowerCase();
      if (staffUid && staffUid === target) {
        return { store: deserializeStoreFromFirestore(data), matchedRole: 'staff' };
      }
      if (ownerUid && ownerUid === target) {
        return { store: deserializeStoreFromFirestore(data), matchedRole: 'owner' };
      }
    }
    return null;
  } catch (error) {
    handleOrFallback(error, OperationType.LIST, path);
    return null;
  }
}

export async function listStoresFromFirestore(): Promise<StoreAdminRecord[]> {
  if (!isFirebaseConfigured) return [];
  const path = 'stores';
  try {
    const q = query(collection(db, 'stores'), where('isRegistered', '==', true));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => deserializeStoreFromFirestore(d.data() as Record<string, unknown>))
      .sort((a, b) => a.id - b.id);
  } catch (error) {
    handleOrFallback(error, OperationType.LIST, path);
    return [];
  }
}

export function subscribeStoreInFirestore(
  storeId: number,
  onChange: (payload: { store: StoreAdminRecord; customBackgroundUrl: string }) => void
): Unsubscribe {
  if (!checkFirestoreWritable(storeId)) return () => {};
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}`;
  return onSnapshot(
    doc(db, 'stores', String(sid)),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      onChange({
        store: deserializeStoreFromFirestore(data),
        customBackgroundUrl:
          typeof data.customBackgroundUrl === 'string' ? data.customBackgroundUrl : '',
      });
    },
    (error) => {
      logListenerError(error, OperationType.GET, path);
    }
  );
}

export function subscribeStoresInFirestore(
  onChange: (stores: StoreAdminRecord[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured) return () => {};
  const path = 'stores';
  const q = query(collection(db, 'stores'), where('isRegistered', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const stores = snap.docs
        .map((d) => deserializeStoreFromFirestore(d.data() as Record<string, unknown>))
        .sort((a, b) => a.id - b.id);
      onChange(stores);
    },
    (error) => {
      logListenerError(error, OperationType.LIST, path);
    }
  );
}

export async function registerStoreInFirestore(input: {
  name: string;
  userId: string;
  staffPassword: string;
  ownerUserId: string;
  ownerPassword: string;
  subscriptionPlan: SubscriptionPlanId;
  subscriptionPrice: number;
  adMode: AdOwnerType;
  adPlan: SubscriptionPlanId | null;
  adPrice: number;
  discountType?: DiscountType;
  discountValue?: number;
  finalTotalPrice?: number;
  paymentNote?: string;
  extraUsedStoreIds?: number[];
}): Promise<StoreAdminRecord> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  const cleanName = clampString(input.name, 120);
  const cleanStaffId = clampString(input.userId, 80);
  const cleanOwnerId = clampString(input.ownerUserId, 80);
  const staffPass = String(input.staffPassword || '').trim();
  const ownerPass = String(input.ownerPassword || '').trim();

  if (!cleanName || cleanStaffId.length < 2 || cleanOwnerId.length < 2) {
    throw new Error('Nama toko, User ID Pegawai, dan User ID Owner wajib diisi (minimal 2 karakter).');
  }
  if (cleanStaffId.toLowerCase() === cleanOwnerId.toLowerCase()) {
    throw new Error('User ID Pegawai Toko dan User ID Menu Owner harus berbeda.');
  }
  const reserved = new Set(['280308', 'trial account']);
  if (reserved.has(cleanStaffId.toLowerCase()) || reserved.has(cleanOwnerId.toLowerCase())) {
    throw new Error('User ID "280308" atau "trial account" tidak dapat digunakan.');
  }
  if (staffPass.length < 4 || ownerPass.length < 4) {
    throw new Error('Password Pegawai dan Owner minimal 4 karakter.');
  }

  const [existingFsStores, staffStoreConflict, ownerStoreConflict, salesConflict1, salesConflict2] =
    await Promise.all([
      listStoresFromFirestore(),
      findStoreByLoginUserIdInFirestore(cleanStaffId),
      findStoreByLoginUserIdInFirestore(cleanOwnerId),
      fetchSalesAccountWithVerifierFromFirestore(cleanStaffId),
      fetchSalesAccountWithVerifierFromFirestore(cleanOwnerId),
    ]);

  if (staffStoreConflict || salesConflict1) {
    throw new Error(`User ID Pegawai "${cleanStaffId}" sudah digunakan akun lain.`);
  }
  if (ownerStoreConflict || salesConflict2) {
    throw new Error(`User ID Owner "${cleanOwnerId}" sudah digunakan akun lain.`);
  }

  const usedIds = [
    ...existingFsStores.map((s) => s.id),
    ...(input.extraUsedStoreIds || []),
  ].filter((id) => Number.isInteger(id) && id > 0 && id < 900000);
  const newStoreId = (usedIds.length > 0 ? Math.max(100, ...usedIds) : 100) + 1;

  const subDates = addMonthsFromNowIso(getPlanMonths(input.subscriptionPlan));
  const resolvedAdMode: AdOwnerType =
    input.adMode === 'store' || input.adMode === 'developer' ? input.adMode : 'none';
  const resolvedAdPlan: SubscriptionPlanId | null =
    resolvedAdMode === 'store' ? input.adPlan || '3_months' : null;
  const adDates =
    resolvedAdMode === 'store' && resolvedAdPlan
      ? addMonthsFromNowIso(getPlanMonths(resolvedAdPlan))
      : null;

  const subPrice = Math.max(0, Math.round(Number(input.subscriptionPrice) || 0));
  const adPrice = Math.max(0, Math.round(Number(input.adPrice) || 0));
  const discountType: DiscountType =
    input.discountType === 'percent' || input.discountType === 'nominal' ? input.discountType : 'none';
  const discountValue = Math.max(0, Math.round(Number(input.discountValue) || 0));
  const finalTotalPrice = Math.max(
    0,
    Math.round(Number(input.finalTotalPrice ?? subPrice + adPrice) || 0)
  );
  const now = new Date().toISOString();

  const newStore: StoreAdminRecord = {
    id: newStoreId,
    store_id: newStoreId,
    userId: cleanStaffId,
    ownerUserId: cleanOwnerId,
    name: cleanName,
    isActive: true,
    isRegistered: true,
    isSubscriptionValid: true,
    subscriptionPlan: input.subscriptionPlan,
    subscriptionPrice: subPrice,
    subscriptionStartAt: subDates.start,
    subscriptionEndAt: subDates.end,
    blockReason: '',
    adMode: resolvedAdMode,
    adPlan: resolvedAdPlan,
    adPrice,
    adStartAt: adDates ? adDates.start : null,
    adEndAt: adDates ? adDates.end : null,
    isAdPackageValid: resolvedAdMode === 'store' || resolvedAdMode === 'developer',
    isTrial: false,
    discountType,
    discountValue,
    finalTotalPrice,
    paymentNote: clampString(input.paymentNote || '', 500),
    productCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  const [staffVerifier, ownerVerifier] = await Promise.all([
    createCredentialVerifierPayload(cleanStaffId, staffPass, 1),
    createCredentialVerifierPayload(cleanOwnerId, ownerPass, 1),
  ]);

  await upsertStoreInFirestore(newStore, { staffPasswordVersion: 1 });
  await Promise.all([
    writeStoreCredentialVerifierDoc(newStoreId, 'staff', staffVerifier, newStore),
    writeStoreCredentialVerifierDoc(newStoreId, 'owner', ownerVerifier, newStore),
  ]);

  return newStore;
}

export async function updateStoreAdminInFirestore(
  storeId: number,
  input: {
    name: string;
    userId: string;
    ownerUserId: string;
    staffPassword?: string;
    ownerPassword?: string;
  }
): Promise<StoreAdminRecord | null> {
  if (!checkFirestoreWritable(storeId)) return null;
  const sid = assertValidStoreId(storeId);
  const cleanName = clampString(input.name, 120);
  const cleanStaffId = clampString(input.userId, 80);
  const cleanOwnerId = clampString(input.ownerUserId, 80);
  if (!cleanName || cleanStaffId.length < 2 || cleanOwnerId.length < 2) {
    throw new Error('Nama toko, User ID Pegawai, dan User ID Owner wajib diisi.');
  }
  if (cleanStaffId.toLowerCase() === cleanOwnerId.toLowerCase()) {
    throw new Error('User ID Pegawai dan User ID Owner harus berbeda.');
  }
  const staffPass = String(input.staffPassword || '').trim();
  const ownerPass = String(input.ownerPassword || '').trim();
  if (staffPass && staffPass.length < 4) {
    throw new Error('Password Pegawai baru minimal 4 karakter.');
  }
  if (ownerPass && ownerPass.length < 4) {
    throw new Error('Password Owner baru minimal 4 karakter.');
  }

  const [staffConflict, ownerConflict, sales1, sales2] = await Promise.all([
    findStoreByLoginUserIdInFirestore(cleanStaffId),
    findStoreByLoginUserIdInFirestore(cleanOwnerId),
    fetchSalesAccountWithVerifierFromFirestore(cleanStaffId),
    fetchSalesAccountWithVerifierFromFirestore(cleanOwnerId),
  ]);
  if ((staffConflict && staffConflict.store.id !== sid) || sales1) {
    throw new Error(`User ID Pegawai "${cleanStaffId}" sudah dipakai akun lain.`);
  }
  if ((ownerConflict && ownerConflict.store.id !== sid) || sales2) {
    throw new Error(`User ID Owner "${cleanOwnerId}" sudah dipakai akun lain.`);
  }

  const path = `stores/${sid}`;
  try {
    const ref = doc(db, 'stores', String(sid));
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const now = new Date().toISOString();
    await updateDoc(ref, {
      name: cleanName,
      userId: cleanStaffId,
      ownerUserId: cleanOwnerId,
      updatedAt: now,
    });

    const updatedSnap = await getDoc(ref);
    const updatedStore = updatedSnap.exists()
      ? deserializeStoreFromFirestore(updatedSnap.data() as Record<string, unknown>)
      : null;

    if (staffPass) {
      await syncStoreCredentialVerifierToFirestore(
        updatedStore || ({ id: sid, store_id: sid, userId: cleanStaffId, name: cleanName } as StorePublicInfo),
        'staff',
        cleanStaffId,
        staffPass
      );
    } else {
      const existingStaffAuth = await fetchStoreCredentialVerifierFromFirestore(sid, 'staff');
      if (existingStaffAuth && existingStaffAuth.userId !== cleanStaffId) {
        await writeStoreCredentialVerifierDoc(
          sid,
          'staff',
          {
            userId: cleanStaffId,
            salt: existingStaffAuth.salt,
            hash: existingStaffAuth.hash,
            algo: existingStaffAuth.algo,
            version: existingStaffAuth.version + 1,
          },
          updatedStore
        );
      }
    }

    if (ownerPass) {
      await syncStoreCredentialVerifierToFirestore(
        updatedStore || ({ id: sid, store_id: sid, userId: cleanStaffId, ownerUserId: cleanOwnerId, name: cleanName } as StorePublicInfo),
        'owner',
        cleanOwnerId,
        ownerPass
      );
    } else {
      const existingOwnerAuth = await fetchStoreCredentialVerifierFromFirestore(sid, 'owner');
      if (existingOwnerAuth && existingOwnerAuth.userId !== cleanOwnerId) {
        await writeStoreCredentialVerifierDoc(
          sid,
          'owner',
          {
            userId: cleanOwnerId,
            salt: existingOwnerAuth.salt,
            hash: existingOwnerAuth.hash,
            algo: existingOwnerAuth.algo,
            version: existingOwnerAuth.version + 1,
          },
          updatedStore
        );
      }
    }

    return updatedStore;
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
    throw error;
  }
}

export async function toggleStoreActiveInFirestore(
  storeId: number,
  isActive: boolean,
  blockReason = ''
): Promise<StoreAdminRecord | null> {
  if (!checkFirestoreWritable(storeId)) return null;
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}`;
  try {
    const ref = doc(db, 'stores', String(sid));
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    const subEnd = typeof raw.subscriptionEndAt === 'string' ? raw.subscriptionEndAt : null;
    const subEndMs = subEnd ? Date.parse(subEnd) : NaN;
    const subStillTimeValid = !subEnd || (!Number.isNaN(subEndMs) && subEndMs > Date.now());
    const nextSubValid = Boolean(isActive) && subStillTimeValid;
    const adMode = raw.adMode === 'store' || raw.adMode === 'developer' ? raw.adMode : 'none';
    const adEnd = typeof raw.adEndAt === 'string' ? raw.adEndAt : null;
    const adEndMs = adEnd ? Date.parse(adEnd) : NaN;
    const adStillTimeValid = !adEnd || (!Number.isNaN(adEndMs) && adEndMs > Date.now());
    const nextAdValid =
      adMode === 'store'
        ? nextSubValid && adStillTimeValid
        : adMode === 'developer' && nextSubValid;
    const now = new Date().toISOString();

    await updateDoc(ref, {
      isActive: Boolean(isActive),
      isSubscriptionValid: nextSubValid,
      isAdPackageValid: nextAdValid,
      blockReason: isActive
        ? ''
        : clampString(blockReason || 'Dinonaktifkan oleh Pengembang', 240),
      updatedAt: now,
    });
    const updatedSnap = await getDoc(ref);
    return updatedSnap.exists()
      ? deserializeStoreFromFirestore(updatedSnap.data() as Record<string, unknown>)
      : null;
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
    throw error;
  }
}

export async function stopStoreSubscriptionInFirestore(
  storeId: number,
  reason = 'Berlangganan dihentikan oleh Pengembang.'
): Promise<StoreAdminRecord | null> {
  if (!checkFirestoreWritable(storeId)) return null;
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}`;
  try {
    const ref = doc(db, 'stores', String(sid));
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const now = new Date().toISOString();
    await updateDoc(ref, {
      isActive: false,
      isSubscriptionValid: false,
      isAdPackageValid: false,
      subscriptionEndAt: now,
      blockReason: clampString(reason, 240),
      updatedAt: now,
    });
    const updatedSnap = await getDoc(ref);
    return updatedSnap.exists()
      ? deserializeStoreFromFirestore(updatedSnap.data() as Record<string, unknown>)
      : null;
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
    throw error;
  }
}

export async function renewStoreInFirestore(
  storeId: number,
  subscriptionPlan: SubscriptionPlanId,
  subscriptionPrice: number
): Promise<StoreAdminRecord | null> {
  if (!checkFirestoreWritable(storeId)) return null;
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}`;
  try {
    const ref = doc(db, 'stores', String(sid));
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    const dates = addMonthsFromNowIso(getPlanMonths(subscriptionPlan));
    const price = Math.max(0, Math.round(Number(subscriptionPrice) || 0));
    const adPrice = Math.max(0, Math.round(Number(raw.adPrice) || 0));
    const adMode = raw.adMode === 'store' || raw.adMode === 'developer' ? raw.adMode : 'none';
    const adEnd = typeof raw.adEndAt === 'string' ? raw.adEndAt : null;
    const adEndMs = adEnd ? Date.parse(adEnd) : NaN;
    const adStillValid = !adEnd || (!Number.isNaN(adEndMs) && adEndMs > Date.now());
    const isAdValid = adMode === 'store' ? adStillValid : adMode === 'developer';

    await updateDoc(ref, {
      isActive: true,
      isRegistered: true,
      isSubscriptionValid: true,
      subscriptionPlan,
      subscriptionPrice: price,
      subscriptionStartAt: dates.start,
      subscriptionEndAt: dates.end,
      blockReason: '',
      isAdPackageValid: isAdValid,
      finalTotalPrice: price + adPrice,
      updatedAt: dates.start,
    });
    const updatedSnap = await getDoc(ref);
    return updatedSnap.exists()
      ? deserializeStoreFromFirestore(updatedSnap.data() as Record<string, unknown>)
      : null;
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
    throw error;
  }
}

export async function assignStoreAdPlanInFirestore(
  storeId: number,
  adMode: AdOwnerType,
  adPlan: SubscriptionPlanId | null,
  adPrice: number
): Promise<StoreAdminRecord | null> {
  if (!checkFirestoreWritable(storeId)) return null;
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}`;
  try {
    const ref = doc(db, 'stores', String(sid));
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    const resolvedMode: AdOwnerType =
      adMode === 'store' || adMode === 'developer' ? adMode : 'none';
    const resolvedPlan = resolvedMode === 'store' ? adPlan || '3_months' : null;
    const dates =
      resolvedMode === 'store' && resolvedPlan
        ? addMonthsFromNowIso(getPlanMonths(resolvedPlan))
        : null;
    const cleanAdPrice = resolvedMode === 'store' ? Math.max(0, Math.round(Number(adPrice) || 0)) : 0;
    const subPrice = Math.max(0, Math.round(Number(raw.subscriptionPrice) || 0));
    const now = new Date().toISOString();

    await updateDoc(ref, {
      adMode: resolvedMode,
      adPlan: resolvedPlan,
      adPrice: cleanAdPrice,
      adStartAt: dates ? dates.start : null,
      adEndAt: dates ? dates.end : null,
      isAdPackageValid: resolvedMode === 'store' || resolvedMode === 'developer',
      finalTotalPrice: subPrice + cleanAdPrice,
      updatedAt: now,
    });
    const updatedSnap = await getDoc(ref);
    return updatedSnap.exists()
      ? deserializeStoreFromFirestore(updatedSnap.data() as Record<string, unknown>)
      : null;
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
    throw error;
  }
}

export async function updateStoreBackgroundInFirestore(
  storeId: number,
  dataUrl: string,
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId, fallbackStore)) return;
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}`;
  try {
    await ensureStoreDocInFirestore(fallbackStore);
    const ref = doc(db, 'stores', String(sid));
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const fitted = await fitImageUrlForFirestore(dataUrl, MAX_BACKGROUND_PHOTO_LENGTH, 1440);
    await updateDoc(ref, {
      customBackgroundUrl: fitted,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
  }
}

export async function deleteStoreWithSubcollectionsFromFirestore(storeId: number): Promise<void> {
  if (!checkFirestoreWritable(storeId)) return;
  const sid = assertValidStoreId(storeId);
  const rootPath = `stores/${sid}`;
  try {
    await deleteDoc(doc(db, 'stores', String(sid)));

    const subcollections = ['settings', 'products', 'orders', 'reviews', 'ads', 'activity'] as const;
    for (const sub of subcollections) {
      const colRef = collection(db, 'stores', String(sid), sub);
      const q = query(colRef, where('store_id', '==', sid));
      const snap = await getDocs(q);
      if (snap.empty) continue;
      let batch = writeBatch(db);
      let count = 0;
      for (const d of snap.docs) {
        batch.delete(d.ref);
        count += 1;
        if (count >= 400) {
          await batch.commit();
          batch = writeBatch(db);
          count = 0;
        }
      }
      if (count > 0) {
        await batch.commit();
      }
    }
  } catch (error) {
    handleOrFallback(error, OperationType.DELETE, rootPath);
  }
}

// --- CREDENTIAL VERIFIERS (/stores/{storeId}/settings/{settingId}) ---

export async function createCredentialVerifierPayload(
  userId: string,
  plainPassword: string,
  version = 1
): Promise<SaltedCredentialVerifierPayload> {
  const cleanUserId = clampString(userId, 80);
  if (cleanUserId.length < 2 || !plainPassword) {
    throw new Error('User ID minimal 2 karakter dan password wajib diisi.');
  }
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

  return {
    userId: cleanUserId,
    salt,
    hash,
    algo,
    version: Math.max(1, Math.round(version)),
  };
}

export async function writeStoreCredentialVerifierDoc(
  storeId: number,
  role: 'staff' | 'owner',
  verifier: SaltedCredentialVerifierPayload,
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId, fallbackStore)) return;
  const sid = assertValidStoreId(storeId);
  const settingId = role === 'owner' ? 'owner_auth' : 'staff_auth';
  const path = `stores/${sid}/settings/${settingId}`;
  try {
    await ensureStoreDocInFirestore(fallbackStore);
    const ref = doc(db, 'stores', String(sid), 'settings', settingId);
    const now = new Date().toISOString();
    const docPayload: StoreAuthSettingDoc = {
      store_id: sid,
      role,
      userId: clampString(verifier.userId, 80),
      salt: clampString(verifier.salt, 128),
      hash: clampString(verifier.hash, 256),
      algo: verifier.algo === 'iter-fnv' ? 'iter-fnv' : 'pbkdf2',
      version: Math.max(1, Math.round(Number(verifier.version) || 1)),
      updatedAt: now,
    };
    await setDoc(ref, docPayload);
    if (role === 'staff') {
      const storeRef = doc(db, 'stores', String(sid));
      const storeSnap = await getDoc(storeRef);
      if (storeSnap.exists()) {
        await updateDoc(storeRef, {
          staffPasswordVersion: docPayload.version,
          updatedAt: now,
        });
      }
    }
  } catch (error) {
    handleOrFallback(error, OperationType.WRITE, path);
  }
}

export async function syncStoreCredentialVerifierToFirestore(
  store: StorePublicInfo,
  role: 'staff' | 'owner',
  userId: string,
  plainPassword: string
): Promise<void> {
  if (!checkFirestoreWritable(store.id, store)) return;
  const cleanUserId = clampString(userId, 80);
  if (cleanUserId.length < 2 || !plainPassword) return;
  const sid = assertValidStoreId(store.store_id ?? store.id);
  const settingId = role === 'owner' ? 'owner_auth' : 'staff_auth';
  const path = `stores/${sid}/settings/${settingId}`;

  try {
    await ensureStoreDocInFirestore(store);
    const ref = doc(db, 'stores', String(sid), 'settings', settingId);
    const existingSnap = await getDoc(ref);
    const prevVersion = existingSnap.exists()
      ? Number((existingSnap.data() as Record<string, unknown>).version) || 1
      : 0;

    const verifier = await createCredentialVerifierPayload(
      cleanUserId,
      plainPassword,
      Math.max(1, prevVersion + 1)
    );
    await writeStoreCredentialVerifierDoc(sid, role, verifier, store);
  } catch (error) {
    handleOrFallback(error, OperationType.WRITE, path);
  }
}

export async function fetchStoreCredentialVerifierFromFirestore(
  storeId: number,
  role: 'staff' | 'owner'
): Promise<StoreAuthSettingDoc | null> {
  if (!checkFirestoreWritable(storeId)) return null;
  const sid = assertValidStoreId(storeId);
  const settingId = role === 'owner' ? 'owner_auth' : 'staff_auth';
  const path = `stores/${sid}/settings/${settingId}`;
  try {
    const snap = await getDoc(doc(db, 'stores', String(sid), 'settings', settingId));
    if (!snap.exists()) return null;
    return snap.data() as StoreAuthSettingDoc;
  } catch (error) {
    handleOrFallback(error, OperationType.GET, path);
    return null;
  }
}

export async function ensureCredentialVerifierSyncedInFirestore(
  store: StorePublicInfo,
  role: 'staff' | 'owner',
  userId: string,
  plainPassword: string
): Promise<void> {
  if (!checkFirestoreWritable(store.id, store)) return;
  const cleanUserId = clampString(userId, 80);
  if (cleanUserId.length < 2 || !plainPassword) return;
  const sid = assertValidStoreId(store.store_id ?? store.id);
  const existing = await fetchStoreCredentialVerifierFromFirestore(sid, role);
  if (
    existing &&
    existing.userId.trim().toLowerCase() === cleanUserId.toLowerCase() &&
    (await verifySaltedVerifierHash(plainPassword, existing))
  ) {
    return;
  }
  await syncStoreCredentialVerifierToFirestore(store, role, cleanUserId, plainPassword);
}

// --- PRODUCTS (/stores/{storeId}/products/{productId}) ---

export async function fetchStoreProductsFromFirestore(storeId: number): Promise<ProductRecord[]> {
  if (!checkFirestoreWritable(storeId)) return [];
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}/products`;
  try {
    const q = query(collection(db, 'stores', String(sid), 'products'), where('store_id', '==', sid));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => deserializeProductFromFirestore(sid, d.data() as Record<string, unknown>))
      .sort((a, b) => a.id - b.id);
  } catch (error) {
    handleOrFallback(error, OperationType.LIST, path);
    return [];
  }
}

export async function upsertProductInFirestore(
  storeId: number,
  product: ProductRecord,
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId, fallbackStore)) return;
  const sid = assertValidStoreId(storeId);
  const pid = Number(product.id);
  if (!Number.isInteger(pid) || pid <= 0) return;
  const path = `stores/${sid}/products/${pid}`;
  try {
    await ensureStoreDocInFirestore(fallbackStore);
    const ref = doc(db, 'stores', String(sid), 'products', String(pid));
    const snap = await getDoc(ref);
    const existingCreatedAt = snap.exists()
      ? String((snap.data() as Record<string, unknown>).createdAt || '')
      : undefined;
    const payload = await serializeProductForFirestore(sid, product, existingCreatedAt);
    await setDoc(ref, payload);
  } catch (error) {
    handleOrFallback(error, OperationType.WRITE, path);
  }
}

export async function updateProductInventoryInFirestore(
  storeId: number,
  product: ProductRecord,
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId, fallbackStore)) return;
  const sid = assertValidStoreId(storeId);
  const pid = Number(product.id);
  if (!Number.isInteger(pid) || pid <= 0) return;
  const path = `stores/${sid}/products/${pid}`;
  try {
    const ref = doc(db, 'stores', String(sid), 'products', String(pid));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await upsertProductInFirestore(sid, product, fallbackStore);
      return;
    }
    const discountType: DiscountType =
      product.discountType === 'percent' || product.discountType === 'nominal'
        ? product.discountType
        : 'none';
    await updateDoc(ref, {
      originalPrice: Math.max(
        0,
        Math.round(Number(product.originalPrice ?? product.storePrice) || 0)
      ),
      discountType,
      discountValue: Math.max(0, Math.round(Number(product.discountValue) || 0)),
      storePrice: Math.max(0, Math.round(Number(product.storePrice) || 0)),
      stockQty: Math.min(1_000_000, Math.max(0, Math.round(Number(product.stockQty) || 0))),
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
  }
}

export async function deleteProductInFirestore(storeId: number, productId: number): Promise<void> {
  if (!checkFirestoreWritable(storeId)) return;
  const sid = assertValidStoreId(storeId);
  const pid = Number(productId);
  if (!Number.isInteger(pid) || pid <= 0) return;
  const path = `stores/${sid}/products/${pid}`;
  try {
    await deleteDoc(doc(db, 'stores', String(sid), 'products', String(pid)));
  } catch (error) {
    handleOrFallback(error, OperationType.DELETE, path);
  }
}

export async function syncProductsBatchToFirestore(
  storeId: number,
  products: ProductRecord[],
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId, fallbackStore) || products.length === 0) return;
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}/products`;
  try {
    await ensureStoreDocInFirestore(fallbackStore);
    const existingSnap = await getDocs(
      query(collection(db, 'stores', String(sid), 'products'), where('store_id', '==', sid))
    );
    const existingCreatedMap = new Map<number, string>();
    for (const d of existingSnap.docs) {
      const data = d.data() as Record<string, unknown>;
      const idNum = Number(data.id);
      if (Number.isInteger(idNum) && typeof data.createdAt === 'string') {
        existingCreatedMap.set(idNum, data.createdAt);
      }
    }

    let batch = writeBatch(db);
    let count = 0;
    for (const prod of products) {
      const pid = Number(prod.id);
      if (!Number.isInteger(pid) || pid <= 0) continue;
      const serialized = await serializeProductForFirestore(sid, prod, existingCreatedMap.get(pid));
      batch.set(doc(db, 'stores', String(sid), 'products', String(pid)), serialized);
      count += 1;
      if (count >= 250) {
        await batch.commit();
        batch = writeBatch(db);
        count = 0;
      }
    }
    if (count > 0) {
      await batch.commit();
    }
  } catch (error) {
    handleOrFallback(error, OperationType.WRITE, path);
  }
}

export function subscribeStoreProductsInFirestore(
  storeId: number,
  onChange: (products: ProductRecord[]) => void
): Unsubscribe {
  if (!checkFirestoreWritable(storeId)) return () => {};
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}/products`;
  const q = query(collection(db, 'stores', String(sid), 'products'), where('store_id', '==', sid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => deserializeProductFromFirestore(sid, d.data() as Record<string, unknown>))
        .sort((a, b) => a.id - b.id);
      onChange(list);
    },
    (error) => {
      logListenerError(error, OperationType.LIST, path);
    }
  );
}

// --- ORDERS (/stores/{storeId}/orders/{receiptNumber}) ---

export async function createOrderInFirestore(
  storeId: number,
  order: SalesOrderRecord,
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId, fallbackStore)) return;
  const sid = assertValidStoreId(storeId);
  const payload = serializeOrderForFirestore(sid, order);
  const receiptId = String(payload.receiptNumber);
  const path = `stores/${sid}/orders/${receiptId}`;
  try {
    await ensureStoreDocInFirestore(fallbackStore);
    const ref = doc(db, 'stores', String(sid), 'orders', receiptId);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleOrFallback(error, OperationType.CREATE, path);
  }
}

export async function markOrderPrintedInFirestore(
  storeId: number,
  receiptNumber: string,
  printerName: string,
  printedAt: string,
  orderFallback?: SalesOrderRecord,
  storeFallback?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId, storeFallback)) return;
  const sid = assertValidStoreId(storeId);
  const receiptId = sanitizeId(receiptNumber, 'SBA').slice(0, 64);
  const path = `stores/${sid}/orders/${receiptId}`;
  const cleanPrinter = clampString(printerName || 'Struk Digital / Browser Print', 120);
  const cleanPrintedAt = ensureIsoTimestamp(printedAt);
  const now = new Date().toISOString();

  try {
    await ensureStoreDocInFirestore(storeFallback);
    const ref = doc(db, 'stores', String(sid), 'orders', receiptId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      if (orderFallback) {
        const created = serializeOrderForFirestore(sid, {
          ...orderFallback,
          storeId: sid,
          store_id: sid,
          receiptNumber: receiptId,
          status: 'printed',
          printedAt: cleanPrintedAt,
          printerName: cleanPrinter,
        });
        await setDoc(ref, created);
      }
      return;
    }

    const existingData = snap.data() as Record<string, unknown>;
    if (existingData.status === 'printed') {
      // Terminal state lock: printed orders stay printed
      return;
    }

    const existingMethod = normalizePaymentMethodClient(existingData.paymentMethod);
    const existingPayStatus = normalizePaymentStatusClient(
      existingData.paymentStatus,
      existingMethod
    );
    if (existingMethod !== 'cash' && existingPayStatus !== 'paid') {
      throw new Error('Pembayaran online untuk order ini belum terverifikasi LUNAS.');
    }

    const updatePayload: Record<string, unknown> = {
      status: 'printed',
      printedAt: cleanPrintedAt,
      printerName: cleanPrinter,
      updatedAt: now,
    };
    if (existingData.paymentMethod === 'cash') {
      updatePayload.paymentStatus = 'paid';
      updatePayload.paidAt = existingData.paidAt || cleanPrintedAt;
      updatePayload.paymentVerifiedSource =
        typeof existingData.paymentVerifiedSource === 'string' && existingData.paymentVerifiedSource
          ? existingData.paymentVerifiedSource
          : 'cashier_cash';
      updatePayload.paymentUpdatedAt = now;
    }

    await updateDoc(ref, updatePayload);
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
  }
}

export async function fetchStoreOrdersFromFirestore(storeId: number): Promise<SalesOrderRecord[]> {
  if (!checkFirestoreWritable(storeId)) return [];
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}/orders`;
  try {
    const q = query(collection(db, 'stores', String(sid), 'orders'), where('store_id', '==', sid));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => deserializeOrderFromFirestore(sid, d.data() as Record<string, unknown>))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  } catch (error) {
    handleOrFallback(error, OperationType.LIST, path);
    return [];
  }
}

export function subscribeStoreOrdersInFirestore(
  storeId: number,
  onChange: (orders: SalesOrderRecord[]) => void
): Unsubscribe {
  if (!checkFirestoreWritable(storeId)) return () => {};
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}/orders`;
  const q = query(collection(db, 'stores', String(sid), 'orders'), where('store_id', '==', sid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => deserializeOrderFromFirestore(sid, d.data() as Record<string, unknown>))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      onChange(list);
    },
    (error) => {
      logListenerError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeSingleOrderInFirestore(
  storeId: number,
  receiptNumber: string,
  onChange: (order: SalesOrderRecord | null) => void
): Unsubscribe {
  if (!checkFirestoreWritable(storeId)) return () => {};
  const sid = assertValidStoreId(storeId);
  const receiptId = sanitizeId(receiptNumber, 'SBA').slice(0, 64);
  const path = `stores/${sid}/orders/${receiptId}`;
  return onSnapshot(
    doc(db, 'stores', String(sid), 'orders', receiptId),
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      onChange(deserializeOrderFromFirestore(sid, snap.data() as Record<string, unknown>));
    },
    (error) => {
      logListenerError(error, OperationType.GET, path);
    }
  );
}

// --- OWNER PAYMENT SETTINGS (/stores/{storeId}/settings/payment_config) ---

export function defaultStorePaymentSettingsClient(storeId: number): StorePaymentSettings {
  return {
    store_id: storeId,
    cashEnabled: true,
    bankTransferEnabled: false,
    ewalletQrisEnabled: false,
    bankName: '',
    bankAccountNumber: '',
    bankAccountHolder: '',
    ewalletProvider: '',
    ewalletAccountNumber: '',
    ewalletAccountName: '',
    qrisMerchantName: '',
    qrisPayload: '',
    qrisImageUrl: '',
    paymentInstructions: '',
    updatedAt: new Date(0).toISOString(),
  };
}

function deserializeStorePaymentSettingsFromFirestore(
  storeId: number,
  raw: Record<string, unknown>
): StorePaymentSettings {
  return {
    store_id: Number(raw.store_id ?? storeId) || storeId,
    cashEnabled: typeof raw.cashEnabled === 'boolean' ? raw.cashEnabled : true,
    bankTransferEnabled: Boolean(raw.bankTransferEnabled),
    ewalletQrisEnabled: Boolean(raw.ewalletQrisEnabled),
    bankName: String(raw.bankName || ''),
    bankAccountNumber: String(raw.bankAccountNumber || ''),
    bankAccountHolder: String(raw.bankAccountHolder || ''),
    ewalletProvider: String(raw.ewalletProvider || ''),
    ewalletAccountNumber: String(raw.ewalletAccountNumber || ''),
    ewalletAccountName: String(raw.ewalletAccountName || ''),
    qrisMerchantName: String(raw.qrisMerchantName || ''),
    qrisPayload: String(raw.qrisPayload || ''),
    qrisImageUrl: String(raw.qrisImageUrl || ''),
    paymentInstructions: String(raw.paymentInstructions || ''),
    updatedAt: ensureIsoTimestamp(raw.updatedAt as string),
  };
}

export async function fetchStorePaymentSettingsFromFirestore(
  storeId: number
): Promise<StorePaymentSettings | null> {
  if (!checkFirestoreWritable(storeId)) return null;
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}/settings/payment_config`;
  try {
    const snap = await getDoc(doc(db, 'stores', String(sid), 'settings', 'payment_config'));
    if (!snap.exists()) return null;
    return deserializeStorePaymentSettingsFromFirestore(sid, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleOrFallback(error, OperationType.GET, path);
    return null;
  }
}

export async function upsertStorePaymentSettingsInFirestore(
  storeId: number,
  settings: StorePaymentSettings,
  fallbackStore?: StorePublicInfo | null
): Promise<StorePaymentSettings> {
  const sid = assertValidStoreId(storeId);
  const now = new Date().toISOString();
  const fittedQrisImage = settings.qrisImageUrl
    ? await fitImageUrlForFirestore(settings.qrisImageUrl, 250_000, 900)
    : '';
  const payload = {
    store_id: sid,
    settingType: 'payment_config' as const,
    cashEnabled: Boolean(settings.cashEnabled),
    bankTransferEnabled: Boolean(settings.bankTransferEnabled),
    ewalletQrisEnabled: Boolean(settings.ewalletQrisEnabled),
    bankName: clampString(settings.bankName || '', 80),
    bankAccountNumber: clampString(settings.bankAccountNumber || '', 64),
    bankAccountHolder: clampString(settings.bankAccountHolder || '', 120),
    ewalletProvider: clampString(settings.ewalletProvider || '', 80),
    ewalletAccountNumber: clampString(settings.ewalletAccountNumber || '', 64),
    ewalletAccountName: clampString(settings.ewalletAccountName || '', 120),
    qrisMerchantName: clampString(settings.qrisMerchantName || '', 120),
    qrisPayload: clampString(settings.qrisPayload || '', 1024),
    qrisImageUrl: fittedQrisImage,
    paymentInstructions: clampString(settings.paymentInstructions || '', 400),
    updatedAt: ensureIsoTimestamp(settings.updatedAt || now),
  };

  if (checkFirestoreWritable(sid, fallbackStore)) {
    const path = `stores/${sid}/settings/payment_config`;
    try {
      await ensureStoreDocInFirestore(fallbackStore);
      await setDoc(doc(db, 'stores', String(sid), 'settings', 'payment_config'), payload);
    } catch (error) {
      handleOrFallback(error, OperationType.WRITE, path);
    }
  }

  return deserializeStorePaymentSettingsFromFirestore(sid, payload);
}

export function subscribeStorePaymentSettingsInFirestore(
  storeId: number,
  onChange: (settings: StorePaymentSettings) => void
): Unsubscribe {
  if (!checkFirestoreWritable(storeId)) return () => {};
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}/settings/payment_config`;
  return onSnapshot(
    doc(db, 'stores', String(sid), 'settings', 'payment_config'),
    (snap) => {
      if (!snap.exists()) {
        onChange(defaultStorePaymentSettingsClient(sid));
        return;
      }
      onChange(deserializeStorePaymentSettingsFromFirestore(sid, snap.data() as Record<string, unknown>));
    },
    (error) => {
      logListenerError(error, OperationType.GET, path);
    }
  );
}

// --- REVIEWS & APP RATINGS (/stores/{storeId}/reviews/{reviewId}) ---

export async function saveProductReviewInFirestore(
  review: ProductReviewRecord,
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(review.store_id, fallbackStore)) return;
  const sid = assertValidStoreId(review.store_id);
  const docId = sanitizeId(review.id, 'rev');
  const path = `stores/${sid}/reviews/${docId}`;
  try {
    await ensureStoreDocInFirestore(fallbackStore);
    const payload: Record<string, unknown> = {
      id: docId,
      store_id: sid,
      product_id:
        typeof review.product_id === 'number' && review.product_id > 0 ? review.product_id : null,
      kind: 'product_review',
      session_id: clampString(review.session_id, 128) || 'anon',
      rating: Math.min(5, Math.max(1, Math.round(Number(review.rating) || 5))),
      customer_name: clampString(review.customer_name || 'Ayah/Bunda', 60) || 'Ayah/Bunda',
      comment: clampString(review.comment || '', 400),
      created_at: ensureIsoTimestamp(review.created_at),
    };
    await setDoc(doc(db, 'stores', String(sid), 'reviews', docId), payload);
  } catch (error) {
    handleOrFallback(error, OperationType.CREATE, path);
  }
}

export async function saveAppRatingInFirestore(
  input: { store_id: number; session_id: string; rating: 1 | 2 | 3 },
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(input.store_id, fallbackStore)) return;
  const sid = assertValidStoreId(input.store_id);
  const docId = sanitizeId(`app-${sid}-${input.session_id}`, 'app-rating');
  const path = `stores/${sid}/reviews/${docId}`;
  try {
    await ensureStoreDocInFirestore(fallbackStore);
    const ref = doc(db, 'stores', String(sid), 'reviews', docId);
    const existing = await getDoc(ref);
    if (existing.exists()) return;
    await setDoc(ref, {
      id: docId,
      store_id: sid,
      product_id: null,
      kind: 'app_rating',
      session_id: clampString(input.session_id, 128) || 'anon',
      rating: Math.min(3, Math.max(1, Math.round(Number(input.rating) || 3))),
      customer_name: 'Konsumen Toko',
      comment: 'Penilaian layanan aplikasi toko',
      created_at: new Date().toISOString(),
    });
  } catch (error) {
    handleOrFallback(error, OperationType.CREATE, path);
  }
}

export async function fetchStoreReviewsFromFirestore(
  storeId: number
): Promise<{ productReviews: ProductReviewRecord[]; appRatings: FirestoreAppRatingDoc[] }> {
  if (!checkFirestoreWritable(storeId)) return { productReviews: [], appRatings: [] };
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}/reviews`;
  try {
    const q = query(collection(db, 'stores', String(sid), 'reviews'), where('store_id', '==', sid));
    const snap = await getDocs(q);
    const productReviews: ProductReviewRecord[] = [];
    const appRatings: FirestoreAppRatingDoc[] = [];

    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      if (data.kind === 'app_rating') {
        appRatings.push({
          id: String(data.id),
          store_id: sid,
          session_id: String(data.session_id || ''),
          rating: Math.min(3, Math.max(1, Number(data.rating) || 3)) as 1 | 2 | 3,
          created_at: ensureIsoTimestamp(data.created_at as string),
        });
      } else {
        productReviews.push({
          id: String(data.id),
          store_id: sid,
          product_id: typeof data.product_id === 'number' ? data.product_id : null,
          session_id: String(data.session_id || ''),
          rating: Math.min(5, Math.max(1, Number(data.rating) || 5)) as 1 | 2 | 3 | 4 | 5,
          customer_name: typeof data.customer_name === 'string' ? data.customer_name : 'Ayah/Bunda',
          comment: typeof data.comment === 'string' ? data.comment : '',
          created_at: ensureIsoTimestamp(data.created_at as string),
        });
      }
    }

    productReviews.sort((a, b) => b.created_at.localeCompare(a.created_at));
    appRatings.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { productReviews, appRatings };
  } catch (error) {
    handleOrFallback(error, OperationType.LIST, path);
    return { productReviews: [], appRatings: [] };
  }
}

export function subscribeStoreReviewsInFirestore(
  storeId: number,
  onChange: (payload: {
    productReviews: ProductReviewRecord[];
    appRatings: FirestoreAppRatingDoc[];
  }) => void
): Unsubscribe {
  if (!checkFirestoreWritable(storeId)) return () => {};
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}/reviews`;
  const q = query(collection(db, 'stores', String(sid), 'reviews'), where('store_id', '==', sid));
  return onSnapshot(
    q,
    (snap) => {
      const productReviews: ProductReviewRecord[] = [];
      const appRatings: FirestoreAppRatingDoc[] = [];
      for (const d of snap.docs) {
        const data = d.data() as Record<string, unknown>;
        if (data.kind === 'app_rating') {
          appRatings.push({
            id: String(data.id),
            store_id: sid,
            session_id: String(data.session_id || ''),
            rating: Math.min(3, Math.max(1, Number(data.rating) || 3)) as 1 | 2 | 3,
            created_at: ensureIsoTimestamp(data.created_at as string),
          });
        } else {
          productReviews.push({
            id: String(data.id),
            store_id: sid,
            product_id: typeof data.product_id === 'number' ? data.product_id : null,
            session_id: String(data.session_id || ''),
            rating: Math.min(5, Math.max(1, Number(data.rating) || 5)) as 1 | 2 | 3 | 4 | 5,
            customer_name: typeof data.customer_name === 'string' ? data.customer_name : 'Ayah/Bunda',
            comment: typeof data.comment === 'string' ? data.comment : '',
            created_at: ensureIsoTimestamp(data.created_at as string),
          });
        }
      }
      productReviews.sort((a, b) => b.created_at.localeCompare(a.created_at));
      appRatings.sort((a, b) => b.created_at.localeCompare(a.created_at));
      onChange({ productReviews, appRatings });
    },
    (error) => {
      logListenerError(error, OperationType.LIST, path);
    }
  );
}

// --- STORE CONSUMER ACTIVITY & SEARCH ANALYTICS (/stores/{storeId}/activity/{activityId}) ---

export async function logStoreActivityInFirestore(
  storeId: number,
  input: {
    sessionId: string;
    eventType: 'app_session_start' | 'browse_category' | 'search_product' | 'product_view' | 'compare_ai';
    productId?: number | null;
    productIds?: number[];
    queryText?: string;
    categorySlug?: string;
    resultCount?: number;
  },
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId, fallbackStore) || !input.sessionId) return;
  const sid = assertValidStoreId(storeId);
  const cleanSession = clampString(input.sessionId, 128) || 'anon';
  const docId =
    input.eventType === 'app_session_start'
      ? sanitizeId(`act-sess-${sid}-${cleanSession}`, 'act-sess')
      : sanitizeId(
          `act-${sid}-${input.eventType}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          'act'
        );
  const path = `stores/${sid}/activity/${docId}`;
  try {
    await ensureStoreDocInFirestore(fallbackStore);
    const ref = doc(db, 'stores', String(sid), 'activity', docId);
    if (input.eventType === 'app_session_start') {
      const existing = await getDoc(ref);
      if (existing.exists()) return;
    }
    const payload: Record<string, unknown> = {
      id: docId,
      store_id: sid,
      session_id: cleanSession,
      event_type: input.eventType,
      created_at: new Date().toISOString(),
    };
    if (typeof input.productId === 'number' && input.productId > 0) {
      payload.product_id = Math.round(input.productId);
    }
    if (Array.isArray(input.productIds) && input.productIds.length > 0) {
      payload.product_ids = input.productIds
        .slice(0, 10)
        .map((id) => Math.max(1, Math.round(Number(id) || 0)));
    }
    if (typeof input.queryText === 'string' && input.queryText.trim()) {
      payload.query_text = clampString(input.queryText, 200);
    }
    if (typeof input.categorySlug === 'string' && input.categorySlug.trim()) {
      payload.category_slug = clampString(input.categorySlug, 64);
    }
    if (typeof input.resultCount === 'number' && input.resultCount >= 0) {
      payload.result_count = Math.min(100_000, Math.max(0, Math.round(input.resultCount)));
    }
    await setDoc(ref, payload);
  } catch (error) {
    handleOrFallback(error, OperationType.CREATE, path);
  }
}

function deserializeActivityDoc(sid: number, data: Record<string, unknown>): FirestoreStoreActivityDoc {
  const rawType = String(data.event_type || 'app_session_start');
  const eventType: FirestoreStoreActivityDoc['event_type'] =
    rawType === 'browse_category' ||
    rawType === 'search_product' ||
    rawType === 'product_view' ||
    rawType === 'compare_ai'
      ? rawType
      : 'app_session_start';
  return {
    id: String(data.id || ''),
    store_id: sid,
    session_id: String(data.session_id || ''),
    event_type: eventType,
    product_id: typeof data.product_id === 'number' ? data.product_id : null,
    product_ids: Array.isArray(data.product_ids)
      ? data.product_ids.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)
      : undefined,
    query_text: typeof data.query_text === 'string' ? data.query_text : undefined,
    category_slug: typeof data.category_slug === 'string' ? data.category_slug : undefined,
    result_count: typeof data.result_count === 'number' ? data.result_count : undefined,
    created_at: ensureIsoTimestamp(data.created_at as string),
  };
}

export async function fetchStoreActivityFromFirestore(
  storeId: number
): Promise<FirestoreStoreActivityDoc[]> {
  if (!checkFirestoreWritable(storeId)) return [];
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}/activity`;
  try {
    const q = query(collection(db, 'stores', String(sid), 'activity'), where('store_id', '==', sid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => deserializeActivityDoc(sid, d.data() as Record<string, unknown>));
  } catch (error) {
    handleOrFallback(error, OperationType.LIST, path);
    return [];
  }
}

export function subscribeStoreActivityInFirestore(
  storeId: number,
  onChange: (activities: FirestoreStoreActivityDoc[]) => void
): Unsubscribe {
  if (!checkFirestoreWritable(storeId)) return () => {};
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}/activity`;
  const q = query(collection(db, 'stores', String(sid), 'activity'), where('store_id', '==', sid));
  return onSnapshot(
    q,
    (snap) => {
      onChange(snap.docs.map((d) => deserializeActivityDoc(sid, d.data() as Record<string, unknown>)));
    },
    (error) => {
      logListenerError(error, OperationType.LIST, path);
    }
  );
}

// --- PAID ADS METADATA (/stores/{storeId}/ads/{adId} & /developer_ads/{adId}) ---

function isAdExpiredIso(expiresAt?: string | null): boolean {
  if (!expiresAt) return false;
  const ts = Date.parse(expiresAt);
  return !Number.isNaN(ts) && ts <= Date.now();
}

export async function upsertStoreAdInFirestore(
  storeId: number,
  mediaKind: 'video' | 'banner',
  record: AdVideoRecord | AdBannerRecord,
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId, fallbackStore)) return;
  const sid = assertValidStoreId(storeId);
  const rawMediaUrl =
    mediaKind === 'video'
      ? (record as AdVideoRecord).videoUrl
      : (record as AdBannerRecord).imageUrl;
  const cleanUrl =
    mediaKind === 'banner'
      ? await fitBannerMediaUrlForFirestore(rawMediaUrl)
      : clampString(rawMediaUrl, MAX_AD_MEDIA_URL_LENGTH);
  if (!cleanUrl || cleanUrl.startsWith('blob:')) return;

  const slot = Math.min(10, Math.max(1, Math.round(Number(record.slotNumber) || 1)));
  const bKey = resolveRecordBrandKey(record);
  const adId = sanitizeId(`store_${bKey}_${mediaKind}_${slot}`, `store-ad-${slot}`);
  const path = `stores/${sid}/ads/${adId}`;

  try {
    await ensureStoreDocInFirestore(fallbackStore);
    const ref = doc(db, 'stores', String(sid), 'ads', adId);
    const snap = await getDoc(ref);
    const existingCreatedAt = snap.exists()
      ? String((snap.data() as Record<string, unknown>).createdAt || '')
      : undefined;

    await setDoc(ref, {
      id: adId,
      ownerType: 'store',
      mediaKind,
      store_id: sid,
      slotNumber: slot,
      mediaUrl: cleanUrl,
      mimeType: clampString(record.mimeType || (mediaKind === 'video' ? 'video/mp4' : 'image/jpeg'), 64),
      durationSeconds:
        mediaKind === 'video'
          ? Math.min(185, Math.max(0, Number((record as AdVideoRecord).durationSeconds) || 0))
          : 0,
      fileSizeBytes: Math.min(104_857_600, Math.max(0, Math.round(Number(record.fileSizeBytes) || 0))),
      brandKey: clampString(bKey, 64),
      brandName: clampString(record.brandName || '', 80),
      packageMonths: Math.min(24, Math.max(1, Math.round(Number(record.packageMonths) || 3))),
      expiresAt: record.expiresAt ? clampString(record.expiresAt, 64) : null,
      createdAt: ensureIsoTimestamp(existingCreatedAt || record.createdAt),
      updatedAt: ensureIsoTimestamp(record.updatedAt),
    });
  } catch (error) {
    handleOrFallback(error, OperationType.WRITE, path);
  }
}

export async function deleteStoreAdInFirestore(
  storeId: number,
  mediaKind: 'video' | 'banner',
  slotNumber: number,
  brandKey = 'default'
): Promise<void> {
  if (!checkFirestoreWritable(storeId)) return;
  const sid = assertValidStoreId(storeId);
  const slot = Math.min(10, Math.max(1, Math.round(Number(slotNumber) || 1)));
  const bKey = normalizeAdBrandKey(brandKey);
  const adId = sanitizeId(`store_${bKey}_${mediaKind}_${slot}`, `store-ad-${slot}`);
  const path = `stores/${sid}/ads/${adId}`;
  try {
    await deleteDoc(doc(db, 'stores', String(sid), 'ads', adId));
    if (bKey === 'default') {
      await deleteDoc(doc(db, 'stores', String(sid), 'ads', `store_${mediaKind}_${slot}`)).catch(
        () => {}
      );
    }
  } catch (error) {
    handleOrFallback(error, OperationType.DELETE, path);
  }
}

export async function upsertStoreAdBrandSettingsInFirestore(
  storeId: number,
  videos: AdVideoRecord[],
  banners: AdBannerRecord[],
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId, fallbackStore)) return;
  await Promise.all([
    ...videos.map((v) => upsertStoreAdInFirestore(storeId, 'video', v, fallbackStore)),
    ...banners.map((b) => upsertStoreAdInFirestore(storeId, 'banner', b, fallbackStore)),
  ]);
}

export async function deleteStoreAdBrandInFirestore(
  storeId: number,
  brandKey: string,
  videoSlots: number[],
  bannerSlots: number[]
): Promise<void> {
  if (!checkFirestoreWritable(storeId)) return;
  const bKey = normalizeAdBrandKey(brandKey);
  await Promise.all([
    ...videoSlots.map((slot) => deleteStoreAdInFirestore(storeId, 'video', slot, bKey)),
    ...bannerSlots.map((slot) => deleteStoreAdInFirestore(storeId, 'banner', slot, bKey)),
  ]);
}

function splitAdsDocs(
  docs: Array<Record<string, unknown>>,
  ownerType: 'store' | 'developer',
  storeId: number | null
): { videos: AdVideoRecord[]; banners: AdBannerRecord[] } {
  const videos: AdVideoRecord[] = [];
  const banners: AdBannerRecord[] = [];

  for (const data of docs) {
    const expiresAt = typeof data.expiresAt === 'string' ? data.expiresAt : null;
    if (isAdExpiredIso(expiresAt)) continue;
    const brandName = typeof data.brandName === 'string' ? data.brandName : '';
    const brandKey = normalizeAdBrandKey(
      typeof data.brandKey === 'string' ? data.brandKey : undefined,
      brandName
    );
    const base = {
      id: String(data.id || ''),
      ownerType,
      storeId,
      slotNumber: Number(data.slotNumber) || 1,
      mimeType: String(data.mimeType || ''),
      fileSizeBytes: Number(data.fileSizeBytes) || 0,
      brandKey,
      brandName,
      packageMonths: Number(data.packageMonths) || 3,
      expiresAt,
      createdAt: ensureIsoTimestamp(data.createdAt as string),
      updatedAt: ensureIsoTimestamp(data.updatedAt as string),
    };
    if (data.mediaKind === 'video') {
      videos.push({
        ...base,
        videoUrl: String(data.mediaUrl || ''),
        durationSeconds: Number(data.durationSeconds) || 0,
      });
    } else if (data.mediaKind === 'banner') {
      banners.push({
        ...base,
        imageUrl: String(data.mediaUrl || ''),
      });
    }
  }

  videos.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber);
  banners.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.slotNumber - b.slotNumber);
  return { videos, banners };
}

export async function fetchStoreAdsFromFirestore(
  storeId: number
): Promise<{ videos: AdVideoRecord[]; banners: AdBannerRecord[] }> {
  if (!checkFirestoreWritable(storeId)) return { videos: [], banners: [] };
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}/ads`;
  try {
    const q = query(collection(db, 'stores', String(sid), 'ads'), where('store_id', '==', sid));
    const snap = await getDocs(q);
    return splitAdsDocs(
      snap.docs.map((d) => d.data() as Record<string, unknown>),
      'store',
      sid
    );
  } catch (error) {
    handleOrFallback(error, OperationType.LIST, path);
    return { videos: [], banners: [] };
  }
}

export function subscribeStoreAdsInFirestore(
  storeId: number,
  onChange: (payload: { videos: AdVideoRecord[]; banners: AdBannerRecord[] }) => void
): Unsubscribe {
  if (!checkFirestoreWritable(storeId)) return () => {};
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}/ads`;
  const q = query(collection(db, 'stores', String(sid), 'ads'), where('store_id', '==', sid));
  return onSnapshot(
    q,
    (snap) => {
      onChange(
        splitAdsDocs(
          snap.docs.map((d) => d.data() as Record<string, unknown>),
          'store',
          sid
        )
      );
    },
    (error) => {
      logListenerError(error, OperationType.LIST, path);
    }
  );
}

export async function upsertDeveloperAdInFirestore(
  mediaKind: 'video' | 'banner',
  record: AdVideoRecord | AdBannerRecord
): Promise<void> {
  if (!isFirebaseConfigured) return;
  const rawMediaUrl =
    mediaKind === 'video'
      ? (record as AdVideoRecord).videoUrl
      : (record as AdBannerRecord).imageUrl;
  const cleanUrl =
    mediaKind === 'banner'
      ? await fitBannerMediaUrlForFirestore(rawMediaUrl)
      : clampString(rawMediaUrl, MAX_AD_MEDIA_URL_LENGTH);
  if (!cleanUrl || cleanUrl.startsWith('blob:')) return;

  const slot = Math.min(10, Math.max(1, Math.round(Number(record.slotNumber) || 1)));
  const bKey = resolveRecordBrandKey(record);
  const adId = sanitizeId(`dev_${bKey}_${mediaKind}_${slot}`, `dev-ad-${slot}`);
  const path = `developer_ads/${adId}`;

  try {
    const ref = doc(db, 'developer_ads', adId);
    const snap = await getDoc(ref);
    const existingCreatedAt = snap.exists()
      ? String((snap.data() as Record<string, unknown>).createdAt || '')
      : undefined;

    await setDoc(ref, {
      id: adId,
      ownerType: 'developer',
      mediaKind,
      slotNumber: slot,
      mediaUrl: cleanUrl,
      mimeType: clampString(record.mimeType || (mediaKind === 'video' ? 'video/mp4' : 'image/jpeg'), 64),
      durationSeconds:
        mediaKind === 'video'
          ? Math.min(185, Math.max(0, Number((record as AdVideoRecord).durationSeconds) || 0))
          : 0,
      fileSizeBytes: Math.min(104_857_600, Math.max(0, Math.round(Number(record.fileSizeBytes) || 0))),
      brandKey: clampString(bKey, 64),
      brandName: clampString(record.brandName || '', 80),
      packageMonths: Math.min(24, Math.max(1, Math.round(Number(record.packageMonths) || 3))),
      expiresAt: record.expiresAt ? clampString(record.expiresAt, 64) : null,
      createdAt: ensureIsoTimestamp(existingCreatedAt || record.createdAt),
      updatedAt: ensureIsoTimestamp(record.updatedAt),
    });
  } catch (error) {
    handleOrFallback(error, OperationType.WRITE, path);
  }
}

export async function deleteDeveloperAdInFirestore(
  mediaKind: 'video' | 'banner',
  slotNumber: number,
  brandKey = 'default'
): Promise<void> {
  if (!isFirebaseConfigured) return;
  const slot = Math.min(10, Math.max(1, Math.round(Number(slotNumber) || 1)));
  const bKey = normalizeAdBrandKey(brandKey);
  const adId = sanitizeId(`dev_${bKey}_${mediaKind}_${slot}`, `dev-ad-${slot}`);
  const path = `developer_ads/${adId}`;
  try {
    await deleteDoc(doc(db, 'developer_ads', adId));
    if (bKey === 'default') {
      await deleteDoc(doc(db, 'developer_ads', `dev_${mediaKind}_${slot}`)).catch(() => {});
    }
  } catch (error) {
    handleOrFallback(error, OperationType.DELETE, path);
  }
}

export async function upsertDeveloperAdBrandSettingsInFirestore(
  videos: AdVideoRecord[],
  banners: AdBannerRecord[]
): Promise<void> {
  if (!isFirebaseConfigured) return;
  await Promise.all([
    ...videos.map((v) => upsertDeveloperAdInFirestore('video', v)),
    ...banners.map((b) => upsertDeveloperAdInFirestore('banner', b)),
  ]);
}

export async function deleteDeveloperAdBrandInFirestore(
  brandKey: string,
  videoSlots: number[],
  bannerSlots: number[]
): Promise<void> {
  if (!isFirebaseConfigured) return;
  const bKey = normalizeAdBrandKey(brandKey);
  await Promise.all([
    ...videoSlots.map((slot) => deleteDeveloperAdInFirestore('video', slot, bKey)),
    ...bannerSlots.map((slot) => deleteDeveloperAdInFirestore('banner', slot, bKey)),
  ]);
}

export async function fetchDeveloperAdsFromFirestore(): Promise<{
  videos: AdVideoRecord[];
  banners: AdBannerRecord[];
}> {
  if (!isFirebaseConfigured) return { videos: [], banners: [] };
  const path = 'developer_ads';
  try {
    const q = query(collection(db, 'developer_ads'), where('ownerType', '==', 'developer'));
    const snap = await getDocs(q);
    return splitAdsDocs(
      snap.docs.map((d) => d.data() as Record<string, unknown>),
      'developer',
      null
    );
  } catch (error) {
    handleOrFallback(error, OperationType.LIST, path);
    return { videos: [], banners: [] };
  }
}

export function subscribeDeveloperAdsInFirestore(
  onChange: (payload: { videos: AdVideoRecord[]; banners: AdBannerRecord[] }) => void
): Unsubscribe {
  if (!isFirebaseConfigured) return () => {};
  const path = 'developer_ads';
  const q = query(collection(db, 'developer_ads'), where('ownerType', '==', 'developer'));
  return onSnapshot(
    q,
    (snap) => {
      onChange(
        splitAdsDocs(
          snap.docs.map((d) => d.data() as Record<string, unknown>),
          'developer',
          null
        )
      );
    },
    (error) => {
      logListenerError(error, OperationType.LIST, path);
    }
  );
}

// --- GLOBAL APP VERSION CONFIG (/app_config/version_info) ---

export interface AppVersionInfoDoc {
  latest_version: string;
  version_code: number;
  apk_download_url: string;
  release_notes: string;
  force_update: boolean;
  updated_at?: string;
}

const SEMVER_REGEX = /^[0-9]+\.[0-9]+\.[0-9]+([\-+][a-zA-Z0-9.]+)?$/;

export function isSafeApkDownloadUrl(rawUrl: string): boolean {
  const clean = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!clean || clean.length < 10 || clean.length > 2000) return false;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizeAppVersionDoc(raw: Record<string, unknown>): AppVersionInfoDoc | null {
  const latestVersion = clampString(raw.latest_version, 32);
  const versionCode = Number(raw.version_code);
  const apkUrl = clampString(raw.apk_download_url, 2000);
  const releaseNotes = clampString(raw.release_notes ?? '', 2000);
  const forceUpdate = Boolean(raw.force_update);
  const updatedAt = raw.updated_at ? ensureIsoTimestamp(String(raw.updated_at)) : undefined;

  if (!latestVersion || !Number.isInteger(versionCode) || versionCode < 1) {
    return null;
  }
  return {
    latest_version: latestVersion,
    version_code: versionCode,
    apk_download_url: apkUrl,
    release_notes: releaseNotes,
    force_update: forceUpdate,
    ...(updatedAt ? { updated_at: updatedAt } : {}),
  };
}

export async function fetchAppVersionInfoFromFirestore(): Promise<AppVersionInfoDoc | null> {
  if (!isFirebaseConfigured) return null;
  const path = 'app_config/version_info';
  try {
    const snap = await getDoc(doc(db, 'app_config', 'version_info'));
    if (!snap.exists()) return null;
    return normalizeAppVersionDoc(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleOrFallback(error, OperationType.GET, path);
    return null;
  }
}

export async function upsertAppVersionInfoInFirestore(
  input: AppVersionInfoDoc
): Promise<AppVersionInfoDoc> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  const latestVersion = clampString(input.latest_version, 32);
  if (!SEMVER_REGEX.test(latestVersion)) {
    throw new Error('Format versi harus seperti 1.0.0 atau 1.2.3.');
  }
  const versionCode = Math.round(Number(input.version_code));
  if (!Number.isInteger(versionCode) || versionCode < 1 || versionCode > 1_000_000) {
    throw new Error('version_code harus berupa bilangan bulat antara 1 sampai 1.000.000.');
  }
  const apkUrl = clampString(input.apk_download_url, 2000);
  if (!isSafeApkDownloadUrl(apkUrl)) {
    throw new Error('URL unduhan APK harus berupa tautan http:// atau https:// yang valid.');
  }
  const releaseNotes = clampString(input.release_notes ?? '', 2000);
  const payload: AppVersionInfoDoc = {
    latest_version: latestVersion,
    version_code: versionCode,
    apk_download_url: apkUrl,
    release_notes: releaseNotes,
    force_update: Boolean(input.force_update),
    updated_at: new Date().toISOString(),
  };

  const path = 'app_config/version_info';
  try {
    await setDoc(doc(db, 'app_config', 'version_info'), payload);
    return payload;
  } catch (error) {
    handleOrFallback(error, OperationType.WRITE, path);
    throw error;
  }
}

// --- GLOBAL PRICING & DISCOUNT CONFIG (/app_config/pricing_config) ---

function normalizePricingConfig(raw?: Record<string, unknown> | null): PricingConfigRecord {
  if (!raw) return DEFAULT_PRICING_CONFIG;
  const parsePrice = (v: unknown, fallback: number) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n >= 0 ? Math.min(1_000_000_000, n) : fallback;
  };
  const parseDiscountType = (v: unknown): DiscountType =>
    v === 'percent' || v === 'nominal' ? v : 'none';

  const storePlans = {
    '3_months': parsePrice(raw.store_plan_3, DEFAULT_PRICING_CONFIG.storePlans['3_months']),
    '6_months': parsePrice(raw.store_plan_6, DEFAULT_PRICING_CONFIG.storePlans['6_months']),
    '12_months': parsePrice(raw.store_plan_12, DEFAULT_PRICING_CONFIG.storePlans['12_months']),
  };
  const adPlans = {
    '3_months': parsePrice(raw.ad_plan_3, DEFAULT_PRICING_CONFIG.adPlans['3_months']),
    '6_months': parsePrice(raw.ad_plan_6, DEFAULT_PRICING_CONFIG.adPlans['6_months']),
    '12_months': parsePrice(raw.ad_plan_12, DEFAULT_PRICING_CONFIG.adPlans['12_months']),
  };

  const parsePackageMap = (
    rawMap: unknown,
    defaults: Array<{ id: SubscriptionPlanId; label: string }>,
    fallbackPrices: Record<SubscriptionPlanId, number>
  ): Partial<Record<SubscriptionPlanId, PlanPackageConfig>> | undefined => {
    if (!rawMap || typeof rawMap !== 'object') return undefined;
    const obj = rawMap as Record<string, unknown>;
    const out: Partial<Record<SubscriptionPlanId, PlanPackageConfig>> = {};
    for (const def of defaults) {
      const entry = obj[def.id];
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as Record<string, unknown>;
      const rawName = String(item.name || '').trim().slice(0, 80);
      const dType: PlanDiscountType = item.discount_type === 'nominal' ? 'nominal' : 'percent';
      const rawVal = parsePrice(item.discount_value, 0);
      out[def.id] = {
        name: rawName || def.label,
        price: parsePrice(item.price, fallbackPrices[def.id]),
        discountEnabled: Boolean(item.discount_enabled),
        discountType: dType,
        discountValue: dType === 'percent' ? Math.min(100, rawVal) : rawVal,
      };
    }
    return Object.keys(out).length > 0 ? out : undefined;
  };

  return ensureCompletePricingConfig({
    storePlans,
    adPlans,
    storePlanPackages: parsePackageMap(raw.store_plan_details, SUBSCRIPTION_PLANS, storePlans) as PricingConfigRecord['storePlanPackages'],
    adPlanPackages: parsePackageMap(raw.ad_plan_details, AD_SUBSCRIPTION_PLANS, adPlans) as PricingConfigRecord['adPlanPackages'],
    storeDiscountType: parseDiscountType(raw.store_discount_type),
    storeDiscountValue: parsePrice(raw.store_discount_value, 0),
    adDiscountType: parseDiscountType(raw.ad_discount_type),
    adDiscountValue: parsePrice(raw.ad_discount_value, 0),
    updatedAt: ensureIsoTimestamp(raw.updated_at as string),
  });
}

export async function fetchPricingConfigFromFirestore(): Promise<PricingConfigRecord | null> {
  if (!isFirebaseConfigured) return null;
  const path = 'app_config/pricing_config';
  try {
    const snap = await getDoc(doc(db, 'app_config', 'pricing_config'));
    if (!snap.exists()) return null;
    return normalizePricingConfig(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleOrFallback(error, OperationType.GET, path);
    return null;
  }
}

export async function upsertPricingConfigInFirestore(
  config: PricingConfigRecord
): Promise<PricingConfigRecord> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  const normalized = ensureCompletePricingConfig(config);
  const now = new Date().toISOString();

  const serializePkg = (pkg: PlanPackageConfig, fallbackName: string) => {
    const price = Math.min(1_000_000_000, Math.max(0, Math.round(Number(pkg.price) || 0)));
    const discountType: PlanDiscountType = pkg.discountType === 'nominal' ? 'nominal' : 'percent';
    const rawVal = Math.max(0, Math.round(Number(pkg.discountValue) || 0));
    const discountValue =
      discountType === 'percent' ? Math.min(100, rawVal) : Math.min(1_000_000_000, rawVal);
    return {
      name: String(pkg.name || '').trim().slice(0, 80) || fallbackName,
      price,
      discount_enabled: Boolean(pkg.discountEnabled),
      discount_type: discountType,
      discount_value: discountValue,
    };
  };

  const storeDetails = {
    '3_months': serializePkg(normalized.storePlanPackages!['3_months'], SUBSCRIPTION_PLANS[0].label),
    '6_months': serializePkg(normalized.storePlanPackages!['6_months'], SUBSCRIPTION_PLANS[1].label),
    '12_months': serializePkg(normalized.storePlanPackages!['12_months'], SUBSCRIPTION_PLANS[2].label),
  };
  const adDetails = {
    '3_months': serializePkg(normalized.adPlanPackages!['3_months'], AD_SUBSCRIPTION_PLANS[0].label),
    '6_months': serializePkg(normalized.adPlanPackages!['6_months'], AD_SUBSCRIPTION_PLANS[1].label),
    '12_months': serializePkg(normalized.adPlanPackages!['12_months'], AD_SUBSCRIPTION_PLANS[2].label),
  };

  const payload = {
    store_plan_3: storeDetails['3_months'].price,
    store_plan_6: storeDetails['6_months'].price,
    store_plan_12: storeDetails['12_months'].price,
    ad_plan_3: adDetails['3_months'].price,
    ad_plan_6: adDetails['6_months'].price,
    ad_plan_12: adDetails['12_months'].price,
    store_plan_details: storeDetails,
    ad_plan_details: adDetails,
    store_discount_type: 'none' as const,
    store_discount_value: 0,
    ad_discount_type: 'none' as const,
    ad_discount_value: 0,
    updated_at: now,
  };

  const path = 'app_config/pricing_config';
  try {
    await setDoc(doc(db, 'app_config', 'pricing_config'), payload);
    return normalizePricingConfig(payload);
  } catch (error) {
    handleOrFallback(error, OperationType.WRITE, path);
    throw error;
  }
}

export function subscribePricingConfigInFirestore(
  onChange: (config: PricingConfigRecord) => void
): Unsubscribe {
  if (!isFirebaseConfigured) return () => {};
  const path = 'app_config/pricing_config';
  return onSnapshot(
    doc(db, 'app_config', 'pricing_config'),
    (snap) => {
      if (!snap.exists()) return;
      onChange(normalizePricingConfig(snap.data() as Record<string, unknown>));
    },
    (error) => {
      logListenerError(error, OperationType.GET, path);
    }
  );
}

// --- SALES ACCOUNTS (/sales_accounts/{salesId}) ---

export function getSalesAccountDocId(userId: string): string {
  const clean = String(userId || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');
  return sanitizeId(`sales_${clean}`, 'sales').slice(0, 128);
}

function deserializeSalesAccount(raw: Record<string, unknown>): SalesAccountRecord {
  return {
    id: String(raw.id || ''),
    userId: String(raw.user_id || ''),
    name: String(raw.name || ''),
    region: String(raw.region || ''),
    isActive: Boolean(raw.is_active),
    createdAt: ensureIsoTimestamp(raw.created_at as string),
    updatedAt: ensureIsoTimestamp(raw.updated_at as string),
  };
}

function extractSalesVerifier(raw: Record<string, unknown>): SaltedCredentialVerifierPayload {
  return {
    userId: String(raw.user_id || ''),
    salt: String(raw.salt || ''),
    hash: String(raw.hash || ''),
    algo: raw.algo === 'iter-fnv' ? 'iter-fnv' : 'pbkdf2',
    version: Math.max(1, Math.round(Number(raw.version) || 1)),
  };
}

export async function listSalesAccountsFromFirestore(): Promise<SalesAccountRecord[]> {
  if (!isFirebaseConfigured) return [];
  const path = 'sales_accounts';
  try {
    const q = query(collection(db, 'sales_accounts'), where('is_active', 'in', [true, false]));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => deserializeSalesAccount(d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleOrFallback(error, OperationType.LIST, path);
    return [];
  }
}

export function subscribeSalesAccountsInFirestore(
  onChange: (accounts: SalesAccountRecord[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured) return () => {};
  const path = 'sales_accounts';
  const q = query(collection(db, 'sales_accounts'), where('is_active', 'in', [true, false]));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => deserializeSalesAccount(d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onChange(list);
    },
    (error) => {
      logListenerError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeSalesAccountByIdInFirestore(
  salesId: string,
  onChange: (account: SalesAccountRecord | null) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !salesId) return () => {};
  const cleanId = sanitizeId(salesId, 'sales');
  const path = `sales_accounts/${cleanId}`;
  return onSnapshot(
    doc(db, 'sales_accounts', cleanId),
    (snap) => {
      onChange(snap.exists() ? deserializeSalesAccount(snap.data() as Record<string, unknown>) : null);
    },
    (error) => {
      logListenerError(error, OperationType.GET, path);
    }
  );
}

export async function fetchSalesAccountWithVerifierFromFirestore(
  userIdInput: string
): Promise<{
  account: SalesAccountRecord;
  verifier: SaltedCredentialVerifierPayload;
} | null> {
  if (!isFirebaseConfigured) return null;
  const cleanUser = userIdInput.trim();
  const normalizedTarget = cleanUser.toLowerCase();
  if (normalizedTarget.length < 2) return null;

  const docId = getSalesAccountDocId(cleanUser);
  const path = `sales_accounts/${docId}`;
  try {
    const directSnap = await getDoc(doc(db, 'sales_accounts', docId));
    if (directSnap.exists()) {
      const data = directSnap.data() as Record<string, unknown>;
      if (String(data.user_id || '').trim().toLowerCase() === normalizedTarget) {
        return {
          account: deserializeSalesAccount(data),
          verifier: extractSalesVerifier(data),
        };
      }
    }

    const q = query(collection(db, 'sales_accounts'), where('is_active', 'in', [true, false]));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      if (String(data.user_id || '').trim().toLowerCase() === normalizedTarget) {
        return {
          account: deserializeSalesAccount(data),
          verifier: extractSalesVerifier(data),
        };
      }
    }
    return null;
  } catch (error) {
    handleOrFallback(error, OperationType.GET, path);
    return null;
  }
}

export async function createSalesAccountInFirestore(input: {
  userId: string;
  password: string;
  name: string;
  region: string;
}): Promise<SalesAccountRecord> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  const cleanUserId = clampString(input.userId, 80);
  const cleanName = clampString(input.name, 120);
  const cleanRegion = clampString(input.region, 120);
  const cleanPass = String(input.password || '').trim();
  const lowerUid = cleanUserId.toLowerCase();

  if (cleanUserId.length < 2) {
    throw new Error('User ID Sales minimal 2 karakter.');
  }
  if (lowerUid === '280308' || lowerUid === 'trial account') {
    throw new Error(`User ID "${cleanUserId}" dicadangkan sistem dan tidak dapat digunakan.`);
  }
  if (cleanPass.length < 4) {
    throw new Error('Password Sales minimal 4 karakter.');
  }
  if (!cleanName || !cleanRegion) {
    throw new Error('Nama Sales dan Wilayah tugas wajib diisi.');
  }

  const existingSales = await fetchSalesAccountWithVerifierFromFirestore(cleanUserId);
  if (existingSales) {
    throw new Error(`User ID Sales "${cleanUserId}" sudah terdaftar.`);
  }

  const storeConflict = await findStoreByLoginUserIdInFirestore(cleanUserId);
  if (storeConflict) {
    throw new Error(`User ID "${cleanUserId}" sudah digunakan oleh akun toko.`);
  }

  const salesId = getSalesAccountDocId(cleanUserId);
  try {
    const collisionSnap = await getDoc(doc(db, 'sales_accounts', salesId));
    if (collisionSnap.exists()) {
      throw new Error(
        `User ID Sales "${cleanUserId}" sudah terdaftar atau terlalu mirip dengan akun Sales lain.`
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('sudah terdaftar')) {
      throw err;
    }
    handleOrFallback(err, OperationType.GET, `sales_accounts/${salesId}`);
  }
  const verifier = await createCredentialVerifierPayload(cleanUserId, cleanPass, 1);
  const now = new Date().toISOString();
  const payload = {
    id: salesId,
    user_id: cleanUserId,
    name: cleanName,
    region: cleanRegion,
    is_active: true,
    salt: verifier.salt,
    hash: verifier.hash,
    algo: verifier.algo,
    version: verifier.version,
    created_at: now,
    updated_at: now,
  };

  const path = `sales_accounts/${salesId}`;
  try {
    await setDoc(doc(db, 'sales_accounts', salesId), payload);
    return deserializeSalesAccount(payload);
  } catch (error) {
    handleOrFallback(error, OperationType.CREATE, path);
    throw error;
  }
}

export async function updateSalesAccountStatusInFirestore(
  salesId: string,
  isActive: boolean
): Promise<void> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  const cleanId = sanitizeId(salesId, 'sales');
  const path = `sales_accounts/${cleanId}`;
  try {
    await updateDoc(doc(db, 'sales_accounts', cleanId), {
      is_active: Boolean(isActive),
      updated_at: new Date().toISOString(),
    });
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
    throw error;
  }
}

export async function updateSalesAccountPasswordInFirestore(
  salesId: string,
  userId: string,
  newPassword: string
): Promise<void> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  const cleanPass = String(newPassword || '').trim();
  if (cleanPass.length < 4) {
    throw new Error('Password Sales baru minimal 4 karakter.');
  }
  const cleanId = sanitizeId(salesId, 'sales');
  const path = `sales_accounts/${cleanId}`;
  try {
    const ref = doc(db, 'sales_accounts', cleanId);
    const snap = await getDoc(ref);
    const prevVersion = snap.exists()
      ? Number((snap.data() as Record<string, unknown>).version) || 1
      : 1;
    const verifier = await createCredentialVerifierPayload(userId, cleanPass, prevVersion + 1);
    await updateDoc(ref, {
      salt: verifier.salt,
      hash: verifier.hash,
      algo: verifier.algo,
      version: verifier.version,
      updated_at: new Date().toISOString(),
    });
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
    throw error;
  }
}

// --- STORE REGISTRATION REQUESTS (/store_requests/{requestId}) ---

function parseVerifierMap(raw: unknown): SaltedCredentialVerifierPayload {
  const m = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    userId: String(m.userId || ''),
    salt: String(m.salt || ''),
    hash: String(m.hash || ''),
    algo: m.algo === 'iter-fnv' ? 'iter-fnv' : 'pbkdf2',
    version: Math.max(1, Math.round(Number(m.version) || 1)),
  };
}

function deserializeStoreRequest(raw: Record<string, unknown>): StoreRegistrationRequestRecord {
  const statusRaw = String(raw.status || 'pending');
  const status: StoreRequestStatus =
    statusRaw === 'approved' || statusRaw === 'rejected' ? statusRaw : 'pending';
  const subPlanRaw = String(raw.subscription_plan || '3_months');
  const subscriptionPlan: SubscriptionPlanId =
    subPlanRaw === '6_months' || subPlanRaw === '12_months' ? subPlanRaw : '3_months';
  const adModeRaw = String(raw.ad_mode || 'none');
  const adMode: AdOwnerType =
    adModeRaw === 'store' || adModeRaw === 'developer' ? adModeRaw : 'none';
  const adPlanRaw = raw.ad_plan ? String(raw.ad_plan) : null;
  const adPlan: SubscriptionPlanId | null =
    adPlanRaw === '3_months' || adPlanRaw === '6_months' || adPlanRaw === '12_months'
      ? adPlanRaw
      : null;
  const discountTypeRaw = String(raw.discount_type || 'none');
  const discountType: DiscountType =
    discountTypeRaw === 'percent' || discountTypeRaw === 'nominal' ? discountTypeRaw : 'none';

  return {
    id: String(raw.id || ''),
    status,
    isActive: Boolean(raw.is_active),
    createdBySalesId: String(raw.created_by_sales_id || ''),
    createdBySalesName: String(raw.created_by_sales_name || ''),
    createdBySalesRegion: String(raw.created_by_sales_region || ''),
    storeName: String(raw.store_name || ''),
    staffUserId: String(raw.staff_user_id || ''),
    ownerUserId: String(raw.owner_user_id || ''),
    staffAuthVerifier: parseVerifierMap(raw.staff_auth_verifier),
    ownerAuthVerifier: parseVerifierMap(raw.owner_auth_verifier),
    subscriptionPlan,
    subscriptionBasePrice: Math.max(0, Math.round(Number(raw.subscription_base_price) || 0)),
    subscriptionPrice: Math.max(0, Math.round(Number(raw.subscription_price) || 0)),
    adMode,
    adPlan,
    adBasePrice: Math.max(0, Math.round(Number(raw.ad_base_price) || 0)),
    adPrice: Math.max(0, Math.round(Number(raw.ad_price) || 0)),
    discountType,
    discountValue: Math.max(0, Math.round(Number(raw.discount_value) || 0)),
    finalTotalPrice: Math.max(0, Math.round(Number(raw.final_total_price) || 0)),
    paymentNote: String(raw.payment_note || ''),
    paymentProofUrl: String(raw.payment_proof_url || ''),
    rejectionReason: String(raw.rejection_reason || ''),
    approvedStoreId:
      typeof raw.approved_store_id === 'number' && raw.approved_store_id > 0
        ? raw.approved_store_id
        : null,
    reviewedBy: String(raw.reviewed_by || ''),
    createdAt: ensureIsoTimestamp(raw.created_at as string),
    updatedAt: ensureIsoTimestamp(raw.updated_at as string),
    reviewedAt: typeof raw.reviewed_at === 'string' ? raw.reviewed_at : null,
  };
}

export async function listStoreRequestsFromFirestore(): Promise<StoreRegistrationRequestRecord[]> {
  if (!isFirebaseConfigured) return [];
  const path = 'store_requests';
  try {
    const q = query(
      collection(db, 'store_requests'),
      where('status', 'in', ['pending', 'approved', 'rejected'])
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => deserializeStoreRequest(d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleOrFallback(error, OperationType.LIST, path);
    return [];
  }
}

export async function listSalesStoreRequestsFromFirestore(
  salesUserId: string
): Promise<StoreRegistrationRequestRecord[]> {
  if (!isFirebaseConfigured) return [];
  const cleanSales = salesUserId.trim();
  if (!cleanSales) return [];
  const path = 'store_requests';
  try {
    const q = query(
      collection(db, 'store_requests'),
      where('created_by_sales_id', '==', cleanSales)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => deserializeStoreRequest(d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleOrFallback(error, OperationType.LIST, path);
    return [];
  }
}

export function subscribeAllStoreRequestsInFirestore(
  onChange: (requests: StoreRegistrationRequestRecord[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured) return () => {};
  const path = 'store_requests';
  const q = query(
    collection(db, 'store_requests'),
    where('status', 'in', ['pending', 'approved', 'rejected'])
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => deserializeStoreRequest(d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onChange(list);
    },
    (error) => {
      logListenerError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeSalesStoreRequestsInFirestore(
  salesUserId: string,
  onChange: (requests: StoreRegistrationRequestRecord[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !salesUserId.trim()) return () => {};
  const path = 'store_requests';
  const q = query(
    collection(db, 'store_requests'),
    where('created_by_sales_id', '==', salesUserId.trim())
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => deserializeStoreRequest(d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onChange(list);
    },
    (error) => {
      logListenerError(error, OperationType.LIST, path);
    }
  );
}

export async function createStoreRequestInFirestore(input: {
  sales: SalesAccountRecord;
  storeName: string;
  staffUserId: string;
  staffPassword: string;
  ownerUserId: string;
  ownerPassword: string;
  subscriptionPlan: SubscriptionPlanId;
  subscriptionBasePrice: number;
  subscriptionPrice: number;
  adMode: AdOwnerType;
  adPlan: SubscriptionPlanId | null;
  adBasePrice: number;
  adPrice: number;
  discountType: DiscountType;
  discountValue: number;
  finalTotalPrice: number;
  paymentNote?: string;
  paymentProofUrl?: string;
}): Promise<StoreRegistrationRequestRecord> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }

  const cleanStoreName = clampString(input.storeName, 120);
  const cleanStaffId = clampString(input.staffUserId, 80);
  const cleanOwnerId = clampString(input.ownerUserId, 80);
  const staffPass = String(input.staffPassword || '').trim();
  const ownerPass = String(input.ownerPassword || '').trim();

  if (!cleanStoreName || cleanStaffId.length < 2 || cleanOwnerId.length < 2) {
    throw new Error('Nama toko, User ID Pegawai, dan User ID Owner wajib diisi.');
  }
  if (cleanStaffId.toLowerCase() === cleanOwnerId.toLowerCase()) {
    throw new Error('User ID Pegawai Toko dan User ID Menu Owner tidak boleh sama.');
  }
  const reserved = new Set(['280308', 'trial account']);
  if (
    reserved.has(cleanStaffId.toLowerCase()) ||
    reserved.has(cleanOwnerId.toLowerCase())
  ) {
    throw new Error('User ID "280308" atau "trial account" tidak dapat digunakan.');
  }
  if (staffPass.length < 4 || ownerPass.length < 4) {
    throw new Error('Password Pegawai dan Owner minimal 4 karakter.');
  }

  const [staffStoreConflict, ownerStoreConflict, salesConflict1, salesConflict2, existingReqs] =
    await Promise.all([
      findStoreByLoginUserIdInFirestore(cleanStaffId),
      findStoreByLoginUserIdInFirestore(cleanOwnerId),
      fetchSalesAccountWithVerifierFromFirestore(cleanStaffId),
      fetchSalesAccountWithVerifierFromFirestore(cleanOwnerId),
      listStoreRequestsFromFirestore(),
    ]);

  if (staffStoreConflict || salesConflict1) {
    throw new Error(`User ID Pegawai "${cleanStaffId}" sudah dipakai akun lain.`);
  }
  if (ownerStoreConflict || salesConflict2) {
    throw new Error(`User ID Owner "${cleanOwnerId}" sudah dipakai akun lain.`);
  }
  const pendingConflict = existingReqs.find(
    (r) =>
      r.status === 'pending' &&
      (r.staffUserId.toLowerCase() === cleanStaffId.toLowerCase() ||
        r.ownerUserId.toLowerCase() === cleanStaffId.toLowerCase() ||
        r.staffUserId.toLowerCase() === cleanOwnerId.toLowerCase() ||
        r.ownerUserId.toLowerCase() === cleanOwnerId.toLowerCase())
  );
  if (pendingConflict) {
    throw new Error(
      `User ID "${cleanStaffId}" atau "${cleanOwnerId}" sedang menunggu persetujuan pada pengajuan toko lain.`
    );
  }

  const [staffAuthVerifier, ownerAuthVerifier, compressedProofUrl] = await Promise.all([
    createCredentialVerifierPayload(cleanStaffId, staffPass, 1),
    createCredentialVerifierPayload(cleanOwnerId, ownerPass, 1),
    fitImageUrlForFirestore(input.paymentProofUrl, 220_000, 960),
  ]);

  const requestId = sanitizeId(
    `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    'req'
  );
  const now = new Date().toISOString();
  const resolvedAdMode: AdOwnerType =
    input.adMode === 'store' || input.adMode === 'developer' ? input.adMode : 'none';
  const resolvedAdPlan: SubscriptionPlanId | null =
    resolvedAdMode === 'store' ? input.adPlan || '3_months' : null;

  const payload: Record<string, unknown> = {
    id: requestId,
    status: 'pending',
    is_active: false,
    created_by_sales_id: clampString(input.sales.userId, 80),
    created_by_sales_name: clampString(input.sales.name, 120) || 'Sales',
    created_by_sales_region: clampString(input.sales.region, 120),
    store_name: cleanStoreName,
    staff_user_id: cleanStaffId,
    owner_user_id: cleanOwnerId,
    staff_auth_verifier: staffAuthVerifier,
    owner_auth_verifier: ownerAuthVerifier,
    subscription_plan: input.subscriptionPlan,
    subscription_base_price: Math.max(0, Math.round(Number(input.subscriptionBasePrice) || 0)),
    subscription_price: Math.max(0, Math.round(Number(input.subscriptionPrice) || 0)),
    ad_mode: resolvedAdMode,
    ad_plan: resolvedAdPlan,
    ad_base_price: Math.max(0, Math.round(Number(input.adBasePrice) || 0)),
    ad_price: Math.max(0, Math.round(Number(input.adPrice) || 0)),
    discount_type:
      input.discountType === 'percent' || input.discountType === 'nominal'
        ? input.discountType
        : 'none',
    discount_value: Math.max(0, Math.round(Number(input.discountValue) || 0)),
    final_total_price: Math.max(0, Math.round(Number(input.finalTotalPrice) || 0)),
    payment_note: clampString(input.paymentNote || '', 500),
    payment_proof_url: compressedProofUrl,
    rejection_reason: '',
    approved_store_id: null,
    reviewed_by: '',
    created_at: now,
    updated_at: now,
    reviewed_at: null,
  };

  const path = `store_requests/${requestId}`;
  try {
    await setDoc(doc(db, 'store_requests', requestId), payload);
    return deserializeStoreRequest(payload);
  } catch (error) {
    handleOrFallback(error, OperationType.CREATE, path);
    throw error;
  }
}

function addMonthsFromNowIso(months: number): { start: string; end: string } {
  const start = new Date();
  const end = new Date(start.getTime());
  end.setMonth(end.getMonth() + months);
  return {
    start: start.toISOString(),
    end: end.toISOString(),
  };
}

export async function approveStoreRequestInFirestore(
  request: StoreRegistrationRequestRecord,
  options?: {
    extraUsedStoreIds?: number[];
    subscriptionPlan?: SubscriptionPlanId;
    subscriptionBasePrice?: number;
    subscriptionPrice?: number;
    adMode?: AdOwnerType;
    adPlan?: SubscriptionPlanId | null;
    adBasePrice?: number;
    adPrice?: number;
    discountType?: DiscountType;
    discountValue?: number;
    finalTotalPrice?: number;
    paymentNote?: string;
    reviewedBy?: string;
  }
): Promise<{ store: StoreAdminRecord; approvedStoreId: number }> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  if (request.status !== 'pending') {
    throw new Error('Pengajuan toko ini sudah diproses sebelumnya.');
  }

  const [existingFsStores, staffConflict, ownerConflict] = await Promise.all([
    listStoresFromFirestore(),
    findStoreByLoginUserIdInFirestore(request.staffUserId),
    findStoreByLoginUserIdInFirestore(request.ownerUserId),
  ]);

  if (staffConflict) {
    throw new Error(
      `User ID Pegawai "${request.staffUserId}" sudah digunakan oleh toko "${staffConflict.store.name}".`
    );
  }
  if (ownerConflict) {
    throw new Error(
      `User ID Owner "${request.ownerUserId}" sudah digunakan oleh toko "${ownerConflict.store.name}".`
    );
  }

  const usedIds = [
    ...existingFsStores.map((s) => s.id),
    ...(options?.extraUsedStoreIds || []),
  ].filter((id) => Number.isInteger(id) && id > 0 && id < 900000);
  const newStoreId = (usedIds.length > 0 ? Math.max(100, ...usedIds) : 100) + 1;

  const subPlan = options?.subscriptionPlan ?? request.subscriptionPlan;
  const subBasePrice = Math.max(
    0,
    Math.round(Number(options?.subscriptionBasePrice ?? request.subscriptionBasePrice) || 0)
  );
  const subPrice = Math.max(
    0,
    Math.round(Number(options?.subscriptionPrice ?? request.subscriptionPrice) || 0)
  );
  const adMode: AdOwnerType =
    options?.adMode ?? request.adMode ?? 'developer';
  const adPlan: SubscriptionPlanId | null =
    adMode === 'store' ? options?.adPlan ?? request.adPlan ?? '3_months' : null;
  const adBasePrice = Math.max(
    0,
    Math.round(Number(options?.adBasePrice ?? request.adBasePrice) || 0)
  );
  const adPrice = Math.max(
    0,
    Math.round(Number(options?.adPrice ?? request.adPrice) || 0)
  );
  const discountType: DiscountType =
    options?.discountType ?? request.discountType ?? 'none';
  const discountValue = Math.max(
    0,
    Math.round(Number(options?.discountValue ?? request.discountValue) || 0)
  );
  const finalTotalPrice = Math.max(
    0,
    Math.round(Number(options?.finalTotalPrice ?? request.finalTotalPrice) || 0)
  );
  const paymentNote = clampString(options?.paymentNote ?? request.paymentNote ?? '', 500);

  const subDates = addMonthsFromNowIso(getPlanMonths(subPlan));
  const adDates =
    adMode === 'store' && adPlan ? addMonthsFromNowIso(getPlanMonths(adPlan)) : null;
  const now = new Date().toISOString();

  const newStore: StoreAdminRecord = {
    id: newStoreId,
    store_id: newStoreId,
    userId: request.staffUserId,
    ownerUserId: request.ownerUserId,
    name: request.storeName,
    isActive: true,
    isRegistered: true,
    isSubscriptionValid: true,
    subscriptionPlan: subPlan,
    subscriptionPrice: subPrice,
    subscriptionStartAt: subDates.start,
    subscriptionEndAt: subDates.end,
    blockReason: '',
    adMode,
    adPlan,
    adPrice,
    adStartAt: adDates ? adDates.start : null,
    adEndAt: adDates ? adDates.end : null,
    isAdPackageValid: adMode === 'store' || adMode === 'developer',
    isTrial: false,
    createdBySalesId: request.createdBySalesId,
    createdBySalesName: request.createdBySalesName,
    discountType,
    discountValue,
    finalTotalPrice,
    paymentNote,
    productCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  await upsertStoreInFirestore(newStore, { staffPasswordVersion: 1 });
  await writeStoreCredentialVerifierDoc(newStoreId, 'staff', request.staffAuthVerifier, newStore);
  await writeStoreCredentialVerifierDoc(newStoreId, 'owner', request.ownerAuthVerifier, newStore);

  const reqPath = `store_requests/${request.id}`;
  try {
    await updateDoc(doc(db, 'store_requests', request.id), {
      status: 'approved',
      is_active: true,
      approved_store_id: newStoreId,
      reviewed_by: clampString(options?.reviewedBy || 'Pengembang', 80),
      reviewed_at: now,
      updated_at: now,
      subscription_plan: subPlan,
      subscription_base_price: subBasePrice,
      subscription_price: subPrice,
      ad_mode: adMode,
      ad_plan: adPlan,
      ad_base_price: adBasePrice,
      ad_price: adPrice,
      discount_type: discountType,
      discount_value: discountValue,
      final_total_price: finalTotalPrice,
      payment_note: paymentNote,
    });
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, reqPath);
    throw error;
  }

  return { store: newStore, approvedStoreId: newStoreId };
}

export async function rejectStoreRequestInFirestore(
  requestId: string,
  reason: string,
  reviewedBy = 'Pengembang'
): Promise<void> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  const cleanId = sanitizeId(requestId, 'req');
  const now = new Date().toISOString();
  const path = `store_requests/${cleanId}`;
  try {
    await updateDoc(doc(db, 'store_requests', cleanId), {
      status: 'rejected',
      is_active: false,
      rejection_reason: clampString(reason || 'Pengajuan ditolak oleh Pengembang.', 300),
      reviewed_by: clampString(reviewedBy, 80),
      reviewed_at: now,
      updated_at: now,
    });
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
    throw error;
  }
}


