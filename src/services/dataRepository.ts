import {
  DEFAULT_BUSINESS_CATEGORIES,
  calculateBillingOverdueMetrics,
  haversineDistanceKm,
  normalizeServiceFeeConfig,
  resolveCategoryName,
  resolveOrderServiceFeeBreakdown,
  slugifyStoreCategoryName,
} from '../constants/categories';
import { safeParseJsonResponse } from './apiClient';
import { dispatchLocalStoreSync } from '../utils/storeSync';
import {
  buildAllocatedOrderNumber,
  getWibDateKey,
  parseDailyOrderKey,
  type AllocatedOrderNumber,
} from '../utils/orderNumber';
import {
  adjustDeviceProductsStock,
  bindDeviceToStore,
  bulkUpsertDeviceProducts,
  clearDeviceCustomBackground,
  computeClientDiscountedPricing,
  deleteDeviceProduct,
  deleteDeviceStoreCategory,
  exportStoreBackupJson,
  getAllDeviceProducts,
  getDeviceCustomBackground,
  getDeviceMeta,
  getDeviceProductsByCategory,
  getDeviceSaleOrdersByStore,
  getDeviceStorageSummary,
  getDeviceStoreCategories,
  getHomeAdsForDevice,
  hasDeviceSessionRated,
  importStoreBackupJson,
  logDeviceActivity,
  logDeviceSearch,
  markDeviceOrderPrinted,
  refreshBoundStoreInfo,
  renameDeviceStoreCategory,
  replaceDeviceProductRecord,
  saveDeviceCustomBackground,
  saveDeviceRating,
  saveDeviceSaleOrder,
  saveOfflineOwnerVerifier,
  saveOfflineStoreVerifier,
  searchDeviceProducts,
  syncDeviceOrdersSnapshot,
  syncServerCategoriesToDevice,
  syncServerProductsToDevice,
  updateDeviceProductInventory,
  upsertDeviceProduct,
  upsertDeviceSaleOrder,
  upsertDeviceStoreCategory,
  verifyOfflineOwnerLogin,
  verifyOfflineStoreLogin,
  type UpsertDeviceProductInput,
} from '../storage/deviceStoreDb';
import {
  loadDevCategoriesFromDevice,
  saveDevCategoriesToDevice,
} from '../storage/developerDeviceDb';
import type {
  BillingBranchBreakdown,
  BillingGroupSummary,
  BillingSettlementRecord,
  BillingSettlementStatus,
  BusinessCategoryRecord,
  CategorySlug,
  DiscountType,
  HomeAdsPayload,
  OnlinePaymentIntentResult,
  OrderHistoryPeriod,
  OrderItemPrepStatus,
  OrderStatus,
  PaymentMethodId,
  ProductRecord,
  ProductReviewRecord,
  SalesOrderRecord,
  ServiceFeeConfig,
  StaffAccountRole,
  StoreCategoryRecord,
  StorePaymentSettings,
  StorePublicInfo,
  StoreStaffAccount,
} from '../types';
import { isFirebaseConfigured } from './firebase';
import {
  adjustProductsStockInFirestore,
  allocateNextOrderNumberInFirestore,
  cancelOrderInFirestore,
  claimOrderInFirestore,
  completeOrderReadyInFirestore,
  createBranchInFirestore,
  createOrderInFirestore,
  createStoreStaffAccountInFirestore,
  defaultStorePaymentSettingsClient,
  deleteBusinessCategoryInFirestore,
  deleteProductInFirestore,
  deleteStoreCategoryInFirestore,
  deleteStoreStaffAccountInFirestore,
  discoverActiveStoresFromFirestore,
  fetchBillingSettlementFromFirestore,
  fetchBusinessCategoriesFromFirestore,
  fetchServiceFeeConfigFromFirestore,
  fetchSingleOrderFromFirestore,
  fetchStoreCategoriesFromFirestore,
  fetchStoreFromFirestore,
  fetchStoreOrdersFromFirestore,
  fetchStorePaymentSettingsFromFirestore,
  fetchStoreProductsFromFirestore,
  fetchStoreReviewsFromFirestore,
  listAllBillingSettlementsFromFirestore,
  subscribeServiceFeeConfigInFirestore,
  upsertBillingSettlementInFirestore,
  upsertServiceFeeConfigInFirestore,
  listOwnerBranchesFromFirestore,
  listStoreStaffAccountsFromFirestore,
  logStoreActivityInFirestore,
  markOrderPrintedInFirestore,
  peekNextOrderNumberInFirestore,
  renameStoreCategoryInFirestore,
  saveAppRatingInFirestore,
  saveBusinessCategoryInFirestore,
  saveProductReviewInFirestore,
  syncProductsBatchToFirestore,
  syncStoreCredentialVerifierToFirestore,
  toggleStoreStaffAccountActiveInFirestore,
  updateOrderItemPrepInFirestore,
  updateProductInventoryInFirestore,
  updateStoreBackgroundInFirestore,
  updateStoreOpenStatusInFirestore,
  upsertProductInFirestore,
  upsertStoreCategoryInFirestore,
  upsertStoreInFirestore,
  upsertStorePaymentSettingsInFirestore,
} from './firestoreSync';

const REPO_PREFIX = 'duluin_repo_v1';

function assertValidStoreId(storeId: number): number {
  const numeric = Number(storeId);
  if (!Number.isInteger(numeric) || numeric <= 0) {
    throw new Error('store_id tidak valid atau toko aktif belum dipilih.');
  }
  return numeric;
}

function isOnlineBrowser(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

function isStoreSyncEligible(
  storeId: number,
  _storeSnapshot?: StorePublicInfo | null
): boolean {
  if (!isFirebaseConfigured) return false;
  return Number.isInteger(Number(storeId)) && Number(storeId) > 0;
}

function getProductsStorageKey(storeId: number): string {
  return `${REPO_PREFIX}:store:${storeId}:products`;
}

function getCategoriesStorageKey(storeId: number): string {
  return `${REPO_PREFIX}:store:${storeId}:categories`;
}

function getReviewsStorageKey(storeId: number): string {
  return `${REPO_PREFIX}:store:${storeId}:reviews`;
}

function getOrdersStorageKey(storeId: number): string {
  return `${REPO_PREFIX}:store:${storeId}:orders`;
}

function getActiveStoreStorageKey(): string {
  return `${REPO_PREFIX}:active_store`;
}

function getDiscoveredStoresStorageKey(): string {
  return `${REPO_PREFIX}:discovered_stores`;
}

function getBusinessCategoriesStorageKey(): string {
  return `${REPO_PREFIX}:business_categories`;
}

function safeReadLocalStorageJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function stripOversizedInlineImages(products: ProductRecord[]): ProductRecord[] {
  const shrink = (url: string): string => {
    if (!url) return '';
    if (url.startsWith('data:image/') && url.length > 16000) {
      return '';
    }
    return url;
  };
  return products.map((p) => ({
    ...p,
    primaryPhotoUrl: shrink(p.primaryPhotoUrl),
    frontPackagingUrl: shrink(p.frontPackagingUrl),
    backPackagingUrl: shrink(p.backPackagingUrl),
  }));
}

function safeWriteLocalStorageJson(key: string, value: unknown): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    if (Array.isArray(value) && key.endsWith(':products')) {
      try {
        window.localStorage.setItem(
          key,
          JSON.stringify(stripOversizedInlineImages(value as ProductRecord[]))
        );
      } catch {
        // IndexedDB remains authoritative when localStorage quota is full
      }
    }
  }
}

export function normalizeStoreEntity(store: StorePublicInfo): StorePublicInfo {
  const storeId = assertValidStoreId(store.store_id ?? store.id);
  const normalized: StorePublicInfo = {
    ...store,
    id: storeId,
    store_id: storeId,
    isActive: store.isActive,
    isOpen: store.isOpen !== false,
    isSubscriptionValid: store.isActive,
    isAdPackageValid: store.isActive,
    adMode: store.adMode || 'developer',
  };
  safeWriteLocalStorageJson(getActiveStoreStorageKey(), normalized);
  return normalized;
}

export function normalizeProductEntity(
  product: ProductRecord,
  expectedStoreId?: number
): ProductRecord {
  const resolvedStoreId = assertValidStoreId(expectedStoreId ?? product.store_id ?? product.storeId);
  return {
    ...product,
    storeId: resolvedStoreId,
    store_id: resolvedStoreId,
    categorySlug: String(product.categorySlug || '').trim().toLowerCase(),
    brand: (product.brand || 'Umum').trim() || 'Umum',
    stockQty: Math.max(0, Math.round(Number(product.stockQty) || 0)),
    storePrice: Math.max(0, Math.round(Number(product.storePrice) || 0)),
    isActive: product.isActive !== false,
  };
}

async function applyOrderStockAdjustment(
  storeId: number,
  items: Array<{ productId: number; quantity: number; prepStatus?: string }>,
  direction: 'decrement' | 'restore',
  activeStore: StorePublicInfo | null,
  syncReason: string
): Promise<ProductRecord[]> {
  const sid = assertValidStoreId(storeId);
  const validItems = (items || []).filter(
    (item) =>
      item &&
      item.prepStatus !== 'empty' &&
      Number.isInteger(Number(item.productId)) &&
      Number(item.productId) > 0 &&
      Math.round(Number(item.quantity) || 0) > 0
  );
  if (validItems.length === 0) return [];

  const updatedById = new Map<number, ProductRecord>();
  const canUseFirestore = isStoreSyncEligible(sid, activeStore) && isOnlineBrowser();

  if (canUseFirestore) {
    const fsAdjusted = await adjustProductsStockInFirestore(
      sid,
      validItems,
      direction,
      activeStore
    ).catch(() => []);
    for (const prod of fsAdjusted) {
      const normalized = normalizeProductEntity(prod, sid);
      updatedById.set(normalized.id, normalized);
      await replaceDeviceProductRecord(normalized.id, normalized).catch(() => {});
    }
  }

  const remainingItems = validItems.filter((item) => !updatedById.has(Number(item.productId)));
  if (remainingItems.length > 0) {
    const localAdjusted = await adjustDeviceProductsStock(
      sid,
      remainingItems,
      direction
    ).catch(() => []);
    for (const prod of localAdjusted) {
      const normalized = normalizeProductEntity(prod, sid);
      updatedById.set(normalized.id, normalized);
      if (canUseFirestore) {
        await updateProductInventoryInFirestore(sid, normalized, activeStore).catch(() => {});
      }
    }
  }

  if (updatedById.size > 0) {
    const allLocalProducts = await getAllDeviceProducts(sid, true).catch(() => []);
    if (allLocalProducts.length > 0) {
      const mergedList = allLocalProducts.map((p) => {
        const latest = updatedById.get(p.id);
        return normalizeProductEntity(latest || p, sid);
      });
      safeWriteLocalStorageJson(getProductsStorageKey(sid), mergedList);
    } else {
      const existingLs = safeReadLocalStorageJson<ProductRecord[]>(
        getProductsStorageKey(sid),
        []
      ).filter((p) => Number(p.store_id ?? p.storeId) === sid);
      const lsMap = new Map<number, ProductRecord>();
      for (const p of existingLs) {
        lsMap.set(p.id, normalizeProductEntity(p, sid));
      }
      for (const [id, prod] of updatedById.entries()) {
        lsMap.set(id, prod);
      }
      safeWriteLocalStorageJson(getProductsStorageKey(sid), Array.from(lsMap.values()));
    }
    dispatchLocalStoreSync('products', sid, syncReason);
  }

  return Array.from(updatedById.values());
}

function assignLocalCategoryTiers(list: ProductRecord[]): ProductRecord[] {
  if (list.length === 0) return [];
  const sorted = [...list].sort((a, b) => a.storePrice - b.storePrice || a.id - b.id);
  const min = sorted[0].storePrice;
  const max = sorted[sorted.length - 1].storePrice;
  const span = max - min;

  return sorted.map((item, idx) => {
    let tier = item.priceTier;
    if (!tier) {
      if (span <= 0) {
        tier = 'PLATINUM';
      } else {
        const ratio = idx / Math.max(1, sorted.length - 1);
        if (ratio <= 0.34) tier = 'GOLD';
        else if (ratio <= 0.67) tier = 'PLATINUM';
        else tier = 'PREMIUM';
      }
    }
    return { ...item, priceTier: tier };
  });
}

export interface ConsumerCategoryCatalogPayload {
  store_id: number;
  categories: StoreCategoryRecord[];
  photosMap: Map<CategorySlug, string[]>;
  countMap: Map<CategorySlug, number>;
  availableCountMap: Map<CategorySlug, number>;
  products: ProductRecord[];
}

export interface BrandCategoryGroup {
  key: string;
  label: string;
  count: number;
}

export interface DataRepositoryAdapter {
  readonly adapterName: string;
  getActiveStoreSnapshot(): StorePublicInfo | null;
  bindActiveStore(
    store: StorePublicInfo,
    options?: { seedFromServerIfEmpty?: boolean }
  ): Promise<StorePublicInfo>;
  refreshActiveStore(store: StorePublicInfo): Promise<StorePublicInfo>;
  listProducts(
    storeId: number,
    options?: { includeInactive?: boolean; preferServer?: boolean }
  ): Promise<ProductRecord[]>;
  listProductsByCategory(
    storeId: number,
    categorySlug: CategorySlug,
    options?: { preferServer?: boolean; sessionId?: string }
  ): Promise<ProductRecord[]>;
  searchProducts(
    storeId: number,
    query: string,
    options?: { preferServer?: boolean; sessionId?: string }
  ): Promise<ProductRecord[]>;
  upsertProduct(storeId: number, input: UpsertDeviceProductInput): Promise<ProductRecord>;
  replaceProductRecord(
    storeId: number,
    localId: number,
    replacement: ProductRecord
  ): Promise<ProductRecord>;
  updateInventory(
    storeId: number,
    productId: number,
    storePrice: number,
    stockQty: number,
    discountInput?: {
      originalPrice?: number;
      discountType?: DiscountType;
      discountValue?: number;
    }
  ): Promise<ProductRecord | null>;
  deleteProduct(storeId: number, productId: number): Promise<boolean>;
  syncProductsSnapshot(storeId: number, products: ProductRecord[]): Promise<void>;
  listCategoriesForConsumer(
    storeId: number,
    options?: { preferServer?: boolean }
  ): Promise<ConsumerCategoryCatalogPayload>;
  listCategoriesForStaff(
    storeId: number,
    productsOverride?: ProductRecord[]
  ): Promise<StoreCategoryRecord[]>;
  listProductReviews(storeId: number, productId: number): Promise<ProductReviewRecord[]>;
  getProductReviewSummary(
    storeId: number,
    productId: number
  ): Promise<{ store_id: number; product_id: number; averageRating: number; totalReviews: number }>;
  submitProductReview(input: {
    store_id: number;
    product_id: number;
    session_id: string;
    rating: 1 | 2 | 3 | 4 | 5;
    customer_name?: string;
    comment?: string;
  }): Promise<ProductReviewRecord>;
  submitAppSatisfactionRating(input: {
    store_id: number;
    session_id: string;
    rating: 1 | 2 | 3;
  }): Promise<{ duplicate: boolean }>;
  hasSessionRatedApp(storeId: number, sessionId: string): Promise<boolean>;
}

function buildStoreCategories(
  storeId: number,
  products: ProductRecord[],
  customCategories: StoreCategoryRecord[],
  onlyAvailableStock: boolean
): {
  categories: StoreCategoryRecord[];
  photosMap: Map<CategorySlug, string[]>;
  countMap: Map<CategorySlug, number>;
  availableCountMap: Map<CategorySlug, number>;
} {
  const photosMap = new Map<CategorySlug, string[]>();
  const countMap = new Map<CategorySlug, number>();
  const availableCountMap = new Map<CategorySlug, number>();
  const metaMap = new Map<CategorySlug, { name: string; subtitle: string; createdAt?: string; updatedAt?: string }>();

  for (const cat of customCategories) {
    const slug = String(cat.slug || '').trim().toLowerCase();
    if (!slug) continue;
    photosMap.set(slug, []);
    countMap.set(slug, 0);
    availableCountMap.set(slug, 0);
    metaMap.set(slug, {
      name: String(cat.name || '').trim() || resolveCategoryName(slug) || slug,
      subtitle: String(cat.subtitle || '').trim(),
      createdAt: cat.createdAt,
      updatedAt: cat.updatedAt,
    });
  }

  for (const raw of products) {
    const p = normalizeProductEntity(raw, storeId);
    if (p.store_id !== storeId || p.isActive === false) continue;
    const slug = String(p.categorySlug || '').trim().toLowerCase();
    if (!slug) continue;
    if (!photosMap.has(slug)) {
      photosMap.set(slug, []);
      countMap.set(slug, 0);
      availableCountMap.set(slug, 0);
      metaMap.set(slug, {
        name: resolveCategoryName(slug) || slug,
        subtitle: '',
      });
    }
    countMap.set(slug, (countMap.get(slug) || 0) + 1);
    if (p.stockQty > 0) {
      availableCountMap.set(slug, (availableCountMap.get(slug) || 0) + 1);
    }
    const list = photosMap.get(slug);
    if (!list) continue;
    for (const candidate of [p.primaryPhotoUrl, p.frontPackagingUrl, p.backPackagingUrl]) {
      const clean = (candidate || '').trim();
      if (clean && !list.includes(clean)) {
        list.push(clean);
      }
    }
  }

  const allCategories: StoreCategoryRecord[] = Array.from(metaMap.entries())
    .map(([slug, info]) => ({
      slug,
      name: info.name,
      subtitle: info.subtitle,
      store_id: storeId,
      productCount: countMap.get(slug) || 0,
      availableCount: availableCountMap.get(slug) || 0,
      createdAt: info.createdAt,
      updatedAt: info.updatedAt,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  safeWriteLocalStorageJson(getCategoriesStorageKey(storeId), allCategories);

  const categories = onlyAvailableStock
    ? allCategories.filter((c) => c.availableCount > 0)
    : allCategories;

  return {
    categories,
    photosMap,
    countMap,
    availableCountMap,
  };
}

async function resolveCustomStoreCategories(
  storeId: number,
  options?: { preferServer?: boolean; activeStore?: StorePublicInfo | null }
): Promise<StoreCategoryRecord[]> {
  const preferServer = options?.preferServer ?? true;
  const activeStore = options?.activeStore;
  const localIdb = await getDeviceStoreCategories(storeId).catch(() => []);
  const localLs = safeReadLocalStorageJson<StoreCategoryRecord[]>(
    getCategoriesStorageKey(storeId),
    []
  ).filter((c) => Number(c.store_id) === storeId && Boolean(c.slug));

  const mergedLocal = new Map<string, StoreCategoryRecord>();
  for (const c of localLs) mergedLocal.set(c.slug, c);
  for (const c of localIdb) mergedLocal.set(c.slug, c);

  if (preferServer && isOnlineBrowser()) {
    let remoteFs: StoreCategoryRecord[] | null = null;
    if (isStoreSyncEligible(storeId, activeStore)) {
      try {
        remoteFs = await fetchStoreCategoriesFromFirestore(storeId);
      } catch {
        remoteFs = null;
      }
    }

    let remoteServer: StoreCategoryRecord[] | null = null;
    try {
      const res = await fetch(`/api/categories/store?storeId=${storeId}&includeEmpty=1`);
      if (res.ok) {
        const parsed = await safeParseJsonResponse<{ categories?: StoreCategoryRecord[] }>(res);
        if (parsed.isJson && Array.isArray(parsed.data?.categories)) {
          remoteServer = parsed.data.categories;
        }
      }
    } catch {
      remoteServer = null;
    }

    if (remoteFs !== null && remoteFs.length > 0) {
      await syncServerCategoriesToDevice(storeId, remoteFs).catch(() => {});
      return remoteFs;
    }
    if (remoteServer !== null) {
      await syncServerCategoriesToDevice(storeId, remoteServer).catch(() => {});
      return remoteServer;
    }
    if (remoteFs !== null) {
      await syncServerCategoriesToDevice(storeId, remoteFs).catch(() => {});
      return remoteFs;
    }
  }

  return Array.from(mergedLocal.values()).sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

class LocalHybridRepositoryAdapter implements DataRepositoryAdapter {
  readonly adapterName = 'localStorage+indexedDb';

  getActiveStoreSnapshot(): StorePublicInfo | null {
    const stored = safeReadLocalStorageJson<StorePublicInfo | null>(
      getActiveStoreStorageKey(),
      null
    );
    if (!stored || !stored.id) return null;
    return {
      ...stored,
      store_id: stored.store_id ?? stored.id,
    };
  }

  async bindActiveStore(
    store: StorePublicInfo,
    options?: { seedFromServerIfEmpty?: boolean }
  ): Promise<StorePublicInfo> {
    const normalizedInput = normalizeStoreEntity(store);
    const bound = await bindDeviceToStore(normalizedInput, options);
    const normalizedBound = normalizeStoreEntity(bound);
    const [currentProducts, customCats] = await Promise.all([
      getAllDeviceProducts(normalizedBound.id, true),
      getDeviceStoreCategories(normalizedBound.id).catch(() => []),
    ]);
    const normalizedProducts = currentProducts.map((p) =>
      normalizeProductEntity(p, normalizedBound.id)
    );
    safeWriteLocalStorageJson(getProductsStorageKey(normalizedBound.id), normalizedProducts);
    buildStoreCategories(normalizedBound.id, normalizedProducts, customCats, false);
    return normalizedBound;
  }

  async refreshActiveStore(store: StorePublicInfo): Promise<StorePublicInfo> {
    const normalized = normalizeStoreEntity(store);
    await refreshBoundStoreInfo(normalized);
    return normalized;
  }

  async listProducts(
    storeId: number,
    options?: { includeInactive?: boolean; preferServer?: boolean }
  ): Promise<ProductRecord[]> {
    const sid = assertValidStoreId(storeId);
    const includeInactive = options?.includeInactive ?? false;
    const activeStore = this.getActiveStoreSnapshot();
    const canRemote =
      (options?.preferServer ?? true) &&
      isOnlineBrowser() &&
      isStoreSyncEligible(sid, activeStore);

    if (canRemote) {
      const remoteFirestore = await fetchStoreProductsFromFirestore(sid);
      if (remoteFirestore.length > 0) {
        const normalizedRemote = remoteFirestore.map((p) => normalizeProductEntity(p, sid));
        await syncServerProductsToDevice(sid, normalizedRemote).catch(() => {});
        safeWriteLocalStorageJson(getProductsStorageKey(sid), normalizedRemote);
        const customCats = await getDeviceStoreCategories(sid).catch(() => []);
        buildStoreCategories(sid, normalizedRemote, customCats, false);
        return includeInactive
          ? normalizedRemote
          : normalizedRemote.filter((p) => p.isActive !== false);
      }
    }

    const preferServer = options?.preferServer ?? true;
    if (preferServer && isOnlineBrowser()) {
      try {
        const res = await fetch(`/api/products?storeId=${sid}`);
        if (res.ok) {
          const parsed = await safeParseJsonResponse<{ products?: ProductRecord[] }>(res);
          if (parsed.isJson && Array.isArray(parsed.data?.products)) {
            const normalizedRemote = parsed.data.products.map((p) =>
              normalizeProductEntity(p, sid)
            );
            if (normalizedRemote.length > 0) {
              await syncServerProductsToDevice(sid, normalizedRemote).catch(() => {});
              safeWriteLocalStorageJson(getProductsStorageKey(sid), normalizedRemote);
              if (isStoreSyncEligible(sid, activeStore)) {
                void syncProductsBatchToFirestore(sid, normalizedRemote, activeStore).catch(() => {});
              }
              return includeInactive
                ? normalizedRemote
                : normalizedRemote.filter((p) => p.isActive !== false);
            }
          }
        }
      } catch {
        // Fallback to local device storage when offline
      }
    }

    if (canRemote) {
      await syncServerProductsToDevice(sid, []).catch(() => {});
      safeWriteLocalStorageJson(getProductsStorageKey(sid), []);
      const customCats = await getDeviceStoreCategories(sid).catch(() => []);
      buildStoreCategories(sid, [], customCats, false);
      return [];
    }

    const idbProducts = await getAllDeviceProducts(sid, includeInactive);
    if (idbProducts.length > 0) {
      const normalized = idbProducts.map((p) => normalizeProductEntity(p, sid));
      if (includeInactive) {
        safeWriteLocalStorageJson(getProductsStorageKey(sid), normalized);
      } else {
        const existingAll = await getAllDeviceProducts(sid, true);
        safeWriteLocalStorageJson(
          getProductsStorageKey(sid),
          existingAll.map((p) => normalizeProductEntity(p, sid))
        );
      }
      return normalized;
    }

    const lsProducts = safeReadLocalStorageJson<ProductRecord[]>(getProductsStorageKey(sid), [])
      .filter((p) => (p.store_id ?? p.storeId) === sid)
      .map((p) => normalizeProductEntity(p, sid));
    return includeInactive ? lsProducts : lsProducts.filter((p) => p.isActive !== false);
  }

  async listProductsByCategory(
    storeId: number,
    categorySlug: CategorySlug,
    options?: { preferServer?: boolean; sessionId?: string }
  ): Promise<ProductRecord[]> {
    const sid = assertValidStoreId(storeId);
    const cleanSlug = String(categorySlug || '').trim().toLowerCase();
    if (!cleanSlug) return [];
    const preferServer = options?.preferServer ?? true;
    const activeStore = this.getActiveStoreSnapshot();

    if (preferServer && isOnlineBrowser()) {
      try {
        const params = new URLSearchParams({
          storeId: String(sid),
          category: cleanSlug,
        });
        if (options?.sessionId) params.set('sessionId', options.sessionId);
        const res = await fetch(`/api/products?${params.toString()}`);
        if (res.ok) {
          const parsed = await safeParseJsonResponse<{ products?: ProductRecord[] }>(res);
          if (parsed.isJson && Array.isArray(parsed.data?.products) && parsed.data.products.length > 0) {
            return parsed.data.products.map((p) => normalizeProductEntity(p, sid));
          }
        }
      } catch {
        // Fall through to Firestore / local repository
      }

      if (isStoreSyncEligible(sid, activeStore)) {
        const allRemote = await this.listProducts(sid, {
          includeInactive: false,
          preferServer: true,
        });
        const matchedCat = allRemote.filter((p) => p.categorySlug === cleanSlug);
        if (matchedCat.length > 0) {
          if (options?.sessionId) {
            await logDeviceActivity(sid, options.sessionId, 'browse_category', null, {
              category: cleanSlug,
            });
          }
          return assignLocalCategoryTiers(matchedCat);
        }
      }
    }

    const list = await getDeviceProductsByCategory(sid, cleanSlug);
    if (list.length > 0) {
      if (options?.sessionId) {
        await logDeviceActivity(sid, options.sessionId, 'browse_category', null, {
          category: cleanSlug,
        });
      }
      return list.map((p) => normalizeProductEntity(p, sid));
    }

    const lsProducts = safeReadLocalStorageJson<ProductRecord[]>(getProductsStorageKey(sid), [])
      .filter(
        (p) =>
          (p.store_id ?? p.storeId) === sid &&
          p.isActive !== false &&
          p.categorySlug === cleanSlug
      )
      .map((p) => normalizeProductEntity(p, sid));
    return assignLocalCategoryTiers(lsProducts);
  }

  async searchProducts(
    storeId: number,
    query: string,
    options?: { preferServer?: boolean; sessionId?: string }
  ): Promise<ProductRecord[]> {
    const sid = assertValidStoreId(storeId);
    const cleanQ = query.trim();
    if (!cleanQ) return [];

    const preferServer = options?.preferServer ?? true;
    const activeStore = this.getActiveStoreSnapshot();
    if (preferServer && isOnlineBrowser()) {
      try {
        const params = new URLSearchParams({
          storeId: String(sid),
          q: cleanQ,
        });
        if (options?.sessionId) params.set('sessionId', options.sessionId);
        const res = await fetch(`/api/products?${params.toString()}`);
        if (res.ok) {
          const parsed = await safeParseJsonResponse<{ products?: ProductRecord[] }>(res);
          if (parsed.isJson && Array.isArray(parsed.data?.products) && parsed.data.products.length > 0) {
            return parsed.data.products.map((p) => normalizeProductEntity(p, sid));
          }
        }
      } catch {
        // Fall through to Firestore / local search
      }

      if (isStoreSyncEligible(sid, activeStore)) {
        await this.listProducts(sid, { includeInactive: false, preferServer: true });
      }
    }

    const results = await searchDeviceProducts(sid, cleanQ);
    const finalResults =
      results.length > 0
        ? results.map((p) => normalizeProductEntity(p, sid))
        : assignLocalCategoryTiers(
            safeReadLocalStorageJson<ProductRecord[]>(getProductsStorageKey(sid), [])
              .filter((p) => {
                if ((p.store_id ?? p.storeId) !== sid || p.isActive === false) return false;
                const q = cleanQ.toLowerCase();
                const storedCats = safeReadLocalStorageJson<StoreCategoryRecord[]>(
                  getCategoriesStorageKey(sid),
                  []
                );
                const catName = resolveCategoryName(p.categorySlug, storedCats).toLowerCase();
                return (
                  p.name.toLowerCase().includes(q) ||
                  p.brand.toLowerCase().includes(q) ||
                  p.variant.toLowerCase().includes(q) ||
                  p.description.toLowerCase().includes(q) ||
                  p.benefits.toLowerCase().includes(q) ||
                  p.barcode.toLowerCase().includes(q) ||
                  catName.includes(q)
                );
              })
              .map((p) => normalizeProductEntity(p, sid))
          );

    if (options?.sessionId) {
      await logDeviceSearch(sid, options.sessionId, cleanQ, '', finalResults.length);
      await logDeviceActivity(sid, options.sessionId, 'search_product', null, {
        query: cleanQ,
        count: finalResults.length,
      });
      if (isStoreSyncEligible(sid, activeStore)) {
        void logStoreActivityInFirestore(
          sid,
          {
            sessionId: options.sessionId,
            eventType: 'search_product',
            queryText: cleanQ,
            resultCount: finalResults.length,
          },
          activeStore
        ).catch(() => {});
      }
    }

    return finalResults;
  }

  async upsertProduct(storeId: number, input: UpsertDeviceProductInput): Promise<ProductRecord> {
    const sid = assertValidStoreId(storeId);
    const saved = await upsertDeviceProduct({ ...input, storeId: sid });
    const normalized = normalizeProductEntity(saved, sid);
    const [allProducts, customCats] = await Promise.all([
      getAllDeviceProducts(sid, true),
      getDeviceStoreCategories(sid).catch(() => []),
    ]);
    const normalizedAll = allProducts.map((p) => normalizeProductEntity(p, sid));
    safeWriteLocalStorageJson(getProductsStorageKey(sid), normalizedAll);
    buildStoreCategories(sid, normalizedAll, customCats, false);

    const activeStore = this.getActiveStoreSnapshot();
    if (isStoreSyncEligible(sid, activeStore)) {
      const catRec = customCats.find((c) => c.slug === normalized.categorySlug);
      await upsertStoreCategoryInFirestore(
        sid,
        {
          slug: normalized.categorySlug,
          name:
            input.categoryName?.trim() ||
            catRec?.name ||
            resolveCategoryName(normalized.categorySlug) ||
            normalized.categorySlug,
          subtitle: input.categorySubtitle ?? catRec?.subtitle ?? '',
        },
        activeStore
      ).catch(() => {});
      await upsertProductInFirestore(sid, normalized, activeStore);
    }
    return normalized;
  }

  async replaceProductRecord(
    storeId: number,
    localId: number,
    replacement: ProductRecord
  ): Promise<ProductRecord> {
    const sid = assertValidStoreId(storeId);
    const normalizedReplacement = normalizeProductEntity(replacement, sid);
    await replaceDeviceProductRecord(localId, normalizedReplacement);
    const [allProducts, customCats] = await Promise.all([
      getAllDeviceProducts(sid, true),
      getDeviceStoreCategories(sid).catch(() => []),
    ]);
    const normalizedAll = allProducts.map((p) => normalizeProductEntity(p, sid));
    safeWriteLocalStorageJson(getProductsStorageKey(sid), normalizedAll);
    buildStoreCategories(sid, normalizedAll, customCats, false);

    const activeStore = this.getActiveStoreSnapshot();
    if (isStoreSyncEligible(sid, activeStore)) {
      if (localId !== normalizedReplacement.id) {
        await deleteProductInFirestore(sid, localId);
      }
      await upsertProductInFirestore(sid, normalizedReplacement, activeStore);
    }
    return normalizedReplacement;
  }

  async updateInventory(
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
    const sid = assertValidStoreId(storeId);
    const updated = await updateDeviceProductInventory(
      sid,
      productId,
      storePrice,
      stockQty,
      discountInput
    );
    if (!updated) return null;
    const [allProducts, customCats] = await Promise.all([
      getAllDeviceProducts(sid, true),
      getDeviceStoreCategories(sid).catch(() => []),
    ]);
    const normalizedAll = allProducts.map((p) => normalizeProductEntity(p, sid));
    safeWriteLocalStorageJson(getProductsStorageKey(sid), normalizedAll);
    buildStoreCategories(sid, normalizedAll, customCats, false);

    const normalizedUpdated = normalizeProductEntity(updated, sid);
    const activeStore = this.getActiveStoreSnapshot();
    if (isStoreSyncEligible(sid, activeStore)) {
      await updateProductInventoryInFirestore(sid, normalizedUpdated, activeStore);
    }
    return normalizedUpdated;
  }

  async deleteProduct(storeId: number, productId: number): Promise<boolean> {
    const sid = assertValidStoreId(storeId);
    const ok = await deleteDeviceProduct(sid, productId);
    if (!ok) return false;
    const [allProducts, customCats] = await Promise.all([
      getAllDeviceProducts(sid, true),
      getDeviceStoreCategories(sid).catch(() => []),
    ]);
    const normalizedAll = allProducts.map((p) => normalizeProductEntity(p, sid));
    safeWriteLocalStorageJson(getProductsStorageKey(sid), normalizedAll);
    buildStoreCategories(sid, normalizedAll, customCats, false);

    const activeStore = this.getActiveStoreSnapshot();
    if (isStoreSyncEligible(sid, activeStore)) {
      await deleteProductInFirestore(sid, productId);
    }
    return true;
  }

  async syncProductsSnapshot(storeId: number, products: ProductRecord[]): Promise<void> {
    const sid = assertValidStoreId(storeId);
    const normalized = products.map((p) => normalizeProductEntity(p, sid));
    await syncServerProductsToDevice(sid, normalized);
    safeWriteLocalStorageJson(getProductsStorageKey(sid), normalized);
    const customCats = await getDeviceStoreCategories(sid).catch(() => []);
    buildStoreCategories(sid, normalized, customCats, false);
  }

  async listCategoriesForConsumer(
    storeId: number,
    options?: { preferServer?: boolean }
  ): Promise<ConsumerCategoryCatalogPayload> {
    const sid = assertValidStoreId(storeId);
    const activeStore = this.getActiveStoreSnapshot();
    const [products, customCats] = await Promise.all([
      this.listProducts(sid, {
        includeInactive: false,
        preferServer: options?.preferServer,
      }),
      resolveCustomStoreCategories(sid, {
        preferServer: options?.preferServer,
        activeStore,
      }),
    ]);
    const built = buildStoreCategories(sid, products, customCats, true);
    return {
      store_id: sid,
      ...built,
      products,
    };
  }

  async listCategoriesForStaff(
    storeId: number,
    productsOverride?: ProductRecord[]
  ): Promise<StoreCategoryRecord[]> {
    const sid = assertValidStoreId(storeId);
    const activeStore = this.getActiveStoreSnapshot();
    const [products, customCats] = await Promise.all([
      productsOverride
        ? Promise.resolve(productsOverride.map((p) => normalizeProductEntity(p, sid)))
        : this.listProducts(sid, { includeInactive: true }),
      resolveCustomStoreCategories(sid, {
        preferServer: !productsOverride,
        activeStore,
      }),
    ]);
    return buildStoreCategories(sid, products, customCats, false).categories;
  }

  private readAllReviewsForStore(storeId: number): ProductReviewRecord[] {
    const sid = assertValidStoreId(storeId);
    const raw = safeReadLocalStorageJson<ProductReviewRecord[]>(getReviewsStorageKey(sid), []);
    return raw
      .filter((r) => Number(r?.store_id) === sid)
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  }

  async listProductReviews(storeId: number, productId: number): Promise<ProductReviewRecord[]> {
    const sid = assertValidStoreId(storeId);
    const pid = Number(productId);
    if (!Number.isInteger(pid) || pid <= 0) return [];
    const localList = this.readAllReviewsForStore(sid);
    const activeStore = this.getActiveStoreSnapshot();
    if (isOnlineBrowser() && isStoreSyncEligible(sid, activeStore)) {
      const { productReviews } = await fetchStoreReviewsFromFirestore(sid);
      if (productReviews.length > 0) {
        const mergedMap = new Map<string, ProductReviewRecord>();
        for (const r of localList) mergedMap.set(r.id, r);
        for (const r of productReviews) mergedMap.set(r.id, r);
        const mergedAll = Array.from(mergedMap.values()).sort((a, b) =>
          String(b.created_at || '').localeCompare(String(a.created_at || ''))
        );
        safeWriteLocalStorageJson(getReviewsStorageKey(sid), mergedAll.slice(0, 500));
        return mergedAll.filter((r) => r.product_id === pid);
      }
    }
    return localList.filter((r) => r.product_id === pid);
  }

  async getProductReviewSummary(
    storeId: number,
    productId: number
  ): Promise<{ store_id: number; product_id: number; averageRating: number; totalReviews: number }> {
    const sid = assertValidStoreId(storeId);
    const pid = Number(productId);
    const reviews = await this.listProductReviews(sid, pid);
    const totalReviews = reviews.length;
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    return {
      store_id: sid,
      product_id: pid,
      averageRating: totalReviews > 0 ? Math.round((sum / totalReviews) * 10) / 10 : 0,
      totalReviews,
    };
  }

  async submitProductReview(input: {
    store_id: number;
    product_id: number;
    session_id: string;
    rating: 1 | 2 | 3 | 4 | 5;
    customer_name?: string;
    comment?: string;
  }): Promise<ProductReviewRecord> {
    const sid = assertValidStoreId(input.store_id);
    const pid = Number(input.product_id);
    if (!Number.isInteger(pid) || pid <= 0) {
      throw new Error('product_id wajib valid untuk ulasan produk.');
    }
    const cleanRating = Math.min(5, Math.max(1, Math.round(Number(input.rating) || 5))) as
      | 1
      | 2
      | 3
      | 4
      | 5;
    const record: ProductReviewRecord = {
      id: `rev-${sid}-${pid}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      store_id: sid,
      product_id: pid,
      session_id: String(input.session_id || '').trim() || 'anon',
      rating: cleanRating,
      customer_name: String(input.customer_name || 'Konsumen').trim().slice(0, 60) || 'Konsumen',
      comment: String(input.comment || '').trim().slice(0, 400),
      created_at: new Date().toISOString(),
    };

    const existing = this.readAllReviewsForStore(sid);
    const next = [record, ...existing].slice(0, 500);
    safeWriteLocalStorageJson(getReviewsStorageKey(sid), next);
    const activeStore = this.getActiveStoreSnapshot();
    if (isStoreSyncEligible(sid, activeStore)) {
      await saveProductReviewInFirestore(record, activeStore);
    }
    return record;
  }

  async submitAppSatisfactionRating(input: {
    store_id: number;
    session_id: string;
    rating: 1 | 2 | 3;
  }): Promise<{ duplicate: boolean }> {
    const sid = assertValidStoreId(input.store_id);
    const result = await saveDeviceRating(sid, input.session_id, input.rating);
    if (!result.duplicate) {
      const record: ProductReviewRecord = {
        id: `app-rev-${sid}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        store_id: sid,
        product_id: null,
        session_id: input.session_id,
        rating: input.rating,
        customer_name: 'Konsumen Toko',
        comment: 'Penilaian layanan aplikasi toko',
        created_at: new Date().toISOString(),
      };
      const existing = this.readAllReviewsForStore(sid);
      safeWriteLocalStorageJson(getReviewsStorageKey(sid), [record, ...existing].slice(0, 500));

      const activeStore = this.getActiveStoreSnapshot();
      if (isStoreSyncEligible(sid, activeStore)) {
        await saveAppRatingInFirestore(input, activeStore);
      }

      if (isOnlineBrowser()) {
        try {
          await fetch('/api/ratings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              storeId: sid,
              sessionId: input.session_id,
              rating: input.rating,
            }),
          });
        } catch {
          // Offline safe: rating already stored locally
        }
      }
    }
    return result;
  }

  async hasSessionRatedApp(storeId: number, sessionId: string): Promise<boolean> {
    const sid = assertValidStoreId(storeId);
    return hasDeviceSessionRated(sid, sessionId);
  }
}

export function extractBrandsFromProducts(products: ProductRecord[]): BrandCategoryGroup[] {
  const map = new Map<string, BrandCategoryGroup>();
  for (const p of products) {
    const cleanBrand = (p.brand || '').trim() || 'Umum';
    const key = cleanBrand.toLowerCase();
    const existing = map.get(key);
    if (!existing) {
      map.set(key, { key, label: cleanBrand, count: 1 });
    } else {
      existing.count += 1;
    }
  }
  return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label, 'id'));
}

export function getCategoryLabel(slug: CategorySlug): string {
  return resolveCategoryName(slug);
}

let activeAdapter: DataRepositoryAdapter = new LocalHybridRepositoryAdapter();

export function setDataRepositoryAdapter(adapter: DataRepositoryAdapter): void {
  activeAdapter = adapter;
}

export function getDataRepositoryAdapter(): DataRepositoryAdapter {
  return activeAdapter;
}

export const dataRepository = {
  getAdapterName: () => activeAdapter.adapterName,
  getActiveStoreSnapshot: () => activeAdapter.getActiveStoreSnapshot(),
  bindActiveStore: (store: StorePublicInfo, options?: { seedFromServerIfEmpty?: boolean }) =>
    activeAdapter.bindActiveStore(store, options),
  refreshActiveStore: (store: StorePublicInfo) => activeAdapter.refreshActiveStore(store),

  // Product Repository
  listProducts: (
    storeId: number,
    options?: { includeInactive?: boolean; preferServer?: boolean }
  ) => activeAdapter.listProducts(storeId, options),
  listProductsByCategory: (
    storeId: number,
    categorySlug: CategorySlug,
    options?: { preferServer?: boolean; sessionId?: string }
  ) => activeAdapter.listProductsByCategory(storeId, categorySlug, options),
  searchProducts: (
    storeId: number,
    query: string,
    options?: { preferServer?: boolean; sessionId?: string }
  ) => activeAdapter.searchProducts(storeId, query, options),
  upsertProduct: (storeId: number, input: UpsertDeviceProductInput) =>
    activeAdapter.upsertProduct(storeId, input),
  replaceProductRecord: (storeId: number, localId: number, replacement: ProductRecord) =>
    activeAdapter.replaceProductRecord(storeId, localId, replacement),
  updateInventory: (
    storeId: number,
    productId: number,
    storePrice: number,
    stockQty: number,
    discountInput?: {
      originalPrice?: number;
      discountType?: DiscountType;
      discountValue?: number;
    }
  ) => activeAdapter.updateInventory(storeId, productId, storePrice, stockQty, discountInput),
  deleteProduct: (storeId: number, productId: number) =>
    activeAdapter.deleteProduct(storeId, productId),
  syncProductsSnapshot: (storeId: number, products: ProductRecord[]) =>
    activeAdapter.syncProductsSnapshot(storeId, products),

  // Bulk Excel Import strictly scoped to active store_id
  bulkImportExcelProducts: async (
    storeId: number,
    rows: Array<{ name: string; barcode: string; price: number }>,
    optionsOrToken?:
      | string
      | {
          staffToken?: string;
          categorySlug?: string;
          categoryName?: string;
          categorySubtitle?: string;
          brand?: string;
        }
  ): Promise<{ importedCount: number; products: ProductRecord[] }> => {
    const sid = assertValidStoreId(storeId);
    const opts = typeof optionsOrToken === 'string' ? { staffToken: optionsOrToken } : optionsOrToken || {};
    const staffToken = opts.staffToken;
    const resolvedSlug =
      String(opts.categorySlug || '').trim().toLowerCase() ||
      slugifyStoreCategoryName(String(opts.categoryName || ''));
    if (!resolvedSlug) {
      throw new Error('Pilih atau tulis nama kategori produk tujuan impor terlebih dahulu.');
    }

    const validRows = rows
      .map((r) => ({
        name: String(r.name || '').trim(),
        barcode: String(r.barcode || '').trim(),
        price: Math.max(0, Math.round(Number(r.price) || 0)),
      }))
      .filter((r) => r.name.length > 0 && r.price >= 0);

    if (validRows.length === 0) {
      throw new Error('Tidak ada data produk valid untuk diimpor.');
    }

    let importedList: ProductRecord[] = [];
    const activeStore = activeAdapter.getActiveStoreSnapshot();

    if (
      staffToken &&
      staffToken !== 'offline-staff' &&
      staffToken !== 'offline-owner' &&
      isOnlineBrowser()
    ) {
      try {
        const res = await fetch('/api/staff/products/bulk', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${staffToken}`,
          },
          body: JSON.stringify({
            rows: validRows,
            categorySlug: resolvedSlug,
            categoryName: opts.categoryName,
            categorySubtitle: opts.categorySubtitle,
            brand: opts.brand,
          }),
        });
        const parsed = await safeParseJsonResponse<{
          products?: ProductRecord[];
          categories?: StoreCategoryRecord[];
          error?: string;
        }>(res);
        if (parsed.isJson) {
          if (!res.ok) {
            throw new Error(parsed.data?.error || 'Gagal mengimpor file Excel ke server.');
          }
          if (Array.isArray(parsed.data?.products)) {
            importedList = parsed.data.products.map((p) => normalizeProductEntity(p, sid));
            await syncServerProductsToDevice(sid, importedList).catch(() => {});
          }
          if (Array.isArray(parsed.data?.categories)) {
            await syncServerCategoriesToDevice(sid, parsed.data.categories).catch(() => {});
          }
        }
      } catch (err) {
        if (err instanceof Error && !err.message.toLowerCase().includes('fetch')) {
          throw err;
        }
      }
    }

    if (importedList.length === 0) {
      const { imported } = await bulkUpsertDeviceProducts(sid, validRows, {
        categorySlug: resolvedSlug,
        categoryName: opts.categoryName,
        categorySubtitle: opts.categorySubtitle,
        brand: opts.brand,
      });
      importedList = imported.map((p) => normalizeProductEntity(p, sid));
    }

    const [allProducts, customCats] = await Promise.all([
      getAllDeviceProducts(sid, true),
      getDeviceStoreCategories(sid).catch(() => []),
    ]);
    const normalizedAll = allProducts.map((p) => normalizeProductEntity(p, sid));
    safeWriteLocalStorageJson(getProductsStorageKey(sid), normalizedAll);
    buildStoreCategories(sid, normalizedAll, customCats, false);

    if (isStoreSyncEligible(sid, activeStore)) {
      const catRec = customCats.find((c) => c.slug === resolvedSlug);
      await upsertStoreCategoryInFirestore(
        sid,
        {
          slug: resolvedSlug,
          name:
            opts.categoryName?.trim() ||
            catRec?.name ||
            resolveCategoryName(resolvedSlug) ||
            resolvedSlug,
          subtitle: opts.categorySubtitle ?? catRec?.subtitle ?? '',
        },
        activeStore
      ).catch(() => {});
      await syncProductsBatchToFirestore(sid, importedList, activeStore);
    }

    dispatchLocalStoreSync('products', sid, 'bulk_import');

    return {
      importedCount: importedList.length,
      products: importedList,
    };
  },

  // Category Repository (per-store custom categories)
  listCategoriesForConsumer: (storeId: number, options?: { preferServer?: boolean }) =>
    activeAdapter.listCategoriesForConsumer(storeId, options),
  listCategoriesForStaff: (storeId: number, productsOverride?: ProductRecord[]) =>
    activeAdapter.listCategoriesForStaff(storeId, productsOverride),

  syncCategoriesSnapshot: async (
    storeId: number,
    categories: StoreCategoryRecord[],
    productsOverride?: ProductRecord[]
  ): Promise<void> => {
    const sid = assertValidStoreId(storeId);
    await syncServerCategoriesToDevice(sid, categories);
    const products = productsOverride
      ? productsOverride.map((p) => normalizeProductEntity(p, sid))
      : (await getAllDeviceProducts(sid, true)).map((p) => normalizeProductEntity(p, sid));
    buildStoreCategories(sid, products, categories, false);
  },

  createStoreCategory: async (
    storeId: number,
    input: { name: string; subtitle?: string },
    staffToken?: string
  ): Promise<StoreCategoryRecord> => {
    const sid = assertValidStoreId(storeId);
    const cleanName = String(input.name || '').trim().slice(0, 80);
    if (!cleanName) {
      throw new Error('Nama kategori wajib diisi.');
    }
    const slug = slugifyStoreCategoryName(cleanName);
    if (!slug) {
      throw new Error('Nama kategori harus mengandung huruf atau angka.');
    }
    const cleanSubtitle = String(input.subtitle || '').trim().slice(0, 200);

    let savedCat: StoreCategoryRecord | null = null;
    if (
      staffToken &&
      staffToken !== 'offline-staff' &&
      staffToken !== 'offline-owner' &&
      isOnlineBrowser()
    ) {
      const res = await fetch('/api/staff/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({ slug, name: cleanName, subtitle: cleanSubtitle }),
      });
      const parsed = await safeParseJsonResponse<{ category?: StoreCategoryRecord; error?: string }>(
        res
      );
      if (parsed.isJson) {
        if (!res.ok) {
          throw new Error(parsed.data?.error || 'Gagal membuat kategori produk.');
        }
        if (parsed.data?.category) {
          savedCat = parsed.data.category;
        }
      }
    }

    const deviceCat = await upsertDeviceStoreCategory(sid, {
      slug: savedCat?.slug || slug,
      name: savedCat?.name || cleanName,
      subtitle: savedCat?.subtitle ?? cleanSubtitle,
      createdAt: savedCat?.createdAt,
      updatedAt: savedCat?.updatedAt,
    });
    const [allProducts, allCats] = await Promise.all([
      getAllDeviceProducts(sid, true),
      getDeviceStoreCategories(sid),
    ]);
    buildStoreCategories(
      sid,
      allProducts.map((p) => normalizeProductEntity(p, sid)),
      allCats,
      false
    );

    const activeStore = activeAdapter.getActiveStoreSnapshot();
    if (isStoreSyncEligible(sid, activeStore)) {
      await upsertStoreCategoryInFirestore(sid, deviceCat, activeStore);
    }
    dispatchLocalStoreSync('products', sid, 'category_upsert');
    return savedCat || deviceCat;
  },

  updateStoreCategory: async (
    storeId: number,
    currentSlug: string,
    input: { name: string; subtitle?: string },
    staffToken?: string
  ): Promise<{ category: StoreCategoryRecord; oldSlug: string; newSlug: string }> => {
    const sid = assertValidStoreId(storeId);
    const oldSlug = String(currentSlug || '').trim().toLowerCase();
    const cleanName = String(input.name || '').trim().slice(0, 80);
    if (!cleanName) {
      throw new Error('Nama kategori wajib diisi.');
    }
    const cleanSubtitle = String(input.subtitle || '').trim().slice(0, 200);

    let serverResult: { category: StoreCategoryRecord; oldSlug: string; newSlug: string } | null =
      null;
    if (
      staffToken &&
      staffToken !== 'offline-staff' &&
      staffToken !== 'offline-owner' &&
      isOnlineBrowser()
    ) {
      const res = await fetch(`/api/staff/categories/${encodeURIComponent(oldSlug)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({ name: cleanName, subtitle: cleanSubtitle }),
      });
      const parsed = await safeParseJsonResponse<{
        category?: StoreCategoryRecord;
        oldSlug?: string;
        newSlug?: string;
        error?: string;
      }>(res);
      if (parsed.isJson) {
        if (!res.ok) {
          throw new Error(parsed.data?.error || 'Gagal memperbarui kategori produk.');
        }
        if (parsed.data?.category && parsed.data.newSlug) {
          serverResult = {
            category: parsed.data.category,
            oldSlug: parsed.data.oldSlug || oldSlug,
            newSlug: parsed.data.newSlug,
          };
        }
      }
    }

    const localResult = await renameDeviceStoreCategory(sid, oldSlug, {
      name: serverResult?.category.name || cleanName,
      subtitle: serverResult?.category.subtitle ?? cleanSubtitle,
    });
    const [allProducts, allCats] = await Promise.all([
      getAllDeviceProducts(sid, true),
      getDeviceStoreCategories(sid),
    ]);
    const normalizedAll = allProducts.map((p) => normalizeProductEntity(p, sid));
    safeWriteLocalStorageJson(getProductsStorageKey(sid), normalizedAll);
    buildStoreCategories(sid, normalizedAll, allCats, false);

    const activeStore = activeAdapter.getActiveStoreSnapshot();
    if (isStoreSyncEligible(sid, activeStore)) {
      await renameStoreCategoryInFirestore(
        sid,
        oldSlug,
        {
          slug: localResult.newSlug,
          name: localResult.category.name,
          subtitle: localResult.category.subtitle,
        },
        activeStore
      );
    }
    dispatchLocalStoreSync('products', sid, 'category_update');
    return serverResult || localResult;
  },

  deleteStoreCategory: async (
    storeId: number,
    slug: string,
    options?: {
      reassignToSlug?: string;
      reassignToName?: string;
      reassignToSubtitle?: string;
    },
    staffToken?: string
  ): Promise<{ deletedSlug: string; reassignedToSlug?: string; reassignedCount: number }> => {
    const sid = assertValidStoreId(storeId);
    const targetSlug = String(slug || '').trim().toLowerCase();
    if (!targetSlug) {
      throw new Error('Kategori yang akan dihapus tidak valid.');
    }

    if (
      staffToken &&
      staffToken !== 'offline-staff' &&
      staffToken !== 'offline-owner' &&
      isOnlineBrowser()
    ) {
      const res = await fetch(`/api/staff/categories/${encodeURIComponent(targetSlug)}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify(options || {}),
      });
      const parsed = await safeParseJsonResponse<{ error?: string }>(res);
      if (parsed.isJson && !res.ok) {
        throw new Error(parsed.data?.error || 'Gagal menghapus kategori produk.');
      }
    }

    const localRes = await deleteDeviceStoreCategory(sid, targetSlug, options);
    const [allProducts, allCats] = await Promise.all([
      getAllDeviceProducts(sid, true),
      getDeviceStoreCategories(sid),
    ]);
    const normalizedAll = allProducts.map((p) => normalizeProductEntity(p, sid));
    safeWriteLocalStorageJson(getProductsStorageKey(sid), normalizedAll);
    buildStoreCategories(sid, normalizedAll, allCats, false);

    const activeStore = activeAdapter.getActiveStoreSnapshot();
    if (isStoreSyncEligible(sid, activeStore)) {
      const reassignTarget = localRes.reassignedToSlug
        ? {
            slug: localRes.reassignedToSlug,
            name:
              localRes.targetCategory?.name ||
              options?.reassignToName ||
              resolveCategoryName(localRes.reassignedToSlug) ||
              localRes.reassignedToSlug,
            subtitle:
              localRes.targetCategory?.subtitle || options?.reassignToSubtitle || '',
          }
        : null;
      await deleteStoreCategoryInFirestore(sid, targetSlug, reassignTarget, activeStore);
    }
    dispatchLocalStoreSync('products', sid, 'category_delete');
    return localRes;
  },

  // Review / Rating Repository (bound to store_id + product_id)
  listProductReviews: (storeId: number, productId: number) =>
    activeAdapter.listProductReviews(storeId, productId),
  getProductReviewSummary: (storeId: number, productId: number) =>
    activeAdapter.getProductReviewSummary(storeId, productId),
  submitProductReview: (input: {
    store_id: number;
    product_id: number;
    session_id: string;
    rating: 1 | 2 | 3 | 4 | 5;
    customer_name?: string;
    comment?: string;
  }) => activeAdapter.submitProductReview(input),
  submitAppSatisfactionRating: (input: {
    store_id: number;
    session_id: string;
    rating: 1 | 2 | 3;
  }) => activeAdapter.submitAppSatisfactionRating(input),
  hasSessionRatedApp: (storeId: number, sessionId: string) =>
    activeAdapter.hasSessionRatedApp(storeId, sessionId),

  // Consumer Store Discovery & Proximity (Haversine)
  discoverStores: async (filters?: {
    province?: string;
    city?: string;
    businessCategory?: string;
    search?: string;
  }): Promise<StorePublicInfo[]> => {
    const mergedMap = new Map<number, StorePublicInfo>();
    const cached = safeReadLocalStorageJson<StorePublicInfo[]>(getDiscoveredStoresStorageKey(), []);
    for (const s of cached) {
      if (s && s.id && s.isActive) {
        mergedMap.set(s.id, s);
      }
    }

    if (isOnlineBrowser()) {
      if (isFirebaseConfigured) {
        const fsStores = await discoverActiveStoresFromFirestore().catch(() => []);
        if (fsStores.length > 0) {
          mergedMap.clear();
          for (const s of fsStores) {
            mergedMap.set(s.id, s);
          }
        }
      }

      try {
        const res = await fetch('/api/stores/discover');
        const parsed = await safeParseJsonResponse<{ stores?: StorePublicInfo[] }>(res);
        if (res.ok && parsed.isJson && Array.isArray(parsed.data?.stores)) {
          for (const s of parsed.data.stores) {
            if (s && s.id && s.isActive) {
              mergedMap.set(s.id, { ...mergedMap.get(s.id), ...s });
            }
          }
        }
      } catch {
        // Offline / static deployment safely uses Firestore + local cache
      }
    }

    const allActive = Array.from(mergedMap.values())
      .filter((s) => s.isActive && s.isRegistered !== false)
      .map((s) => ({ ...s, isOpen: s.isOpen !== false }))
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
    safeWriteLocalStorageJson(getDiscoveredStoresStorageKey(), allActive);

    const targetProv = (filters?.province || '').trim().toLowerCase();
    const targetCity = (filters?.city || '').trim().toLowerCase();
    const targetCat = (filters?.businessCategory || '').trim().toLowerCase();
    const targetQ = (filters?.search || '').trim().toLowerCase();

    return allActive.filter((s) => {
      if (targetProv && (s.province || '').trim().toLowerCase() !== targetProv) {
        return false;
      }
      if (targetCity && !(s.city || '').trim().toLowerCase().includes(targetCity)) {
        return false;
      }
      if (targetCat && (s.businessCategory || '').trim().toLowerCase() !== targetCat) {
        return false;
      }
      if (targetQ) {
        const hay = `${s.name} ${s.address || ''} ${s.city || ''} ${s.province || ''} ${s.businessCategory || ''}`.toLowerCase();
        if (!hay.includes(targetQ)) return false;
      }
      return true;
    });
  },

  findNearestStores: async (
    latitude: number,
    longitude: number,
    limit = 20
  ): Promise<Array<{ store: StorePublicInfo; distanceKm: number }>> => {
    const stores = await dataRepository.discoverStores();
    return stores
      .filter(
        (s) =>
          typeof s.latitude === 'number' &&
          Number.isFinite(s.latitude) &&
          typeof s.longitude === 'number' &&
          Number.isFinite(s.longitude) &&
          !(s.latitude === 0 && s.longitude === 0)
      )
      .map((store) => ({
        store,
        distanceKm: haversineDistanceKm(
          latitude,
          longitude,
          store.latitude as number,
          store.longitude as number
        ),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, Math.max(1, limit));
  },

  // Owner Branches & Staff Account Management
  listOwnerBranches: async (
    ownerUserId: string,
    mainStoreId: number,
    ownerToken?: string
  ): Promise<StorePublicInfo[]> => {
    const map = new Map<number, StorePublicInfo>();
    const active = activeAdapter.getActiveStoreSnapshot();
    if (active && active.id) {
      map.set(active.id, active);
    }

    if (isOnlineBrowser()) {
      if (isFirebaseConfigured) {
        const fsBranches = await listOwnerBranchesFromFirestore(ownerUserId, mainStoreId).catch(
          () => []
        );
        for (const b of fsBranches) map.set(b.id, b);
      }

      if (ownerToken && ownerToken !== 'offline-owner') {
        try {
          const res = await fetch('/api/owner/branches', {
            headers: { Authorization: `Bearer ${ownerToken}` },
          });
          const parsed = await safeParseJsonResponse<{ branches?: StorePublicInfo[] }>(res);
          if (res.ok && parsed.isJson && Array.isArray(parsed.data?.branches)) {
            for (const b of parsed.data.branches) {
              map.set(b.id, { ...map.get(b.id), ...b });
            }
          }
        } catch {
          // Offline / static fallback
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (Boolean(a.isBranch) !== Boolean(b.isBranch)) {
        return a.isBranch ? 1 : -1;
      }
      return a.id - b.id;
    });
  },

  createOwnerBranch: async (
    parentStore: StorePublicInfo,
    ownerToken: string,
    input: {
      branchLabel: string;
      address: string;
      province: string;
      city: string;
      businessCategory: string;
      latitude: number;
      longitude: number;
    }
  ): Promise<StorePublicInfo> => {
    if (!ownerToken || ownerToken === 'offline-staff') {
      throw new Error('Tambah cabang toko membutuhkan akses Menu Owner.');
    }

    if (ownerToken !== 'offline-owner' && isOnlineBrowser()) {
      const res = await fetch('/api/owner/branches', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify(input),
      });
      const parsed = await safeParseJsonResponse<{ branch?: StorePublicInfo; error?: string }>(res);
      if (parsed.isJson) {
        if (!res.ok || !parsed.data?.branch) {
          throw new Error(parsed.data?.error || 'Gagal menambahkan cabang toko.');
        }
        if (isFirebaseConfigured) {
          await upsertStoreInFirestore(parsed.data.branch).catch(() => {});
        }
        return parsed.data.branch;
      }
    }

    if (!isFirebaseConfigured || !isOnlineBrowser()) {
      throw new Error('Penambahan cabang toko membutuhkan koneksi internet aktif.');
    }
    return createBranchInFirestore(parentStore, input);
  },

  listStoreStaffAccounts: async (
    storeIdOrParent: number,
    ownerToken?: string
  ): Promise<StoreStaffAccount[]> => {
    const sid = assertValidStoreId(storeIdOrParent);
    const map = new Map<string, StoreStaffAccount>();

    if (isOnlineBrowser()) {
      if (isFirebaseConfigured) {
        const fsStaff = await listStoreStaffAccountsFromFirestore(sid).catch(() => []);
        for (const s of fsStaff) map.set(s.id, s);
      }

      if (ownerToken && ownerToken !== 'offline-owner' && ownerToken !== 'offline-staff') {
        try {
          const res = await fetch('/api/owner/staff-accounts', {
            headers: { Authorization: `Bearer ${ownerToken}` },
          });
          const parsed = await safeParseJsonResponse<{ staffAccounts?: StoreStaffAccount[] }>(res);
          if (res.ok && parsed.isJson && Array.isArray(parsed.data?.staffAccounts)) {
            for (const s of parsed.data.staffAccounts) {
              map.set(s.id, s);
            }
          }
        } catch {
          // Static / offline safe
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  createStoreStaffAccount: async (
    input: {
      storeId: number;
      parentStoreId?: number | null;
      userId: string;
      password: string;
      name: string;
      role?: StaffAccountRole;
    },
    ownerToken?: string
  ): Promise<StoreStaffAccount> => {
    if (!ownerToken || ownerToken === 'offline-staff') {
      throw new Error('Pembuatan akun pegawai membutuhkan akses Menu Owner.');
    }

    if (ownerToken !== 'offline-owner' && isOnlineBrowser()) {
      const res = await fetch('/api/owner/staff-accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify(input),
      });
      const parsed = await safeParseJsonResponse<{
        staffAccount?: StoreStaffAccount;
        error?: string;
      }>(res);
      if (parsed.isJson) {
        if (!res.ok || !parsed.data?.staffAccount) {
          throw new Error(parsed.data?.error || 'Gagal membuat akun pegawai toko.');
        }
        if (isFirebaseConfigured) {
          await createStoreStaffAccountInFirestore(input).catch(() => {});
        }
        return parsed.data.staffAccount;
      }
    }

    return createStoreStaffAccountInFirestore(input);
  },

  toggleStoreStaffAccountActive: async (
    staffId: string,
    isActive: boolean,
    ownerToken?: string
  ): Promise<void> => {
    if (!ownerToken || ownerToken === 'offline-staff') {
      throw new Error('Perubahan status akun pegawai / Sprinter membutuhkan akses Menu Owner.');
    }

    if (ownerToken !== 'offline-owner' && isOnlineBrowser()) {
      const res = await fetch(`/api/owner/staff-accounts/${encodeURIComponent(staffId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ isActive }),
      });
      if (!res.ok) {
        const parsed = await safeParseJsonResponse<{ error?: string }>(res);
        if (parsed.isJson && parsed.data?.error) {
          throw new Error(parsed.data.error);
        }
      }
    }
    if (isFirebaseConfigured && isOnlineBrowser()) {
      await toggleStoreStaffAccountActiveInFirestore(staffId, isActive).catch(() => {});
    }
  },

  deleteStoreStaffAccount: async (
    staffId: string,
    ownerToken?: string
  ): Promise<void> => {
    if (!ownerToken || ownerToken === 'offline-staff') {
      throw new Error('Penghapusan akun pegawai membutuhkan akses Menu Owner.');
    }

    if (ownerToken !== 'offline-owner' && isOnlineBrowser()) {
      try {
        await fetch(`/api/owner/staff-accounts/${encodeURIComponent(staffId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${ownerToken}` },
        });
      } catch {
        // Continue to Firestore deletion
      }
    }
    await deleteStoreStaffAccountInFirestore(staffId);
  },

  // Developer Business Categories CRUD
  listBusinessCategories: async (): Promise<BusinessCategoryRecord[]> => {
    const cached = safeReadLocalStorageJson<BusinessCategoryRecord[]>(
      getBusinessCategoriesStorageKey(),
      []
    );
    const devCached = await loadDevCategoriesFromDevice().catch(() => []);

    if (isOnlineBrowser()) {
      if (isFirebaseConfigured) {
        const fsCats = await fetchBusinessCategoriesFromFirestore().catch(() => []);
        if (fsCats.length > 0) {
          safeWriteLocalStorageJson(getBusinessCategoriesStorageKey(), fsCats);
          await saveDevCategoriesToDevice(fsCats).catch(() => {});
          return fsCats;
        }
      }
      try {
        const res = await fetch('/api/categories');
        const parsed = await safeParseJsonResponse<{ categories?: BusinessCategoryRecord[] }>(res);
        if (res.ok && parsed.isJson && Array.isArray(parsed.data?.categories)) {
          safeWriteLocalStorageJson(getBusinessCategoriesStorageKey(), parsed.data.categories);
          await saveDevCategoriesToDevice(parsed.data.categories).catch(() => {});
          return parsed.data.categories;
        }
      } catch {
        // Fallback to local caches
      }
    }

    if (cached.length > 0) return cached;
    if (devCached.length > 0) return devCached;
    return DEFAULT_BUSINESS_CATEGORIES;
  },

  createBusinessCategory: async (
    devToken: string,
    name: string
  ): Promise<BusinessCategoryRecord> => {
    const clean = name.trim();
    if (clean.length < 2) {
      throw new Error('Nama kategori usaha minimal 2 karakter.');
    }

    let created: BusinessCategoryRecord | null = null;
    if (devToken && devToken !== 'offline-dev' && isOnlineBrowser()) {
      const res = await fetch('/api/dev/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${devToken}`,
        },
        body: JSON.stringify({ name: clean }),
      });
      const parsed = await safeParseJsonResponse<{
        category?: BusinessCategoryRecord;
        error?: string;
      }>(res);
      if (parsed.isJson) {
        if (!res.ok || !parsed.data?.category) {
          throw new Error(parsed.data?.error || 'Gagal menambah kategori usaha.');
        }
        created = parsed.data.category;
      }
    }

    if (isFirebaseConfigured && isOnlineBrowser()) {
      const fsCreated = await saveBusinessCategoryInFirestore(clean);
      if (!created) created = fsCreated;
    }

    if (!created) {
      throw new Error('Penambahan kategori usaha membutuhkan koneksi internet aktif.');
    }

    const latest = await dataRepository.listBusinessCategories();
    safeWriteLocalStorageJson(getBusinessCategoriesStorageKey(), latest);
    await saveDevCategoriesToDevice(latest).catch(() => {});
    return created;
  },

  deleteBusinessCategory: async (devToken: string, id: string): Promise<void> => {
    if (devToken && devToken !== 'offline-dev' && isOnlineBrowser()) {
      const res = await fetch(`/api/dev/categories/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${devToken}` },
      });
      const parsed = await safeParseJsonResponse<{ error?: string }>(res);
      if (parsed.isJson && !res.ok) {
        throw new Error(parsed.data?.error || 'Gagal menghapus kategori usaha.');
      }
    }

    if (isFirebaseConfigured && isOnlineBrowser()) {
      await deleteBusinessCategoryInFirestore(id);
    }

    const current = await dataRepository.listBusinessCategories();
    const filtered = current.filter((c) => c.id !== id);
    safeWriteLocalStorageJson(getBusinessCategoriesStorageKey(), filtered);
    await saveDevCategoriesToDevice(filtered).catch(() => {});
  },

  // Targeted Home Ads
  getHomeAds: (
    store: StorePublicInfo | null,
    options?: { preferServer?: boolean }
  ): Promise<HomeAdsPayload> => getHomeAdsForDevice(store, options),

  // Sales, Order Lifecycle, Activity, Media & Backup helpers scoped to store_id
  peekNextOrderNumber: async (
    storeId: number,
    storeName?: string
  ): Promise<AllocatedOrderNumber> => {
    const sid = assertValidStoreId(storeId);
    const activeStore = activeAdapter.getActiveStoreSnapshot();
    const resolvedName =
      (storeName || (activeStore?.id === sid ? activeStore.name : '') || 'Toko').trim() || 'Toko';
    const todayKey = getWibDateKey();

    let maxUsedSeq = 0;
    const lsSeqKey = `duluin_order_seq_v1_${sid}_${todayKey}`;
    try {
      const storedRaw = Number(window.localStorage.getItem(lsSeqKey) || '0');
      if (Number.isInteger(storedRaw) && storedRaw > maxUsedSeq) maxUsedSeq = storedRaw;
    } catch {
      // ignore storage errors
    }

    const lsOrders = safeReadLocalStorageJson<SalesOrderRecord[]>(getOrdersStorageKey(sid), []);
    for (const o of lsOrders) {
      if (Number(o.store_id ?? o.storeId) !== sid) continue;
      const parsed = parseDailyOrderKey(o.receiptNumber);
      const oDate = (o.orderDateKey || parsed?.dateKey || '').trim();
      const oSeq = Math.floor(Number(o.orderSequence || parsed?.sequence || 0));
      if (oDate === todayKey && oSeq > maxUsedSeq) {
        maxUsedSeq = oSeq;
      }
    }

    if (isStoreSyncEligible(sid, activeStore) && isOnlineBrowser()) {
      const fsPreview = await peekNextOrderNumberInFirestore(sid, resolvedName, todayKey).catch(
        () => null
      );
      if (fsPreview && fsPreview.orderDateKey === todayKey) {
        maxUsedSeq = Math.max(maxUsedSeq, Math.max(0, fsPreview.orderSequence - 1));
      }
    }

    if (isOnlineBrowser()) {
      try {
        const res = await fetch(
          `/api/stores/${sid}/orders/next-number-preview?storeName=${encodeURIComponent(resolvedName)}`
        );
        if (res.ok) {
          const parsed = await safeParseJsonResponse<AllocatedOrderNumber>(res);
          if (parsed.isJson && parsed.data && parsed.data.orderDateKey === todayKey) {
            maxUsedSeq = Math.max(maxUsedSeq, Math.max(0, parsed.data.orderSequence - 1));
          }
        }
      } catch {
        // Offline safe
      }
    }

    return buildAllocatedOrderNumber(sid, resolvedName, maxUsedSeq + 1, todayKey);
  },
  allocateNextOrderNumber: async (
    storeId: number,
    storeName?: string
  ): Promise<AllocatedOrderNumber> => {
    const sid = assertValidStoreId(storeId);
    const activeStore = activeAdapter.getActiveStoreSnapshot();
    const resolvedName =
      (storeName || (activeStore?.id === sid ? activeStore.name : '') || 'Toko').trim() || 'Toko';
    const todayKey = getWibDateKey();
    const lsSeqKey = `duluin_order_seq_v1_${sid}_${todayKey}`;

    const recordLocalMax = (seq: number) => {
      try {
        const cur = Number(window.localStorage.getItem(lsSeqKey) || '0');
        const next = Math.max(Number.isFinite(cur) ? Math.floor(cur) : 0, Math.floor(seq));
        window.localStorage.setItem(lsSeqKey, String(next));
      } catch {
        // ignore storage errors
      }
    };

    // 1. Atomic multi-device Firestore transaction (per store, resets daily WIB)
    if (isStoreSyncEligible(sid, activeStore) && isOnlineBrowser()) {
      const fsAllocated = await allocateNextOrderNumberInFirestore(
        sid,
        resolvedName,
        activeStore,
        todayKey
      ).catch(() => null);
      if (fsAllocated) {
        recordLocalMax(fsAllocated.orderSequence);
        return fsAllocated;
      }
    }

    // 2. Atomic Express SQLite fallback (per store, resets daily WIB)
    if (isOnlineBrowser()) {
      try {
        const res = await fetch(`/api/stores/${sid}/orders/next-number`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ storeName: resolvedName }),
        });
        if (res.ok) {
          const parsed = await safeParseJsonResponse<AllocatedOrderNumber>(res);
          if (parsed.isJson && parsed.data?.receiptNumber) {
            recordLocalMax(parsed.data.orderSequence);
            return parsed.data;
          }
        }
      } catch {
        // Offline fallback below
      }
    }

    // 3. Offline local device sequence (per store, resets daily WIB)
    let maxUsedSeq = 0;
    try {
      const storedRaw = Number(window.localStorage.getItem(lsSeqKey) || '0');
      if (Number.isInteger(storedRaw) && storedRaw > maxUsedSeq) maxUsedSeq = storedRaw;
    } catch {
      // ignore
    }
    const deviceOrders = await getDeviceSaleOrdersByStore(sid).catch(() => []);
    const lsOrders = safeReadLocalStorageJson<SalesOrderRecord[]>(getOrdersStorageKey(sid), []);
    for (const o of [...deviceOrders, ...lsOrders]) {
      if (Number(o.store_id ?? o.storeId) !== sid) continue;
      const parsed = parseDailyOrderKey(o.receiptNumber);
      const oDate = (o.orderDateKey || parsed?.dateKey || '').trim();
      const oSeq = Math.floor(Number(o.orderSequence || parsed?.sequence || 0));
      if (oDate === todayKey && oSeq > maxUsedSeq) {
        maxUsedSeq = oSeq;
      }
    }
    const nextSeq = maxUsedSeq + 1;
    recordLocalMax(nextSeq);
    return buildAllocatedOrderNumber(sid, resolvedName, nextSeq, todayKey);
  },
  saveSaleOrder: (order: Omit<SalesOrderRecord, 'id'>) => {
    const sid = assertValidStoreId(order.storeId);
    return saveDeviceSaleOrder({ ...order, storeId: sid, store_id: sid });
  },
  submitConsumerOrder: async (
    orderInput: Omit<SalesOrderRecord, 'id' | 'status' | 'printedAt' | 'printerName'>
  ): Promise<{ order: SalesOrderRecord; syncedToServer: boolean }> => {
    const sid = assertValidStoreId(orderInput.store_id ?? orderInput.storeId);
    const createdAt = orderInput.createdAt || new Date().toISOString();
    const activeStoreForNum = activeAdapter.getActiveStoreSnapshot();
    let receiptNumber = (orderInput.receiptNumber || '').trim();
    let displayOrderNumber = (orderInput.displayOrderNumber || '').trim();
    let orderSequence = orderInput.orderSequence;
    let orderDateKey = orderInput.orderDateKey;
    if (!receiptNumber) {
      const allocated = await dataRepository.allocateNextOrderNumber(
        sid,
        activeStoreForNum?.id === sid ? activeStoreForNum.name : undefined
      );
      receiptNumber = allocated.receiptNumber;
      displayOrderNumber = allocated.displayOrderNumber;
      orderSequence = allocated.orderSequence;
      orderDateKey = allocated.orderDateKey;
    }
    const orderRecord: SalesOrderRecord = {
      ...orderInput,
      receiptNumber,
      ...(displayOrderNumber ? { displayOrderNumber } : {}),
      ...(orderSequence ? { orderSequence } : {}),
      ...(orderDateKey ? { orderDateKey } : {}),
      storeId: sid,
      store_id: sid,
      status: 'incoming',
      printedAt: null,
      printerName: '',
      createdAt,
    };

    const localRes = await saveDeviceSaleOrder(orderRecord);
    let savedLocal = localRes.order || orderRecord;

    const existingLs = safeReadLocalStorageJson<SalesOrderRecord[]>(getOrdersStorageKey(sid), []).filter(
      (o) => Number(o.store_id ?? o.storeId) === sid
    );
    const deduped = [
      savedLocal,
      ...existingLs.filter((o) => o.receiptNumber !== savedLocal.receiptNumber),
    ].slice(0, 500);
    safeWriteLocalStorageJson(getOrdersStorageKey(sid), deduped);
    dispatchLocalStoreSync('orders', sid, savedLocal.receiptNumber);

    const activeStore = activeAdapter.getActiveStoreSnapshot();
    let syncedToServer = false;
    let alreadyExistedInFirestore = false;
    if (isStoreSyncEligible(sid, activeStore)) {
      try {
        const fsOrderRes = await createOrderInFirestore(sid, savedLocal, activeStore);
        alreadyExistedInFirestore = fsOrderRes.alreadyExisted;
        if (isOnlineBrowser() && (fsOrderRes.created || fsOrderRes.alreadyExisted)) {
          syncedToServer = true;
        }
      } catch {
        // Keep moving so Express API & local storage still persist the order reliably
      }
    }

    if (!localRes.duplicate && !alreadyExistedInFirestore && savedLocal.items.length > 0) {
      await applyOrderStockAdjustment(
        sid,
        savedLocal.items,
        'decrement',
        activeStore,
        'order_decrement'
      );
    }

    if (isOnlineBrowser()) {
      try {
        const res = await fetch('/api/orders/record', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(savedLocal),
        });
        if (res.ok) {
          syncedToServer = true;
          const parsed = await safeParseJsonResponse<{ order?: SalesOrderRecord }>(res);
          if (parsed.isJson && parsed.data?.order) {
            const remoteSynced = await upsertDeviceSaleOrder({
              ...parsed.data.order,
              storeId: sid,
              store_id: sid,
            }).catch(() => parsed.data!.order!);
            savedLocal = remoteSynced;
            const refreshedLs = safeReadLocalStorageJson<SalesOrderRecord[]>(
              getOrdersStorageKey(sid),
              []
            ).filter((o) => Number(o.store_id ?? o.storeId) === sid);
            safeWriteLocalStorageJson(
              getOrdersStorageKey(sid),
              [remoteSynced, ...refreshedLs.filter((o) => o.receiptNumber !== remoteSynced.receiptNumber)].slice(0, 500)
            );
            dispatchLocalStoreSync('orders', sid, remoteSynced.receiptNumber);
          }
        }
      } catch {
        // Offline safe: local storage keeps the incoming order queued for staff
      }
    }

    return { order: savedLocal, syncedToServer };
  },
  listIncomingOrders: async (
    storeId: number,
    options?: { staffToken?: string; preferServer?: boolean }
  ): Promise<SalesOrderRecord[]> => {
    const sid = assertValidStoreId(storeId);
    const mergedMap = new Map<string, SalesOrderRecord>();

    const mergeOrder = (raw: SalesOrderRecord) => {
      const orderSid = Number(raw.store_id ?? raw.storeId);
      if (orderSid !== sid || !raw.receiptNumber) return;
      const existing = mergedMap.get(raw.receiptNumber);
      const statusRank = (s: OrderStatus | undefined) => {
        if (s === 'cancelled') return 5;
        if (s === 'printed') return 4;
        if (s === 'ready_for_pickup') return 3;
        if (s === 'preparing') return 2;
        return 1;
      };
      const rawStatus: OrderStatus =
        raw.status === 'cancelled' ||
        raw.status === 'printed' ||
        raw.status === 'ready_for_pickup' ||
        raw.status === 'preparing'
          ? raw.status
          : 'incoming';
      const exStatus: OrderStatus =
        existing?.status === 'cancelled' ||
        existing?.status === 'printed' ||
        existing?.status === 'ready_for_pickup' ||
        existing?.status === 'preparing'
          ? existing.status
          : 'incoming';
      const resolvedStatus: OrderStatus =
        rawStatus === 'cancelled' || exStatus === 'cancelled'
          ? 'cancelled'
          : rawStatus === 'printed' || exStatus === 'printed'
            ? 'printed'
            : statusRank(rawStatus) >= statusRank(exStatus)
              ? rawStatus
              : exStatus;
      const useRawDetails = !existing || statusRank(rawStatus) >= statusRank(exStatus);
      const isPaid = raw.paymentStatus === 'paid' || existing?.paymentStatus === 'paid';
      mergedMap.set(raw.receiptNumber, {
        ...existing,
        ...raw,
        storeId: sid,
        store_id: sid,
        status: resolvedStatus,
        items: useRawDetails && raw.items?.length ? raw.items : existing?.items || raw.items || [],
        subtotalAmount: useRawDetails ? raw.subtotalAmount : existing!.subtotalAmount,
        originalSubtotalAmount:
          raw.originalSubtotalAmount ?? existing?.originalSubtotalAmount ?? raw.subtotalAmount,
        serviceFee: useRawDetails
          ? raw.serviceFee ?? existing?.serviceFee
          : existing?.serviceFee ?? raw.serviceFee,
        developerFeeShare: useRawDetails
          ? raw.developerFeeShare ?? existing?.developerFeeShare
          : existing?.developerFeeShare ?? raw.developerFeeShare,
        storeFeeShare: useRawDetails
          ? raw.storeFeeShare ?? existing?.storeFeeShare
          : existing?.storeFeeShare ?? raw.storeFeeShare,
        totalAmount: useRawDetails ? raw.totalAmount : existing!.totalAmount,
        assignedSprinterId: raw.assignedSprinterId || existing?.assignedSprinterId || '',
        assignedSprinterUserId: raw.assignedSprinterUserId || existing?.assignedSprinterUserId || '',
        assignedSprinterName: raw.assignedSprinterName || existing?.assignedSprinterName || '',
        claimedAt: raw.claimedAt || existing?.claimedAt || null,
        preparingStartedAt: raw.preparingStartedAt || existing?.preparingStartedAt || null,
        readyAt: raw.readyAt || existing?.readyAt || null,
        cancelledAt: raw.cancelledAt || existing?.cancelledAt || null,
        cancelReason: raw.cancelReason || existing?.cancelReason || '',
        printedAt: resolvedStatus === 'printed' ? existing?.printedAt || raw.printedAt || null : null,
        printerName: resolvedStatus === 'printed' ? existing?.printerName || raw.printerName || '' : '',
        paymentStatus: isPaid ? 'paid' : raw.paymentStatus || existing?.paymentStatus,
        paidAt: raw.paidAt || existing?.paidAt || null,
        paymentVerifiedSource: raw.paymentVerifiedSource || existing?.paymentVerifiedSource || '',
      });
    };

    const lsOrders = safeReadLocalStorageJson<SalesOrderRecord[]>(getOrdersStorageKey(sid), []);
    for (const o of lsOrders) mergeOrder(o);

    const idbOrders = await getDeviceSaleOrdersByStore(sid);
    for (const o of idbOrders) mergeOrder(o);

    const activeStore = activeAdapter.getActiveStoreSnapshot();
    if ((options?.preferServer ?? true) && isOnlineBrowser() && isStoreSyncEligible(sid, activeStore)) {
      const fsOrders = await fetchStoreOrdersFromFirestore(sid);
      for (const remote of fsOrders) {
        mergeOrder(remote);
        await upsertDeviceSaleOrder({ ...remote, storeId: sid, store_id: sid }).catch(() => {});
      }
    }

    const token = options?.staffToken;
    const canFetchServer =
      Boolean(token && token !== 'offline-staff' && token !== 'offline-owner') &&
      (options?.preferServer ?? true) &&
      isOnlineBrowser();

    if (canFetchServer) {
      try {
        const res = await fetch('/api/staff/orders?status=all', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const parsed = await safeParseJsonResponse<{ orders?: SalesOrderRecord[] }>(res);
          if (parsed.isJson && parsed.data) {
            for (const remote of parsed.data.orders || []) {
              mergeOrder(remote);
              await upsertDeviceSaleOrder({ ...remote, storeId: sid, store_id: sid }).catch(() => {});
            }
          }
        }
      } catch {
        // Keep local orders intact when offline
      }
    }

    const allOrders = Array.from(mergedMap.values());
    safeWriteLocalStorageJson(getOrdersStorageKey(sid), allOrders.slice(0, 500));

    return allOrders
      .filter((o) => o.status !== 'printed' && o.status !== 'cancelled')
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  },
  syncOrdersSnapshot: async (storeId: number, orders: SalesOrderRecord[]): Promise<void> => {
    const sid = assertValidStoreId(storeId);
    const normalized = orders
      .filter((o) => Number(o.store_id ?? o.storeId) === sid && o.receiptNumber)
      .map((o) => ({ ...o, storeId: sid, store_id: sid }));
    await syncDeviceOrdersSnapshot(sid, normalized).catch(() => {});

    const remoteSet = new Set(normalized.map((o) => o.receiptNumber.trim()));
    const cutoffMs = Date.now() - 48 * 60 * 60 * 1000;
    const existingLs = safeReadLocalStorageJson<SalesOrderRecord[]>(getOrdersStorageKey(sid), []).filter(
      (o) => Number(o.store_id ?? o.storeId) === sid && o.receiptNumber
    );
    const preservedLocal = existingLs.filter((o) => {
      if (remoteSet.has(o.receiptNumber.trim())) return false;
      const isActive =
        o.status === 'incoming' || o.status === 'preparing' || o.status === 'ready_for_pickup';
      const createdMs = Date.parse(o.createdAt || '');
      const isRecent = !Number.isNaN(createdMs) && createdMs >= cutoffMs;
      return isActive || isRecent;
    });
    safeWriteLocalStorageJson(
      getOrdersStorageKey(sid),
      [...normalized, ...preservedLocal].slice(0, 500)
    );
  },
  claimOrderForSprinter: async (
    storeId: number,
    receiptNumber: string,
    sprinter: { id: string; userId: string; name: string },
    staffToken?: string,
    orderFallback?: SalesOrderRecord,
    options?: { takeover?: boolean; storeUserId?: string }
  ): Promise<SalesOrderRecord> => {
    const sid = assertValidStoreId(storeId);
    const cleanReceipt = receiptNumber.trim();
    if (!cleanReceipt) {
      throw new Error('Nomor order tidak valid.');
    }

    const lsOrders = safeReadLocalStorageJson<SalesOrderRecord[]>(getOrdersStorageKey(sid), []).filter(
      (o) => Number(o.store_id ?? o.storeId) === sid
    );
    const idbOrders = await getDeviceSaleOrdersByStore(sid).catch(() => []);
    const localMatch =
      lsOrders.find((o) => o.receiptNumber === cleanReceipt) ||
      idbOrders.find((o) => o.receiptNumber === cleanReceipt) ||
      orderFallback ||
      null;
    const nowIso = new Date().toISOString();
    let updated: SalesOrderRecord | null = null;

    if (
      staffToken &&
      staffToken !== 'offline-staff' &&
      staffToken !== 'offline-owner' &&
      isOnlineBrowser()
    ) {
      try {
        const res = await fetch(
          `/api/staff/orders/${encodeURIComponent(cleanReceipt)}/claim`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${staffToken}`,
            },
            body: JSON.stringify({ takeover: Boolean(options?.takeover) }),
          }
        );
        const parsed = await safeParseJsonResponse<{ order?: SalesOrderRecord; error?: string }>(res);
        if (parsed.isJson) {
          if (!res.ok) {
            throw new Error(parsed.data?.error || 'Orderan sudah ditangani oleh Sprinter lain.');
          }
          if (parsed.data?.order) {
            updated = parsed.data.order;
          }
        }
      } catch (err) {
        if (err instanceof Error && !err.message.toLowerCase().includes('fetch')) {
          throw err;
        }
      }
    }

    const activeStore = activeAdapter.getActiveStoreSnapshot();
    const resolvedStoreUid = options?.storeUserId || activeStore?.userId;
    if (isStoreSyncEligible(sid, activeStore) && isOnlineBrowser()) {
      try {
        const fsOrder = await claimOrderInFirestore(
          sid,
          cleanReceipt,
          sprinter,
          updated || localMatch,
          activeStore,
          { takeover: Boolean(options?.takeover), storeUserId: resolvedStoreUid }
        );
        if (fsOrder && !updated) updated = fsOrder;
      } catch {
        // Keep local/Express claim resilient even if Firestore write fails temporarily
      }
    }

    if (!updated) {
      if (!localMatch) {
        throw new Error('Data orderan tidak ditemukan.');
      }
      if (localMatch.status === 'cancelled') {
        throw new Error('Orderan ini telah dibatalkan oleh konsumen.');
      }
      const holderId = String(localMatch.assignedSprinterId || '').trim();
      const holderUid = String(localMatch.assignedSprinterUserId || '').trim().toLowerCase();
      const holderName = String(localMatch.assignedSprinterName || '').trim().toLowerCase();
      const sprinterUid = String(sprinter.userId || '').trim().toLowerCase();
      const storeUid = String(resolvedStoreUid || '').trim().toLowerCase();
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
          `Orderan ini sedang ditangani oleh ${localMatch.assignedSprinterName || 'Sprinter lain'}.`
        );
      }
      updated = {
        ...localMatch,
        status: 'preparing',
        assignedSprinterId: sprinter.id,
        assignedSprinterUserId: sprinter.userId,
        assignedSprinterName: sprinter.name,
        claimedAt: localMatch.claimedAt || nowIso,
        preparingStartedAt: localMatch.preparingStartedAt || nowIso,
      };
    }

    const safeUpdated: SalesOrderRecord = {
      ...updated,
      storeId: sid,
      store_id: sid,
      items: Array.isArray(updated.items)
        ? updated.items
        : Array.isArray(localMatch?.items)
          ? localMatch.items
          : [],
    };

    const persisted = await upsertDeviceSaleOrder(safeUpdated);
    safeWriteLocalStorageJson(
      getOrdersStorageKey(sid),
      [persisted, ...lsOrders.filter((o) => o.receiptNumber !== cleanReceipt)].slice(0, 500)
    );
    dispatchLocalStoreSync('orders', sid, cleanReceipt);
    return persisted;
  },
  updateOrderItemPrepStatus: async (
    storeId: number,
    receiptNumber: string,
    input: {
      itemIndex?: number;
      productId?: number;
      prepStatus: OrderItemPrepStatus;
    },
    staffToken?: string
  ): Promise<SalesOrderRecord> => {
    const sid = assertValidStoreId(storeId);
    const cleanReceipt = receiptNumber.trim();
    const lsOrders = safeReadLocalStorageJson<SalesOrderRecord[]>(getOrdersStorageKey(sid), []).filter(
      (o) => Number(o.store_id ?? o.storeId) === sid
    );
    const idbOrders = await getDeviceSaleOrdersByStore(sid).catch(() => []);
    let current =
      lsOrders.find((o) => o.receiptNumber === cleanReceipt) ||
      idbOrders.find((o) => o.receiptNumber === cleanReceipt) ||
      null;

    if (!current && isOnlineBrowser() && isFirebaseConfigured) {
      current = await fetchSingleOrderFromFirestore(sid, cleanReceipt).catch(() => null);
    }

    let updated: SalesOrderRecord | null = null;
    if (
      staffToken &&
      staffToken !== 'offline-staff' &&
      staffToken !== 'offline-owner' &&
      isOnlineBrowser()
    ) {
      try {
        const res = await fetch(
          `/api/staff/orders/${encodeURIComponent(cleanReceipt)}/prep-item`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${staffToken}`,
            },
            body: JSON.stringify({
            ...input,
            checked: input.prepStatus === 'ready',
          }),
          }
        );
        const parsed = await safeParseJsonResponse<{ order?: SalesOrderRecord; error?: string }>(res);
        if (parsed.isJson) {
          if (!res.ok) {
            throw new Error(parsed.data?.error || 'Gagal memperbarui status barang.');
          }
          if (parsed.data?.order) updated = parsed.data.order;
        }
      } catch (err) {
        if (err instanceof Error && !err.message.toLowerCase().includes('fetch')) {
          throw err;
        }
      }
    }

    if (!updated) {
      if (!current) throw new Error('Data orderan tidak ditemukan.');
      const feeCfg = await dataRepository.getServiceFeeConfig().catch(() => undefined);
      const rawItems = Array.isArray(current.items) ? current.items : [];
      const nextItems = rawItems.map((it, idx) => {
        const match =
          typeof input.itemIndex === 'number'
            ? idx === input.itemIndex
            : typeof input.productId === 'number' && it.productId === input.productId;
        if (!match) return it;
        const base =
          Number(it.originalLineTotal) ||
          Math.max(0, Math.round((Number(it.quantity) || 1) * (Number(it.unitPrice) || 0)));
        return {
          ...it,
          originalLineTotal: base,
          prepStatus: input.prepStatus,
          checked: input.prepStatus === 'ready',
          lineTotal: input.prepStatus === 'empty' ? 0 : base,
        };
      });
      const activeItems = nextItems.filter((it) => it.prepStatus !== 'empty');
      const subtotalAmount = activeItems.reduce(
        (sum, it) => sum + (Number(it.lineTotal) || 0),
        0
      );
      const originalSubtotalAmount = nextItems.reduce(
        (sum, it) => sum + (Number(it.originalLineTotal) || Number(it.lineTotal) || 0),
        0
      );
      const feeParts =
        activeItems.length === 0
          ? { serviceFee: 0, developerShare: 0, storeShare: 0 }
          : resolveOrderServiceFeeBreakdown(current, feeCfg);
      updated = {
        ...current,
        items: nextItems,
        subtotalAmount,
        originalSubtotalAmount,
        serviceFee: feeParts.serviceFee,
        priorityFee: feeParts.serviceFee,
        developerFeeShare: feeParts.developerShare,
        storeFeeShare: feeParts.storeShare,
        totalAmount: subtotalAmount + feeParts.serviceFee,
      };
    }

    const activeStore = activeAdapter.getActiveStoreSnapshot();
    if (isStoreSyncEligible(sid, activeStore) && isOnlineBrowser()) {
      try {
        await updateOrderItemPrepInFirestore(sid, cleanReceipt, updated, activeStore);
      } catch {
        // Keep local/Express update resilient even if Firestore write fails temporarily
      }
    }

    const persisted = await upsertDeviceSaleOrder({ ...updated, storeId: sid, store_id: sid });
    safeWriteLocalStorageJson(
      getOrdersStorageKey(sid),
      [persisted, ...lsOrders.filter((o) => o.receiptNumber !== cleanReceipt)].slice(0, 500)
    );
    dispatchLocalStoreSync('orders', sid, cleanReceipt);
    return persisted;
  },
  completeSprinterOrderReady: async (
    storeId: number,
    receiptNumber: string,
    itemsPrep: Array<{ index?: number; productId?: number; prepStatus: OrderItemPrepStatus }>,
    sprinter: { id: string; userId: string; name: string },
    staffToken?: string
  ): Promise<SalesOrderRecord> => {
    const sid = assertValidStoreId(storeId);
    const cleanReceipt = receiptNumber.trim();
    const lsOrders = safeReadLocalStorageJson<SalesOrderRecord[]>(getOrdersStorageKey(sid), []).filter(
      (o) => Number(o.store_id ?? o.storeId) === sid
    );
    const idbOrders = await getDeviceSaleOrdersByStore(sid).catch(() => []);
    let current =
      lsOrders.find((o) => o.receiptNumber === cleanReceipt) ||
      idbOrders.find((o) => o.receiptNumber === cleanReceipt) ||
      null;

    if (!current && isOnlineBrowser() && isFirebaseConfigured) {
      current = await fetchSingleOrderFromFirestore(sid, cleanReceipt).catch(() => null);
    }

    let updated: SalesOrderRecord | null = null;
    if (
      staffToken &&
      staffToken !== 'offline-staff' &&
      staffToken !== 'offline-owner' &&
      isOnlineBrowser()
    ) {
      try {
        const res = await fetch(
          `/api/staff/orders/${encodeURIComponent(cleanReceipt)}/ready`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${staffToken}`,
            },
            body: JSON.stringify({ items: itemsPrep }),
          }
        );
        const parsed = await safeParseJsonResponse<{ order?: SalesOrderRecord; error?: string }>(res);
        if (parsed.isJson) {
          if (!res.ok) {
            throw new Error(parsed.data?.error || 'Gagal menyelesaikan penyiapan orderan.');
          }
          if (parsed.data?.order) updated = parsed.data.order;
        }
      } catch (err) {
        if (err instanceof Error && !err.message.toLowerCase().includes('fetch')) {
          throw err;
        }
      }
    }

    const nowIso = new Date().toISOString();
    if (!updated) {
      if (!current) throw new Error('Data orderan tidak ditemukan.');
      if (current.status === 'cancelled') {
        throw new Error('Orderan ini telah dibatalkan oleh konsumen.');
      }
      const feeCfg = await dataRepository.getServiceFeeConfig().catch(() => undefined);
      const rawItems = Array.isArray(current.items) ? current.items : [];
      const nextItems = rawItems.map((it, idx) => {
        const override = itemsPrep.find(
          (ov) =>
            (typeof ov.index === 'number' && ov.index === idx) ||
            (typeof ov.productId === 'number' && ov.productId === it.productId)
        );
        const resolvedPrep: OrderItemPrepStatus = override
          ? override.prepStatus
          : it.prepStatus === 'empty'
            ? 'empty'
            : 'ready';
        const base =
          Number(it.originalLineTotal) ||
          Math.max(0, Math.round((Number(it.quantity) || 1) * (Number(it.unitPrice) || 0)));
        return {
          ...it,
          originalLineTotal: base,
          prepStatus: resolvedPrep,
          checked: resolvedPrep === 'ready',
          lineTotal: resolvedPrep === 'empty' ? 0 : base,
        };
      });
      const activeItems = nextItems.filter((it) => it.prepStatus !== 'empty');
      const subtotalAmount = activeItems.reduce(
        (sum, it) => sum + (Number(it.lineTotal) || 0),
        0
      );
      const originalSubtotalAmount = nextItems.reduce(
        (sum, it) => sum + (Number(it.originalLineTotal) || Number(it.lineTotal) || 0),
        0
      );
      const feeParts =
        activeItems.length === 0
          ? { serviceFee: 0, developerShare: 0, storeShare: 0 }
          : resolveOrderServiceFeeBreakdown(current, feeCfg);
      updated = {
        ...current,
        status: 'ready_for_pickup',
        readyAt: current.readyAt || nowIso,
        claimedAt: current.claimedAt || nowIso,
        preparingStartedAt: current.preparingStartedAt || current.claimedAt || nowIso,
        assignedSprinterId: current.assignedSprinterId || sprinter.id,
        assignedSprinterUserId: current.assignedSprinterUserId || sprinter.userId,
        assignedSprinterName: current.assignedSprinterName || sprinter.name,
        items: nextItems,
        subtotalAmount,
        originalSubtotalAmount,
        serviceFee: feeParts.serviceFee,
        priorityFee: feeParts.serviceFee,
        developerFeeShare: feeParts.developerShare,
        storeFeeShare: feeParts.storeShare,
        totalAmount: subtotalAmount + feeParts.serviceFee,
      };
    }

    const activeStore = activeAdapter.getActiveStoreSnapshot();
    if (isStoreSyncEligible(sid, activeStore) && isOnlineBrowser()) {
      try {
        await completeOrderReadyInFirestore(sid, cleanReceipt, updated, activeStore);
      } catch {
        // Keep local/Express ready completion resilient even if Firestore write fails temporarily
      }
    }

    const persisted = await upsertDeviceSaleOrder({ ...updated, storeId: sid, store_id: sid });
    safeWriteLocalStorageJson(
      getOrdersStorageKey(sid),
      [persisted, ...lsOrders.filter((o) => o.receiptNumber !== cleanReceipt)].slice(0, 500)
    );
    dispatchLocalStoreSync('orders', sid, cleanReceipt);
    return persisted;
  },
  cancelConsumerOrder: async (
    storeId: number,
    receiptNumber: string,
    options?: { sessionId?: string; whatsappNumber?: string; reason?: string }
  ): Promise<SalesOrderRecord> => {
    const sid = assertValidStoreId(storeId);
    const cleanReceipt = receiptNumber.trim();
    if (!cleanReceipt) {
      throw new Error('Nomor order wajib diisi.');
    }

    const lsOrders = safeReadLocalStorageJson<SalesOrderRecord[]>(getOrdersStorageKey(sid), []).filter(
      (o) => Number(o.store_id ?? o.storeId) === sid
    );
    const idbOrders = await getDeviceSaleOrdersByStore(sid).catch(() => []);
    let targetOrder =
      lsOrders.find((o) => o.receiptNumber === cleanReceipt) ||
      idbOrders.find((o) => o.receiptNumber === cleanReceipt) ||
      null;
    const wasAlreadyCancelled = targetOrder?.status === 'cancelled';
    const activeStore = activeAdapter.getActiveStoreSnapshot();
    let stockRestored = false;
    let alreadyCancelledInFirestore = false;
    let cancelledInFirestore = false;

    if (isStoreSyncEligible(sid, activeStore) && isOnlineBrowser()) {
      const fsCancelRes = await cancelOrderInFirestore(
        sid,
        cleanReceipt,
        options?.reason || 'Dibatalkan oleh konsumen'
      );
      cancelledInFirestore = fsCancelRes.cancelled;
      alreadyCancelledInFirestore = fsCancelRes.alreadyCancelled;
      if (fsCancelRes.order && (!targetOrder || !Array.isArray(targetOrder.items) || targetOrder.items.length === 0)) {
        targetOrder = fsCancelRes.order;
      }
      if (
        fsCancelRes.cancelled &&
        !wasAlreadyCancelled &&
        Array.isArray(targetOrder?.items) &&
        targetOrder.items.length > 0
      ) {
        await applyOrderStockAdjustment(
          sid,
          targetOrder.items,
          'restore',
          activeStore,
          'order_cancel_restore'
        );
        stockRestored = true;
      }
    }

    if (isOnlineBrowser()) {
      try {
        const res = await fetch(
          `/api/orders/${encodeURIComponent(cleanReceipt)}/cancel`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              storeId: sid,
              sessionId: options?.sessionId || '',
              whatsappNumber: options?.whatsappNumber || '',
              reason: options?.reason || 'Dibatalkan oleh konsumen',
            }),
          }
        );
        const parsed = await safeParseJsonResponse<{ order?: SalesOrderRecord; error?: string }>(res);
        if (parsed.isJson) {
          if (!res.ok) {
            if (!cancelledInFirestore || res.status !== 404) {
              throw new Error(parsed.data?.error || 'Orderan tidak dapat dibatalkan.');
            }
          } else if (parsed.data?.order) {
            targetOrder = parsed.data.order;
          }
        }
      } catch (err) {
        if (err instanceof Error && !err.message.toLowerCase().includes('fetch')) {
          throw err;
        }
      }
    }

    if (targetOrder && targetOrder.status !== 'cancelled') {
      if (targetOrder.status === 'ready_for_pickup' || targetOrder.status === 'printed') {
        throw new Error('Orderan sudah siap diambil atau diproses kasir dan tidak dapat dibatalkan.');
      }
      const createdMs = Date.parse(targetOrder.createdAt);
      if (!Number.isNaN(createdMs) && Date.now() - createdMs > 120_000) {
        throw new Error('Batas waktu pembatalan (2 menit) telah berakhir.');
      }
    }

    const cancelledOrder: SalesOrderRecord = {
      ...(targetOrder || {
        storeId: sid,
        store_id: sid,
        receiptNumber: cleanReceipt,
        sessionId: options?.sessionId || '',
        customerName: 'Konsumen',
        whatsappNumber: options?.whatsappNumber || '',
        subtotalAmount: 0,
        priorityFee: 0,
        totalAmount: 0,
        isPriorityOrder: false,
        items: [],
        createdAt: new Date().toISOString(),
      }),
      storeId: sid,
      store_id: sid,
      status: 'cancelled',
      cancelledAt: targetOrder?.cancelledAt || new Date().toISOString(),
      cancelReason:
        options?.reason || targetOrder?.cancelReason || 'Dibatalkan oleh konsumen',
    };

    const persisted = await upsertDeviceSaleOrder(cancelledOrder);
    safeWriteLocalStorageJson(
      getOrdersStorageKey(sid),
      [persisted, ...lsOrders.filter((o) => o.receiptNumber !== cleanReceipt)].slice(0, 500)
    );
    dispatchLocalStoreSync('orders', sid, cleanReceipt);

    if (
      !stockRestored &&
      !wasAlreadyCancelled &&
      !alreadyCancelledInFirestore &&
      Array.isArray(persisted.items) &&
      persisted.items.length > 0
    ) {
      await applyOrderStockAdjustment(
        sid,
        persisted.items,
        'restore',
        activeStore,
        'order_cancel_restore'
      );
    }

    return persisted;
  },
  listConsumerTrackedOrders: async (options: {
    storeId?: number;
    sessionId?: string;
    whatsappNumber?: string;
    receiptNumbers?: string[];
  }): Promise<SalesOrderRecord[]> => {
    const mergedMap = new Map<string, SalesOrderRecord>();
    const keyOf = (o: SalesOrderRecord) => `${Number(o.store_id ?? o.storeId)}:${o.receiptNumber}`;
    const rankOf = (s: OrderStatus | undefined) => {
      if (s === 'cancelled') return 5;
      if (s === 'printed') return 4;
      if (s === 'ready_for_pickup') return 3;
      if (s === 'preparing') return 2;
      return 1;
    };
    const absorb = (o: SalesOrderRecord) => {
      if (!o.receiptNumber) return;
      const k = keyOf(o);
      const ex = mergedMap.get(k);
      if (!ex || rankOf(o.status) >= rankOf(ex.status)) {
        mergedMap.set(k, ex ? { ...ex, ...o } : o);
      }
    };

    const targetStoreId =
      typeof options.storeId === 'number' && options.storeId > 0 ? options.storeId : undefined;
    const cleanSession = (options.sessionId || '').trim();
    const cleanPhone = (options.whatsappNumber || '').trim();
    const receipts = Array.from(new Set((options.receiptNumbers || []).map((r) => r.trim()).filter(Boolean)));
    const receiptSet = new Set(receipts);

    const matchesLocal = (o: SalesOrderRecord) => {
      if (targetStoreId && Number(o.store_id ?? o.storeId) !== targetStoreId) return false;
      if (receiptSet.size > 0 && receiptSet.has(o.receiptNumber)) return true;
      if (cleanSession && o.sessionId === cleanSession) return true;
      if (cleanPhone && o.whatsappNumber && o.whatsappNumber === cleanPhone) return true;
      return false;
    };

    if (targetStoreId) {
      const ls = safeReadLocalStorageJson<SalesOrderRecord[]>(getOrdersStorageKey(targetStoreId), []);
      for (const o of ls) if (matchesLocal(o)) absorb(o);
      const idb = await getDeviceSaleOrdersByStore(targetStoreId).catch(() => []);
      for (const o of idb) if (matchesLocal(o)) absorb(o);
    }

    if (isOnlineBrowser()) {
      try {
        const qs = new URLSearchParams();
        if (targetStoreId) qs.set('storeId', String(targetStoreId));
        if (cleanSession) qs.set('sessionId', cleanSession);
        if (cleanPhone) qs.set('phone', cleanPhone);
        if (receipts.length > 0) qs.set('receipts', receipts.slice(0, 25).join(','));
        const res = await fetch(`/api/orders/track?${qs.toString()}`);
        if (res.ok) {
          const parsed = await safeParseJsonResponse<{ orders?: SalesOrderRecord[] }>(res);
          if (parsed.isJson && Array.isArray(parsed.data?.orders)) {
            for (const o of parsed.data.orders) {
              absorb(o);
              if (Number(o.storeId) > 0) {
                await upsertDeviceSaleOrder({ ...o, storeId: o.storeId, store_id: o.storeId }).catch(
                  () => {}
                );
              }
            }
          }
        }
      } catch {
        // Offline safe
      }

      if (isFirebaseConfigured && targetStoreId) {
        const fsOrders = await fetchStoreOrdersFromFirestore(targetStoreId).catch(() => []);
        for (const o of fsOrders) {
          if (matchesLocal(o)) {
            absorb(o);
            await upsertDeviceSaleOrder({ ...o, storeId: targetStoreId, store_id: targetStoreId }).catch(
              () => {}
            );
          }
        }
      }
    }

    return Array.from(mergedMap.values()).sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt))
    );
  },
  markOrderAsPrinted: async (
    storeId: number,
    receiptNumber: string,
    options: { printerName: string; staffToken?: string; orderFallback?: SalesOrderRecord }
  ): Promise<SalesOrderRecord | null> => {
    const sid = assertValidStoreId(storeId);
    const cleanReceipt = receiptNumber.trim();
    if (!cleanReceipt) return null;

    const printedAt = new Date().toISOString();
    const cleanPrinter =
      (options.printerName || '').trim() || 'Struk Digital / Browser Print';

    const lsOrders = safeReadLocalStorageJson<SalesOrderRecord[]>(getOrdersStorageKey(sid), []).filter(
      (o) => Number(o.store_id ?? o.storeId) === sid
    );
    const localSnapshot =
      lsOrders.find((o) => o.receiptNumber === cleanReceipt) || options.orderFallback || null;
    if (localSnapshot?.status === 'cancelled') {
      throw new Error('Orderan ini telah dibatalkan oleh konsumen dan tidak dapat dicetak.');
    }
    if (
      localSnapshot &&
      localSnapshot.paymentMethod &&
      localSnapshot.paymentMethod !== 'cash' &&
      localSnapshot.paymentStatus !== 'paid'
    ) {
      throw new Error('Pembayaran online untuk order ini belum terverifikasi LUNAS.');
    }

    let updated = await markDeviceOrderPrinted(sid, cleanReceipt, cleanPrinter, printedAt);
    if (!updated && options.orderFallback) {
      const fallbackMethod = options.orderFallback.paymentMethod || 'cash';
      updated = await upsertDeviceSaleOrder({
        ...options.orderFallback,
        storeId: sid,
        store_id: sid,
        status: 'printed',
        printedAt,
        printerName: cleanPrinter,
        paymentStatus: fallbackMethod === 'cash' ? 'paid' : options.orderFallback.paymentStatus,
        paidAt:
          fallbackMethod === 'cash'
            ? options.orderFallback.paidAt || printedAt
            : options.orderFallback.paidAt || null,
        paymentVerifiedSource:
          fallbackMethod === 'cash'
            ? options.orderFallback.paymentVerifiedSource || 'cashier_cash'
            : options.orderFallback.paymentVerifiedSource || '',
      });
    }

    const baseRecord = updated || localSnapshot;

    if (baseRecord) {
      const baseMethod = baseRecord.paymentMethod || 'cash';
      const printedRecord: SalesOrderRecord = {
        ...baseRecord,
        storeId: sid,
        store_id: sid,
        status: 'printed',
        printedAt: baseRecord.printedAt || printedAt,
        printerName: baseRecord.printerName || cleanPrinter,
        paymentStatus: baseMethod === 'cash' ? 'paid' : baseRecord.paymentStatus,
        paidAt: baseMethod === 'cash' ? baseRecord.paidAt || printedAt : baseRecord.paidAt || null,
        paymentVerifiedSource:
          baseMethod === 'cash'
            ? baseRecord.paymentVerifiedSource || 'cashier_cash'
            : baseRecord.paymentVerifiedSource || '',
      };
      const nextLs = [
        printedRecord,
        ...lsOrders.filter((o) => o.receiptNumber !== cleanReceipt),
      ].slice(0, 500);
      safeWriteLocalStorageJson(getOrdersStorageKey(sid), nextLs);
      updated = printedRecord;
    }

    const activeStore = activeAdapter.getActiveStoreSnapshot();
    if (isStoreSyncEligible(sid, activeStore)) {
      try {
        await markOrderPrintedInFirestore(
          sid,
          cleanReceipt,
          cleanPrinter,
          updated?.printedAt || printedAt,
          updated || options.orderFallback,
          activeStore
        );
      } catch {
        // Offline/sync safe
      }
    }

    const token = options.staffToken;
    if (
      token &&
      token !== 'offline-staff' &&
      token !== 'offline-owner' &&
      isOnlineBrowser()
    ) {
      try {
        const res = await fetch(
          `/api/staff/orders/${encodeURIComponent(cleanReceipt)}/print`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              printerName: cleanPrinter,
              printedAt: updated?.printedAt || printedAt,
              orderSnapshot: updated || options.orderFallback,
            }),
          }
        );
        if (res.ok) {
          const parsed = await safeParseJsonResponse<{ order?: SalesOrderRecord }>(res);
          if (parsed.isJson && parsed.data?.order) {
            const remoteSynced = await upsertDeviceSaleOrder({
              ...parsed.data.order,
              storeId: sid,
              store_id: sid,
            });
            const refreshedLs = safeReadLocalStorageJson<SalesOrderRecord[]>(
              getOrdersStorageKey(sid),
              []
            ).filter((o) => Number(o.store_id ?? o.storeId) === sid);
            safeWriteLocalStorageJson(
              getOrdersStorageKey(sid),
              [remoteSynced, ...refreshedLs.filter((o) => o.receiptNumber !== cleanReceipt)].slice(
                0,
                500
              )
            );
            dispatchLocalStoreSync('orders', sid, cleanReceipt);
            return remoteSynced;
          }
        }
      } catch {
        // Offline safe: printed state already persisted locally
      }
    }

    dispatchLocalStoreSync('orders', sid, cleanReceipt);
    return updated;
  },
  listOrderHistory: async (
    storeId: number,
    options: { period: OrderHistoryPeriod; staffToken?: string; preferServer?: boolean }
  ): Promise<{ orders: SalesOrderRecord[]; summary: { count: number; totalRevenue: number } }> => {
    const sid = assertValidStoreId(storeId);
    const mergedMap = new Map<string, SalesOrderRecord>();

    const mergeOrder = (raw: SalesOrderRecord) => {
      const orderSid = Number(raw.store_id ?? raw.storeId);
      if (orderSid !== sid || !raw.receiptNumber) return;
      const existing = mergedMap.get(raw.receiptNumber);
      const rawStatus: OrderStatus =
        raw.status === 'cancelled' ||
        raw.status === 'printed' ||
        raw.status === 'ready_for_pickup' ||
        raw.status === 'preparing'
          ? raw.status
          : 'incoming';
      const exStatus: OrderStatus =
        existing?.status === 'cancelled' ||
        existing?.status === 'printed' ||
        existing?.status === 'ready_for_pickup' ||
        existing?.status === 'preparing'
          ? existing.status
          : 'incoming';
      const resolvedStatus: OrderStatus =
        rawStatus === 'cancelled' || exStatus === 'cancelled'
          ? 'cancelled'
          : rawStatus === 'printed' || exStatus === 'printed'
            ? 'printed'
            : rawStatus;
      const isPaid = raw.paymentStatus === 'paid' || existing?.paymentStatus === 'paid';
      mergedMap.set(raw.receiptNumber, {
        ...existing,
        ...raw,
        storeId: sid,
        store_id: sid,
        status: resolvedStatus,
        printedAt: resolvedStatus === 'printed' ? existing?.printedAt || raw.printedAt || null : null,
        printerName: resolvedStatus === 'printed' ? existing?.printerName || raw.printerName || '' : '',
        paymentStatus: isPaid ? 'paid' : raw.paymentStatus || existing?.paymentStatus,
        paidAt: raw.paidAt || existing?.paidAt || null,
        paymentVerifiedSource: raw.paymentVerifiedSource || existing?.paymentVerifiedSource || '',
      });
    };

    const lsOrders = safeReadLocalStorageJson<SalesOrderRecord[]>(getOrdersStorageKey(sid), []);
    for (const o of lsOrders) mergeOrder(o);

    const idbOrders = await getDeviceSaleOrdersByStore(sid);
    for (const o of idbOrders) mergeOrder(o);

    const now = new Date();
    const endDate = new Date(now.getTime());
    endDate.setHours(23, 59, 59, 999);
    const startDate = new Date(now.getTime());
    if (options.period === 'weekly') {
      startDate.setDate(startDate.getDate() - 6);
    } else if (options.period === 'monthly') {
      startDate.setDate(1);
    }
    startDate.setHours(0, 0, 0, 0);
    const startMs = startDate.getTime();
    const endMs = endDate.getTime();

    const activeStore = activeAdapter.getActiveStoreSnapshot();
    if ((options.preferServer ?? true) && isOnlineBrowser() && isStoreSyncEligible(sid, activeStore)) {
      const fsOrders = await fetchStoreOrdersFromFirestore(sid);
      for (const remote of fsOrders) {
        mergeOrder(remote);
        await upsertDeviceSaleOrder({ ...remote, storeId: sid, store_id: sid }).catch(() => {});
      }
    }

    const token = options.staffToken;
    const canFetchServer =
      Boolean(token && token !== 'offline-staff' && token !== 'offline-owner') &&
      (options.preferServer ?? true) &&
      isOnlineBrowser();

    if (canFetchServer) {
      try {
        const qs = new URLSearchParams({
          status: 'printed',
          period: options.period,
          startIso: startDate.toISOString(),
          endIso: endDate.toISOString(),
        });
        const res = await fetch(`/api/staff/orders?${qs.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const parsed = await safeParseJsonResponse<{ orders?: SalesOrderRecord[] }>(res);
          if (parsed.isJson && parsed.data) {
            for (const remote of parsed.data.orders || []) {
              mergeOrder(remote);
              await upsertDeviceSaleOrder({ ...remote, storeId: sid, store_id: sid }).catch(() => {});
            }
          }
        }
      } catch {
        // Offline safe
      }
    }

    const allOrders = Array.from(mergedMap.values());
    safeWriteLocalStorageJson(getOrdersStorageKey(sid), allOrders.slice(0, 500));

    const filtered = allOrders
      .filter((o) => {
        if (o.status !== 'printed') return false;
        const refMs = Date.parse(o.printedAt || o.createdAt);
        if (Number.isNaN(refMs)) return false;
        return refMs >= startMs && refMs <= endMs;
      })
      .sort((a, b) =>
        String(b.printedAt || b.createdAt).localeCompare(String(a.printedAt || a.createdAt))
      );

    const totalRevenue = filtered.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
    return {
      orders: filtered,
      summary: {
        count: filtered.length,
        totalRevenue,
      },
    };
  },
  logActivity: async (
    storeId: number,
    sessionId: string,
    eventType: 'app_session_start' | 'browse_category' | 'search_product' | 'product_view',
    productId: number | null,
    metadata: Record<string, unknown> = {}
  ) => {
    const sid = assertValidStoreId(storeId);
    await logDeviceActivity(sid, sessionId, eventType, productId, metadata);
    const activeStore = activeAdapter.getActiveStoreSnapshot();
    if (isStoreSyncEligible(sid, activeStore)) {
      const productIds = Array.isArray(metadata.productIds)
        ? (metadata.productIds as unknown[])
            .map((n) => Number(n))
            .filter((n) => Number.isFinite(n) && n > 0)
        : undefined;
      void logStoreActivityInFirestore(
        sid,
        {
          sessionId,
          eventType,
          productId,
          productIds,
          queryText: typeof metadata.query === 'string' ? metadata.query : undefined,
          categorySlug: typeof metadata.category === 'string' ? metadata.category : undefined,
          resultCount: typeof metadata.count === 'number' ? metadata.count : undefined,
        },
        activeStore
      ).catch(() => {});
    }
  },
  getStorageSummary: (storeId: number) => getDeviceStorageSummary(assertValidStoreId(storeId)),
  exportStoreBackup: (store: StorePublicInfo) => exportStoreBackupJson(normalizeStoreEntity(store)),
  importStoreBackup: async (store: StorePublicInfo, jsonText: string) => {
    const normalized = normalizeStoreEntity(store);
    const result = await importStoreBackupJson(normalized, jsonText);
    const all = await getAllDeviceProducts(normalized.id, true);
    safeWriteLocalStorageJson(
      getProductsStorageKey(normalized.id),
      all.map((p) => normalizeProductEntity(p, normalized.id))
    );
    return result;
  },
  getCustomBackground: async (storeId: number) => {
    const sid = assertValidStoreId(storeId);
    const localBg = await getDeviceCustomBackground(sid);
    if (localBg) return localBg;
    const activeStore = activeAdapter.getActiveStoreSnapshot();
    if (isOnlineBrowser() && isStoreSyncEligible(sid, activeStore)) {
      const fsStore = await fetchStoreFromFirestore(sid);
      if (fsStore?.customBackgroundUrl) {
        await saveDeviceCustomBackground(sid, fsStore.customBackgroundUrl).catch(() => {});
        return fsStore.customBackgroundUrl;
      }
    }
    return '';
  },
  saveCustomBackground: async (storeId: number, dataUrl: string) => {
    const sid = assertValidStoreId(storeId);
    await saveDeviceCustomBackground(sid, dataUrl);
    const activeStore = activeAdapter.getActiveStoreSnapshot();
    if (isStoreSyncEligible(sid, activeStore)) {
      await updateStoreBackgroundInFirestore(sid, dataUrl, activeStore);
    }
  },
  clearCustomBackground: async (storeId: number) => {
    const sid = assertValidStoreId(storeId);
    await clearDeviceCustomBackground(sid);
    const activeStore = activeAdapter.getActiveStoreSnapshot();
    if (isStoreSyncEligible(sid, activeStore)) {
      await updateStoreBackgroundInFirestore(sid, '', activeStore);
    }
  },
  setStoreOpenStatus: async (
    storeId: number,
    isOpen: boolean,
    staffToken: string | null,
    storeSnapshot?: StorePublicInfo | null
  ): Promise<StorePublicInfo> => {
    const sid = assertValidStoreId(storeId);
    const openBool = Boolean(isOpen);
    const activeSnap = storeSnapshot || activeAdapter.getActiveStoreSnapshot();
    let updatedStore: StorePublicInfo = normalizeStoreEntity({
      ...(activeSnap || {
        id: sid,
        store_id: sid,
        userId: '',
        name: `Toko #${sid}`,
        isActive: true,
        isSubscriptionValid: true,
        blockReason: '',
        adMode: 'developer',
        isAdPackageValid: true,
      }),
      id: sid,
      store_id: sid,
      isOpen: openBool,
    });

    let syncedRemote = false;

    if (
      staffToken &&
      staffToken !== 'offline-staff' &&
      staffToken !== 'offline-owner' &&
      isOnlineBrowser()
    ) {
      try {
        const res = await fetch('/api/staff/store-open-status', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${staffToken}`,
          },
          body: JSON.stringify({ isOpen: openBool }),
        });
        const parsed = await safeParseJsonResponse<{ store?: StorePublicInfo; error?: string }>(res);
        if (parsed.isJson) {
          if (!res.ok || !parsed.data?.store) {
            throw new Error(parsed.data?.error || 'Gagal memperbarui status buka/tutup toko.');
          }
          updatedStore = normalizeStoreEntity(parsed.data.store);
          syncedRemote = true;
        }
      } catch (err) {
        if (err instanceof Error && !err.message.toLowerCase().includes('fetch')) {
          throw err;
        }
      }
    }

    if (isOnlineBrowser() && isStoreSyncEligible(sid, updatedStore)) {
      try {
        const fsUpdated = await updateStoreOpenStatusInFirestore(sid, openBool, updatedStore);
        if (fsUpdated) {
          updatedStore = normalizeStoreEntity({ ...updatedStore, ...fsUpdated, isOpen: openBool });
          syncedRemote = true;
        }
      } catch (fsErr) {
        if (!syncedRemote) {
          throw fsErr;
        }
      }
    }

    if (!syncedRemote && isOnlineBrowser()) {
      throw new Error('Gagal menyinkronkan status buka/tutup toko.');
    }

    // Update cached active & discovered store lists immediately so UI reacts even offline
    await activeAdapter.refreshActiveStore(updatedStore);
    const cachedList = safeReadLocalStorageJson<StorePublicInfo[]>(
      getDiscoveredStoresStorageKey(),
      []
    );
    if (cachedList.length > 0) {
      const nextCached = cachedList.map((item) =>
        item && item.id === sid ? { ...item, isOpen: openBool } : item
      );
      safeWriteLocalStorageJson(getDiscoveredStoresStorageKey(), nextCached);
    }
    dispatchLocalStoreSync('store', sid);
    return updatedStore;
  },
  saveOfflineStoreVerifier,
  saveOfflineOwnerVerifier,
  verifyOfflineStoreLogin,
  verifyOfflineOwnerLogin,
  getDeviceMeta,
  computeDiscountedPricing: computeClientDiscountedPricing,
  updateStaffPassword: async (
    ownerToken: string,
    newPassword: string,
    storeOverride?: StorePublicInfo | null
  ): Promise<{ store: StorePublicInfo; message: string }> => {
    const candidateStore = storeOverride || activeAdapter.getActiveStoreSnapshot();
    if (!ownerToken || ownerToken === 'offline-staff') {
      throw new Error('Ubah password pegawai toko membutuhkan akses Menu Owner.');
    }

    if (ownerToken === 'offline-owner') {
      if (
        !candidateStore ||
        !isOnlineBrowser() ||
        !isStoreSyncEligible(candidateStore.id, candidateStore)
      ) {
        throw new Error('Ubah password pegawai toko membutuhkan koneksi internet aktif.');
      }
      const normalized = normalizeStoreEntity(candidateStore);
      await upsertStoreInFirestore(normalized);
      await syncStoreCredentialVerifierToFirestore(normalized, 'staff', normalized.userId, newPassword);
      await saveOfflineStoreVerifier(normalized, newPassword);
      await refreshBoundStoreInfo(normalized);
      return {
        store: normalized,
        message: 'Password login pegawai toko berhasil diperbarui & disinkronkan ke semua perangkat.',
      };
    }

    const res = await fetch('/api/owner/staff-password', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ newPassword }),
    });
    const parsed = await safeParseJsonResponse<{ store?: StorePublicInfo; message?: string; error?: string }>(
      res
    );
    if (!parsed.isJson) {
      if (
        candidateStore &&
        isOnlineBrowser() &&
        isStoreSyncEligible(candidateStore.id, candidateStore)
      ) {
        const normalized = normalizeStoreEntity(candidateStore);
        await upsertStoreInFirestore(normalized);
        await syncStoreCredentialVerifierToFirestore(normalized, 'staff', normalized.userId, newPassword);
        await saveOfflineStoreVerifier(normalized, newPassword);
        await refreshBoundStoreInfo(normalized);
        return {
          store: normalized,
          message: 'Password login pegawai toko berhasil diperbarui & disinkronkan ke semua perangkat.',
        };
      }
      throw new Error('Server sedang tidak tersedia. Coba lagi sebentar lagi.');
    }
    const data = parsed.data || {};
    if (!res.ok || !data.store) {
      throw new Error(data.error || 'Gagal memperbarui password login pegawai toko.');
    }
    const normalized = normalizeStoreEntity(data.store);
    await refreshBoundStoreInfo(normalized);
    await saveOfflineStoreVerifier(normalized, newPassword).catch(() => {});
    if (isStoreSyncEligible(normalized.id, normalized)) {
      await upsertStoreInFirestore(normalized);
      await syncStoreCredentialVerifierToFirestore(
        normalized,
        'staff',
        normalized.userId,
        newPassword
      );
    }
    return {
      store: normalized,
      message: data.message || 'Password login pegawai toko berhasil diperbarui.',
    };
  },

  getStorePaymentSettings: async (storeId: number): Promise<StorePaymentSettings> => {
    const sid = assertValidStoreId(storeId);
    const cacheKey = `${REPO_PREFIX}:payment_settings:${sid}`;
    const cached = safeReadLocalStorageJson<StorePaymentSettings | null>(cacheKey, null);
    const activeStore = activeAdapter.getActiveStoreSnapshot();

    if (isOnlineBrowser() && isStoreSyncEligible(sid, activeStore)) {
      try {
        const fsSettings = await fetchStorePaymentSettingsFromFirestore(sid);
        if (fsSettings) {
          safeWriteLocalStorageJson(cacheKey, fsSettings);
          return fsSettings;
        }
      } catch {
        // Fallback to REST / cache below
      }
    }

    if (isOnlineBrowser()) {
      try {
        const res = await fetch(`/api/stores/${sid}/payment-settings`);
        const parsed = await safeParseJsonResponse<{ settings?: StorePaymentSettings }>(res);
        if (res.ok && parsed.isJson && parsed.data?.settings) {
          safeWriteLocalStorageJson(cacheKey, parsed.data.settings);
          return parsed.data.settings;
        }
      } catch {
        // Use local cache / default
      }
    }

    return cached || defaultStorePaymentSettingsClient(sid);
  },

  saveStorePaymentSettings: async (
    storeId: number,
    ownerToken: string,
    settings: StorePaymentSettings,
    storeOverride?: StorePublicInfo | null
  ): Promise<StorePaymentSettings> => {
    const sid = assertValidStoreId(storeId);
    if (!ownerToken || ownerToken === 'offline-staff') {
      throw new Error('Pengaturan metode pembayaran hanya dapat diubah melalui Menu Owner.');
    }

    const activeStore = storeOverride || activeAdapter.getActiveStoreSnapshot();
    const cacheKey = `${REPO_PREFIX}:payment_settings:${sid}`;
    const payload: StorePaymentSettings = {
      ...settings,
      store_id: sid,
      updatedAt: new Date().toISOString(),
    };

    if (ownerToken !== 'offline-owner' && isOnlineBrowser()) {
      const res = await fetch('/api/owner/payment-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ ...payload, storeId: sid }),
      });
      const parsed = await safeParseJsonResponse<{ settings?: StorePaymentSettings; error?: string }>(
        res
      );
      if (parsed.isJson) {
        if (!res.ok || !parsed.data?.settings) {
          throw new Error(parsed.data?.error || 'Gagal menyimpan pengaturan pembayaran.');
        }
        payload.updatedAt = parsed.data.settings.updatedAt;
      }
    }

    let synced = payload;
    if (isStoreSyncEligible(sid, activeStore)) {
      synced = await upsertStorePaymentSettingsInFirestore(sid, payload, activeStore);
    }
    safeWriteLocalStorageJson(cacheKey, synced);
    return synced;
  },

  createOnlinePaymentIntent: async (input: {
    storeId: number;
    receiptNumber: string;
    paymentMethod: Extract<PaymentMethodId, 'bank_transfer' | 'ewallet_qris'>;
    totalAmount: number;
  }): Promise<OnlinePaymentIntentResult> => {
    const sid = assertValidStoreId(input.storeId);
    const res = await fetch('/api/payments/create-intent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeId: sid,
        receiptNumber: input.receiptNumber,
        paymentMethod: input.paymentMethod,
        totalAmount: Math.max(0, Math.round(Number(input.totalAmount) || 0)),
      }),
    });
    const parsed = await safeParseJsonResponse<{
      intent?: OnlinePaymentIntentResult;
      error?: string;
    }>(res);
    if (!parsed.isJson || !res.ok || !parsed.data?.intent) {
      throw new Error(
        parsed.data?.error ||
          'Gagal membuat transaksi pembayaran online di server. Pastikan koneksi internet aktif.'
      );
    }
    return parsed.data.intent;
  },

  fetchOrderPaymentStatus: async (
    storeId: number,
    receiptNumber: string
  ): Promise<{
    paymentStatus?: string;
    paymentVerifiedSource?: string;
    paidAt?: string | null;
  } | null> => {
    const sid = assertValidStoreId(storeId);
    try {
      const res = await fetch(
        `/api/payments/status/${sid}/${encodeURIComponent(receiptNumber.trim())}`
      );
      const parsed = await safeParseJsonResponse<{
        paymentStatus?: string;
        paymentVerifiedSource?: string;
        paidAt?: string | null;
      }>(res);
      if (!res.ok || !parsed.isJson || !parsed.data) return null;
      return parsed.data;
    } catch {
      return null;
    }
  },

  verifyStaffOrderPayment: async (
    storeId: number,
    receiptNumber: string,
    staffToken: string
  ): Promise<{ order: SalesOrderRecord | null; paymentStatus: string }> => {
    const sid = assertValidStoreId(storeId);
    if (!staffToken || staffToken === 'offline-staff' || staffToken === 'offline-owner') {
      throw new Error(
        'Verifikasi pembayaran online membutuhkan sesi server aktif. Silakan login ulang saat online.'
      );
    }
    const res = await fetch(
      `/api/staff/orders/${encodeURIComponent(receiptNumber.trim())}/verify-payment`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({ storeId: sid }),
      }
    );
    const parsed = await safeParseJsonResponse<{
      order?: SalesOrderRecord;
      paymentStatus?: string;
      error?: string;
    }>(res);
    if (!parsed.isJson || !res.ok) {
      throw new Error(parsed.data?.error || 'Gagal memverifikasi pembayaran order.');
    }
    if (parsed.data?.order) {
      await upsertDeviceSaleOrder({ ...parsed.data.order, storeId: sid, store_id: sid }).catch(() => {});
    }
    return {
      order: parsed.data?.order || null,
      paymentStatus: parsed.data?.paymentStatus || 'paid',
    };
  },

  simulatePaymentWebhookForStaff: async (
    storeId: number,
    receiptNumber: string,
    staffToken: string
  ): Promise<{ order: SalesOrderRecord | null; paymentStatus: string }> => {
    const sid = assertValidStoreId(storeId);
    if (!staffToken || staffToken === 'offline-staff' || staffToken === 'offline-owner') {
      throw new Error('Simulasi webhook membutuhkan sesi pegawai/owner server yang aktif.');
    }
    const res = await fetch('/api/payments/sandbox-simulate-webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${staffToken}`,
      },
      body: JSON.stringify({ storeId: sid, receiptNumber: receiptNumber.trim() }),
    });
    const parsed = await safeParseJsonResponse<{
      order?: SalesOrderRecord;
      paymentStatus?: string;
      error?: string;
    }>(res);
    if (!parsed.isJson || !res.ok) {
      throw new Error(parsed.data?.error || 'Gagal menjalankan simulasi webhook pembayaran.');
    }
    if (parsed.data?.order) {
      await upsertDeviceSaleOrder({ ...parsed.data.order, storeId: sid, store_id: sid }).catch(() => {});
    }
    return {
      order: parsed.data?.order || null,
      paymentStatus: parsed.data?.paymentStatus || 'paid',
    };
  },

  // --- SERVICE FEE CONFIG & BILLING SETTLEMENT RECAPS ---

  getServiceFeeConfig: async (): Promise<ServiceFeeConfig> => {
    const cacheKey = `${REPO_PREFIX}:service_fee_config`;
    const cached = safeReadLocalStorageJson<ServiceFeeConfig | null>(cacheKey, null);
    if (isOnlineBrowser() && isFirebaseConfigured) {
      try {
        const fsCfg = await fetchServiceFeeConfigFromFirestore();
        if (fsCfg) {
          safeWriteLocalStorageJson(cacheKey, fsCfg);
          return fsCfg;
        }
      } catch {
        // Fallback below
      }
    }
    if (isOnlineBrowser()) {
      try {
        const res = await fetch('/api/config/service-fee');
        const parsed = await safeParseJsonResponse<{ config?: ServiceFeeConfig }>(res);
        if (res.ok && parsed.isJson && parsed.data?.config) {
          const norm = normalizeServiceFeeConfig(parsed.data.config);
          safeWriteLocalStorageJson(cacheKey, norm);
          return norm;
        }
      } catch {
        // Fallback to cached/default
      }
    }
    return cached ? normalizeServiceFeeConfig(cached) : normalizeServiceFeeConfig();
  },

  subscribeServiceFeeConfig: (
    onUpdate: (config: ServiceFeeConfig) => void,
    onError?: (error: unknown, isPermissionDenied: boolean) => void
  ) => {
    const cacheKey = `${REPO_PREFIX}:service_fee_config`;
    return subscribeServiceFeeConfigInFirestore(
      (cfg) => {
        safeWriteLocalStorageJson(cacheKey, cfg);
        onUpdate(cfg);
      },
      onError
    );
  },

  saveServiceFeeConfig: async (
    devToken: string,
    input: Partial<ServiceFeeConfig>
  ): Promise<ServiceFeeConfig> => {
    const cacheKey = `${REPO_PREFIX}:service_fee_config`;
    const normalized = normalizeServiceFeeConfig({
      ...input,
      updatedAt: new Date().toISOString(),
    });
    if (
      Math.round(Number(input.developerShare ?? normalized.developerShare)) +
        Math.round(Number(input.storeShare ?? normalized.storeShare)) !==
      Math.round(Number(input.totalFee ?? normalized.totalFee))
    ) {
      throw new Error('Jumlah bagian Pengembang + bagian Toko harus sama dengan Total Biaya Layanan.');
    }

    let saved = normalized;
    if (devToken && devToken !== 'offline-dev' && isOnlineBrowser()) {
      try {
        const res = await fetch('/api/dev/service-fee', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${devToken}`,
          },
          body: JSON.stringify(normalized),
        });
        const parsed = await safeParseJsonResponse<{ config?: ServiceFeeConfig; error?: string }>(res);
        if (parsed.isJson) {
          if (!res.ok || !parsed.data?.config) {
            throw new Error(parsed.data?.error || 'Gagal menyimpan konfigurasi biaya layanan.');
          }
          saved = normalizeServiceFeeConfig(parsed.data.config);
        }
      } catch (err) {
        if (err instanceof Error && !err.message.includes('Failed to fetch')) {
          throw err;
        }
      }
    }

    if (isFirebaseConfigured && isOnlineBrowser()) {
      saved = await upsertServiceFeeConfigInFirestore(saved);
    }
    safeWriteLocalStorageJson(cacheKey, saved);
    return saved;
  },

  buildClientBillingRecapGroups: (
    stores: StorePublicInfo[],
    ordersByStore: Record<number, SalesOrderRecord[]>,
    settlements: BillingSettlementRecord[],
    feeConfig?: ServiceFeeConfig | null,
    nowMs = Date.now()
  ): BillingGroupSummary[] => {
    const cfg = normalizeServiceFeeConfig(feeConfig || undefined);
    const settlementMap = new Map<number, BillingSettlementRecord>();
    for (const s of settlements) {
      settlementMap.set(Number(s.rootStoreId), s);
    }

    const storeById = new Map<number, StorePublicInfo>();
    for (const st of stores) {
      storeById.set(st.id, st);
    }

    const storesByRoot = new Map<number, StorePublicInfo[]>();
    for (const st of stores) {
      const rootId = st.parentStoreId && storeById.has(st.parentStoreId) ? st.parentStoreId : st.id;
      const list = storesByRoot.get(rootId) || [];
      list.push(st);
      storesByRoot.set(rootId, list);
    }

    const groups: BillingGroupSummary[] = [];
    for (const [rootId, members] of storesByRoot.entries()) {
      const sortedMembers = [...members].sort(
        (a, b) => Number(Boolean(a.isBranch)) - Number(Boolean(b.isBranch)) || a.id - b.id
      );
      const mainStore = sortedMembers.find((m) => m.id === rootId) || sortedMembers[0];
      const settlement = settlementMap.get(rootId) || null;
      const settledUntilMs =
        settlement?.settledUntilAt && !Number.isNaN(Date.parse(settlement.settledUntilAt))
          ? Date.parse(settlement.settledUntilAt)
          : 0;

      let groupCash = 0;
      let groupBank = 0;
      let groupEwallet = 0;
      let groupTotalTx = 0;
      let groupTotalFee = 0;
      let groupDevShare = 0;
      let groupStoreShare = 0;
      let oldestUnpaidAt: string | null = null;
      let latestUnpaidAt: string | null = null;

      const branches: BillingBranchBreakdown[] = sortedMembers.map((st) => {
        const orders = ordersByStore[st.id] || [];
        let cashCount = 0;
        let bankCount = 0;
        let ewalletCount = 0;
        let totalTransactions = 0;
        let totalServiceFee = 0;
        let totalDeveloperShare = 0;
        let totalStoreShare = 0;
        let bOldest: string | null = null;
        let bLatest: string | null = null;

        for (const ord of orders) {
          if (ord.status === 'cancelled') {
            continue;
          }
          const normalizedTs = ord.createdAt.includes('T')
            ? ord.createdAt
            : ord.createdAt.replace(' ', 'T');
          const createdMs = Date.parse(normalizedTs);
          if (settledUntilMs > 0 && !Number.isNaN(createdMs) && createdMs <= settledUntilMs) {
            continue;
          }
          const split = resolveOrderServiceFeeBreakdown(ord, cfg);
          if (split.serviceFee <= 0 && (Number(ord.totalAmount) || 0) <= 0) {
            continue;
          }
          if (ord.paymentMethod === 'bank_transfer') bankCount += 1;
          else if (ord.paymentMethod === 'ewallet_qris') ewalletCount += 1;
          else cashCount += 1;

          totalTransactions += 1;
          totalServiceFee += split.serviceFee;
          totalDeveloperShare += split.developerShare;
          totalStoreShare += split.storeShare;
          if (!bOldest || ord.createdAt < bOldest) bOldest = ord.createdAt;
          if (!bLatest || ord.createdAt > bLatest) bLatest = ord.createdAt;
        }

        groupCash += cashCount;
        groupBank += bankCount;
        groupEwallet += ewalletCount;
        groupTotalTx += totalTransactions;
        groupTotalFee += totalServiceFee;
        groupDevShare += totalDeveloperShare;
        groupStoreShare += totalStoreShare;
        if (bOldest && (!oldestUnpaidAt || bOldest < oldestUnpaidAt)) oldestUnpaidAt = bOldest;
        if (bLatest && (!latestUnpaidAt || bLatest > latestUnpaidAt)) latestUnpaidAt = bLatest;

        return {
          storeId: st.id,
          storeName: st.name,
          branchLabel: st.branchLabel || '',
          isBranch: Boolean(st.isBranch),
          city: st.city || '',
          province: st.province || '',
          businessCategory: st.businessCategory || '',
          cashCount,
          bankCount,
          ewalletCount,
          totalTransactions,
          totalServiceFee,
          totalDeveloperShare,
          totalStoreShare,
          oldestUnpaidAt: bOldest,
          latestUnpaidAt: bLatest,
        };
      });

      const overdue = calculateBillingOverdueMetrics(oldestUnpaidAt, cfg.maxLateDays, nowMs);
      const settlementStatus: BillingSettlementStatus =
        groupTotalTx === 0 && settlement?.status === 'paid'
          ? 'paid'
          : settlement?.status === 'pending_verification' && groupTotalTx > 0
            ? 'pending_verification'
            : groupTotalTx === 0
              ? 'paid'
              : 'unpaid';

      groups.push({
        rootStoreId: rootId,
        mainStore,
        branches,
        cashCount: groupCash,
        bankCount: groupBank,
        ewalletCount: groupEwallet,
        totalTransactions: groupTotalTx,
        totalServiceFee: groupTotalFee,
        totalDeveloperShare: groupDevShare,
        totalStoreShare: groupStoreShare,
        oldestUnpaidAt,
        latestUnpaidAt,
        daysElapsed: overdue.daysElapsed,
        daysRemaining: overdue.daysRemaining,
        maxLateDays: cfg.maxLateDays,
        dueStatus: overdue.dueStatus,
        settlementStatus,
        settlement,
      });
    }

    groups.sort((a, b) => b.daysElapsed - a.daysElapsed || b.totalServiceFee - a.totalServiceFee);
    return groups;
  },

  fetchOwnerBillingRecap: async (
    ownerStore: StorePublicInfo,
    branches: StorePublicInfo[],
    ownerToken?: string
  ): Promise<{ config: ServiceFeeConfig; recap: BillingGroupSummary | null }> => {
    const ownedList =
      branches.length > 0
        ? branches
        : [ownerStore];
    const mainStore = ownedList.find((b) => !b.isBranch) || ownedList[0];
    const rootStoreId = mainStore?.parentStoreId || mainStore?.id || ownerStore.id;

    const config = await dataRepository.getServiceFeeConfig();
    const ordersByStore: Record<number, SalesOrderRecord[]> = {};

    await Promise.all(
      ownedList.map(async (st) => {
        const sid = st.id;
        const merged = new Map<string, SalesOrderRecord>();
        const addAll = (list: SalesOrderRecord[]) => {
          for (const o of list) {
            if (o.receiptNumber && !merged.has(o.receiptNumber)) {
              merged.set(o.receiptNumber, { ...o, storeId: sid, store_id: sid });
            }
          }
        };
        addAll(safeReadLocalStorageJson<SalesOrderRecord[]>(getOrdersStorageKey(sid), []));
        addAll(await getDeviceSaleOrdersByStore(sid).catch(() => []));
        if (isOnlineBrowser() && isFirebaseConfigured) {
          addAll(await fetchStoreOrdersFromFirestore(sid).catch(() => []));
        }
        ordersByStore[sid] = Array.from(merged.values());
      })
    );

    let settlement: BillingSettlementRecord | null = null;
    if (isOnlineBrowser() && isFirebaseConfigured) {
      settlement = await fetchBillingSettlementFromFirestore(rootStoreId).catch(() => null);
    }

    if (
      ownerToken &&
      ownerToken !== 'offline-owner' &&
      ownerToken !== 'offline-staff' &&
      isOnlineBrowser()
    ) {
      try {
        const res = await fetch('/api/owner/billing-recap', {
          headers: { Authorization: `Bearer ${ownerToken}` },
        });
        const parsed = await safeParseJsonResponse<{
          config?: ServiceFeeConfig;
          recap?: BillingGroupSummary | null;
        }>(res);
        if (res.ok && parsed.isJson && parsed.data?.recap) {
          const serverRecap = parsed.data.recap;
          if (!settlement && serverRecap.settlement) {
            settlement = serverRecap.settlement;
          }
          // Prefer whichever recap sees at least as many transactions (Firestore multi-device vs SQLite local)
          const clientGroups = dataRepository.buildClientBillingRecapGroups(
            ownedList,
            ordersByStore,
            settlement ? [settlement] : [],
            config
          );
          const clientRecap = clientGroups[0] || null;
          if (!clientRecap || serverRecap.totalTransactions > clientRecap.totalTransactions) {
            return { config: parsed.data.config || config, recap: serverRecap };
          }
          return { config, recap: clientRecap };
        }
      } catch {
        // Fallback to client aggregation
      }
    }

    const clientGroups = dataRepository.buildClientBillingRecapGroups(
      ownedList,
      ordersByStore,
      settlement ? [settlement] : [],
      config
    );
    return { config, recap: clientGroups[0] || null };
  },

  confirmOwnerBillingSettlement: async (
    rootStoreId: number,
    storeId: number,
    ownerToken: string,
    summary: {
      totalTransactions: number;
      totalServiceFee: number;
      totalDeveloperShare: number;
      totalStoreShare: number;
      settledUntilAt?: string;
    },
    ownerNote = ''
  ): Promise<BillingSettlementRecord> => {
    const nowIso = new Date().toISOString();
    let saved: BillingSettlementRecord = {
      id: `root_${rootStoreId}`,
      rootStoreId,
      storeId,
      status: 'pending_verification',
      settledUntilAt: summary.settledUntilAt || '',
      lastOrderCount: Math.max(0, Math.round(summary.totalTransactions)),
      lastTotalFee: Math.max(0, Math.round(summary.totalServiceFee)),
      lastDeveloperShare: Math.max(0, Math.round(summary.totalDeveloperShare)),
      lastStoreShare: Math.max(0, Math.round(summary.totalStoreShare)),
      ownerNote: ownerNote.trim().slice(0, 300),
      confirmedAt: nowIso,
      verifiedAt: null,
      updatedAt: nowIso,
    };

    if (
      ownerToken &&
      ownerToken !== 'offline-owner' &&
      ownerToken !== 'offline-staff' &&
      isOnlineBrowser()
    ) {
      try {
        const res = await fetch('/api/owner/billing-settle', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${ownerToken}`,
          },
          body: JSON.stringify({
            orderCount: saved.lastOrderCount,
            totalFee: saved.lastTotalFee,
            developerShare: saved.lastDeveloperShare,
            storeShare: saved.lastStoreShare,
            ownerNote: saved.ownerNote,
          }),
        });
        const parsed = await safeParseJsonResponse<{ settlement?: BillingSettlementRecord }>(res);
        if (res.ok && parsed.isJson && parsed.data?.settlement) {
          saved = parsed.data.settlement;
        }
      } catch {
        // Fallback to Firestore
      }
    }

    if (isFirebaseConfigured && isOnlineBrowser()) {
      saved = await upsertBillingSettlementInFirestore(saved);
    }
    return saved;
  },

  fetchDevBillingRecap: async (
    devToken: string,
    stores: StorePublicInfo[]
  ): Promise<{
    config: ServiceFeeConfig;
    groups: BillingGroupSummary[];
    billingPermissionDenied?: boolean;
  }> => {
    const safeStoresList = Array.isArray(stores) ? stores : [];
    const config = await dataRepository.getServiceFeeConfig().catch(() => normalizeServiceFeeConfig());
    const ordersByStore: Record<number, SalesOrderRecord[]> = {};
    let settlements: BillingSettlementRecord[] = [];
    let billingPermissionDenied = false;

    if (devToken && isOnlineBrowser() && isFirebaseConfigured) {
      settlements = await listAllBillingSettlementsFromFirestore((_err, isPerm) => {
        if (isPerm) billingPermissionDenied = true;
      }).catch(() => []);
      await Promise.all(
        safeStoresList.map(async (st) => {
          ordersByStore[st.id] = await fetchStoreOrdersFromFirestore(st.id).catch(() => []);
        })
      );
    }

    if (devToken && devToken !== 'offline-dev' && isOnlineBrowser()) {
      try {
        const res = await fetch('/api/dev/billing-recap', {
          headers: { Authorization: `Bearer ${devToken}` },
        });
        const parsed = await safeParseJsonResponse<{
          config?: ServiceFeeConfig;
          groups?: BillingGroupSummary[];
        }>(res);
        if (res.ok && parsed.isJson && Array.isArray(parsed.data?.groups)) {
          const clientGroups = dataRepository.buildClientBillingRecapGroups(
            safeStoresList,
            ordersByStore,
            settlements,
            config
          );
          // Merge server & Firestore counts so whichever has more live orders wins
          const byRoot = new Map<number, BillingGroupSummary>();
          for (const g of parsed.data.groups) {
            byRoot.set(g.rootStoreId, g);
          }
          for (const cg of clientGroups) {
            const sg = byRoot.get(cg.rootStoreId);
            if (!sg || cg.totalTransactions >= sg.totalTransactions) {
              byRoot.set(cg.rootStoreId, cg);
            }
          }
          return {
            config: parsed.data.config || config,
            groups: Array.from(byRoot.values()).sort(
              (a, b) => b.daysElapsed - a.daysElapsed || b.totalServiceFee - a.totalServiceFee
            ),
            billingPermissionDenied,
          };
        }
      } catch {
        // Fallback to Firestore client aggregation
      }
    }

    return {
      config,
      groups: dataRepository.buildClientBillingRecapGroups(
        safeStoresList,
        ordersByStore,
        settlements,
        config
      ),
      billingPermissionDenied,
    };
  },

  verifyDevBillingSettlement: async (
    rootStoreId: number,
    storeId: number,
    devToken: string,
    action: 'mark_paid' | 'reopen',
    summary: {
      totalTransactions: number;
      totalServiceFee: number;
      totalDeveloperShare: number;
      totalStoreShare: number;
      ownerNote?: string;
      confirmedAt?: string | null;
      settledUntilAt?: string;
    }
  ): Promise<BillingSettlementRecord> => {
    const nowIso = new Date().toISOString();
    let saved: BillingSettlementRecord = {
      id: `root_${rootStoreId}`,
      rootStoreId,
      storeId,
      status: action === 'mark_paid' ? 'paid' : 'unpaid',
      settledUntilAt:
        action === 'mark_paid' ? nowIso : summary.settledUntilAt || '',
      lastOrderCount: Math.max(0, Math.round(summary.totalTransactions)),
      lastTotalFee: Math.max(0, Math.round(summary.totalServiceFee)),
      lastDeveloperShare: Math.max(0, Math.round(summary.totalDeveloperShare)),
      lastStoreShare: Math.max(0, Math.round(summary.totalStoreShare)),
      ownerNote: (summary.ownerNote || '').trim().slice(0, 300),
      confirmedAt: summary.confirmedAt || (action === 'mark_paid' ? nowIso : null),
      verifiedAt: action === 'mark_paid' ? nowIso : null,
      updatedAt: nowIso,
    };

    if (devToken && devToken !== 'offline-dev' && isOnlineBrowser()) {
      try {
        const res = await fetch('/api/dev/billing-settle', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${devToken}`,
          },
          body: JSON.stringify({ rootStoreId, action }),
        });
        const parsed = await safeParseJsonResponse<{ settlement?: BillingSettlementRecord }>(res);
        if (res.ok && parsed.isJson && parsed.data?.settlement) {
          saved = parsed.data.settlement;
        }
      } catch {
        // Fallback to Firestore
      }
    }

    if (isFirebaseConfigured && isOnlineBrowser()) {
      saved = await upsertBillingSettlementInFirestore(saved);
    }
    return saved;
  },
};
