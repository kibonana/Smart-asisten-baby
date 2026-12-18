import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  AdBannerRecord,
  AdVideoRecord,
  BillingSettlementRecord,
  BillingSettlementStatus,
  BusinessCategoryRecord,
  CategorySlug,
  ConsumerAccount,
  DiscountType,
  OrderItemPrepStatus,
  OrderPaymentStatus,
  OrderStatus,
  PaymentMethodId,
  PriceTier,
  ProductRecord,
  ProductReviewRecord,
  SalesOrderRecord,
  SaltedCredentialVerifierPayload,
  ServiceFeeConfig,
  StaffAccountRole,
  StoreAdminRecord,
  StoreCategoryRecord,
  StorePaymentSettings,
  StorePublicInfo,
  StoreStaffAccount,
} from '../types';
import {
  DEFAULT_BUSINESS_CATEGORIES,
  normalizeServiceFeeConfig,
  normalizeStoreIdentity,
  resolveCategoryName,
  slugifyCategoryName,
  slugifyStoreCategoryName,
} from '../constants/categories';
import { normalizeAdBrandKey, resolveRecordBrandKey } from '../utils/adBrandUtils';
import {
  buildAllocatedOrderNumber,
  getWibDateKey,
  parseDailyOrderKey,
  type AllocatedOrderNumber,
} from '../utils/orderNumber';
import {
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  isFirestorePermissionError,
  OperationType,
} from './firebase';

const CATEGORY_SLUG_REGEX = /^[a-z0-9_-]{1,64}$/;
const MAX_PRODUCT_PHOTO_LENGTH = 220_000;
const MAX_BACKGROUND_PHOTO_LENGTH = 550_000;
const MAX_AD_MEDIA_URL_LENGTH = 2000;
const MAX_BANNER_DATA_URL_LENGTH = 260_000;
const MAX_DEVELOPER_AD_SLOTS = 200;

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
  event_type: 'app_session_start' | 'browse_category' | 'search_product' | 'product_view';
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

function normalizeCategorySlugClient(raw: unknown): CategorySlug {
  const clean = String(raw || '').trim().toLowerCase();
  if (clean && CATEGORY_SLUG_REGEX.test(clean)) return clean;
  return '';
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
  const candidate = cleaned.length >= 2 ? cleaned : `${fallbackPrefix}-${Date.now()}`;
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

async function fitImageUrlForFirestore(
  rawUrl: string | undefined,
  maxLength: number,
  maxDim: number
): Promise<string> {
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

function checkFirestoreWritable(storeId?: number | null): boolean {
  if (!isFirebaseConfigured) return false;
  if (storeId !== undefined && storeId !== null && (!Number.isInteger(Number(storeId)) || Number(storeId) <= 0)) {
    return false;
  }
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
  verifier: Pick<SaltedCredentialVerifierPayload, 'salt' | 'hash' | 'algo'>
): Promise<boolean> {
  const candidate = await computeSaltedVerifierHash(password, verifier.salt, verifier.algo);
  if (candidate.length !== verifier.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i += 1) {
    diff |= candidate.charCodeAt(i) ^ verifier.hash.charCodeAt(i);
  }
  return diff === 0;
}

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
  const name = clampString(store.name, 120) || `Toko #${sid}`;
  const address = clampString(store.address || '', 300);
  const ownerUserId = clampString(store.ownerUserId || store.userId, 80);
  const userId = clampString(store.userId || ownerUserId, 80) || `toko${sid}`;
  const isActive = Boolean(store.isActive);
  const isRegistered = store.isRegistered !== false;

  const payload: Record<string, unknown> = {
    store_id: sid,
    userId,
    ownerUserId,
    name,
    ownerName: clampString(store.ownerName || '', 120),
    address,
    province: clampString(store.province || '', 100),
    city: clampString(store.city || '', 100),
    businessCategory: clampString(store.businessCategory || '', 100),
    latitude:
      typeof store.latitude === 'number' && Number.isFinite(store.latitude)
        ? store.latitude
        : null,
    longitude:
      typeof store.longitude === 'number' && Number.isFinite(store.longitude)
        ? store.longitude
        : null,
    parentStoreId:
      typeof store.parentStoreId === 'number' && Number.isInteger(store.parentStoreId) && store.parentStoreId > 0
        ? store.parentStoreId
        : null,
    isBranch: Boolean(store.isBranch),
    branchLabel: clampString(store.branchLabel || '', 120),
    nameNormalized: normalizeStoreIdentity(name),
    addressNormalized: normalizeStoreIdentity(address),
    isActive,
    isOpen: store.isOpen !== false,
    isRegistered,
    isSubscriptionValid: isActive && isRegistered,
    blockReason: clampString(store.blockReason || '', 240),
    adMode: 'developer',
    isAdPackageValid: isActive && isRegistered,
    createdAt: ensureIsoTimestamp(options?.existingCreatedAt || adminRec.createdAt || now),
    updatedAt: ensureIsoTimestamp(adminRec.updatedAt || now),
  };

  if (options?.customBackgroundUrl !== undefined) {
    payload.customBackgroundUrl = clampString(
      options.customBackgroundUrl,
      MAX_BACKGROUND_PHOTO_LENGTH
    );
  }
  if (typeof options?.staffPasswordVersion === 'number' && options.staffPasswordVersion >= 0) {
    payload.staffPasswordVersion = Math.floor(options.staffPasswordVersion);
  }
  return payload;
}

function deserializeStoreFromFirestore(raw: Record<string, unknown>): StoreAdminRecord {
  const sid = assertValidStoreId(Number(raw.store_id));
  const isActive = Boolean(raw.isActive);
  const isRegistered = raw.isRegistered !== false;
  const lat =
    typeof raw.latitude === 'number' && Number.isFinite(raw.latitude) ? raw.latitude : null;
  const lng =
    typeof raw.longitude === 'number' && Number.isFinite(raw.longitude) ? raw.longitude : null;
  const parentId =
    typeof raw.parentStoreId === 'number' &&
    Number.isInteger(raw.parentStoreId) &&
    raw.parentStoreId > 0
      ? raw.parentStoreId
      : null;

  return {
    id: sid,
    store_id: sid,
    userId: String(raw.userId || ''),
    ownerUserId: String(raw.ownerUserId || raw.userId || ''),
    name: String(raw.name || ''),
    ownerName: typeof raw.ownerName === 'string' ? raw.ownerName : '',
    address: typeof raw.address === 'string' ? raw.address : '',
    province: typeof raw.province === 'string' ? raw.province : '',
    city: typeof raw.city === 'string' ? raw.city : '',
    businessCategory: typeof raw.businessCategory === 'string' ? raw.businessCategory : '',
    latitude: lat,
    longitude: lng,
    parentStoreId: parentId,
    isBranch: Boolean(raw.isBranch) || parentId !== null,
    branchLabel: typeof raw.branchLabel === 'string' ? raw.branchLabel : '',
    isActive,
    isOpen: raw.isOpen !== false,
    isRegistered,
    isSubscriptionValid: isActive && isRegistered,
    blockReason: String(raw.blockReason || ''),
    adMode: 'developer',
    isAdPackageValid: isActive && isRegistered,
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
  const categorySlug = normalizeCategorySlugClient(product.categorySlug);
  if (!categorySlug) {
    throw new Error('Kategori produk wajib valid sebelum disinkronkan.');
  }
  const discountType: DiscountType =
    product.discountType === 'percent' || product.discountType === 'nominal'
      ? product.discountType
      : 'none';
  const priceTier: PriceTier | null =
    product.priceTier === 'GOLD' ||
    product.priceTier === 'PLATINUM' ||
    product.priceTier === 'PREMIUM'
      ? product.priceTier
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
    priceTier,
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

function deserializeProductFromFirestore(
  storeId: number,
  raw: Record<string, unknown>
): ProductRecord {
  const sid = assertValidStoreId(Number(raw.store_id ?? storeId));
  const rawTier = raw.priceTier;
  const priceTier: PriceTier | undefined =
    rawTier === 'GOLD' || rawTier === 'PLATINUM' || rawTier === 'PREMIUM' ? rawTier : undefined;

  return {
    id: Number(raw.id),
    storeId: sid,
    store_id: sid,
    categorySlug: normalizeCategorySlugClient(raw.categorySlug),
    name: String(raw.name || ''),
    brand: String(raw.brand || 'Umum') || 'Umum',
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
    priceTier,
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

function normalizePaymentStatusClient(
  raw: unknown,
  method: PaymentMethodId
): OrderPaymentStatus {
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

function normalizeOrderStatusClient(raw: unknown): OrderStatus {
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

function normalizeItemPrepStatusClient(raw: unknown): OrderItemPrepStatus {
  if (raw === 'ready' || raw === 'empty') return raw;
  return 'pending';
}

function serializeOrderForFirestore(
  storeId: number,
  order: SalesOrderRecord
): Record<string, unknown> {
  const sid = assertValidStoreId(storeId);
  const receiptNumber = sanitizeId(order.receiptNumber, 'DLN').slice(0, 64);
  const cleanItems = (order.items || []).slice(0, 100).map((it) => {
    const qty = Math.max(1, Math.min(999, Math.round(Number(it.quantity) || 1)));
    const unitPrice = Math.max(0, Math.round(Number(it.unitPrice) || 0));
    const prepStatus = normalizeItemPrepStatusClient(it.prepStatus);
    const computedBase = qty * unitPrice;
    const originalLineTotal = Math.max(
      0,
      Math.round(Number(it.originalLineTotal) || (prepStatus === 'empty' ? computedBase : Number(it.lineTotal) || computedBase))
    );
    const lineTotal =
      prepStatus === 'empty'
        ? 0
        : Math.max(0, Math.round(Number(it.lineTotal) || originalLineTotal || computedBase));
    return {
      productId: Math.max(0, Math.round(Number(it.productId) || 0)),
      productName: clampString(it.productName, 160) || 'Produk',
      brand: clampString(it.brand, 100) || 'Umum',
      variant: clampString(it.variant || '', 120),
      categorySlug: clampString(String(it.categorySlug || ''), 60),
      quantity: qty,
      unitPrice,
      lineTotal,
      originalLineTotal,
      prepStatus,
      checked: Boolean(it.checked) || prepStatus === 'ready',
    };
  });

  if (cleanItems.length === 0) {
    throw new Error('Daftar item order tidak boleh kosong.');
  }

  const status = normalizeOrderStatusClient(order.status);
  const paymentMethod = normalizePaymentMethodClient(order.paymentMethod);
  const paymentStatus = normalizePaymentStatusClient(order.paymentStatus, paymentMethod);
  const now = new Date().toISOString();
  const resolvedServiceFee =
    typeof order.serviceFee === 'number' && Number.isFinite(order.serviceFee)
      ? Math.max(0, Math.round(order.serviceFee))
      : Math.max(0, Math.round(Number(order.priorityFee) || 0));
  const originalSubtotalAmount = Math.max(
    0,
    Math.round(
      Number(order.originalSubtotalAmount) ||
        cleanItems.reduce((sum, it) => sum + it.originalLineTotal, 0) ||
        Number(order.subtotalAmount) ||
        0
    )
  );

  const payload: Record<string, unknown> = {
    store_id: sid,
    receiptNumber,
    sessionId: clampString(order.sessionId || '', 128),
    customerName: clampString(order.customerName, 100) || 'Konsumen',
    whatsappNumber: clampString(order.whatsappNumber || '', 40),
    note: clampString(order.note || '', 300),
    subtotalAmount: Math.max(0, Math.round(Number(order.subtotalAmount) || 0)),
    originalSubtotalAmount,
    priorityFee: resolvedServiceFee,
    serviceFee: resolvedServiceFee,
    ...(typeof order.developerFeeShare === 'number'
      ? { developerFeeShare: Math.max(0, Math.round(order.developerFeeShare)) }
      : {}),
    ...(typeof order.storeFeeShare === 'number'
      ? { storeFeeShare: Math.max(0, Math.round(order.storeFeeShare)) }
      : {}),
    totalAmount: Math.max(0, Math.round(Number(order.totalAmount) || 0)),
    isPriorityOrder: Boolean(order.isPriorityOrder),
    status,
    printedAt: status === 'printed' ? ensureIsoTimestamp(order.printedAt || now) : null,
    printerName: status === 'printed' ? clampString(order.printerName || '', 120) : '',
    assignedSprinterId: clampString(order.assignedSprinterId || '', 128),
    assignedSprinterUserId: clampString(order.assignedSprinterUserId || '', 80),
    assignedSprinterName: clampString(order.assignedSprinterName || '', 120),
    claimedAt: order.claimedAt ? ensureIsoTimestamp(order.claimedAt) : null,
    preparingStartedAt: order.preparingStartedAt
      ? ensureIsoTimestamp(order.preparingStartedAt)
      : null,
    readyAt: order.readyAt ? ensureIsoTimestamp(order.readyAt) : null,
    cancelledAt: order.cancelledAt ? ensureIsoTimestamp(order.cancelledAt) : null,
    cancelReason: clampString(order.cancelReason || '', 240),
    paymentMethod,
    paymentStatus,
    paymentChannel: clampString(
      order.paymentChannel || (paymentMethod === 'cash' ? 'Tunai Kasir' : ''),
      80
    ),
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
  const cleanDisplay = clampString(order.displayOrderNumber || '', 140);
  if (cleanDisplay) {
    payload.displayOrderNumber = cleanDisplay;
  }
  const parsedKey = parseDailyOrderKey(receiptNumber);
  const resolvedSeq =
    typeof order.orderSequence === 'number' && Number.isInteger(order.orderSequence) && order.orderSequence >= 1
      ? Math.min(999999, order.orderSequence)
      : parsedKey?.sequence || 0;
  if (resolvedSeq >= 1) {
    payload.orderSequence = resolvedSeq;
  }
  const resolvedDateKey =
    typeof order.orderDateKey === 'string' && /^\d{8}$/.test(order.orderDateKey.trim())
      ? order.orderDateKey.trim()
      : parsedKey?.dateKey || '';
  if (resolvedDateKey) {
    payload.orderDateKey = resolvedDateKey;
  }
  if (order.paymentVerificationProof) {
    payload.paymentVerificationProof = clampString(order.paymentVerificationProof, 128);
  }
  return payload;
}

function deserializeOrderFromFirestore(
  storeId: number,
  raw: Record<string, unknown>
): SalesOrderRecord {
  const sid = assertValidStoreId(Number(raw.store_id ?? storeId));
  const status = normalizeOrderStatusClient(raw.status);
  const paymentMethod = normalizePaymentMethodClient(raw.paymentMethod);
  const paymentStatus = normalizePaymentStatusClient(raw.paymentStatus, paymentMethod);
  const priorityFee = Math.max(0, Math.round(Number(raw.priorityFee) || 0));
  const serviceFee =
    typeof raw.serviceFee === 'number' && Number.isFinite(raw.serviceFee)
      ? Math.max(0, Math.round(raw.serviceFee))
      : priorityFee > 0
        ? priorityFee
        : undefined;
  const rawItems = Array.isArray(raw.items) ? (raw.items as Record<string, unknown>[]) : [];
  const items: SalesOrderRecord['items'] = rawItems.map((it) => {
    const qty = Math.max(1, Math.round(Number(it.quantity) || 1));
    const unitPrice = Math.max(0, Math.round(Number(it.unitPrice) || 0));
    const prepStatus = normalizeItemPrepStatusClient(it.prepStatus);
    const computedBase = qty * unitPrice;
    const originalLineTotal = Math.max(
      0,
      Math.round(Number(it.originalLineTotal) || (prepStatus === 'empty' ? computedBase : Number(it.lineTotal) || computedBase))
    );
    const lineTotal =
      prepStatus === 'empty'
        ? 0
        : Math.max(0, Math.round(Number(it.lineTotal) || originalLineTotal || computedBase));
    return {
      productId: Math.max(0, Math.round(Number(it.productId) || 0)),
      productName: String(it.productName || 'Produk'),
      brand: String(it.brand || 'Umum'),
      variant: typeof it.variant === 'string' ? it.variant : '',
      categorySlug: String(it.categorySlug || ''),
      quantity: qty,
      unitPrice,
      lineTotal,
      originalLineTotal,
      prepStatus,
      checked: Boolean(it.checked) || prepStatus === 'ready',
    };
  });
  const subtotalAmount = Math.max(0, Math.round(Number(raw.subtotalAmount) || 0));
  const originalSubtotalAmount = Math.max(
    0,
    Math.round(
      Number(raw.originalSubtotalAmount) ||
        items.reduce((sum, it) => sum + (Number(it.originalLineTotal) || Number(it.lineTotal) || 0), 0) ||
        subtotalAmount
    )
  );
  const rawReceipt = String(raw.receiptNumber || '');
  const parsedReceipt = parseDailyOrderKey(rawReceipt);
  const rawDisplay = typeof raw.displayOrderNumber === 'string' ? raw.displayOrderNumber.trim() : '';
  const rawSeq =
    typeof raw.orderSequence === 'number' && Number.isInteger(raw.orderSequence) && raw.orderSequence > 0
      ? raw.orderSequence
      : parsedReceipt?.sequence || undefined;
  const rawDateKey =
    typeof raw.orderDateKey === 'string' && /^\d{8}$/.test(raw.orderDateKey.trim())
      ? raw.orderDateKey.trim()
      : parsedReceipt?.dateKey || undefined;
  return {
    storeId: sid,
    store_id: sid,
    receiptNumber: rawReceipt,
    ...(rawDisplay ? { displayOrderNumber: rawDisplay } : {}),
    ...(rawSeq ? { orderSequence: rawSeq } : {}),
    ...(rawDateKey ? { orderDateKey: rawDateKey } : {}),
    sessionId: String(raw.sessionId || ''),
    customerName: String(raw.customerName || ''),
    whatsappNumber: String(raw.whatsappNumber || ''),
    note: String(raw.note || ''),
    subtotalAmount,
    originalSubtotalAmount,
    priorityFee,
    ...(serviceFee !== undefined ? { serviceFee } : {}),
    ...(typeof raw.developerFeeShare === 'number'
      ? { developerFeeShare: Math.max(0, Math.round(raw.developerFeeShare)) }
      : {}),
    ...(typeof raw.storeFeeShare === 'number'
      ? { storeFeeShare: Math.max(0, Math.round(raw.storeFeeShare)) }
      : {}),
    totalAmount: Math.max(0, Math.round(Number(raw.totalAmount) || 0)),
    isPriorityOrder: Boolean(raw.isPriorityOrder),
    status,
    printedAt: status === 'printed' && typeof raw.printedAt === 'string' ? raw.printedAt : null,
    printerName: status === 'printed' ? String(raw.printerName || '') : '',
    assignedSprinterId: typeof raw.assignedSprinterId === 'string' ? raw.assignedSprinterId : '',
    assignedSprinterUserId:
      typeof raw.assignedSprinterUserId === 'string' ? raw.assignedSprinterUserId : '',
    assignedSprinterName:
      typeof raw.assignedSprinterName === 'string' ? raw.assignedSprinterName : '',
    claimedAt: typeof raw.claimedAt === 'string' ? raw.claimedAt : null,
    preparingStartedAt: typeof raw.preparingStartedAt === 'string' ? raw.preparingStartedAt : null,
    readyAt: typeof raw.readyAt === 'string' ? raw.readyAt : null,
    cancelledAt: typeof raw.cancelledAt === 'string' ? raw.cancelledAt : null,
    cancelReason: typeof raw.cancelReason === 'string' ? raw.cancelReason : '',
    paymentMethod,
    paymentStatus,
    paymentChannel: typeof raw.paymentChannel === 'string' ? raw.paymentChannel : '',
    paymentReference: typeof raw.paymentReference === 'string' ? raw.paymentReference : '',
    paymentTargetSummary:
      typeof raw.paymentTargetSummary === 'string' ? raw.paymentTargetSummary : '',
    qrisPayload: typeof raw.qrisPayload === 'string' ? raw.qrisPayload : '',
    paymentVerifiedSource:
      typeof raw.paymentVerifiedSource === 'string' ? raw.paymentVerifiedSource : '',
    paymentCommitHash: typeof raw.paymentCommitHash === 'string' ? raw.paymentCommitHash : '',
    paymentVerificationProof:
      typeof raw.paymentVerificationProof === 'string' ? raw.paymentVerificationProof : '',
    paidAt: typeof raw.paidAt === 'string' ? raw.paidAt : null,
    paymentUpdatedAt: typeof raw.paymentUpdatedAt === 'string' ? raw.paymentUpdatedAt : null,
    paymentExpiresAt: typeof raw.paymentExpiresAt === 'string' ? raw.paymentExpiresAt : null,
    items,
    createdAt: ensureIsoTimestamp(raw.createdAt as string),
  };
}

// --- STORE OPERATIONS (/stores/{storeId}) ---

export async function ensureStoreDocInFirestore(store?: StorePublicInfo | null): Promise<void> {
  if (!store || !checkFirestoreWritable(store.id)) return;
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
  if (!checkFirestoreWritable(store.id)) return;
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
      customBackgroundUrl:
        typeof data.customBackgroundUrl === 'string' ? data.customBackgroundUrl : '',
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
      const ownerUid = String(data.ownerUserId || '').trim().toLowerCase();
      const staffUid = String(data.userId || '').trim().toLowerCase();
      if (ownerUid && ownerUid === target) {
        return { store: deserializeStoreFromFirestore(data), matchedRole: 'owner' };
      }
      if (staffUid && staffUid === target) {
        return { store: deserializeStoreFromFirestore(data), matchedRole: 'staff' };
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

export async function discoverActiveStoresFromFirestore(): Promise<StorePublicInfo[]> {
  const all = await listStoresFromFirestore();
  return all.filter((s) => s.isActive && s.isRegistered !== false);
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

// --- CONSUMERS (/consumers/{consumerId}) ---

export function getConsumerDocId(userId: string): string {
  const clean = String(userId || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');
  return sanitizeId(`cons_${clean}`, 'cons').slice(0, 128);
}

function deserializeConsumerAccount(raw: Record<string, unknown>): ConsumerAccount {
  return {
    id: String(raw.id || ''),
    name: String(raw.name || ''),
    phone: String(raw.phone || ''),
    userId: String(raw.userId || ''),
    createdAt: ensureIsoTimestamp(raw.createdAt as string),
    updatedAt: ensureIsoTimestamp(raw.updatedAt as string),
  };
}

function extractConsumerVerifier(raw: Record<string, unknown>): SaltedCredentialVerifierPayload {
  return {
    userId: String(raw.userId || ''),
    salt: String(raw.salt || ''),
    hash: String(raw.hash || ''),
    algo: raw.algo === 'iter-fnv' ? 'iter-fnv' : 'pbkdf2',
    version: Math.max(1, Math.round(Number(raw.version) || 1)),
  };
}

export async function findConsumerByUserIdInFirestore(userIdInput: string): Promise<{
  consumer: ConsumerAccount;
  verifier: SaltedCredentialVerifierPayload;
} | null> {
  if (!isFirebaseConfigured) return null;
  const cleanUser = userIdInput.trim();
  const target = cleanUser.toLowerCase();
  if (target.length < 2) return null;

  const docId = getConsumerDocId(cleanUser);
  const path = `consumers/${docId}`;
  try {
    const directSnap = await getDoc(doc(db, 'consumers', docId));
    if (directSnap.exists()) {
      const data = directSnap.data() as Record<string, unknown>;
      if (String(data.userId || '').trim().toLowerCase() === target) {
        return {
          consumer: deserializeConsumerAccount(data),
          verifier: extractConsumerVerifier(data),
        };
      }
    }
    const q = query(collection(db, 'consumers'), where('userId', '==', cleanUser));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      if (String(data.userId || '').trim().toLowerCase() === target) {
        return {
          consumer: deserializeConsumerAccount(data),
          verifier: extractConsumerVerifier(data),
        };
      }
    }
    return null;
  } catch (error) {
    handleOrFallback(error, OperationType.GET, path);
    return null;
  }
}

export async function registerConsumerInFirestore(input: {
  name: string;
  phone: string;
  userId: string;
  password: string;
}): Promise<ConsumerAccount> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  const cleanName = clampString(input.name, 120);
  const cleanPhone = clampString(input.phone, 40);
  const cleanUserId = clampString(input.userId, 80);
  const pass = String(input.password || '');

  if (!cleanName || !cleanPhone || cleanUserId.length < 2 || pass.length < 4) {
    throw new Error('Nama, No. HP, User ID (min 2 karakter), dan Password (min 4 karakter) wajib diisi.');
  }
  if (cleanUserId === '280308') {
    throw new Error('User ID "280308" tidak dapat digunakan.');
  }

  const [existingConsumer, existingStaff, existingStore] = await Promise.all([
    findConsumerByUserIdInFirestore(cleanUserId),
    findStoreStaffAccountByUserIdInFirestore(cleanUserId),
    findStoreByLoginUserIdInFirestore(cleanUserId),
  ]);

  if (existingConsumer || existingStaff || existingStore) {
    throw new Error(`User ID "${cleanUserId}" sudah terdaftar. Gunakan User ID lain.`);
  }

  const docId = getConsumerDocId(cleanUserId);
  const verifier = await createCredentialVerifierPayload(cleanUserId, pass, 1);
  const now = new Date().toISOString();

  const payload = {
    id: docId,
    name: cleanName,
    phone: cleanPhone,
    userId: cleanUserId,
    salt: verifier.salt,
    hash: verifier.hash,
    algo: verifier.algo,
    version: verifier.version,
    createdAt: now,
    updatedAt: now,
  };

  const path = `consumers/${docId}`;
  try {
    await setDoc(doc(db, 'consumers', docId), payload);
    return deserializeConsumerAccount(payload);
  } catch (error) {
    handleOrFallback(error, OperationType.CREATE, path);
    throw error;
  }
}

export async function verifyConsumerLoginInFirestore(
  userId: string,
  password: string
): Promise<ConsumerAccount | null> {
  const match = await findConsumerByUserIdInFirestore(userId);
  if (!match) return null;
  const ok = await verifySaltedVerifierHash(password, match.verifier);
  if (!ok) {
    throw new Error('User ID atau password salah.');
  }
  return match.consumer;
}

// --- STORE STAFF ACCOUNTS (/store_staff_accounts/{staffId}) ---

export function getStaffAccountDocId(storeId: number, userId: string): string {
  const clean = String(userId || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');
  return sanitizeId(`staff_${storeId}_${clean}`, 'staff').slice(0, 128);
}

function deserializeStoreStaffAccount(raw: Record<string, unknown>): StoreStaffAccount {
  const role: StaffAccountRole = raw.role === 'sprinter' ? 'sprinter' : 'staff';
  return {
    id: String(raw.id || ''),
    storeId: Number(raw.storeId) || 0,
    parentStoreId:
      typeof raw.parentStoreId === 'number' && Number.isInteger(raw.parentStoreId) && raw.parentStoreId > 0
        ? raw.parentStoreId
        : null,
    userId: String(raw.userId || ''),
    name: String(raw.name || (role === 'sprinter' ? 'Sprinter Toko' : 'Pegawai Toko')),
    role,
    isActive: raw.isActive !== false,
    createdAt: ensureIsoTimestamp(raw.createdAt as string),
    updatedAt: ensureIsoTimestamp(raw.updatedAt as string),
  };
}

function extractStaffVerifier(raw: Record<string, unknown>): SaltedCredentialVerifierPayload {
  return {
    userId: String(raw.userId || ''),
    salt: String(raw.salt || ''),
    hash: String(raw.hash || ''),
    algo: raw.algo === 'iter-fnv' ? 'iter-fnv' : 'pbkdf2',
    version: Math.max(1, Math.round(Number(raw.version) || 1)),
  };
}

export async function findStoreStaffAccountByUserIdInFirestore(userIdInput: string): Promise<{
  staffAccount: StoreStaffAccount;
  verifier: SaltedCredentialVerifierPayload;
  store: StoreAdminRecord | null;
} | null> {
  if (!isFirebaseConfigured) return null;
  const target = userIdInput.trim().toLowerCase();
  if (target.length < 2) return null;
  const path = 'store_staff_accounts';
  try {
    const q = query(
      collection(db, 'store_staff_accounts'),
      where('isActive', 'in', [true, false])
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      if (String(data.userId || '').trim().toLowerCase() === target) {
        const staffAccount = deserializeStoreStaffAccount(data);
        const storeWrap = staffAccount.storeId
          ? await fetchStoreFromFirestore(staffAccount.storeId).catch(() => null)
          : null;
        return {
          staffAccount,
          verifier: extractStaffVerifier(data),
          store: storeWrap?.store || null,
        };
      }
    }
    return null;
  } catch (error) {
    handleOrFallback(error, OperationType.LIST, path);
    return null;
  }
}

export async function listStoreStaffAccountsFromFirestore(
  storeIdOrParent: number
): Promise<StoreStaffAccount[]> {
  if (!isFirebaseConfigured) return [];
  const sid = assertValidStoreId(storeIdOrParent);
  const path = 'store_staff_accounts';
  try {
    const q = query(
      collection(db, 'store_staff_accounts'),
      where('isActive', 'in', [true, false])
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => deserializeStoreStaffAccount(d.data() as Record<string, unknown>))
      .filter((s) => s.storeId === sid || s.parentStoreId === sid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleOrFallback(error, OperationType.LIST, path);
    return [];
  }
}

export function subscribeStoreStaffAccountsInFirestore(
  storeIdOrParent: number,
  onChange: (accounts: StoreStaffAccount[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured) return () => {};
  const sid = assertValidStoreId(storeIdOrParent);
  const path = 'store_staff_accounts';
  const q = query(
    collection(db, 'store_staff_accounts'),
    where('isActive', 'in', [true, false])
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => deserializeStoreStaffAccount(d.data() as Record<string, unknown>))
        .filter((s) => s.storeId === sid || s.parentStoreId === sid)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onChange(list);
    },
    (error) => {
      logListenerError(error, OperationType.LIST, path);
    }
  );
}

export async function createStoreStaffAccountInFirestore(input: {
  storeId: number;
  parentStoreId?: number | null;
  userId: string;
  password: string;
  name: string;
  role?: StaffAccountRole;
}): Promise<StoreStaffAccount> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  const sid = assertValidStoreId(input.storeId);
  const cleanUserId = clampString(input.userId, 80);
  const resolvedRole: StaffAccountRole = input.role === 'sprinter' ? 'sprinter' : 'staff';
  const cleanName =
    clampString(input.name, 120) || (resolvedRole === 'sprinter' ? 'Sprinter Toko' : 'Pegawai Toko');
  const pass = String(input.password || '').trim();

  if (cleanUserId.length < 2 || pass.length < 4) {
    throw new Error('User ID pegawai (min 2 karakter) dan Password (min 4 karakter) wajib diisi.');
  }
  if (cleanUserId === '280308') {
    throw new Error('User ID "280308" tidak dapat digunakan.');
  }

  const [storeConflict, staffConflict, consumerConflict] = await Promise.all([
    findStoreByLoginUserIdInFirestore(cleanUserId),
    findStoreStaffAccountByUserIdInFirestore(cleanUserId),
    findConsumerByUserIdInFirestore(cleanUserId),
  ]);
  if (storeConflict || staffConflict || consumerConflict) {
    throw new Error(`User ID "${cleanUserId}" sudah digunakan akun lain.`);
  }

  const docId = getStaffAccountDocId(sid, cleanUserId);
  const verifier = await createCredentialVerifierPayload(cleanUserId, pass, 1);
  const now = new Date().toISOString();

  const payload = {
    id: docId,
    storeId: sid,
    parentStoreId:
      typeof input.parentStoreId === 'number' && input.parentStoreId > 0
        ? input.parentStoreId
        : null,
    userId: cleanUserId,
    name: cleanName,
    role: resolvedRole,
    isActive: true,
    salt: verifier.salt,
    hash: verifier.hash,
    algo: verifier.algo,
    version: verifier.version,
    createdAt: now,
    updatedAt: now,
  };

  const path = `store_staff_accounts/${docId}`;
  try {
    await setDoc(doc(db, 'store_staff_accounts', docId), payload);
    return deserializeStoreStaffAccount(payload);
  } catch (error) {
    handleOrFallback(error, OperationType.CREATE, path);
    throw error;
  }
}

export async function toggleStoreStaffAccountActiveInFirestore(
  staffId: string,
  isActive: boolean
): Promise<void> {
  if (!isFirebaseConfigured || !staffId) return;
  const cleanId = sanitizeId(staffId, 'staff');
  const path = `store_staff_accounts/${cleanId}`;
  try {
    await updateDoc(doc(db, 'store_staff_accounts', cleanId), {
      isActive: Boolean(isActive),
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
    throw error;
  }
}

export async function deleteStoreStaffAccountInFirestore(staffId: string): Promise<void> {
  if (!isFirebaseConfigured || !staffId) return;
  const cleanId = sanitizeId(staffId, 'staff');
  const path = `store_staff_accounts/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'store_staff_accounts', cleanId));
  } catch (error) {
    handleOrFallback(error, OperationType.DELETE, path);
    throw error;
  }
}

// --- FREE STORE REGISTRATION & BRANCH MANAGEMENT (/stores/{storeId}) ---

export async function registerFreeStoreInFirestore(input: {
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
  extraUsedStoreIds?: number[];
}): Promise<StoreAdminRecord> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  const cleanName = clampString(input.name, 120);
  const cleanOwnerName = clampString(input.ownerName, 120);
  const cleanAddress = clampString(input.address, 300);
  const cleanProvince = clampString(input.province, 100);
  const cleanCity = clampString(input.city, 100);
  const cleanCat = clampString(input.businessCategory, 100);
  const cleanUserId = clampString(input.userId, 80);
  const cleanPass = String(input.password || '').trim();

  if (
    !cleanName ||
    !cleanOwnerName ||
    !cleanAddress ||
    !cleanProvince ||
    !cleanCity ||
    !cleanCat ||
    cleanUserId.length < 2 ||
    cleanPass.length < 4
  ) {
    throw new Error('Seluruh kolom pendaftaran toko wajib diisi dengan lengkap (User ID min 2 karakter, Password min 4 karakter).');
  }
  if (!Number.isFinite(input.latitude) || !Number.isFinite(input.longitude)) {
    throw new Error('Koordinat lokasi toko (latitude & longitude) wajib diisi.');
  }
  if (cleanUserId === '280308') {
    throw new Error('User ID "280308" tidak dapat digunakan.');
  }

  const [existingFsStores, staffConflict, consumerConflict] = await Promise.all([
    listStoresFromFirestore(),
    findStoreStaffAccountByUserIdInFirestore(cleanUserId),
    findConsumerByUserIdInFirestore(cleanUserId),
  ]);

  const targetNameNorm = normalizeStoreIdentity(cleanName);
  const targetAddrNorm = normalizeStoreIdentity(cleanAddress);

  for (const s of existingFsStores) {
    if (normalizeStoreIdentity(s.name) === targetNameNorm) {
      throw new Error(`Nama toko "${cleanName}" sudah terdaftar di sistem.`);
    }
    if (s.address && normalizeStoreIdentity(s.address) === targetAddrNorm) {
      throw new Error('Alamat toko tersebut sudah terdaftar pada toko lain.');
    }
    if (
      s.userId.trim().toLowerCase() === cleanUserId.toLowerCase() ||
      (s.ownerUserId || '').trim().toLowerCase() === cleanUserId.toLowerCase()
    ) {
      throw new Error(`User ID "${cleanUserId}" sudah digunakan oleh toko lain.`);
    }
  }

  if (staffConflict || consumerConflict) {
    throw new Error(`User ID "${cleanUserId}" sudah digunakan akun lain.`);
  }

  const usedIds = [
    ...existingFsStores.map((s) => s.id),
    ...(input.extraUsedStoreIds || []),
  ].filter((id) => Number.isInteger(id) && id > 0 && id < 900000);
  const newStoreId = (usedIds.length > 0 ? Math.max(100, ...usedIds) : 100) + 1;
  const now = new Date().toISOString();

  const newStore: StoreAdminRecord = {
    id: newStoreId,
    store_id: newStoreId,
    userId: cleanUserId,
    ownerUserId: cleanUserId,
    name: cleanName,
    ownerName: cleanOwnerName,
    address: cleanAddress,
    province: cleanProvince,
    city: cleanCity,
    businessCategory: cleanCat,
    latitude: input.latitude,
    longitude: input.longitude,
    parentStoreId: null,
    isBranch: false,
    branchLabel: '',
    isActive: true,
    isRegistered: true,
    isSubscriptionValid: true,
    blockReason: '',
    adMode: 'developer',
    isAdPackageValid: true,
    productCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  const [ownerVerifier, staffVerifier] = await Promise.all([
    createCredentialVerifierPayload(cleanUserId, cleanPass, 1),
    createCredentialVerifierPayload(cleanUserId, cleanPass, 1),
  ]);

  await upsertStoreInFirestore(newStore, { staffPasswordVersion: 1 });
  await Promise.all([
    writeStoreCredentialVerifierDoc(newStoreId, 'owner', ownerVerifier, newStore),
    writeStoreCredentialVerifierDoc(newStoreId, 'staff', staffVerifier, newStore),
  ]);

  return newStore;
}

export async function createBranchInFirestore(
  parentStore: StorePublicInfo,
  input: {
    branchLabel: string;
    address: string;
    province: string;
    city: string;
    businessCategory: string;
    latitude: number;
    longitude: number;
    extraUsedStoreIds?: number[];
  }
): Promise<StoreAdminRecord> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  const cleanLabel = clampString(input.branchLabel, 120);
  const cleanAddress = clampString(input.address, 300);
  const cleanProvince = clampString(input.province, 100);
  const cleanCity = clampString(input.city, 100);
  const cleanCat = clampString(input.businessCategory || parentStore.businessCategory || '', 100);

  if (!cleanLabel || !cleanAddress || !cleanProvince || !cleanCity || !cleanCat) {
    throw new Error('Nama cabang, alamat, provinsi, kota, dan kategori usaha wajib diisi.');
  }
  if (!Number.isFinite(input.latitude) || !Number.isFinite(input.longitude)) {
    throw new Error('Koordinat lokasi cabang (latitude & longitude) wajib diisi.');
  }

  const rootParentId = parentStore.parentStoreId || parentStore.id;
  const baseName = parentStore.name.split(' - ')[0].trim() || parentStore.name;
  const branchFullName = clampString(`${baseName} - ${cleanLabel}`, 120);

  const existingFsStores = await listStoresFromFirestore();
  const targetNameNorm = normalizeStoreIdentity(branchFullName);
  const targetAddrNorm = normalizeStoreIdentity(cleanAddress);

  for (const s of existingFsStores) {
    if (normalizeStoreIdentity(s.name) === targetNameNorm) {
      throw new Error(`Cabang "${branchFullName}" sudah terdaftar.`);
    }
    if (s.address && normalizeStoreIdentity(s.address) === targetAddrNorm) {
      throw new Error('Alamat cabang tersebut sudah digunakan toko lain.');
    }
  }

  const usedIds = [
    ...existingFsStores.map((s) => s.id),
    ...(input.extraUsedStoreIds || []),
  ].filter((id) => Number.isInteger(id) && id > 0 && id < 900000);
  const newStoreId = (usedIds.length > 0 ? Math.max(100, ...usedIds) : 100) + 1;
  const now = new Date().toISOString();
  const ownerUid = clampString(parentStore.ownerUserId || parentStore.userId, 80);

  const branchStore: StoreAdminRecord = {
    id: newStoreId,
    store_id: newStoreId,
    userId: clampString(`${ownerUid}_cab${newStoreId}`, 80),
    ownerUserId: ownerUid,
    name: branchFullName,
    ownerName: parentStore.ownerName || '',
    address: cleanAddress,
    province: cleanProvince,
    city: cleanCity,
    businessCategory: cleanCat,
    latitude: input.latitude,
    longitude: input.longitude,
    parentStoreId: rootParentId,
    isBranch: true,
    branchLabel: cleanLabel,
    isActive: true,
    isRegistered: true,
    isSubscriptionValid: true,
    blockReason: '',
    adMode: 'developer',
    isAdPackageValid: true,
    productCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  await upsertStoreInFirestore(branchStore, { staffPasswordVersion: 1 });

  const parentOwnerAuth = await fetchStoreCredentialVerifierFromFirestore(
    rootParentId,
    'owner'
  ).catch(() => null);
  if (parentOwnerAuth) {
    await writeStoreCredentialVerifierDoc(
      newStoreId,
      'owner',
      {
        userId: parentOwnerAuth.userId,
        salt: parentOwnerAuth.salt,
        hash: parentOwnerAuth.hash,
        algo: parentOwnerAuth.algo,
        version: parentOwnerAuth.version,
      },
      branchStore
    );
  }

  return branchStore;
}

export async function listOwnerBranchesFromFirestore(
  ownerUserId: string,
  mainStoreId?: number
): Promise<StoreAdminRecord[]> {
  const all = await listStoresFromFirestore();
  const cleanOwner = ownerUserId.trim().toLowerCase();
  return all.filter(
    (s) =>
      (cleanOwner && (s.ownerUserId || '').trim().toLowerCase() === cleanOwner) ||
      (mainStoreId && (s.id === mainStoreId || s.parentStoreId === mainStoreId))
  );
}

export function subscribeOwnerBranchesInFirestore(
  ownerUserId: string,
  mainStoreId: number,
  onChange: (branches: StoreAdminRecord[]) => void
): Unsubscribe {
  const cleanOwner = ownerUserId.trim().toLowerCase();
  return subscribeStoresInFirestore((all) => {
    const filtered = all.filter(
      (s) =>
        (cleanOwner && (s.ownerUserId || '').trim().toLowerCase() === cleanOwner) ||
        s.id === mainStoreId ||
        s.parentStoreId === mainStoreId
    );
    onChange(filtered);
  });
}

export async function updateStoreAdminInFirestore(
  storeId: number,
  input: {
    name: string;
    userId: string;
    ownerUserId?: string;
    staffPassword?: string;
    ownerPassword?: string;
    ownerName?: string;
    address?: string;
    province?: string;
    city?: string;
    businessCategory?: string;
    latitude?: number | null;
    longitude?: number | null;
  }
): Promise<StoreAdminRecord | null> {
  if (!checkFirestoreWritable(storeId)) return null;
  const sid = assertValidStoreId(storeId);
  const cleanName = clampString(input.name, 120);
  const cleanStaffId = clampString(input.userId, 80);
  const cleanOwnerId = clampString(input.ownerUserId || input.userId, 80);
  if (!cleanName || cleanStaffId.length < 2 || cleanOwnerId.length < 2) {
    throw new Error('Nama toko dan User ID wajib diisi.');
  }

  const staffPass = String(input.staffPassword || '').trim();
  const ownerPass = String(input.ownerPassword || '').trim();
  if (staffPass && staffPass.length < 4) {
    throw new Error('Password baru minimal 4 karakter.');
  }
  if (ownerPass && ownerPass.length < 4) {
    throw new Error('Password Owner baru minimal 4 karakter.');
  }

  const path = `stores/${sid}`;
  try {
    const ref = doc(db, 'stores', String(sid));
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const now = new Date().toISOString();

    const updateFields: Record<string, unknown> = {
      name: cleanName,
      nameNormalized: normalizeStoreIdentity(cleanName),
      userId: cleanStaffId,
      ownerUserId: cleanOwnerId,
      updatedAt: now,
    };
    if (input.ownerName !== undefined) {
      updateFields.ownerName = clampString(input.ownerName, 120);
    }
    if (input.address !== undefined) {
      const cleanAddr = clampString(input.address, 300);
      updateFields.address = cleanAddr;
      updateFields.addressNormalized = normalizeStoreIdentity(cleanAddr);
    }
    if (input.province !== undefined) {
      updateFields.province = clampString(input.province, 100);
    }
    if (input.city !== undefined) {
      updateFields.city = clampString(input.city, 100);
    }
    if (input.businessCategory !== undefined) {
      updateFields.businessCategory = clampString(input.businessCategory, 100);
    }
    if (input.latitude !== undefined) {
      updateFields.latitude =
        typeof input.latitude === 'number' && Number.isFinite(input.latitude)
          ? input.latitude
          : null;
    }
    if (input.longitude !== undefined) {
      updateFields.longitude =
        typeof input.longitude === 'number' && Number.isFinite(input.longitude)
          ? input.longitude
          : null;
    }

    await updateDoc(ref, updateFields);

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
    }
    if (ownerPass) {
      await syncStoreCredentialVerifierToFirestore(
        updatedStore || ({ id: sid, store_id: sid, userId: cleanStaffId, ownerUserId: cleanOwnerId, name: cleanName } as StorePublicInfo),
        'owner',
        cleanOwnerId,
        ownerPass
      );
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
    const now = new Date().toISOString();
    const activeBool = Boolean(isActive);

    await updateDoc(ref, {
      isActive: activeBool,
      isSubscriptionValid: activeBool,
      isAdPackageValid: activeBool,
      blockReason: activeBool
        ? ''
        : clampString(blockReason || 'Dinonaktifkan sementara oleh Pengembang', 240),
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

export async function updateStoreOpenStatusInFirestore(
  storeId: number,
  isOpen: boolean,
  fallbackStore?: StorePublicInfo | null
): Promise<StoreAdminRecord | null> {
  if (!checkFirestoreWritable(storeId)) return null;
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}`;
  try {
    await ensureStoreDocInFirestore(fallbackStore);
    const ref = doc(db, 'stores', String(sid));
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const now = new Date().toISOString();
    const openBool = Boolean(isOpen);

    await updateDoc(ref, {
      isOpen: openBool,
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
  if (!checkFirestoreWritable(storeId)) return;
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

    const subcollections = [
      'settings',
      'categories',
      'products',
      'orders',
      'reviews',
      'activity',
    ] as const;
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

    const staffList = await listStoreStaffAccountsFromFirestore(sid).catch(() => []);
    for (const st of staffList) {
      if (st.storeId === sid) {
        await deleteStoreStaffAccountInFirestore(st.id).catch(() => {});
      }
    }
  } catch (error) {
    handleOrFallback(error, OperationType.DELETE, rootPath);
  }
}

// --- CREDENTIAL VERIFIERS (/stores/{storeId}/settings/{settingId}) ---

export async function writeStoreCredentialVerifierDoc(
  storeId: number,
  role: 'staff' | 'owner',
  verifier: SaltedCredentialVerifierPayload,
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId)) return;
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
  if (!checkFirestoreWritable(store.id)) return;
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
    if (!isFirestorePermissionError(error)) {
      handleOrFallback(error, OperationType.GET, path);
    }
    return null;
  }
}

export async function ensureCredentialVerifierSyncedInFirestore(
  store: StorePublicInfo,
  role: 'staff' | 'owner',
  userId: string,
  plainPassword: string
): Promise<void> {
  if (!checkFirestoreWritable(store.id)) return;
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

// --- STORE PRODUCT CATEGORIES (/stores/{storeId}/categories/{categoryId}) ---

function deserializeStoreCategoryFromFirestore(
  sid: number,
  raw: Record<string, unknown>,
  docId?: string
): StoreCategoryRecord | null {
  const slug = normalizeCategorySlugClient(raw.slug || docId);
  if (!slug) return null;
  const name = clampString(raw.name, 80) || resolveCategoryName(slug) || slug;
  const subtitle = clampString(raw.subtitle || '', 200);
  return {
    store_id: sid,
    slug,
    name,
    subtitle,
    productCount: 0,
    availableCount: 0,
    createdAt: ensureIsoTimestamp(raw.createdAt as string),
    updatedAt: ensureIsoTimestamp(raw.updatedAt as string),
  };
}

export async function fetchStoreCategoriesFromFirestore(
  storeId: number
): Promise<StoreCategoryRecord[]> {
  if (!checkFirestoreWritable(storeId)) return [];
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}/categories`;
  try {
    const q = query(collection(db, 'stores', String(sid), 'categories'), where('store_id', '==', sid));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => deserializeStoreCategoryFromFirestore(sid, d.data() as Record<string, unknown>, d.id))
      .filter((c): c is StoreCategoryRecord => Boolean(c))
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  } catch (error) {
    handleOrFallback(error, OperationType.LIST, path);
    return [];
  }
}

export async function upsertStoreCategoryInFirestore(
  storeId: number,
  input: { slug?: string; name: string; subtitle?: string; createdAt?: string; updatedAt?: string },
  fallbackStore?: StorePublicInfo | null
): Promise<StoreCategoryRecord | null> {
  if (!checkFirestoreWritable(storeId)) return null;
  const sid = assertValidStoreId(storeId);
  const cleanName = clampString(input.name, 80);
  if (!cleanName) return null;
  const slug = normalizeCategorySlugClient(input.slug) || slugifyStoreCategoryName(cleanName);
  if (!slug) return null;
  const cleanSubtitle = clampString(input.subtitle || '', 200);
  const now = new Date().toISOString();
  const path = `stores/${sid}/categories/${slug}`;

  try {
    await ensureStoreDocInFirestore(fallbackStore);
    const ref = doc(db, 'stores', String(sid), 'categories', slug);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name: cleanName,
        subtitle: cleanSubtitle,
        updatedAt: ensureIsoTimestamp(input.updatedAt || now),
      });
      const existingCreated = String((snap.data() as Record<string, unknown>).createdAt || now);
      return {
        store_id: sid,
        slug,
        name: cleanName,
        subtitle: cleanSubtitle,
        productCount: 0,
        availableCount: 0,
        createdAt: ensureIsoTimestamp(existingCreated),
        updatedAt: ensureIsoTimestamp(input.updatedAt || now),
      };
    }

    const createdAt = ensureIsoTimestamp(input.createdAt || now);
    const updatedAt = ensureIsoTimestamp(input.updatedAt || now);
    await setDoc(ref, {
      store_id: sid,
      slug,
      name: cleanName,
      subtitle: cleanSubtitle,
      createdAt,
      updatedAt,
    });
    return {
      store_id: sid,
      slug,
      name: cleanName,
      subtitle: cleanSubtitle,
      productCount: 0,
      availableCount: 0,
      createdAt,
      updatedAt,
    };
  } catch (error) {
    handleOrFallback(error, OperationType.WRITE, path);
    return null;
  }
}

export async function renameStoreCategoryInFirestore(
  storeId: number,
  oldSlugInput: string,
  newCategory: { slug: string; name: string; subtitle?: string },
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId)) return;
  const sid = assertValidStoreId(storeId);
  const oldSlug = normalizeCategorySlugClient(oldSlugInput);
  const newSlug = normalizeCategorySlugClient(newCategory.slug) || slugifyStoreCategoryName(newCategory.name);
  if (!oldSlug || !newSlug) return;
  const path = `stores/${sid}/categories/${newSlug}`;

  try {
    await ensureStoreDocInFirestore(fallbackStore);
    const now = new Date().toISOString();
    const oldRef = doc(db, 'stores', String(sid), 'categories', oldSlug);
    const oldSnap = await getDoc(oldRef);
    const preservedCreated = oldSnap.exists()
      ? String((oldSnap.data() as Record<string, unknown>).createdAt || now)
      : now;

    if (newSlug === oldSlug) {
      await upsertStoreCategoryInFirestore(
        sid,
        {
          slug: newSlug,
          name: newCategory.name,
          subtitle: newCategory.subtitle,
          createdAt: preservedCreated,
          updatedAt: now,
        },
        fallbackStore
      );
      return;
    }

    await upsertStoreCategoryInFirestore(
      sid,
      {
        slug: newSlug,
        name: newCategory.name,
        subtitle: newCategory.subtitle,
        createdAt: preservedCreated,
        updatedAt: now,
      },
      fallbackStore
    );

    const prodSnap = await getDocs(
      query(
        collection(db, 'stores', String(sid), 'products'),
        where('store_id', '==', sid),
        where('categorySlug', '==', oldSlug)
      )
    );
    if (!prodSnap.empty) {
      let batch = writeBatch(db);
      let count = 0;
      for (const d of prodSnap.docs) {
        batch.update(d.ref, { categorySlug: newSlug, updatedAt: now });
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
    }

    if (oldSnap.exists()) {
      await deleteDoc(oldRef);
    }
  } catch (error) {
    handleOrFallback(error, OperationType.WRITE, path);
  }
}

export async function deleteStoreCategoryInFirestore(
  storeId: number,
  slugInput: string,
  reassignTarget?: { slug: string; name: string; subtitle?: string } | null,
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId)) return;
  const sid = assertValidStoreId(storeId);
  const targetSlug = normalizeCategorySlugClient(slugInput);
  if (!targetSlug) return;
  const path = `stores/${sid}/categories/${targetSlug}`;

  try {
    const now = new Date().toISOString();
    if (reassignTarget && normalizeCategorySlugClient(reassignTarget.slug)) {
      const destSlug = normalizeCategorySlugClient(reassignTarget.slug);
      if (destSlug !== targetSlug) {
        await upsertStoreCategoryInFirestore(
          sid,
          {
            slug: destSlug,
            name: reassignTarget.name || resolveCategoryName(destSlug) || destSlug,
            subtitle: reassignTarget.subtitle || '',
            updatedAt: now,
          },
          fallbackStore
        );
        const prodSnap = await getDocs(
          query(
            collection(db, 'stores', String(sid), 'products'),
            where('store_id', '==', sid),
            where('categorySlug', '==', targetSlug)
          )
        );
        if (!prodSnap.empty) {
          let batch = writeBatch(db);
          let count = 0;
          for (const d of prodSnap.docs) {
            batch.update(d.ref, { categorySlug: destSlug, updatedAt: now });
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
        }
      }
    }
    await deleteDoc(doc(db, 'stores', String(sid), 'categories', targetSlug));
  } catch (error) {
    handleOrFallback(error, OperationType.DELETE, path);
  }
}

export function subscribeStoreCategoriesInFirestore(
  storeId: number,
  onChange: (categories: StoreCategoryRecord[]) => void
): Unsubscribe {
  if (!checkFirestoreWritable(storeId)) return () => {};
  const sid = assertValidStoreId(storeId);
  const path = `stores/${sid}/categories`;
  const q = query(collection(db, 'stores', String(sid), 'categories'), where('store_id', '==', sid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => deserializeStoreCategoryFromFirestore(sid, d.data() as Record<string, unknown>, d.id))
        .filter((c): c is StoreCategoryRecord => Boolean(c))
        .sort((a, b) => a.name.localeCompare(b.name, 'id'));
      onChange(list);
    },
    (error) => {
      logListenerError(error, OperationType.LIST, path);
    }
  );
}

// --- PRODUCTS (/stores/{storeId}/products/{productId}) ---

export async function fetchStoreProductsFromFirestore(
  storeId: number
): Promise<ProductRecord[]> {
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
  if (!checkFirestoreWritable(storeId)) return;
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
  if (!checkFirestoreWritable(storeId)) return;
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

export interface StockAdjustmentItemInput {
  productId: number;
  quantity: number;
  prepStatus?: string;
}

export async function adjustProductsStockInFirestore(
  storeId: number,
  items: StockAdjustmentItemInput[],
  direction: 'decrement' | 'restore',
  fallbackStore?: StorePublicInfo | null
): Promise<ProductRecord[]> {
  if (!checkFirestoreWritable(storeId) || !Array.isArray(items) || items.length === 0) {
    return [];
  }
  const sid = assertValidStoreId(storeId);
  const qtyByProductId = new Map<number, number>();
  for (const item of items) {
    if (item.prepStatus === 'empty') continue;
    const pid = Number(item.productId);
    const qty = Math.max(0, Math.round(Number(item.quantity) || 0));
    if (!Number.isInteger(pid) || pid <= 0 || qty <= 0) continue;
    qtyByProductId.set(pid, (qtyByProductId.get(pid) || 0) + qty);
  }
  if (qtyByProductId.size === 0) return [];

  const path = `stores/${sid}/products`;
  try {
    await ensureStoreDocInFirestore(fallbackStore);
    const productIds = Array.from(qtyByProductId.keys());
    const nowIso = new Date().toISOString();

    const updatedProducts = await runTransaction(db, async (tx) => {
      // Firestore transactions require all reads before any writes.
      const snapshots: Array<{
        pid: number;
        qty: number;
        ref: ReturnType<typeof doc>;
        snap: Awaited<ReturnType<typeof tx.get>>;
      }> = [];

      for (const pid of productIds) {
        const ref = doc(db, 'stores', String(sid), 'products', String(pid));
        const snap = await tx.get(ref);
        snapshots.push({
          pid,
          qty: qtyByProductId.get(pid) || 0,
          ref,
          snap,
        });
      }

      const results: ProductRecord[] = [];
      for (const entry of snapshots) {
        if (!entry.snap.exists()) continue;
        const data = entry.snap.data() as Record<string, unknown>;
        const currentStock = Math.min(
          1_000_000,
          Math.max(0, Math.round(Number(data.stockQty) || 0))
        );
        const nextStock =
          direction === 'decrement'
            ? Math.max(0, currentStock - entry.qty)
            : Math.min(1_000_000, currentStock + entry.qty);

        tx.update(entry.ref, {
          stockQty: nextStock,
          updatedAt: nowIso,
        });

        results.push(
          deserializeProductFromFirestore(sid, {
            ...data,
            stockQty: nextStock,
            updatedAt: nowIso,
          })
        );
      }

      return results;
    });

    return updatedProducts;
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
    return [];
  }
}

export async function deleteProductInFirestore(
  storeId: number,
  productId: number
): Promise<void> {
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
  if (!checkFirestoreWritable(storeId) || products.length === 0) return;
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

export async function peekNextOrderNumberInFirestore(
  storeId: number,
  storeName: string,
  dateKeyOverride?: string
): Promise<AllocatedOrderNumber | null> {
  if (!checkFirestoreWritable(storeId)) return null;
  const sid = assertValidStoreId(storeId);
  const todayKey =
    dateKeyOverride && /^\d{8}$/.test(dateKeyOverride) ? dateKeyOverride : getWibDateKey();
  const path = `stores/${sid}/settings/order_counter`;
  try {
    const snap = await getDoc(doc(db, 'stores', String(sid), 'settings', 'order_counter'));
    if (!snap.exists()) {
      return buildAllocatedOrderNumber(sid, storeName, 1, todayKey);
    }
    const data = snap.data() as Record<string, unknown>;
    const sameDay = String(data.dateKey || '') === todayKey;
    const lastSeq = sameDay ? Math.max(0, Math.floor(Number(data.lastSequence) || 0)) : 0;
    return buildAllocatedOrderNumber(sid, storeName, lastSeq + 1, todayKey);
  } catch (error) {
    if (!isFirestorePermissionError(error)) {
      handleOrFallback(error, OperationType.GET, path);
    }
    return null;
  }
}

export async function allocateNextOrderNumberInFirestore(
  storeId: number,
  storeName: string,
  fallbackStore?: StorePublicInfo | null,
  dateKeyOverride?: string
): Promise<AllocatedOrderNumber | null> {
  if (!checkFirestoreWritable(storeId)) return null;
  const sid = assertValidStoreId(storeId);
  const todayKey =
    dateKeyOverride && /^\d{8}$/.test(dateKeyOverride) ? dateKeyOverride : getWibDateKey();
  const path = `stores/${sid}/settings/order_counter`;
  try {
    await ensureStoreDocInFirestore(fallbackStore);
    const counterRef = doc(db, 'stores', String(sid), 'settings', 'order_counter');
    const allocatedSeq = await runTransaction(db, async (tx) => {
      const snap = await tx.get(counterRef);
      let nextSeq = 1;
      if (snap.exists()) {
        const data = snap.data() as Record<string, unknown>;
        if (String(data.dateKey || '') === todayKey) {
          nextSeq = Math.max(0, Math.floor(Number(data.lastSequence) || 0)) + 1;
        }
      }
      if (nextSeq > 999999) nextSeq = 999999;
      tx.set(counterRef, {
        store_id: sid,
        settingType: 'order_counter',
        dateKey: todayKey,
        lastSequence: nextSeq,
        updatedAt: new Date().toISOString(),
      });
      return nextSeq;
    });
    return buildAllocatedOrderNumber(sid, storeName, allocatedSeq, todayKey);
  } catch (error) {
    handleOrFallback(error, OperationType.WRITE, path);
    return null;
  }
}

export async function createOrderInFirestore(
  storeId: number,
  order: SalesOrderRecord,
  fallbackStore?: StorePublicInfo | null
): Promise<{ created: boolean; alreadyExisted: boolean }> {
  if (!checkFirestoreWritable(storeId)) {
    return { created: false, alreadyExisted: false };
  }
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
      return { created: true, alreadyExisted: false };
    }
    return { created: false, alreadyExisted: true };
  } catch (error) {
    handleOrFallback(error, OperationType.CREATE, path);
    return { created: false, alreadyExisted: false };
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
  if (!checkFirestoreWritable(storeId)) return;
  const sid = assertValidStoreId(storeId);
  const receiptId = sanitizeId(receiptNumber, 'DLN').slice(0, 64);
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
        const fbMethod = normalizePaymentMethodClient(orderFallback.paymentMethod);
        const created = serializeOrderForFirestore(sid, {
          ...orderFallback,
          storeId: sid,
          store_id: sid,
          receiptNumber: receiptId,
          status: 'printed',
          printedAt: cleanPrintedAt,
          printerName: cleanPrinter,
          ...(fbMethod === 'cash'
            ? {
                paymentStatus: 'paid',
                paidAt: orderFallback.paidAt || cleanPrintedAt,
                paymentVerifiedSource: orderFallback.paymentVerifiedSource || 'cashier_cash',
                paymentUpdatedAt: now,
              }
            : {}),
        });
        await setDoc(ref, created);
      }
      return;
    }

    const existingData = snap.data() as Record<string, unknown>;
    if (existingData.status === 'cancelled') {
      throw new Error('Orderan ini telah dibatalkan oleh konsumen dan tidak dapat dicetak.');
    }
    if (existingData.status === 'printed') {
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

export async function fetchSingleOrderFromFirestore(
  storeId: number,
  receiptNumber: string
): Promise<SalesOrderRecord | null> {
  if (!checkFirestoreWritable(storeId)) return null;
  const sid = assertValidStoreId(storeId);
  const receiptId = sanitizeId(receiptNumber, 'DLN').slice(0, 64);
  const path = `stores/${sid}/orders/${receiptId}`;
  try {
    const snap = await getDoc(doc(db, 'stores', String(sid), 'orders', receiptId));
    if (!snap.exists()) return null;
    return deserializeOrderFromFirestore(sid, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleOrFallback(error, OperationType.GET, path);
    return null;
  }
}

export async function claimOrderInFirestore(
  storeId: number,
  receiptNumber: string,
  sprinter: { id: string; userId: string; name: string },
  orderFallback?: SalesOrderRecord | null,
  storeFallback?: StorePublicInfo | null,
  options?: { takeover?: boolean; storeUserId?: string }
): Promise<SalesOrderRecord | null> {
  if (!checkFirestoreWritable(storeId)) return null;
  const sid = assertValidStoreId(storeId);
  const receiptId = sanitizeId(receiptNumber, 'DLN').slice(0, 64);
  const path = `stores/${sid}/orders/${receiptId}`;
  const now = new Date().toISOString();

  try {
    await ensureStoreDocInFirestore(storeFallback);
    const ref = doc(db, 'stores', String(sid), 'orders', receiptId);
    const snap = await getDoc(ref);

    if (!snap.exists()) {
      if (!orderFallback) return null;
      const payload = serializeOrderForFirestore(sid, {
        ...orderFallback,
        status: 'preparing',
        assignedSprinterId: sprinter.id,
        assignedSprinterUserId: sprinter.userId,
        assignedSprinterName: sprinter.name,
        claimedAt: now,
        preparingStartedAt: orderFallback.preparingStartedAt || now,
      });
      await setDoc(ref, payload);
      return deserializeOrderFromFirestore(sid, payload);
    }

    const existing = deserializeOrderFromFirestore(sid, snap.data() as Record<string, unknown>);
    if (existing.status === 'cancelled') {
      throw new Error('Orderan ini sudah dibatalkan oleh konsumen.');
    }
    if (existing.status === 'printed') {
      throw new Error('Orderan ini sudah selesai dan dicetak kasir.');
    }
    if (existing.status === 'ready_for_pickup') {
      throw new Error('Orderan ini sudah ditandai siap diambil.');
    }

    const holderId = String(existing.assignedSprinterId || '').trim();
    const holderUid = String(existing.assignedSprinterUserId || '').trim().toLowerCase();
    const holderName = String(existing.assignedSprinterName || '').trim().toLowerCase();
    const sprinterUid = String(sprinter.userId || '').trim().toLowerCase();
    const storeUid = String(options?.storeUserId || storeFallback?.userId || '').trim().toLowerCase();

    const isCompatible =
      Boolean(options?.takeover) ||
      (!holderId && !holderUid) ||
      holderId === sprinter.id ||
      holderId === `sprinter-${sid}` ||
      (Boolean(sprinterUid) &&
        (holderId === `usr_${sprinterUid}` ||
          holderId === sprinterUid ||
          holderUid === sprinterUid ||
          holderName === sprinterUid)) ||
      (Boolean(storeUid) &&
        (holderId === `usr_${storeUid}` ||
          holderId === storeUid ||
          holderUid === storeUid ||
          holderName === storeUid));

    if (!isCompatible) {
      throw new Error(
        `Orderan ini sedang ditangani oleh ${existing.assignedSprinterName || existing.assignedSprinterUserId || 'Sprinter lain'}.`
      );
    }

    const claimedAt = existing.claimedAt || now;
    const preparingStartedAt = existing.preparingStartedAt || claimedAt;
    await updateDoc(ref, {
      status: 'preparing',
      assignedSprinterId: sprinter.id,
      assignedSprinterUserId: sprinter.userId,
      assignedSprinterName: sprinter.name,
      claimedAt,
      preparingStartedAt,
      updatedAt: now,
    });

    return {
      ...existing,
      status: 'preparing',
      assignedSprinterId: sprinter.id,
      assignedSprinterUserId: sprinter.userId,
      assignedSprinterName: sprinter.name,
      claimedAt,
      preparingStartedAt,
    };
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
    if (error instanceof Error) {
      throw error;
    }
    return null;
  }
}

export async function updateOrderItemPrepInFirestore(
  storeId: number,
  receiptNumber: string,
  updatedOrder: SalesOrderRecord,
  storeFallback?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId)) return;
  const sid = assertValidStoreId(storeId);
  const receiptId = sanitizeId(receiptNumber, 'DLN').slice(0, 64);
  const path = `stores/${sid}/orders/${receiptId}`;
  try {
    await ensureStoreDocInFirestore(storeFallback);
    const serialized = serializeOrderForFirestore(sid, updatedOrder);
    const ref = doc(db, 'stores', String(sid), 'orders', receiptId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, serialized);
      return;
    }
    const existingData = snap.data() as Record<string, unknown>;
    if (existingData.status === 'cancelled') {
      throw new Error('Orderan sudah dibatalkan oleh konsumen.');
    }
    const nowIso = new Date().toISOString();
    await updateDoc(ref, {
      items: serialized.items,
      subtotalAmount: serialized.subtotalAmount,
      originalSubtotalAmount: serialized.originalSubtotalAmount,
      serviceFee: serialized.serviceFee,
      priorityFee: serialized.priorityFee,
      ...(serialized.developerFeeShare !== undefined
        ? { developerFeeShare: serialized.developerFeeShare }
        : {}),
      ...(serialized.storeFeeShare !== undefined
        ? { storeFeeShare: serialized.storeFeeShare }
        : {}),
      totalAmount: serialized.totalAmount,
      status: serialized.status,
      ...(serialized.status === 'ready_for_pickup'
        ? {
            readyAt:
              typeof serialized.readyAt === 'string' && serialized.readyAt.length >= 10
                ? serialized.readyAt
                : typeof existingData.readyAt === 'string' && existingData.readyAt.length >= 10
                  ? existingData.readyAt
                  : nowIso,
          }
        : {}),
      assignedSprinterId: serialized.assignedSprinterId,
      assignedSprinterUserId: serialized.assignedSprinterUserId,
      assignedSprinterName: serialized.assignedSprinterName,
      claimedAt: serialized.claimedAt,
      preparingStartedAt: serialized.preparingStartedAt,
      updatedAt: nowIso,
    });
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
    if (error instanceof Error && error.message.includes('dibatalkan')) {
      throw error;
    }
  }
}

export async function completeOrderReadyInFirestore(
  storeId: number,
  receiptNumber: string,
  updatedOrder: SalesOrderRecord,
  storeFallback?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId)) return;
  const sid = assertValidStoreId(storeId);
  const receiptId = sanitizeId(receiptNumber, 'DLN').slice(0, 64);
  const path = `stores/${sid}/orders/${receiptId}`;
  try {
    await ensureStoreDocInFirestore(storeFallback);
    const serialized = serializeOrderForFirestore(sid, {
      ...updatedOrder,
      status: 'ready_for_pickup',
      readyAt: updatedOrder.readyAt || new Date().toISOString(),
    });
    const ref = doc(db, 'stores', String(sid), 'orders', receiptId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, serialized);
      return;
    }
    const existingData = snap.data() as Record<string, unknown>;
    if (existingData.status === 'cancelled') {
      throw new Error('Orderan sudah dibatalkan oleh konsumen.');
    }
    await updateDoc(ref, {
      status: 'ready_for_pickup',
      readyAt: serialized.readyAt,
      items: serialized.items,
      subtotalAmount: serialized.subtotalAmount,
      originalSubtotalAmount: serialized.originalSubtotalAmount,
      serviceFee: serialized.serviceFee,
      priorityFee: serialized.priorityFee,
      ...(serialized.developerFeeShare !== undefined
        ? { developerFeeShare: serialized.developerFeeShare }
        : {}),
      ...(serialized.storeFeeShare !== undefined
        ? { storeFeeShare: serialized.storeFeeShare }
        : {}),
      totalAmount: serialized.totalAmount,
      assignedSprinterId: serialized.assignedSprinterId,
      assignedSprinterUserId: serialized.assignedSprinterUserId,
      assignedSprinterName: serialized.assignedSprinterName,
      claimedAt: serialized.claimedAt,
      preparingStartedAt: serialized.preparingStartedAt,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
    if (error instanceof Error && error.message.includes('dibatalkan')) {
      throw error;
    }
  }
}

export async function cancelOrderInFirestore(
  storeId: number,
  receiptNumber: string,
  reason = 'Dibatalkan oleh konsumen dalam batas waktu 2 menit'
): Promise<{
  cancelled: boolean;
  alreadyCancelled: boolean;
  notFound: boolean;
  order?: SalesOrderRecord;
}> {
  if (!checkFirestoreWritable(storeId)) {
    return { cancelled: false, alreadyCancelled: false, notFound: true };
  }
  const sid = assertValidStoreId(storeId);
  const receiptId = sanitizeId(receiptNumber, 'DLN').slice(0, 64);
  const path = `stores/${sid}/orders/${receiptId}`;
  try {
    const ref = doc(db, 'stores', String(sid), 'orders', receiptId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { cancelled: false, alreadyCancelled: false, notFound: true };
    }
    const data = snap.data() as Record<string, unknown>;
    const status = normalizeOrderStatusClient(data.status);
    const existingOrder = deserializeOrderFromFirestore(sid, data);
    if (status === 'cancelled') {
      return {
        cancelled: false,
        alreadyCancelled: true,
        notFound: false,
        order: existingOrder,
      };
    }
    if (status === 'ready_for_pickup' || status === 'printed') {
      throw new Error('Orderan sudah siap diambil / diproses kasir dan tidak dapat dibatalkan.');
    }
    const createdMs = Date.parse(String(data.createdAt || ''));
    if (!Number.isNaN(createdMs) && Date.now() - createdMs > 120_000) {
      throw new Error('Batas waktu pembatalan (2 menit) telah berakhir.');
    }
    const now = new Date().toISOString();
    const cleanReason = clampString(reason, 240);
    await updateDoc(ref, {
      status: 'cancelled',
      cancelledAt: now,
      cancelReason: cleanReason,
      updatedAt: now,
    });
    return {
      cancelled: true,
      alreadyCancelled: false,
      notFound: false,
      order: {
        ...existingOrder,
        status: 'cancelled',
        cancelledAt: now,
        cancelReason: cleanReason,
      },
    };
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
    if (error instanceof Error) throw error;
    return { cancelled: false, alreadyCancelled: false, notFound: false };
  }
}

export async function fetchStoreOrdersFromFirestore(
  storeId: number
): Promise<SalesOrderRecord[]> {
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
  const receiptId = sanitizeId(receiptNumber, 'DLN').slice(0, 64);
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
    return deserializeStorePaymentSettingsFromFirestore(
      sid,
      snap.data() as Record<string, unknown>
    );
  } catch (error) {
    if (!isFirestorePermissionError(error)) {
      handleOrFallback(error, OperationType.GET, path);
    }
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

  if (checkFirestoreWritable(sid)) {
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
  try {
    return onSnapshot(
      doc(db, 'stores', String(sid), 'settings', 'payment_config'),
      (snap) => {
        if (!snap.exists()) {
          onChange(defaultStorePaymentSettingsClient(sid));
          return;
        }
        onChange(
          deserializeStorePaymentSettingsFromFirestore(sid, snap.data() as Record<string, unknown>)
        );
      },
      (error) => {
        if (!isFirestorePermissionError(error)) {
          logListenerError(error, OperationType.GET, path);
        }
      }
    );
  } catch {
    return () => {};
  }
}

// --- REVIEWS & APP RATINGS (/stores/{storeId}/reviews/{reviewId}) ---

export async function saveProductReviewInFirestore(
  review: ProductReviewRecord,
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(review.store_id)) return;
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
      customer_name: clampString(review.customer_name || 'Konsumen', 60) || 'Konsumen',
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
  if (!checkFirestoreWritable(input.store_id)) return;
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
          customer_name: typeof data.customer_name === 'string' ? data.customer_name : 'Konsumen',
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
            customer_name:
              typeof data.customer_name === 'string' ? data.customer_name : 'Konsumen',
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

// --- STORE CONSUMER ACTIVITY (/stores/{storeId}/activity/{activityId}) ---

export async function logStoreActivityInFirestore(
  storeId: number,
  input: {
    sessionId: string;
    eventType: 'app_session_start' | 'browse_category' | 'search_product' | 'product_view';
    productId?: number | null;
    productIds?: number[];
    queryText?: string;
    categorySlug?: string;
    resultCount?: number;
  },
  fallbackStore?: StorePublicInfo | null
): Promise<void> {
  if (!checkFirestoreWritable(storeId) || !input.sessionId) return;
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

function deserializeActivityDoc(
  sid: number,
  data: Record<string, unknown>
): FirestoreStoreActivityDoc {
  const rawType = String(data.event_type || 'app_session_start');
  const eventType: FirestoreStoreActivityDoc['event_type'] =
    rawType === 'browse_category' ||
    rawType === 'search_product' ||
    rawType === 'product_view'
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
      onChange(
        snap.docs.map((d) => deserializeActivityDoc(sid, d.data() as Record<string, unknown>))
      );
    },
    (error) => {
      logListenerError(error, OperationType.LIST, path);
    }
  );
}

// --- BUSINESS CATEGORIES (/business_categories/{categoryId}) ---

function deserializeBusinessCategory(raw: Record<string, unknown>): BusinessCategoryRecord {
  const name = String(raw.name || '').trim();
  const slug = String(raw.slug || slugifyCategoryName(name));
  return {
    id: String(raw.id || `cat_${slug}`),
    name,
    slug,
    isDefault: Boolean(raw.isDefault),
    createdAt: ensureIsoTimestamp(raw.createdAt as string),
    updatedAt: ensureIsoTimestamp(raw.updatedAt as string),
  };
}

function getBusinessCategoryQuerySlugs(): string[] {
  const slugs = new Set<string>();
  for (const def of DEFAULT_BUSINESS_CATEGORIES) {
    const s = String(def.slug || '').trim();
    if (s.length >= 1) slugs.add(s);
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem('duluin_repo_v1:business_categories');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            const s =
              item && typeof item === 'object'
                ? String((item as { slug?: unknown }).slug || '').trim()
                : '';
            if (s.length >= 1) slugs.add(s);
            if (slugs.size >= 30) break;
          }
        }
      }
    } catch {
      // Ignore malformed local cache
    }
  }
  return Array.from(slugs).slice(0, 30);
}

export async function fetchBusinessCategoriesFromFirestore(): Promise<BusinessCategoryRecord[]> {
  if (!isFirebaseConfigured) return [];
  try {
    const querySlugs = getBusinessCategoryQuerySlugs();
    if (querySlugs.length === 0) return DEFAULT_BUSINESS_CATEGORIES;
    const q = query(collection(db, 'business_categories'), where('slug', 'in', querySlugs));
    const snap = await getDocs(q);
    const list = snap.docs
      .map((d) => deserializeBusinessCategory(d.data() as Record<string, unknown>))
      .filter((c) => Boolean(c.name));
    if (list.length === 0) return DEFAULT_BUSINESS_CATEGORIES;
    const map = new Map<string, BusinessCategoryRecord>();
    for (const def of DEFAULT_BUSINESS_CATEGORIES) {
      map.set(def.name.toLowerCase(), def);
    }
    for (const c of list) {
      map.set(c.name.toLowerCase(), c);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'id'));
  } catch {
    return DEFAULT_BUSINESS_CATEGORIES;
  }
}

export async function saveBusinessCategoryInFirestore(
  nameInput: string
): Promise<BusinessCategoryRecord> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  const cleanName = clampString(nameInput, 80);
  if (cleanName.length < 2) {
    throw new Error('Nama kategori usaha minimal 2 karakter.');
  }
  const slug = slugifyCategoryName(cleanName);
  const id = sanitizeId(`cat_${slug}`, 'cat');
  const now = new Date().toISOString();
  const payload: BusinessCategoryRecord = {
    id,
    name: cleanName,
    slug,
    isDefault: false,
    createdAt: now,
    updatedAt: now,
  };
  const path = `business_categories/${id}`;
  try {
    await setDoc(doc(db, 'business_categories', id), payload);
    return payload;
  } catch (error) {
    handleOrFallback(error, OperationType.WRITE, path);
    throw error;
  }
}

export async function deleteBusinessCategoryInFirestore(categoryId: string): Promise<void> {
  if (!isFirebaseConfigured || !categoryId) return;
  const cleanId = sanitizeId(categoryId, 'cat');
  const path = `business_categories/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'business_categories', cleanId));
  } catch (error) {
    handleOrFallback(error, OperationType.DELETE, path);
    throw error;
  }
}

export function subscribeBusinessCategoriesInFirestore(
  onChange: (categories: BusinessCategoryRecord[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured) return () => {};
  const querySlugs = getBusinessCategoryQuerySlugs();
  if (querySlugs.length === 0) return () => {};
  try {
    const q = query(collection(db, 'business_categories'), where('slug', 'in', querySlugs));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => deserializeBusinessCategory(d.data() as Record<string, unknown>))
          .filter((c) => Boolean(c.name));
        const map = new Map<string, BusinessCategoryRecord>();
        for (const def of DEFAULT_BUSINESS_CATEGORIES) {
          map.set(def.name.toLowerCase(), def);
        }
        for (const c of list) {
          map.set(c.name.toLowerCase(), c);
        }
        onChange(Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'id')));
      },
      () => {
        // Fallback safely without uncaught listener permission errors
      }
    );
  } catch {
    return () => {};
  }
}

// --- TARGETED DEVELOPER ADS (/developer_ads/{adId}) ---

function splitAdsDocs(docs: Array<Record<string, unknown>>): {
  videos: AdVideoRecord[];
  banners: AdBannerRecord[];
} {
  const videos: AdVideoRecord[] = [];
  const banners: AdBannerRecord[] = [];

  for (const data of docs) {
    const brandName = typeof data.brandName === 'string' ? data.brandName : '';
    const brandKey = normalizeAdBrandKey(
      typeof data.brandKey === 'string' ? data.brandKey : undefined,
      brandName
    );
    const targetStoreIds = Array.isArray(data.targetStoreIds)
      ? data.targetStoreIds
          .map((x) => Number(x))
          .filter((n) => Number.isInteger(n) && n > 0)
      : [];

    const base = {
      id: String(data.id || ''),
      ownerType: 'developer' as const,
      storeId: null,
      slotNumber: Number(data.slotNumber) || 1,
      mimeType: String(data.mimeType || ''),
      fileSizeBytes: Number(data.fileSizeBytes) || 0,
      brandKey,
      brandName,
      targetCategory: typeof data.targetCategory === 'string' ? data.targetCategory : '',
      targetProvince: typeof data.targetProvince === 'string' ? data.targetProvince : '',
      targetCity: typeof data.targetCity === 'string' ? data.targetCity : '',
      targetStoreIds,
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

  videos.sort((a, b) => a.slotNumber - b.slotNumber || a.updatedAt.localeCompare(b.updatedAt));
  banners.sort((a, b) => a.slotNumber - b.slotNumber || a.updatedAt.localeCompare(b.updatedAt));
  return { videos, banners };
}

function normalizeTargetStoreIdsForFirestore(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .map((x) => Number(x))
        .filter((n) => Number.isInteger(n) && n > 0)
    )
  ).slice(0, 50);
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

  const slot = Math.min(
    MAX_DEVELOPER_AD_SLOTS,
    Math.max(1, Math.round(Number(record.slotNumber) || 1))
  );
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
      mimeType: clampString(
        record.mimeType || (mediaKind === 'video' ? 'video/mp4' : 'image/jpeg'),
        64
      ),
      durationSeconds:
        mediaKind === 'video'
          ? Math.min(185, Math.max(0, Number((record as AdVideoRecord).durationSeconds) || 0))
          : 0,
      fileSizeBytes: Math.min(
        104_857_600,
        Math.max(0, Math.round(Number(record.fileSizeBytes) || 0))
      ),
      brandKey: clampString(bKey, 64),
      brandName: clampString(record.brandName || '', 80),
      targetCategory: clampString(record.targetCategory || '', 100),
      targetProvince: clampString(record.targetProvince || '', 100),
      targetCity: clampString(record.targetCity || '', 100),
      targetStoreIds: normalizeTargetStoreIdsForFirestore(record.targetStoreIds),
      createdAt: ensureIsoTimestamp(existingCreatedAt || record.createdAt),
      updatedAt: ensureIsoTimestamp(record.updatedAt),
    });
  } catch (error) {
    handleOrFallback(error, OperationType.WRITE, path);
  }
}

export async function updateDeveloperAdTargetingInFirestore(
  mediaKind: 'video' | 'banner',
  slotNumber: number,
  brandKey: string,
  targeting: {
    brandName?: string;
    targetCategory?: string;
    targetProvince?: string;
    targetCity?: string;
    targetStoreIds?: number[];
  }
): Promise<void> {
  if (!isFirebaseConfigured) return;
  const slot = Math.min(MAX_DEVELOPER_AD_SLOTS, Math.max(1, Math.round(Number(slotNumber) || 1)));
  const bKey = normalizeAdBrandKey(brandKey);
  const adId = sanitizeId(`dev_${bKey}_${mediaKind}_${slot}`, `dev-ad-${slot}`);
  const path = `developer_ads/${adId}`;
  try {
    const ref = doc(db, 'developer_ads', adId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await updateDoc(ref, {
      ...(targeting.brandName !== undefined
        ? { brandName: clampString(targeting.brandName, 80) }
        : {}),
      targetCategory: clampString(targeting.targetCategory || '', 100),
      targetProvince: clampString(targeting.targetProvince || '', 100),
      targetCity: clampString(targeting.targetCity || '', 100),
      targetStoreIds: normalizeTargetStoreIdsForFirestore(targeting.targetStoreIds),
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleOrFallback(error, OperationType.UPDATE, path);
  }
}

export async function deleteDeveloperAdInFirestore(
  mediaKind: 'video' | 'banner',
  slotNumber: number,
  brandKey = 'default'
): Promise<void> {
  if (!isFirebaseConfigured) return;
  const slot = Math.min(
    MAX_DEVELOPER_AD_SLOTS,
    Math.max(1, Math.round(Number(slotNumber) || 1))
  );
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
    return splitAdsDocs(snap.docs.map((d) => d.data() as Record<string, unknown>));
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
      onChange(splitAdsDocs(snap.docs.map((d) => d.data() as Record<string, unknown>)));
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

// --- SERVICE FEE CONFIG & BILLING SETTLEMENTS ---

export async function fetchServiceFeeConfigFromFirestore(): Promise<ServiceFeeConfig | null> {
  if (!isFirebaseConfigured) return null;
  const path = 'app_config/service_fee_config';
  try {
    const snap = await getDoc(doc(db, 'app_config', 'service_fee_config'));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    return normalizeServiceFeeConfig({
      totalFee: Number(raw.totalFee),
      developerShare: Number(raw.developerShare),
      storeShare: Number(raw.storeShare),
      maxLateDays: Number(raw.maxLateDays),
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
    });
  } catch (error) {
    handleOrFallback(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeServiceFeeConfigInFirestore(
  onUpdate: (config: ServiceFeeConfig) => void,
  onError?: (error: unknown, isPermissionDenied: boolean) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured) return null;
  const path = 'app_config/service_fee_config';
  try {
    return onSnapshot(
      doc(db, 'app_config', 'service_fee_config'),
      (snap) => {
        if (!snap.exists()) {
          onUpdate(normalizeServiceFeeConfig());
          return;
        }
        const raw = (snap.data() || {}) as Record<string, unknown>;
        onUpdate(
          normalizeServiceFeeConfig({
            totalFee: Number(raw.totalFee),
            developerShare: Number(raw.developerShare),
            storeShare: Number(raw.storeShare),
            maxLateDays: Number(raw.maxLateDays),
            updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
          })
        );
      },
      (error) => {
        logListenerError(error, OperationType.GET, path);
        try {
          onError?.(error, isFirestorePermissionError(error));
        } catch {
          // Never throw inside listener error callback
        }
      }
    );
  } catch (error) {
    logListenerError(error, OperationType.GET, path);
    try {
      onError?.(error, isFirestorePermissionError(error));
    } catch {
      // ignore
    }
    return null;
  }
}

export async function upsertServiceFeeConfigInFirestore(
  input: Partial<ServiceFeeConfig>
): Promise<ServiceFeeConfig> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  const normalized = normalizeServiceFeeConfig({
    ...input,
    updatedAt: new Date().toISOString(),
  });
  const path = 'app_config/service_fee_config';
  try {
    await setDoc(doc(db, 'app_config', 'service_fee_config'), normalized);
    return normalized;
  } catch (error) {
    logListenerError(error, OperationType.WRITE, path);
    throw error;
  }
}

function deserializeBillingSettlement(
  docId: string,
  raw: Record<string, unknown>
): BillingSettlementRecord {
  const status: BillingSettlementStatus =
    raw.status === 'paid' || raw.status === 'pending_verification' ? raw.status : 'unpaid';
  return {
    id: String(raw.id || docId),
    rootStoreId: Math.max(1, Math.round(Number(raw.rootStoreId) || 1)),
    storeId: Math.max(1, Math.round(Number(raw.storeId) || Number(raw.rootStoreId) || 1)),
    status,
    settledUntilAt: typeof raw.settledUntilAt === 'string' ? raw.settledUntilAt : '',
    lastOrderCount: Math.max(0, Math.round(Number(raw.lastOrderCount) || 0)),
    lastTotalFee: Math.max(0, Math.round(Number(raw.lastTotalFee) || 0)),
    lastDeveloperShare: Math.max(0, Math.round(Number(raw.lastDeveloperShare) || 0)),
    lastStoreShare: Math.max(0, Math.round(Number(raw.lastStoreShare) || 0)),
    ownerNote: typeof raw.ownerNote === 'string' ? raw.ownerNote : '',
    confirmedAt: typeof raw.confirmedAt === 'string' ? raw.confirmedAt : null,
    verifiedAt: typeof raw.verifiedAt === 'string' ? raw.verifiedAt : null,
    updatedAt: ensureIsoTimestamp(typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined),
  };
}

export async function fetchBillingSettlementFromFirestore(
  rootStoreId: number,
  onError?: (error: unknown, isPermissionDenied: boolean) => void
): Promise<BillingSettlementRecord | null> {
  if (!isFirebaseConfigured) return null;
  const rid = assertValidStoreId(rootStoreId);
  const id = `root_${rid}`;
  const path = `billing_settlements/${id}`;
  try {
    const snap = await getDoc(doc(db, 'billing_settlements', id));
    if (!snap.exists()) return null;
    return deserializeBillingSettlement(id, (snap.data() || {}) as Record<string, unknown>);
  } catch (error) {
    logListenerError(error, OperationType.GET, path);
    try {
      onError?.(error, isFirestorePermissionError(error));
    } catch {
      // ignore
    }
    return null;
  }
}

export async function listAllBillingSettlementsFromFirestore(
  onError?: (error: unknown, isPermissionDenied: boolean) => void
): Promise<BillingSettlementRecord[]> {
  if (!isFirebaseConfigured) return [];
  const path = 'billing_settlements';
  try {
    const q = query(collection(db, 'billing_settlements'), where('rootStoreId', '>', 0));
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      deserializeBillingSettlement(d.id, (d.data() || {}) as Record<string, unknown>)
    );
  } catch (error) {
    logListenerError(error, OperationType.LIST, path);
    try {
      onError?.(error, isFirestorePermissionError(error));
    } catch {
      // ignore
    }
    return [];
  }
}

export function subscribeBillingSettlementInFirestore(
  rootStoreId: number,
  onUpdate: (settlement: BillingSettlementRecord | null) => void,
  onError?: (error: unknown, isPermissionDenied: boolean) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured) return null;
  const rid = assertValidStoreId(rootStoreId);
  const id = `root_${rid}`;
  const path = `billing_settlements/${id}`;
  try {
    return onSnapshot(
      doc(db, 'billing_settlements', id),
      (snap) => {
        if (!snap.exists()) {
          onUpdate(null);
          return;
        }
        onUpdate(deserializeBillingSettlement(id, (snap.data() || {}) as Record<string, unknown>));
      },
      (error) => {
        logListenerError(error, OperationType.GET, path);
        try {
          onError?.(error, isFirestorePermissionError(error));
        } catch {
          // Never throw inside listener error callback
        }
      }
    );
  } catch (error) {
    logListenerError(error, OperationType.GET, path);
    try {
      onError?.(error, isFirestorePermissionError(error));
    } catch {
      // ignore
    }
    return null;
  }
}

export function subscribeAllBillingSettlementsInFirestore(
  onUpdate: (settlements: BillingSettlementRecord[]) => void,
  onError?: (error: unknown, isPermissionDenied: boolean) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured) return null;
  const path = 'billing_settlements';
  try {
    const q = query(collection(db, 'billing_settlements'), where('rootStoreId', '>', 0));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) =>
          deserializeBillingSettlement(d.id, (d.data() || {}) as Record<string, unknown>)
        );
        onUpdate(list);
      },
      (error) => {
        logListenerError(error, OperationType.LIST, path);
        try {
          onError?.(error, isFirestorePermissionError(error));
        } catch {
          // Never throw inside listener error callback
        }
      }
    );
  } catch (error) {
    logListenerError(error, OperationType.LIST, path);
    try {
      onError?.(error, isFirestorePermissionError(error));
    } catch {
      // ignore
    }
    return null;
  }
}

export async function upsertBillingSettlementInFirestore(
  record: BillingSettlementRecord,
  onError?: (error: unknown, isPermissionDenied: boolean) => void
): Promise<BillingSettlementRecord> {
  if (!isFirebaseConfigured) return record;
  const rid = assertValidStoreId(record.rootStoreId);
  const id = `root_${rid}`;
  const nowIso = new Date().toISOString();
  const payload: BillingSettlementRecord = {
    id,
    rootStoreId: rid,
    storeId: Math.max(1, Math.round(Number(record.storeId) || rid)),
    status:
      record.status === 'paid' || record.status === 'pending_verification'
        ? record.status
        : 'unpaid',
    settledUntilAt: clampString(record.settledUntilAt || '', 64),
    lastOrderCount: Math.max(0, Math.round(Number(record.lastOrderCount) || 0)),
    lastTotalFee: Math.max(0, Math.round(Number(record.lastTotalFee) || 0)),
    lastDeveloperShare: Math.max(0, Math.round(Number(record.lastDeveloperShare) || 0)),
    lastStoreShare: Math.max(0, Math.round(Number(record.lastStoreShare) || 0)),
    ownerNote: clampString(record.ownerNote || '', 300),
    confirmedAt: record.confirmedAt ? ensureIsoTimestamp(record.confirmedAt) : null,
    verifiedAt: record.verifiedAt ? ensureIsoTimestamp(record.verifiedAt) : null,
    updatedAt: nowIso,
  };
  const path = `billing_settlements/${id}`;
  try {
    await setDoc(doc(db, 'billing_settlements', id), payload);
    return payload;
  } catch (error) {
    logListenerError(error, OperationType.WRITE, path);
    try {
      onError?.(error, isFirestorePermissionError(error));
    } catch {
      // ignore
    }
    return payload;
  }
}

export function subscribeMultipleStoreOrdersInFirestore(
  storeIds: number[],
  onUpdate: (ordersByStore: Record<number, SalesOrderRecord[]>) => void,
  onError?: (error: unknown, isPermissionDenied: boolean) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured) return null;
  const uniqueIds = Array.from(
    new Set(storeIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))
  );
  if (uniqueIds.length === 0) return null;

  const currentMap: Record<number, SalesOrderRecord[]> = {};
  const unsubs: Unsubscribe[] = [];

  for (const sid of uniqueIds) {
    const path = `stores/${sid}/orders`;
    try {
      const q = query(collection(db, 'stores', String(sid), 'orders'), where('store_id', '==', sid));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const orders = snap.docs
            .map((d) => deserializeOrderFromFirestore(sid, (d.data() || {}) as Record<string, unknown>))
            .filter((o) => Boolean(o.receiptNumber))
            .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
          currentMap[sid] = orders;
          onUpdate({ ...currentMap });
        },
        (error) => {
          logListenerError(error, OperationType.LIST, path);
          try {
            onError?.(error, isFirestorePermissionError(error));
          } catch {
            // Never throw inside listener error callback
          }
        }
      );
      unsubs.push(unsub);
    } catch (error) {
      logListenerError(error, OperationType.LIST, path);
      try {
        onError?.(error, isFirestorePermissionError(error));
      } catch {
        // ignore
      }
    }
  }

  return () => {
    for (const u of unsubs) {
      try {
        u();
      } catch {
        // ignore unsubscribe errors
      }
    }
  };
}

export interface DeviceTokenRecord {
  tokenId: string;
  userId: string;
  role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  outletId: string;
  storeId?: number | null;
  phone?: string;
  trackedReceipts?: string[];
  fcmToken: string;
  platform: string;
  updatedAt: string;
}

export async function upsertDeviceTokenInFirestore(
  record: DeviceTokenRecord
): Promise<void> {
  if (!isFirebaseConfigured) return;
  const cleanId = sanitizeId(record.tokenId, 'tok').slice(0, 128);
  const path = `device_tokens/${cleanId}`;
  const payload: Record<string, unknown> = {
    tokenId: cleanId,
    userId: clampString(record.userId || '', 80),
    role: record.role,
    outletId: clampString(record.outletId || '', 64),
    ...(record.storeId && Number.isInteger(record.storeId) ? { storeId: record.storeId } : {}),
    phone: clampString(record.phone || '', 40),
    trackedReceipts: Array.isArray(record.trackedReceipts)
      ? record.trackedReceipts.slice(0, 40).map((r) => clampString(String(r), 64))
      : [],
    fcmToken: clampString(record.fcmToken, 512),
    platform: clampString(record.platform || 'web', 32),
    updatedAt: ensureIsoTimestamp(record.updatedAt || new Date().toISOString()),
  };
  try {
    await setDoc(doc(db, 'device_tokens', cleanId), payload);
  } catch (error) {
    logListenerError(error, OperationType.WRITE, path);
  }
}

export async function deleteDeviceTokenInFirestore(tokenId: string): Promise<void> {
  if (!isFirebaseConfigured || !tokenId) return;
  const cleanId = sanitizeId(tokenId, 'tok').slice(0, 128);
  const path = `device_tokens/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'device_tokens', cleanId));
  } catch (error) {
    logListenerError(error, OperationType.DELETE, path);
  }
}

export async function listDeviceTokensInFirestore(params: {
  role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  outletId?: string;
}): Promise<DeviceTokenRecord[]> {
  if (!isFirebaseConfigured) return [];
  const path = 'device_tokens';
  try {
    const q = params.outletId
      ? query(
          collection(db, 'device_tokens'),
          where('role', '==', params.role),
          where('outletId', '==', String(params.outletId))
        )
      : query(collection(db, 'device_tokens'), where('role', '==', params.role));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as DeviceTokenRecord);
  } catch (error) {
    logListenerError(error, OperationType.LIST, path);
    return [];
  }
}


