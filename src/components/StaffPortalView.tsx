import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import babyBackdropImg from '../assets/images/baby_products_backdrop_1795885897672.jpg';
import {
  ArrowLeft,
  BarChart3,
  Camera,
  Check,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Film,
  Filter,
  FolderKanban,
  HardDrive,
  History,
  Inbox,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Package,
  PackageCheck,
  Paintbrush,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import {
  CATEGORY_MAP,
  formatDateId,
  formatRupiah,
} from '../constants/categories';
import { dataRepository } from '../services/dataRepository';
import { isFirebaseConfigured } from '../services/firebase';
import {
  ensureCredentialVerifierSyncedInFirestore,
  fetchStoreCredentialVerifierFromFirestore,
  fetchStoreProductsFromFirestore,
  findStoreByLoginUserIdInFirestore,
  isTrialStore,
  subscribeStoreOrdersInFirestore,
  subscribeStoreProductsInFirestore,
  upsertStoreInFirestore,
  verifySaltedVerifierHash,
} from '../services/firestoreSync';
import { upsertDeviceSaleOrder } from '../storage/deviceStoreDb';
import {
  formatIndonesianDateLabel,
  getActiveIndonesianHolidayTheme,
} from '../utils/indonesianHolidays';
import type {
  AIStaffLookupResult,
  CategorySlug,
  DiscountType,
  PriceTier,
  ProductRecord,
  SalesOrderRecord,
  StoreCategoryRecord,
  StorePublicInfo,
} from '../types';
import { PeekingBaby3D, TierBadgeIcon } from './MockupIcons';
import { OwnerDashboardView } from './OwnerDashboardView';
import { ProductVisual } from './ProductVisual';
import {
  ConnectPrinterBar,
  StaffIncomingOrdersView,
  StaffOrderHistoryView,
} from './StaffOrdersPanel';
import { TrialInfoBadge } from './TrialInfoBadge';
import { VideoAdsManager } from './VideoAdsManager';

import {
  dispatchLocalStoreSync,
  STORE_SYNC_WINDOW_EVENT,
  subscribeToStoreEvents,
  type StoreSyncEvent,
} from '../utils/storeSync';

interface StaffPortalViewProps {
  selectedStore: StorePublicInfo | null;
  isTrialMode?: boolean;
  initialOwnerAuth?: { store: StorePublicInfo; token: string } | null;
  initialTrialAuth?: { store: StorePublicInfo; token: string } | null;
  onClearInitialOwnerAuth?: () => void;
  onBackHome: () => void;
  onStoreAuthenticated?: (store: StorePublicInfo) => void;
  onAdsChanged?: () => void;
  onBackgroundChanged?: (dataUrl: string) => void;
}

type StaffTab =
  | 'products'
  | 'inventory'
  | 'incoming'
  | 'priority'
  | 'history'
  | 'dashboard'
  | 'ads'
  | 'background';

const TIER_LABELS: Record<PriceTier, { label: string }> = {
  GOLD: { label: 'Gold' },
  PLATINUM: { label: 'Platinum' },
  PREMIUM: { label: 'Premium' },
};

interface ProductFormState {
  id?: number;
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
  aiPriceTier: PriceTier | '';
  competitorPriceNote: string;
  primaryPhotoUrl: string;
  frontPackagingUrl: string;
  backPackagingUrl: string;
  originalPrice: string;
  discountType: DiscountType;
  discountValue: string;
  stockQty: string;
}

const EMPTY_FORM: ProductFormState = {
  categorySlug: 'susu-bayi',
  name: '',
  brand: '',
  variant: '',
  sizeVolume: '',
  barcode: '',
  description: '',
  composition: '',
  specifications: '',
  benefits: '',
  usageInstructions: '',
  ageRecommendation: '',
  verifiedSource: '',
  aiVerified: false,
  aiPriceTier: '',
  competitorPriceNote: '',
  primaryPhotoUrl: '',
  frontPackagingUrl: '',
  backPackagingUrl: '',
  originalPrice: '',
  discountType: 'none',
  discountValue: '0',
  stockQty: '',
};

interface InventoryEditRow {
  originalPrice: string;
  discountType: DiscountType;
  discountValue: string;
  stock: string;
  saving?: boolean;
}

async function prepareProductUploadImages(
  file: File
): Promise<{ displayDataUrl: string; aiDataUrl: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Format gambar tidak valid.'));
    };
    img.onload = () => {
      try {
        const renderScaled = (maxDim: number, quality: number): string => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) return '';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL('image/jpeg', quality);
        };
        const displayDataUrl = renderScaled(800, 0.78);
        const aiDataUrl = renderScaled(448, 0.62) || displayDataUrl;
        resolve({ displayDataUrl, aiDataUrl });
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.src = objectUrl;
  });
}

async function compressImageFileToDataUrl(file: File): Promise<string> {
  const { displayDataUrl } = await prepareProductUploadImages(file);
  return displayDataUrl;
}

async function compressBackgroundToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar background.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar background tidak valid.'));
      img.onload = () => {
        const maxDim = 1920;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function isRealValue(val: string | undefined): val is string {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  return (
    lower !== 'belum ditemukan' &&
    lower !== 'tidak terdeteksi' &&
    lower !== 'tidak diketahui' &&
    lower !== 'n/a' &&
    lower !== '-'
  );
}

function isServerSyncToken(token: string | null): token is string {
  return Boolean(token && token !== 'offline-staff' && token !== 'offline-owner');
}

function formatDiscountSummary(p: ProductRecord): string | null {
  if (!p.originalPrice || p.originalPrice <= p.storePrice) return null;
  const savings = p.originalPrice - p.storePrice;
  if (p.discountType === 'percent' && p.discountValue && p.discountValue > 0) {
    return `-${Math.round(p.discountValue)}%`;
  }
  return `-${formatRupiah(savings)}`;
}

export const StaffPortalView: React.FC<StaffPortalViewProps> = ({
  selectedStore: _selectedStore,
  isTrialMode = false,
  initialOwnerAuth = null,
  initialTrialAuth = null,
  onClearInitialOwnerAuth,
  onBackHome,
  onStoreAuthenticated,
  onAdsChanged,
  onBackgroundChanged,
}) => {
  const initialSessionAuth = initialOwnerAuth || initialTrialAuth;
  // In-memory tokens ONLY (never localStorage/sessionStorage)
  const [staffToken, setStaffToken] = useState<string | null>(() =>
    initialSessionAuth ? initialSessionAuth.token : null
  );
  const [ownerToken, setOwnerToken] = useState<string | null>(() =>
    initialSessionAuth ? initialSessionAuth.token : null
  );
  const [loggedInStore, setLoggedInStore] = useState<StorePublicInfo | null>(() =>
    initialSessionAuth ? initialSessionAuth.store : null
  );
  const [userIdInput, setUserIdInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Separate Menu Owner login state inside 'dashboard' tab
  const [ownerUserIdInput, setOwnerUserIdInput] = useState('');
  const [ownerPasswordInput, setOwnerPasswordInput] = useState('');
  const [showOwnerPassword, setShowOwnerPassword] = useState(false);
  const [ownerAuthError, setOwnerAuthError] = useState('');
  const [ownerAuthLoading, setOwnerAuthLoading] = useState(false);

  // Owner: Edit Password Login Pegawai Toko
  const [newStaffPasswordInput, setNewStaffPasswordInput] = useState('');
  const [confirmStaffPasswordInput, setConfirmStaffPasswordInput] = useState('');
  const [showNewStaffPassword, setShowNewStaffPassword] = useState(false);
  const [savingStaffPassword, setSavingStaffPassword] = useState(false);
  const [staffPasswordMsg, setStaffPasswordMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const [customBackgroundUrl, setCustomBackgroundUrl] = useState('');
  const [savingBackground, setSavingBackground] = useState(false);

  const [activeTab, setActiveTab] = useState<StaffTab>(() =>
    initialOwnerAuth ? 'dashboard' : 'products'
  );
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [staffCategories, setStaffCategories] = useState<StoreCategoryRecord[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [selectedBrandFilter, setSelectedBrandFilter] = useState<string>('ALL');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<'ALL' | CategorySlug>('ALL');
  const [bannerMessage, setBannerMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [incomingOrders, setIncomingOrders] = useState<SalesOrderRecord[]>([]);
  const [loadingIncomingOrders, setLoadingIncomingOrders] = useState(false);
  const [historyRefreshSignal, setHistoryRefreshSignal] = useState(0);

  // Quick inventory inline edits
  const [inventoryEdits, setInventoryEdits] = useState<Record<number, InventoryEditRow>>({});

  // Quick 1-click Photo + AI update per product card
  const [quickUpdatingId, setQuickUpdatingId] = useState<number | null>(null);

  // Product Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [brandSelectMode, setBrandSelectMode] = useState<'existing' | 'new'>('existing');
  const [savingProduct, setSavingProduct] = useState(false);

  // Manual "Bantuan AI" status (hanya mengisi keterangan, anjuran usia & bahan produk)
  const [aiLookupLoading, setAiLookupLoading] = useState(false);
  const [aiTierLoading, setAiTierLoading] = useState(false);
  const [modalNotice, setModalNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const aiPhotoDraftRef = useRef<
    Partial<Record<'primaryPhotoUrl' | 'frontPackagingUrl' | 'backPackagingUrl', string>>
  >({});

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<ProductRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Per-device storage metrics & backup
  const [storageSummary, setStorageSummary] = useState<{
    productCount: number;
    videoCount: number;
    bannerCount: number;
    usedMB: number;
    quotaMB: number;
  } | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  useEffect(() => {
    if (initialOwnerAuth) {
      setStaffToken(initialOwnerAuth.token);
      setOwnerToken(initialOwnerAuth.token);
      setLoggedInStore(initialOwnerAuth.store);
      setActiveTab('dashboard');
    } else if (initialTrialAuth) {
      setStaffToken(initialTrialAuth.token);
      setOwnerToken(initialTrialAuth.token);
      setLoggedInStore(initialTrialAuth.store);
      setActiveTab('products');
    }
  }, [initialOwnerAuth, initialTrialAuth]);

  const handleUnauthorized = useCallback(() => {
    setStaffToken(null);
    setOwnerToken(null);
    setLoggedInStore(null);
    setIncomingOrders([]);
    onClearInitialOwnerAuth?.();
    setAuthError('Sesi berakhir atau masa langganan toko tidak aktif.');
  }, [onClearInitialOwnerAuth]);

  useEffect(() => {
    if (!loggedInStore?.id) {
      setCustomBackgroundUrl('');
      return;
    }
    dataRepository
      .getCustomBackground(loggedInStore.id)
      .then((url) => setCustomBackgroundUrl(url))
      .catch(() => setCustomBackgroundUrl(''));
  }, [loggedInStore?.id]);

  const loadProducts = useCallback(
    async (storeIdToLoad?: number) => {
      const targetStoreId = storeIdToLoad ?? loggedInStore?.id;
      if (!targetStoreId) return;
      setLoadingProducts(true);
      try {
        const [list, summary] = await Promise.all([
          dataRepository.listProducts(targetStoreId, { includeInactive: true }),
          dataRepository.getStorageSummary(targetStoreId),
        ]);
        const cats = await dataRepository.listCategoriesForStaff(targetStoreId, list);
        setProducts(list);
        setStaffCategories(cats);
        setStorageSummary(summary);
        const nextEdits: Record<number, InventoryEditRow> = {};
        for (const p of list) {
          const orig = p.originalPrice && p.originalPrice > 0 ? p.originalPrice : p.storePrice;
          nextEdits[p.id] = {
            originalPrice: String(orig),
            discountType: p.discountType || 'none',
            discountValue: String(p.discountValue || 0),
            stock: String(p.stockQty),
          };
        }
        setInventoryEdits(nextEdits);
      } catch (err: any) {
        setBannerMessage({
          type: 'err',
          text: err?.message || 'Gagal memuat produk dari penyimpanan perangkat.',
        });
      } finally {
        setLoadingProducts(false);
      }
    },
    [loggedInStore?.id]
  );

  const loadIncomingOrders = useCallback(
    async (storeIdToLoad?: number, tokenOverride?: string | null) => {
      const targetStoreId = storeIdToLoad ?? loggedInStore?.id;
      const tokenToUse = tokenOverride ?? staffToken;
      if (!targetStoreId) return;
      setLoadingIncomingOrders(true);
      try {
        const list = await dataRepository.listIncomingOrders(targetStoreId, {
          staffToken: tokenToUse || undefined,
        });
        setIncomingOrders(list);
      } catch {
        // Keep current list on transient offline error
      } finally {
        setLoadingIncomingOrders(false);
      }
    },
    [loggedInStore?.id, staffToken]
  );

  useEffect(() => {
    if (staffToken && loggedInStore) {
      loadProducts(loggedInStore.id);
      loadIncomingOrders(loggedInStore.id, staffToken);
    }
  }, [staffToken, loggedInStore, loadProducts, loadIncomingOrders]);

  useEffect(() => {
    if (
      (activeTab === 'incoming' || activeTab === 'priority') &&
      staffToken &&
      loggedInStore
    ) {
      loadIncomingOrders(loggedInStore.id, staffToken);
    }
  }, [activeTab, staffToken, loggedInStore, loadIncomingOrders]);

  // Multi-device live sync inside Staff Portal (orders, priority orders, products, ads, background, store)
  useEffect(() => {
    if (!staffToken || !loggedInStore?.id) return;
    const storeId = loggedInStore.id;

    const handleSyncTopic = (topic: StoreSyncEvent['topic']) => {
      if (topic === 'orders') {
        void loadIncomingOrders(storeId, staffToken);
        setHistoryRefreshSignal((n) => n + 1);
      } else if (topic === 'products') {
        void loadProducts(storeId);
      } else if (topic === 'ads') {
        onAdsChanged?.();
      } else if (topic === 'background') {
        fetch(`/api/stores/${storeId}/background`)
          .then((res) => (res.ok ? res.json() : null))
          .then(async (data) => {
            if (data && typeof data.backgroundUrl === 'string') {
              setCustomBackgroundUrl(data.backgroundUrl);
              onBackgroundChanged?.(data.backgroundUrl);
              return;
            }
            const fallbackBg = await dataRepository.getCustomBackground(storeId).catch(() => '');
            setCustomBackgroundUrl(fallbackBg);
            onBackgroundChanged?.(fallbackBg);
          })
          .catch(async () => {
            const fallbackBg = await dataRepository.getCustomBackground(storeId).catch(() => '');
            setCustomBackgroundUrl(fallbackBg);
            onBackgroundChanged?.(fallbackBg);
          });
      }
    };

    const unsubscribeSse = subscribeToStoreEvents(storeId, (ev) => {
      handleSyncTopic(ev.topic);
    });

    const onLocalSync = (ev: Event) => {
      const detail = (ev as CustomEvent<StoreSyncEvent>).detail;
      if (!detail || detail.storeId !== storeId) return;
      handleSyncTopic(detail.topic);
    };
    window.addEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);

    let unsubFsOrders: () => void = () => {};
    let unsubFsProducts: () => void = () => {};
    if (isFirebaseConfigured && !isTrialStore(loggedInStore)) {
      unsubFsOrders = subscribeStoreOrdersInFirestore(storeId, (remoteOrders) => {
        if (remoteOrders.length === 0) return;
        void Promise.all(
          remoteOrders.map((order) =>
            upsertDeviceSaleOrder({ ...order, storeId, store_id: storeId }).catch(() => null)
          )
        ).then(() => {
          void loadIncomingOrders(storeId, staffToken);
          setHistoryRefreshSignal((n) => n + 1);
        });
      });

      let hadRemoteProducts = false;
      unsubFsProducts = subscribeStoreProductsInFirestore(storeId, (remoteProducts) => {
        if (remoteProducts.length > 0 || hadRemoteProducts) {
          hadRemoteProducts = true;
          void dataRepository
            .syncProductsSnapshot(storeId, remoteProducts)
            .then(() => {
              void loadProducts(storeId);
            })
            .catch(() => {});
        }
      });
    }

    const pollTimer =
      activeTab === 'incoming' || activeTab === 'priority'
        ? window.setInterval(() => {
            void loadIncomingOrders(storeId, staffToken);
          }, 15000)
        : null;

    return () => {
      unsubscribeSse();
      unsubFsOrders();
      unsubFsProducts();
      window.removeEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);
      if (pollTimer) window.clearInterval(pollTimer);
    };
  }, [
    staffToken,
    loggedInStore?.id,
    loggedInStore?.isTrial,
    activeTab,
    loadIncomingOrders,
    loadProducts,
    onAdsChanged,
    onBackgroundChanged,
  ]);

  const regularIncomingOrders = useMemo(
    () =>
      incomingOrders.filter(
        (o) => !o.isPriorityOrder && (Number(o.priorityFee) || 0) <= 0
      ),
    [incomingOrders]
  );

  const priorityIncomingOrders = useMemo(
    () =>
      incomingOrders.filter(
        (o) => Boolean(o.isPriorityOrder) || (Number(o.priorityFee) || 0) > 0
      ),
    [incomingOrders]
  );

  // Cascading Brand -> Category maps derived from store products (all scoped to active store_id)
  const brandCatalogMeta = useMemo(() => {
    const brandMap = new Map<
      string,
      { label: string; count: number; categories: Map<CategorySlug, number> }
    >();
    const allCategoryCounts = new Map<CategorySlug, number>();

    for (const p of products) {
      const cleanBrand = (p.brand || '').trim() || 'Lainnya';
      const key = cleanBrand.toLowerCase();
      let entry = brandMap.get(key);
      if (!entry) {
        entry = { label: cleanBrand, count: 0, categories: new Map() };
        brandMap.set(key, entry);
      }
      entry.count += 1;
      entry.categories.set(p.categorySlug, (entry.categories.get(p.categorySlug) || 0) + 1);
      allCategoryCounts.set(p.categorySlug, (allCategoryCounts.get(p.categorySlug) || 0) + 1);
    }

    const brands = Array.from(brandMap.entries())
      .map(([key, info]) => ({ key, ...info }))
      .sort((a, b) => a.label.localeCompare(b.label, 'id'));

    return { brandMap, brands, allCategoryCounts };
  }, [products]);

  const availableCategoriesForSelectedBrand = useMemo(() => {
    if (selectedBrandFilter === 'ALL') {
      return staffCategories.map((c) => ({
        ...c,
        count: brandCatalogMeta.allCategoryCounts.get(c.slug) ?? c.productCount,
      }));
    }
    const brandInfo = brandCatalogMeta.brandMap.get(selectedBrandFilter.toLowerCase());
    if (!brandInfo) return [];
    return staffCategories
      .filter((c) => (brandInfo.categories.get(c.slug) || 0) > 0)
      .map((c) => ({
        ...c,
        count: brandInfo.categories.get(c.slug) || 0,
      }));
  }, [selectedBrandFilter, brandCatalogMeta, staffCategories]);

  useEffect(() => {
    if (selectedBrandFilter === 'ALL') return;
    const stillValidBrand = brandCatalogMeta.brandMap.has(selectedBrandFilter.toLowerCase());
    if (!stillValidBrand) {
      setSelectedBrandFilter('ALL');
      setSelectedCategoryFilter('ALL');
      return;
    }
    if (selectedCategoryFilter !== 'ALL') {
      const brandInfo = brandCatalogMeta.brandMap.get(selectedBrandFilter.toLowerCase());
      if (!brandInfo?.categories.has(selectedCategoryFilter)) {
        setSelectedCategoryFilter('ALL');
      }
    }
  }, [selectedBrandFilter, selectedCategoryFilter, brandCatalogMeta]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleanUid = userIdInput.trim();
    if (!cleanUid || !passwordInput) {
      setAuthError('User ID toko dan password wajib diisi.');
      return;
    }
    setAuthLoading(true);
    try {
      const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (isOnlineNow) {
        try {
          const staffRes = await fetch('/api/staff/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: cleanUid, password: passwordInput }),
          });
          const staffData = await staffRes.json();

          if (staffRes.ok && staffData?.store) {
            const boundStore = await dataRepository.bindActiveStore(
              staffData.store as StorePublicInfo
            );
            await dataRepository.saveOfflineStoreVerifier(boundStore, passwordInput);
            if (isFirebaseConfigured && !isTrialStore(boundStore)) {
              await upsertStoreInFirestore(boundStore).catch(() => {});
              await ensureCredentialVerifierSyncedInFirestore(
                boundStore,
                'staff',
                cleanUid,
                passwordInput
              ).catch(() => {});
              const fsProducts = await fetchStoreProductsFromFirestore(boundStore.id).catch(
                () => []
              );
              if (fsProducts.length > 0) {
                await dataRepository.syncProductsSnapshot(boundStore.id, fsProducts).catch(
                  () => {}
                );
              }
            }
            setStaffToken(String(staffData.token));
            setOwnerToken(null);
            setLoggedInStore(boundStore);
            setActiveTab('products');
            setPasswordInput('');
            onStoreAuthenticated?.(boundStore);
            return;
          }

          // Allow entering directly with Owner User ID & Password from Pengembang
          const ownerRes = await fetch('/api/owner/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: cleanUid, password: passwordInput }),
          });
          const ownerData = await ownerRes.json();
          if (ownerRes.ok && ownerData?.store) {
            const boundStore = await dataRepository.bindActiveStore(
              ownerData.store as StorePublicInfo
            );
            await dataRepository.saveOfflineOwnerVerifier(boundStore, cleanUid, passwordInput);
            if (isFirebaseConfigured && !isTrialStore(boundStore)) {
              await upsertStoreInFirestore(boundStore).catch(() => {});
              await ensureCredentialVerifierSyncedInFirestore(
                boundStore,
                'owner',
                cleanUid,
                passwordInput
              ).catch(() => {});
              const fsProducts = await fetchStoreProductsFromFirestore(boundStore.id).catch(
                () => []
              );
              if (fsProducts.length > 0) {
                await dataRepository.syncProductsSnapshot(boundStore.id, fsProducts).catch(
                  () => {}
                );
              }
            }
            setStaffToken(String(ownerData.token));
            setOwnerToken(String(ownerData.token));
            setLoggedInStore(boundStore);
            setActiveTab('dashboard');
            setPasswordInput('');
            onStoreAuthenticated?.(boundStore);
            return;
          }

          // Multi-device Firestore fallback (handles stores created on other instances or Owner-updated staff password)
          if (
            isFirebaseConfigured &&
            cleanUid !== '280308' &&
            cleanUid.toLowerCase() !== 'trial account'
          ) {
            const fsMatch = await findStoreByLoginUserIdInFirestore(cleanUid);
            if (fsMatch && !isTrialStore(fsMatch.store)) {
              const fsVerifier = await fetchStoreCredentialVerifierFromFirestore(
                fsMatch.store.id,
                fsMatch.matchedRole
              );
              if (fsVerifier && (await verifySaltedVerifierHash(passwordInput, fsVerifier))) {
                if (!fsMatch.store.isActive || !fsMatch.store.isSubscriptionValid) {
                  throw new Error(
                    fsMatch.store.blockReason ||
                      'Masa paket toko tidak aktif atau telah dinonaktifkan Pengembang.'
                  );
                }
                const boundStore = await dataRepository.bindActiveStore(fsMatch.store, {
                  seedFromServerIfEmpty: false,
                });
                const fsProducts = await fetchStoreProductsFromFirestore(boundStore.id).catch(
                  () => []
                );
                if (fsProducts.length > 0) {
                  await dataRepository.syncProductsSnapshot(boundStore.id, fsProducts).catch(
                    () => {}
                  );
                }
                if (fsMatch.matchedRole === 'owner') {
                  await dataRepository.saveOfflineOwnerVerifier(boundStore, cleanUid, passwordInput);
                  setStaffToken('offline-owner');
                  setOwnerToken('offline-owner');
                  setLoggedInStore(boundStore);
                  setActiveTab('dashboard');
                } else {
                  await dataRepository.saveOfflineStoreVerifier(boundStore, passwordInput);
                  setStaffToken('offline-staff');
                  setOwnerToken(null);
                  setLoggedInStore(boundStore);
                  setActiveTab('products');
                }
                setPasswordInput('');
                onStoreAuthenticated?.(boundStore);
                return;
              }
            }
          }

          throw new Error(staffData?.error || ownerData?.error || 'User ID atau password salah.');
        } catch (err: any) {
          const isNetErr =
            err instanceof TypeError ||
            String(err?.message || '')
              .toLowerCase()
              .includes('fetch');
          if (!isNetErr) throw err;
        }
      }

      const offlineStaff = await dataRepository.verifyOfflineStoreLogin(cleanUid, passwordInput);
      if (offlineStaff.ok && offlineStaff.store) {
        const boundOffline = await dataRepository.bindActiveStore(offlineStaff.store, {
          seedFromServerIfEmpty: false,
        });
        setStaffToken('offline-staff');
        setOwnerToken(null);
        setLoggedInStore(boundOffline);
        setActiveTab('products');
        setPasswordInput('');
        onStoreAuthenticated?.(boundOffline);
        return;
      }

      const offlineOwner = await dataRepository.verifyOfflineOwnerLogin(cleanUid, passwordInput);
      if (offlineOwner.ok && offlineOwner.store) {
        const boundOffline = await dataRepository.bindActiveStore(offlineOwner.store, {
          seedFromServerIfEmpty: false,
        });
        setStaffToken('offline-owner');
        setOwnerToken('offline-owner');
        setLoggedInStore(boundOffline);
        setActiveTab('dashboard');
        setPasswordInput('');
        onStoreAuthenticated?.(boundOffline);
        return;
      }

      throw new Error(
        offlineStaff.error ||
          offlineOwner.error ||
          'Gagal masuk dalam mode offline. Periksa User ID & Password Anda.'
      );
    } catch (err: any) {
      setAuthError(err?.message || 'Gagal masuk.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleOwnerUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedInStore) return;
    setOwnerAuthError('');
    const cleanUid = ownerUserIdInput.trim();
    if (!cleanUid || !ownerPasswordInput) {
      setOwnerAuthError('User ID dan Password Menu Owner wajib diisi.');
      return;
    }
    setOwnerAuthLoading(true);
    try {
      const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (isOnlineNow) {
        try {
          const res = await fetch('/api/owner/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              storeId: loggedInStore.id,
              userId: cleanUid,
              password: ownerPasswordInput,
            }),
          });
          const data = await res.json();
          if (res.ok) {
            await dataRepository.saveOfflineOwnerVerifier(
              loggedInStore,
              cleanUid,
              ownerPasswordInput
            );
            if (isFirebaseConfigured && !isTrialStore(loggedInStore)) {
              await upsertStoreInFirestore(loggedInStore).catch(() => {});
              await ensureCredentialVerifierSyncedInFirestore(
                loggedInStore,
                'owner',
                cleanUid,
                ownerPasswordInput
              ).catch(() => {});
            }
            setOwnerToken(String(data.token));
            setOwnerPasswordInput('');
            return;
          }

          if (isFirebaseConfigured && !isTrialStore(loggedInStore)) {
            const fsVerifier = await fetchStoreCredentialVerifierFromFirestore(
              loggedInStore.id,
              'owner'
            );
            if (
              fsVerifier &&
              fsVerifier.userId.trim().toLowerCase() === cleanUid.toLowerCase() &&
              (await verifySaltedVerifierHash(ownerPasswordInput, fsVerifier))
            ) {
              await dataRepository.saveOfflineOwnerVerifier(
                loggedInStore,
                cleanUid,
                ownerPasswordInput
              );
              setOwnerToken('offline-owner');
              setOwnerPasswordInput('');
              return;
            }
          }

          throw new Error(data.error || 'User ID atau Password Menu Owner tidak sesuai.');
        } catch (err: any) {
          const isNetErr =
            err instanceof TypeError ||
            String(err?.message || '')
              .toLowerCase()
              .includes('fetch');
          if (!isNetErr) throw err;
        }
      }

      const offlineOwner = await dataRepository.verifyOfflineOwnerLogin(
        cleanUid,
        ownerPasswordInput
      );
      if (!offlineOwner.ok || !offlineOwner.store || offlineOwner.store.id !== loggedInStore.id) {
        throw new Error(
          offlineOwner.error || 'Akun Menu Owner tidak cocok atau belum tersimpan di perangkat ini.'
        );
      }
      setOwnerToken('offline-owner');
      setOwnerPasswordInput('');
    } catch (err: any) {
      setOwnerAuthError(err?.message || 'Verifikasi akun Menu Owner gagal.');
    } finally {
      setOwnerAuthLoading(false);
    }
  };

  const openAddModal = () => {
    const preselectedBrand =
      selectedBrandFilter !== 'ALL'
        ? brandCatalogMeta.brandMap.get(selectedBrandFilter.toLowerCase())?.label || ''
        : '';
    const preselectedCategory: CategorySlug =
      selectedCategoryFilter !== 'ALL'
        ? selectedCategoryFilter
        : selectedBrandFilter !== 'ALL' && availableCategoriesForSelectedBrand.length > 0
          ? availableCategoriesForSelectedBrand[0].slug
          : 'susu-bayi';

    aiPhotoDraftRef.current = {};
    setForm({
      ...EMPTY_FORM,
      brand: preselectedBrand,
      categorySlug: preselectedCategory,
    });
    setBrandSelectMode(
      brandCatalogMeta.brands.length > 0
        ? !preselectedBrand ||
          brandCatalogMeta.brands.some(
            (b) => b.label.toLowerCase() === preselectedBrand.toLowerCase()
          )
          ? 'existing'
          : 'new'
        : 'new'
    );
    setModalNotice(null);
    setFormOpen(true);
  };

  const openEditModal = (p: ProductRecord) => {
    const origPrice = p.originalPrice && p.originalPrice > 0 ? p.originalPrice : p.storePrice;
    const isKnownBrand = brandCatalogMeta.brands.some(
      (b) => b.label.toLowerCase() === (p.brand || '').trim().toLowerCase()
    );
    aiPhotoDraftRef.current = {};
    setBrandSelectMode(isKnownBrand ? 'existing' : 'new');
    setForm({
      id: p.id,
      categorySlug: p.categorySlug,
      name: p.name,
      brand: p.brand,
      variant: p.variant,
      sizeVolume: p.sizeVolume,
      barcode: p.barcode,
      description: p.description,
      composition: p.composition,
      specifications: p.specifications,
      benefits: p.benefits,
      usageInstructions: p.usageInstructions,
      ageRecommendation: p.ageRecommendation,
      verifiedSource: p.verifiedSource,
      aiVerified: p.aiVerified,
      aiPriceTier: p.aiPriceTier || '',
      competitorPriceNote: p.competitorPriceNote || '',
      primaryPhotoUrl: p.primaryPhotoUrl,
      frontPackagingUrl: p.frontPackagingUrl,
      backPackagingUrl: p.backPackagingUrl,
      originalPrice: String(origPrice),
      discountType: p.discountType || 'none',
      discountValue: String(p.discountValue || 0),
      stockQty: String(p.stockQty),
    });
    setModalNotice(null);
    setFormOpen(true);
  };

  const runAILookupWithDraft = async (draft: ProductFormState) => {
    if (!staffToken) return;
    if (!isServerSyncToken(staffToken)) {
      setModalNotice({
        type: 'err',
        text: 'Anda masuk dalam mode offline. Silakan keluar lalu masuk kembali saat perangkat online untuk menggunakan Bantuan AI.',
      });
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setModalNotice({
        type: 'err',
        text: 'Perangkat sedang offline. Sambungkan internet untuk menggunakan Bantuan AI.',
      });
      return;
    }

    const hasPhoto = Boolean(
      draft.primaryPhotoUrl || draft.frontPackagingUrl || draft.backPackagingUrl
    );
    if (!draft.name.trim() && !draft.brand.trim() && !hasPhoto) {
      setModalNotice({
        type: 'err',
        text: 'Isi Nama Brand dan Nama Produk terlebih dahulu (atau upload foto produk) sebelum klik Bantuan AI.',
      });
      return;
    }

    const previewPrice = dataRepository.computeDiscountedPricing({
      originalPrice: Number(draft.originalPrice) || 0,
      discountType: draft.discountType,
      discountValue: Number(draft.discountValue) || 0,
    }).storePrice;

    setAiLookupLoading(true);
    setModalNotice(null);
    const startedAt = performance.now();
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);

    try {
      const isBase64Photo = (val: string | undefined): boolean =>
        Boolean(val && val.trim().startsWith('data:image/'));
      const rawPrimary = aiPhotoDraftRef.current.primaryPhotoUrl || draft.primaryPhotoUrl || '';
      const rawFront = aiPhotoDraftRef.current.frontPackagingUrl || draft.frontPackagingUrl || '';
      const rawBack = aiPhotoDraftRef.current.backPackagingUrl || draft.backPackagingUrl || '';

      const primaryPayload = isBase64Photo(rawPrimary) ? rawPrimary : '';
      const frontPayload = isBase64Photo(rawFront) ? rawFront : '';
      const backPayload = isBase64Photo(rawBack) ? rawBack : '';

      const res = await fetch('/api/ai/staff-lookup', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({
          name: draft.name,
          brand: draft.brand,
          variant: draft.variant,
          categorySlug: draft.categorySlug,
          barcode: draft.barcode,
          storePrice: previewPrice,
          primaryPhotoUrl: primaryPayload,
          frontPackagingUrl: frontPayload,
          backPackagingUrl: backPayload,
        }),
      });
      if (res.status === 401 || res.status === 403) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bantuan AI gagal mengisi keterangan produk.');
      const lookup = data.lookup as AIStaffLookupResult;
      const elapsedSec = Math.max(0.2, (performance.now() - startedAt) / 1000).toFixed(1);

      // Sesuai aturan manual: AI HANYA mengisi keterangan produk, anjuran pemakaian usia & bahan-bahan produk.
      // Brand, nama produk, kategori, harga, promo/diskon, dan stok tetap sesuai input manual pegawai.
      setForm((prev) => ({
        ...prev,
        description: isRealValue(lookup.description) ? lookup.description : prev.description,
        composition: isRealValue(lookup.composition) ? lookup.composition : prev.composition,
        specifications: isRealValue(lookup.specifications)
          ? lookup.specifications
          : prev.specifications,
        benefits: isRealValue(lookup.benefits) ? lookup.benefits : prev.benefits,
        usageInstructions: isRealValue(lookup.usageInstructions)
          ? lookup.usageInstructions
          : prev.usageInstructions,
        ageRecommendation: isRealValue(lookup.ageRecommendation)
          ? lookup.ageRecommendation
          : prev.ageRecommendation,
        verifiedSource: isRealValue(lookup.verifiedSourceSummary)
          ? lookup.verifiedSourceSummary
          : prev.verifiedSource,
        aiVerified: true,
      }));

      setModalNotice({
        type: 'ok',
        text: `Bantuan AI selesai dalam ${elapsedSec} detik! Keterangan produk, anjuran pemakaian usia, dan bahan-bahan produk sudah terisi. Brand, nama produk, harga & promo tetap sesuai isian manual Anda.`,
      });
    } catch (err: any) {
      const msg =
        err?.name === 'AbortError'
          ? 'Permintaan Bantuan AI melebihi batas waktu. Silakan klik tombol Bantuan AI lagi.'
          : err?.message || 'Gagal menjalankan Bantuan AI.';
      setModalNotice({
        type: 'err',
        text: msg,
      });
    } finally {
      window.clearTimeout(timeoutId);
      setAiLookupLoading(false);
    }
  };

  const handleFileUpload = async (
    field: 'primaryPhotoUrl' | 'frontPackagingUrl' | 'backPackagingUrl',
    file?: File
  ) => {
    if (!file) return;
    try {
      const { displayDataUrl, aiDataUrl } = await prepareProductUploadImages(file);
      aiPhotoDraftRef.current[field] = aiDataUrl;
      setForm((prev) => ({ ...prev, [field]: displayDataUrl }));
    } catch (err: any) {
      setModalNotice({ type: 'err', text: err?.message || 'Gagal mengunggah gambar.' });
    }
  };

  const handleQuickPhotoAIUpdate = async (product: ProductRecord, file?: File) => {
    if (!file || !staffToken) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setBannerMessage({
        type: 'err',
        text: 'Perangkat sedang offline. Sambungkan internet agar AI dapat memperbarui data dari foto.',
      });
      return;
    }

    setQuickUpdatingId(product.id);
    setBannerMessage(null);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);
    try {
      const { displayDataUrl: photoDataUrl, aiDataUrl } = await prepareProductUploadImages(file);

      const lookupRes = await fetch('/api/ai/staff-lookup', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({
          name: product.name,
          brand: product.brand,
          variant: product.variant,
          categorySlug: product.categorySlug,
          barcode: product.barcode,
          storePrice: product.storePrice,
          primaryPhotoUrl: aiDataUrl,
        }),
      });
      if (lookupRes.status === 401 || lookupRes.status === 403) {
        handleUnauthorized();
        return;
      }
      const lookupData = await lookupRes.json();
      if (!lookupRes.ok) throw new Error(lookupData.error || 'AI gagal membaca foto produk.');
      const lookup = lookupData.lookup as AIStaffLookupResult;

      const updatedPayload = {
        id: product.id,
        storeId: loggedInStore?.id ?? product.storeId,
        categorySlug: product.categorySlug,
        name: product.name || (isRealValue(lookup.name) ? lookup.name : ''),
        brand: product.brand || (isRealValue(lookup.brand) ? lookup.brand : ''),
        variant: product.variant || (isRealValue(lookup.variant) ? lookup.variant : ''),
        sizeVolume: isRealValue(lookup.sizeVolume) ? lookup.sizeVolume : product.sizeVolume,
        barcode: product.barcode,
        description: isRealValue(lookup.description) ? lookup.description : product.description,
        composition: isRealValue(lookup.composition) ? lookup.composition : product.composition,
        specifications: isRealValue(lookup.specifications)
          ? lookup.specifications
          : product.specifications,
        benefits: isRealValue(lookup.benefits) ? lookup.benefits : product.benefits,
        usageInstructions: isRealValue(lookup.usageInstructions)
          ? lookup.usageInstructions
          : product.usageInstructions,
        ageRecommendation: isRealValue(lookup.ageRecommendation)
          ? lookup.ageRecommendation
          : product.ageRecommendation,
        verifiedSource: isRealValue(lookup.verifiedSourceSummary)
          ? lookup.verifiedSourceSummary
          : product.verifiedSource,
        aiVerified: true,
        aiPriceTier: lookup.recommendedPriceTier || product.aiPriceTier || null,
        competitorPriceNote: lookup.competitorPriceNote || product.competitorPriceNote || '',
        primaryPhotoUrl: photoDataUrl,
        frontPackagingUrl: product.frontPackagingUrl,
        backPackagingUrl: product.backPackagingUrl,
        originalPrice:
          product.originalPrice && product.originalPrice > 0
            ? product.originalPrice
            : product.storePrice,
        discountType: product.discountType || 'none',
        discountValue: product.discountValue || 0,
        storePrice: product.storePrice,
        stockQty: product.stockQty,
      };
      const targetStoreId = loggedInStore?.id ?? product.store_id ?? product.storeId;
      const localSaved = await dataRepository.upsertProduct(targetStoreId, updatedPayload);

      if (
        isServerSyncToken(staffToken) &&
        (typeof navigator === 'undefined' || navigator.onLine !== false)
      ) {
        try {
          const putRes = await fetch(`/api/staff/products/${product.id}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${staffToken}`,
            },
            body: JSON.stringify(updatedPayload),
          });
          if (putRes.status === 404) {
            const postRes = await fetch('/api/staff/products', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${staffToken}`,
              },
              body: JSON.stringify(updatedPayload),
            });
            if (postRes.ok) {
              const postData = await postRes.json();
              if (postData?.product) {
                await dataRepository.replaceProductRecord(
                  targetStoreId,
                  localSaved.id,
                  postData.product as ProductRecord
                );
              }
            }
          }
        } catch {
          // Offline safe: IndexedDB + localStorage repository remains authoritative
        }
      }

      setBannerMessage({
        type: 'ok',
        text: `Foto & data "${product.name}" (bahan-bahan, usia pakai, manfaat, deskripsi) otomatis diperbarui AI.`,
      });
      await loadProducts(loggedInStore?.id);
    } catch (err: any) {
      const msg =
        err?.name === 'AbortError'
          ? 'Pembacaan gambar AI melebihi batas 5 detik. Silakan coba lagi dengan foto lebih jelas.'
          : err?.message || 'Gagal memperbarui produk dari foto.';
      setBannerMessage({
        type: 'err',
        text: msg,
      });
    } finally {
      window.clearTimeout(timeoutId);
      setQuickUpdatingId(null);
    }
  };

  const handleClassifyTierAI = async () => {
    if (!staffToken) return;
    if (!form.name.trim() || !form.brand.trim()) {
      setModalNotice({
        type: 'err',
        text: 'Upload foto produk atau isi Nama Produk & Brand terlebih dahulu.',
      });
      return;
    }
    const netPrice = dataRepository.computeDiscountedPricing({
      originalPrice: Number(form.originalPrice) || 0,
      discountType: form.discountType,
      discountValue: Number(form.discountValue) || 0,
    }).storePrice;

    setAiTierLoading(true);
    setModalNotice(null);
    try {
      const res = await fetch('/api/ai/classify-tier', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({
          name: form.name,
          brand: form.brand,
          categorySlug: form.categorySlug,
          sizeVolume: form.sizeVolume,
          storePrice: netPrice,
        }),
      });
      if (res.status === 401 || res.status === 403) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Klasifikasi tier AI gagal.');
      const cls = data.classification as {
        recommendedPriceTier: PriceTier;
        competitorPriceNote: string;
      };
      setForm((prev) => ({
        ...prev,
        aiPriceTier: cls.recommendedPriceTier,
        competitorPriceNote: cls.competitorPriceNote,
      }));
      setModalNotice({
        type: 'ok',
        text: `AI mengklasifikasikan produk ini ke kelompok ${cls.recommendedPriceTier}.`,
      });
    } catch (err: any) {
      setModalNotice({ type: 'err', text: err?.message || 'Gagal mengklasifikasikan tier harga.' });
    } finally {
      setAiTierLoading(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedInStore) return;

    if (!form.name.trim() || !form.brand.trim()) {
      setModalNotice({
        type: 'err',
        text: 'Upload foto produk atau lengkapi Nama Produk dan Nama Brand terlebih dahulu.',
      });
      return;
    }

    const pricing = dataRepository.computeDiscountedPricing({
      originalPrice: Number(form.originalPrice) || 0,
      discountType: form.discountType,
      discountValue: Number(form.discountValue) || 0,
    });

    setSavingProduct(true);
    setModalNotice(null);
    try {
      const isEdit = Boolean(form.id);
      const productPayload = {
        id: form.id,
        storeId: loggedInStore.id,
        categorySlug: form.categorySlug,
        name: form.name.trim(),
        brand: form.brand.trim(),
        variant: form.variant.trim(),
        sizeVolume: form.sizeVolume.trim(),
        barcode: form.barcode.trim(),
        description: form.description.trim(),
        composition: form.composition.trim(),
        specifications: form.specifications.trim(),
        benefits: form.benefits.trim(),
        usageInstructions: form.usageInstructions.trim(),
        ageRecommendation: form.ageRecommendation.trim(),
        verifiedSource: form.verifiedSource.trim(),
        aiVerified: form.aiVerified || Boolean(form.composition || form.description),
        aiPriceTier: form.aiPriceTier || null,
        competitorPriceNote: form.competitorPriceNote,
        primaryPhotoUrl: form.primaryPhotoUrl,
        frontPackagingUrl: form.frontPackagingUrl,
        backPackagingUrl: form.backPackagingUrl,
        originalPrice: pricing.originalPrice,
        discountType: pricing.discountType,
        discountValue: pricing.discountValue,
        storePrice: pricing.storePrice,
        stockQty: Math.max(0, Math.round(Number(form.stockQty) || 0)),
      };
      const localSaved = await dataRepository.upsertProduct(loggedInStore.id, productPayload);

      if (
        isServerSyncToken(staffToken) &&
        (typeof navigator === 'undefined' || navigator.onLine !== false)
      ) {
        try {
          if (isEdit && form.id) {
            const putRes = await fetch(`/api/staff/products/${form.id}`, {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${staffToken}`,
              },
              body: JSON.stringify(productPayload),
            });
            if (putRes.status === 404) {
              const postRes = await fetch('/api/staff/products', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${staffToken}`,
                },
                body: JSON.stringify(productPayload),
              });
              if (postRes.ok) {
                const postData = await postRes.json();
                if (postData?.product) {
                  await dataRepository.replaceProductRecord(
                    loggedInStore.id,
                    localSaved.id,
                    postData.product as ProductRecord
                  );
                }
              }
            }
          } else {
            const postRes = await fetch('/api/staff/products', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${staffToken}`,
              },
              body: JSON.stringify(productPayload),
            });
            if (postRes.ok) {
              const postData = await postRes.json();
              if (postData?.product) {
                await dataRepository.replaceProductRecord(
                  loggedInStore.id,
                  localSaved.id,
                  postData.product as ProductRecord
                );
              }
            }
          }
        } catch {
          // Offline safe: product remains saved in repository storage
        }
      }

      setFormOpen(false);
      setBannerMessage({
        type: 'ok',
        text: isEdit
          ? `Produk "${productPayload.name}" berhasil diperbarui & tayang di menu Konsumen.`
          : `Produk baru "${productPayload.name}" berhasil ditambahkan & tayang di menu Konsumen.`,
      });
      await loadProducts(loggedInStore.id);
    } catch (err: any) {
      setModalNotice({ type: 'err', text: err?.message || 'Gagal menyimpan produk ke perangkat.' });
    } finally {
      setSavingProduct(false);
    }
  };

  const handleSaveInventoryRow = async (productId: number) => {
    if (!loggedInStore) return;
    const entry = inventoryEdits[productId];
    if (!entry) return;
    setInventoryEdits((prev) => ({
      ...prev,
      [productId]: { ...prev[productId], saving: true },
    }));
    try {
      const pricing = dataRepository.computeDiscountedPricing({
        originalPrice: Number(entry.originalPrice) || 0,
        discountType: entry.discountType,
        discountValue: Number(entry.discountValue) || 0,
      });
      const nextStock = Math.max(0, Math.round(Number(entry.stock) || 0));

      const updated = await dataRepository.updateInventory(
        loggedInStore.id,
        productId,
        pricing.storePrice,
        nextStock,
        {
          originalPrice: pricing.originalPrice,
          discountType: pricing.discountType,
          discountValue: pricing.discountValue,
        }
      );
      if (!updated) throw new Error('Produk tidak ditemukan di perangkat.');

      if (
        isServerSyncToken(staffToken) &&
        (typeof navigator === 'undefined' || navigator.onLine !== false)
      ) {
        try {
          const patchRes = await fetch(`/api/staff/products/${productId}/inventory`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${staffToken}`,
            },
            body: JSON.stringify({
              originalPrice: pricing.originalPrice,
              discountType: pricing.discountType,
              discountValue: pricing.discountValue,
              storePrice: pricing.storePrice,
              stockQty: nextStock,
            }),
          });
          if (patchRes.status === 404) {
            const postRes = await fetch('/api/staff/products', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${staffToken}`,
              },
              body: JSON.stringify(updated),
            });
            if (postRes.ok) {
              const postData = await postRes.json();
              if (postData?.product) {
                await dataRepository.replaceProductRecord(
                  loggedInStore.id,
                  updated.id,
                  postData.product as ProductRecord
                );
              }
            }
          }
        } catch {
          // Offline safe
        }
      }

      setBannerMessage({
        type: 'ok',
        text: `Harga, diskon & stok "${updated.name}" diperbarui (${formatRupiah(updated.storePrice)} · Stok ${updated.stockQty}).`,
      });
      await loadProducts(loggedInStore.id);
    } catch (err: any) {
      setBannerMessage({ type: 'err', text: err?.message || 'Gagal memperbarui stok.' });
    }
  };

  const handleDeleteProduct = async () => {
    if (!loggedInStore || !deleteTarget) return;
    setDeleting(true);
    try {
      const targetId = deleteTarget.id;
      const ok = await dataRepository.deleteProduct(loggedInStore.id, targetId);
      if (!ok) throw new Error('Produk tidak ditemukan.');

      if (
        isServerSyncToken(staffToken) &&
        (typeof navigator === 'undefined' || navigator.onLine !== false)
      ) {
        fetch(`/api/staff/products/${targetId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${staffToken}` },
        }).catch(() => {});
      }

      setBannerMessage({ type: 'ok', text: `Produk "${deleteTarget.name}" telah dihapus dari perangkat.` });
      setDeleteTarget(null);
      await loadProducts(loggedInStore.id);
    } catch (err: any) {
      setBannerMessage({ type: 'err', text: err?.message || 'Gagal menghapus produk.' });
    } finally {
      setDeleting(false);
    }
  };

  const handleExportBackup = async () => {
    if (!loggedInStore) return;
    setBackupBusy(true);
    try {
      const jsonText = await dataRepository.exportStoreBackup(loggedInStore);
      const blob = new Blob([jsonText], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-${loggedInStore.userId}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBannerMessage({
        type: 'ok',
        text: `File backup data "${loggedInStore.name}" berhasil diunduh.`,
      });
    } catch (err: any) {
      setBannerMessage({ type: 'err', text: err?.message || 'Gagal mengekspor backup perangkat.' });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleImportBackup = async (file?: File) => {
    if (!file || !loggedInStore) return;
    setBackupBusy(true);
    try {
      const text = await file.text();
      const res = await dataRepository.importStoreBackup(loggedInStore, text);
      await loadProducts(loggedInStore.id);
      onAdsChanged?.();
      setBannerMessage({
        type: 'ok',
        text: `Backup berhasil dipulihkan ke perangkat: ${res.importedProducts} produk & ${res.importedAds} media iklan.`,
      });
    } catch (err: any) {
      setBannerMessage({ type: 'err', text: err?.message || 'Gagal memulihkan file backup.' });
    } finally {
      setBackupBusy(false);
    }
  };

  // --- AUTH GATE SCREEN ---
  if (!staffToken) {
    return (
      <main className="max-w-lg mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <div className="mb-4">
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[44px] px-4 py-2 rounded-full bg-white/95 border border-sky-200 hover:bg-[#F0F9FF] text-[#1E293B] font-bold text-sm inline-flex items-center gap-2 cursor-pointer shadow-[0_8px_20px_rgba(148,163,184,0.18)] btn-pastel-spring"
          >
            <ArrowLeft className="w-4 h-4 text-[#0284C7]" />
            Kembali ke Halaman Utama
          </button>
        </div>

        <div className="relative pt-14 animate-pastel-pop">
          <div className="flex justify-center pointer-events-none select-none relative z-20 -mb-7">
            <PeekingBaby3D className="w-40 h-auto drop-shadow-[0_10px_18px_rgba(125,211,252,0.45)] mascot-nod" />
          </div>

          <section className="relative z-10 bg-white/95 rounded-3xl border border-sky-200 overflow-hidden shadow-[0_20px_48px_rgba(148,163,184,0.22)]">
            <div className="bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-6 pt-8 pb-5 flex items-center gap-4 border-b border-sky-200">
              <div className="w-12 h-12 rounded-2xl bg-white/90 border border-sky-200 flex items-center justify-center shrink-0 shadow-xs">
                <Lock className="w-6 h-6 text-[#0284C7]" />
              </div>
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-extrabold leading-tight text-[#1E293B]">
                  Panel Pegawai &amp; Owner Toko
                </h1>
                <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
                  Masuk dengan User ID Pegawai Toko atau User ID Menu Owner
                </p>
              </div>
            </div>

            <div className="p-6 sm:p-7 space-y-6">
              <form onSubmit={handleLogin} className="space-y-4">
                {authError && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                    {authError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                    User ID (Pegawai Toko / Menu Owner)
                  </label>
                  <input
                    type="text"
                    value={userIdInput}
                    onChange={(e) => setUserIdInput(e.target.value)}
                    placeholder="Masukkan User ID"
                    autoComplete="off"
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:outline-none text-[#1E293B] font-mono bg-[#F8FAFC]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#0284C7] absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Masukkan Password"
                      className="w-full min-h-[48px] pl-11 pr-12 py-2.5 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:outline-none text-[#1E293B] bg-[#F8FAFC]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label="Tampilkan atau sembunyikan password"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full hover:bg-sky-100 flex items-center justify-center text-slate-500 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full min-h-[50px] px-6 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] font-extrabold text-sm cursor-pointer disabled:opacity-60 shadow-[0_8px_20px_rgba(125,211,252,0.34)] btn-pastel-spring"
                >
                  {authLoading ? 'Memverifikasi...' : 'Masuk'}
                </button>
              </form>

              <div className="pt-4 border-t border-sky-100">
                <p className="text-xs font-bold text-[#1E293B] mb-3">Fitur Pengelolaan Toko:</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-3 flex flex-col items-center text-center gap-1.5">
                    <span className="w-8 h-8 rounded-xl bg-[#BAE6FD] text-[#0369A1] flex items-center justify-center shadow-xs">
                      <Camera className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-bold text-[#1E293B] leading-tight">
                      Upload Foto Auto AI
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#ECFDF5] border border-emerald-200 p-3 flex flex-col items-center text-center gap-1.5">
                    <span className="w-8 h-8 rounded-xl bg-[#A7F3D0] text-emerald-800 flex items-center justify-center shadow-xs">
                      <Tag className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-bold text-[#1E293B] leading-tight">
                      Harga &amp; Diskon
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#EEF2FF] border border-indigo-200 p-3 flex flex-col items-center text-center gap-1.5">
                    <span className="w-8 h-8 rounded-xl bg-[#C7D2FE] text-indigo-800 flex items-center justify-center shadow-xs">
                      <PackageCheck className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-bold text-[#1E293B] leading-tight">
                      Update Stok
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#FFFDF5] border border-[#FDE68A] p-3 flex flex-col items-center text-center gap-1.5">
                    <span className="w-8 h-8 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shadow-xs">
                      <Edit3 className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-bold text-[#1E293B] leading-tight">
                      Brand &amp; Kategori
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-3 flex flex-col items-center text-center gap-1.5">
                    <span className="w-8 h-8 rounded-xl bg-[#BAE6FD] text-[#0369A1] flex items-center justify-center shadow-xs">
                      <FolderKanban className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-bold text-[#1E293B] leading-tight">
                      Iklan Berbayar
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#FAF5FF] border border-purple-200 p-3 flex flex-col items-center text-center gap-1.5">
                    <span className="w-8 h-8 rounded-xl bg-[#E9D5FF] text-purple-800 flex items-center justify-center shadow-xs">
                      <BarChart3 className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-bold text-[#1E293B] leading-tight">
                      Menu Owner
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    );
  }

  const filteredProducts = products.filter((p) => {
    if (selectedBrandFilter !== 'ALL') {
      const pBrandKey = ((p.brand || '').trim() || 'Lainnya').toLowerCase();
      if (pBrandKey !== selectedBrandFilter.toLowerCase()) return false;
    }
    if (selectedCategoryFilter !== 'ALL' && p.categorySlug !== selectedCategoryFilter) {
      return false;
    }
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.barcode.toLowerCase().includes(q) ||
      CATEGORY_MAP[p.categorySlug]?.name.toLowerCase().includes(q)
    );
  });

  const trialBadgeEnabled = Boolean(isTrialMode || loggedInStore?.isTrial);
  const canManageStoreAds = Boolean(loggedInStore?.isAdPackageValid || trialBadgeEnabled);

  const modalPricingPreview = dataRepository.computeDiscountedPricing({
    originalPrice: Number(form.originalPrice) || 0,
    discountType: form.discountType,
    discountValue: Number(form.discountValue) || 0,
  });
  const modalDiscountAmount = Math.max(
    0,
    modalPricingPreview.originalPrice - modalPricingPreview.storePrice
  );

  // Categories already used by the currently selected brand in the Add/Edit modal
  const modalBrandCategories = (() => {
    const cleanBrand = form.brand.trim().toLowerCase();
    if (!cleanBrand) return new Set<CategorySlug>();
    const meta = brandCatalogMeta.brandMap.get(cleanBrand);
    return new Set(meta ? Array.from(meta.categories.keys()) : []);
  })();

  const renderBrandCategoryFilterPanel = () => (
    <div className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 space-y-4 shadow-[0_14px_34px_rgba(148,163,184,0.16)]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#1E293B]">
          <Filter className="w-4 h-4 text-[#0284C7] shrink-0" />
          <span>Filter Terstruktur: Pilih Brand lalu Kategori Produk</span>
        </div>
        {(selectedBrandFilter !== 'ALL' ||
          selectedCategoryFilter !== 'ALL' ||
          searchFilter.trim()) && (
          <button
            type="button"
            onClick={() => {
              setSelectedBrandFilter('ALL');
              setSelectedCategoryFilter('ALL');
              setSearchFilter('');
            }}
            className="text-xs font-bold text-[#0284C7] hover:underline self-start md:self-auto cursor-pointer"
          >
            Reset Semua Filter
          </button>
        )}
      </div>

      {/* Step 1: Pilih Brand */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-[#475569]">1. Pilih Nama Brand</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedBrandFilter('ALL');
              setSelectedCategoryFilter('ALL');
            }}
            className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer btn-pastel-spring ${
              selectedBrandFilter === 'ALL'
                ? 'bg-[#7DD3FC] text-[#1E293B] border border-sky-300 shadow-xs'
                : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
            }`}
          >
            Semua Brand ({products.length})
          </button>
          {brandCatalogMeta.brands.map((b) => {
            const active = selectedBrandFilter.toLowerCase() === b.key;
            return (
              <button
                key={b.key}
                type="button"
                onClick={() => {
                  setSelectedBrandFilter(b.label);
                  setSelectedCategoryFilter('ALL');
                }}
                className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer btn-pastel-spring ${
                  active
                    ? 'bg-[#7DD3FC] text-[#1E293B] border border-sky-300 shadow-xs'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                {b.label} ({b.count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Kategori Produk (Otomatis Mengikuti Brand) */}
      <div className="space-y-2 pt-3 border-t border-sky-100">
        <p className="text-xs font-bold text-[#475569]">
          2. Pilih Kategori Produk{' '}
          {selectedBrandFilter !== 'ALL' ? `untuk Brand "${selectedBrandFilter}"` : '(Semua Brand)'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategoryFilter('ALL')}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer btn-pastel-spring ${
              selectedCategoryFilter === 'ALL'
                ? 'bg-[#A7F3D0] text-emerald-950 border border-emerald-300 shadow-xs'
                : 'bg-[#F8FAFC] border border-sky-200 text-[#1E293B] hover:bg-[#ECFDF5]'
            }`}
          >
            Semua Kategori
          </button>
          {availableCategoriesForSelectedBrand.map((cat) => {
            const active = selectedCategoryFilter === cat.slug;
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => setSelectedCategoryFilter(cat.slug)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer btn-pastel-spring ${
                  active
                    ? 'bg-[#A7F3D0] text-emerald-950 border border-emerald-300 shadow-xs'
                    : 'bg-[#F8FAFC] border border-sky-200 text-[#1E293B] hover:bg-[#ECFDF5]'
                }`}
              >
                {cat.name} ({cat.count})
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  // --- AUTHENTICATED WORKSPACE ---
  return (
    <main className="w-full max-w-7xl 2xl:max-w-[1680px] mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-12 py-6 sm:py-8 space-y-6">
      {/* Staff Top Toolbar */}
      <div className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 space-y-4 shadow-[0_14px_36px_rgba(148,163,184,0.18)]">
        {loggedInStore && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-sky-100 text-xs sm:text-sm">
            <p className="font-bold text-[#1E293B]">
              {loggedInStore.name}{' '}
              <span className="font-mono text-[#475569] font-normal">
                (Pegawai: {loggedInStore.userId}
                {loggedInStore.ownerUserId ? ` · Owner: ${loggedInStore.ownerUserId}` : ''})
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-emerald-700 font-semibold">
                Paket aktif s/d {formatDateId(loggedInStore.subscriptionEndAt)}
              </p>
              {canManageStoreAds && (
                <span className="text-xs font-bold text-[#0369A1] bg-[#E0F2FE] border border-sky-200 px-3 py-0.5 rounded-full">
                  Iklan Toko Aktif s/d {formatDateId(loggedInStore.adEndAt)}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <button
                type="button"
                onClick={() => setActiveTab('products')}
                className={`min-h-[44px] pl-4 pr-7 py-2 rounded-full text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-all btn-pastel-spring ${
                  activeTab === 'products'
                    ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-sky-300 text-[#1E293B] shadow-[0_6px_16px_rgba(125,211,252,0.3)]'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                <Package className="w-4 h-4" />
                Kelola Produk
              </button>
              <TrialInfoBadge
                enabled={trialBadgeEnabled}
                featureKey="staff_products"
                positionClass="-top-1.5 -right-1.5"
              />
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setActiveTab('inventory')}
                className={`min-h-[44px] pl-4 pr-7 py-2 rounded-full text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-all btn-pastel-spring ${
                  activeTab === 'inventory'
                    ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-sky-300 text-[#1E293B] shadow-[0_6px_16px_rgba(125,211,252,0.3)]'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                <Wallet className="w-4 h-4" />
                Harga, Diskon &amp; Stok
              </button>
              <TrialInfoBadge
                enabled={trialBadgeEnabled}
                featureKey="staff_inventory"
                positionClass="-top-1.5 -right-1.5"
              />
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setActiveTab('incoming')}
                className={`min-h-[44px] pl-4 pr-7 py-2 rounded-full text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-all btn-pastel-spring ${
                  activeTab === 'incoming'
                    ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-sky-300 text-[#1E293B] shadow-[0_6px_16px_rgba(125,211,252,0.3)]'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                <Inbox className="w-4 h-4" />
                Orderan Masuk
                <span
                  className={`font-mono text-xs font-extrabold tabular-nums px-2 py-0.5 rounded-full ${
                    activeTab === 'incoming'
                      ? 'bg-white/80 text-[#0369A1]'
                      : regularIncomingOrders.length > 0
                        ? 'bg-[#7DD3FC] text-[#1E293B]'
                        : 'bg-sky-100 text-[#475569]'
                  }`}
                >
                  {regularIncomingOrders.length}
                </span>
              </button>
              <TrialInfoBadge
                enabled={trialBadgeEnabled}
                featureKey="staff_incoming_orders"
                positionClass="-top-1.5 -right-1.5"
              />
            </div>

            <div className="relative">
              <button
                type="button"
                aria-disabled={trialBadgeEnabled}
                onClick={() => {
                  if (trialBadgeEnabled) {
                    setBannerMessage({
                      type: 'err',
                      text: 'Fitur Orderan Prioritas terkunci pada mode Trial Account.',
                    });
                    return;
                  }
                  setActiveTab('priority');
                }}
                className={`min-h-[44px] pl-4 pr-7 py-2 rounded-full text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap transition-all btn-pastel-spring ${
                  trialBadgeEnabled
                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                    : activeTab === 'priority'
                      ? 'bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] text-[#1E293B] border border-[#FCD34D] shadow-sm cursor-pointer'
                      : 'bg-[#FFFDF5] border border-[#FDE68A] text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer'
                }`}
              >
                {trialBadgeEnabled ? (
                  <Lock className="w-4 h-4 shrink-0" />
                ) : (
                  <Sparkles className="w-4 h-4 shrink-0" />
                )}
                Orderan Prioritas
                {!trialBadgeEnabled && (
                  <span
                    className={`font-mono text-xs font-extrabold tabular-nums px-2 py-0.5 rounded-full ${
                      activeTab === 'priority'
                        ? 'bg-white/80 text-[#92400E]'
                        : priorityIncomingOrders.length > 0
                          ? 'bg-[#FDE68A] text-[#78350F]'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                    }`}
                  >
                    {priorityIncomingOrders.length}
                  </span>
                )}
              </button>
              <TrialInfoBadge
                enabled={trialBadgeEnabled}
                featureKey="staff_priority_orders"
                positionClass="-top-1.5 -right-1.5"
              />
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`min-h-[44px] pl-4 pr-7 py-2 rounded-full text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-all btn-pastel-spring ${
                  activeTab === 'history'
                    ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-sky-300 text-[#1E293B] shadow-[0_6px_16px_rgba(125,211,252,0.3)]'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                <History className="w-4 h-4" />
                History Orderan
              </button>
              <TrialInfoBadge
                enabled={trialBadgeEnabled}
                featureKey="staff_order_history"
                positionClass="-top-1.5 -right-1.5"
              />
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`min-h-[44px] pl-4 pr-7 py-2 rounded-full text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-all btn-pastel-spring ${
                  activeTab === 'dashboard'
                    ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-sky-300 text-[#1E293B] shadow-[0_6px_16px_rgba(125,211,252,0.3)]'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                {ownerToken ? <ShieldCheck className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                Menu Owner
              </button>
              <TrialInfoBadge
                enabled={trialBadgeEnabled}
                featureKey="staff_owner"
                positionClass="-top-1.5 -right-1.5"
              />
            </div>

            {canManageStoreAds && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setActiveTab('ads')}
                  className={`min-h-[44px] pl-4 pr-7 py-2 rounded-full text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-all btn-pastel-spring ${
                    activeTab === 'ads'
                      ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-sky-300 text-[#1E293B] shadow-[0_6px_16px_rgba(125,211,252,0.3)]'
                      : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                  }`}
                >
                  <Film className="w-4 h-4" />
                  Iklan Berbayar
                </button>
                <TrialInfoBadge
                  enabled={trialBadgeEnabled}
                  featureKey="staff_ads"
                  positionClass="-top-1.5 -right-1.5"
                />
              </div>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setActiveTab('background')}
                className={`min-h-[44px] pl-4 pr-7 py-2 rounded-full text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-all btn-pastel-spring ${
                  activeTab === 'background'
                    ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-sky-300 text-[#1E293B] shadow-[0_6px_16px_rgba(125,211,252,0.3)]'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                <Paintbrush className="w-4 h-4" />
                Customize Background
              </button>
              <TrialInfoBadge
                enabled={trialBadgeEnabled}
                featureKey="staff_background"
                positionClass="-top-1.5 -right-1.5"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 self-end lg:self-auto">
            <button
              type="button"
              onClick={() => {
                setStaffToken(null);
                setOwnerToken(null);
                setLoggedInStore(null);
                setIncomingOrders([]);
                setUserIdInput('');
                setPasswordInput('');
                onClearInitialOwnerAuth?.();
                onBackHome();
              }}
              className="min-h-[44px] px-4 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap btn-pastel-spring"
            >
              <LogOut className="w-4 h-4 text-[#0284C7]" />
              Keluar ke Beranda
            </button>
          </div>
        </div>
      </div>

      {bannerMessage && (
        <div
          className={`p-4 rounded-2xl border text-sm flex items-center justify-between gap-3 shadow-sm ${
            bannerMessage.type === 'ok'
              ? 'bg-[#ECFDF5] border-emerald-200 text-emerald-950'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span>{bannerMessage.text}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loggedInStore && (
        <ConnectPrinterBar
          trialBadgeEnabled={trialBadgeEnabled}
          onNotice={setBannerMessage}
        />
      )}

      {/* TAB 1: KELOLA PRODUK */}
      {activeTab === 'products' && (
        <section className="space-y-4">
          {loggedInStore && (
            <div className="relative bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 pr-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-[0_14px_34px_rgba(148,163,184,0.16)]">
              <TrialInfoBadge
                enabled={trialBadgeEnabled}
                featureKey="staff_backup"
                positionClass="top-2.5 right-2.5"
              />
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-2xl bg-[#E0F2FE] border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
                  <HardDrive className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-[#1E293B]">
                    Penyimpanan Lokal Perangkat · {loggedInStore.name}
                  </p>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Semua produk, foto, harga, diskon, stok, laporan &amp; iklan toko tersimpan di
                    perangkat ini ({storageSummary?.productCount ?? products.length} produk
                    {storageSummary
                      ? ` · ${storageSummary.videoCount} video · ${storageSummary.bannerCount} banner · Terpakai ${storageSummary.usedMB} MB`
                      : ''}
                    ).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={handleExportBackup}
                  className="min-h-[40px] px-4 py-1.5 rounded-full border border-sky-200 bg-white hover:bg-[#F0F9FF] text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 btn-pastel-spring"
                >
                  <Download className="w-3.5 h-3.5 text-[#0284C7]" />
                  Simpan Backup
                </button>
                <label className="min-h-[40px] px-4 py-1.5 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring">
                  <Upload className="w-3.5 h-3.5 text-[#0284C7]" />
                  Pulihkan Backup
                  <input
                    type="file"
                    accept="application/json,.json"
                    disabled={backupBusy}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      handleImportBackup(f);
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          {/* Action Bar: Search & Add New */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Cari nama produk, merek, kategori, atau barcode..."
              className="w-full sm:w-80 lg:w-96 min-h-[48px] px-5 py-2.5 rounded-full bg-white/95 border border-sky-200 focus:border-[#38BDF8] focus:outline-none text-[#1E293B] text-sm shadow-[0_8px_20px_rgba(148,163,184,0.14)]"
            />
            <button
              type="button"
              onClick={openAddModal}
              className="min-h-[48px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer text-center leading-tight shrink-0 shadow-[0_8px_20px_rgba(125,211,252,0.34)] btn-pastel-spring"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Tambah Produk Baru (Upload Foto Auto AI)</span>
            </button>
          </div>

          {renderBrandCategoryFilterPanel()}

          {loadingProducts ? (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-10 text-center text-[#475569] shadow-sm">
              Memuat data produk...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-10 text-center space-y-3 shadow-sm">
              <p className="font-display font-bold text-[#1E293B]">
                Belum ada produk pada filter ini
              </p>
              <p className="text-sm text-[#475569]">
                Klik &ldquo;Tambah Produk Baru&rdquo;, isi brand, nama produk, harga &amp; promo secara
                manual, lalu klik &ldquo;Bantuan AI&rdquo; untuk mengisi keterangan, anjuran usia, dan
                bahan produk.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-5">
              {filteredProducts.map((p) => {
                const isQuickUpdating = quickUpdatingId === p.id;
                const tier = p.priceTier || p.aiPriceTier || 'PLATINUM';
                const discountBadge = formatDiscountSummary(p);

                return (
                  <article
                    key={p.id}
                    className="bg-white/95 rounded-3xl border border-sky-200 overflow-hidden flex flex-col justify-between hover:border-sky-300 transition-colors shadow-[0_12px_28px_rgba(148,163,184,0.16)]"
                  >
                    <div className="p-4 sm:p-5 flex gap-3.5 sm:gap-4">
                      <ProductVisual
                        categorySlug={p.categorySlug}
                        photoUrl={p.primaryPhotoUrl}
                        alt={p.name}
                        fit="contain"
                        className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl shrink-0 border border-sky-100"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs text-[#475569] truncate">
                            {p.brand} · {CATEGORY_MAP[p.categorySlug]?.name}
                          </p>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1E293B] shrink-0">
                            <TierBadgeIcon tier={tier} className="w-3.5 h-3.5" />
                            {TIER_LABELS[tier].label}
                          </span>
                        </div>
                        <h3 className="font-display font-bold text-[#1E293B] text-base leading-snug">
                          {p.name}
                        </h3>
                        <p className="text-xs text-[#475569] truncate">
                          {[p.variant || 'Standar', p.sizeVolume, p.ageRecommendation]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>

                        <div className="pt-1">
                          {discountBadge && p.originalPrice && (
                            <div className="flex items-center gap-1.5 text-xs">
                              <span className="font-mono text-slate-400 line-through tabular-nums">
                                {formatRupiah(p.originalPrice)}
                              </span>
                              <span className="font-bold text-rose-700">{discountBadge}</span>
                            </div>
                          )}
                          <p className="font-mono font-extrabold text-[#0369A1] tabular-nums">
                            {formatRupiah(p.storePrice)}{' '}
                            <span className="text-xs font-semibold text-[#475569]">
                              · Stok {p.stockQty}
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="px-4 py-3 bg-[#F0F9FF]/60 border-t border-sky-100 flex flex-wrap items-center justify-between gap-2">
                      <label
                        className={`min-h-[38px] px-3 py-1.5 rounded-full bg-[#E0F2FE] border border-sky-200 hover:bg-[#BAE6FD]/60 text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring ${
                          isQuickUpdating ? 'opacity-60 pointer-events-none' : ''
                        }`}
                      >
                        {isQuickUpdating ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Memproses Foto AI...
                          </>
                        ) : (
                          <>
                            <Camera className="w-3.5 h-3.5 text-[#0284C7]" />
                            Ganti Foto (Auto AI)
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={isQuickUpdating}
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            handleQuickPhotoAIUpdate(p, f);
                          }}
                        />
                      </label>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="min-h-[38px] px-3 py-1.5 rounded-full bg-white border border-sky-200 hover:bg-[#F0F9FF] text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#0284C7]" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="min-h-[38px] px-3 py-1.5 rounded-full bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: KELOLA HARGA, DISKON & STOK */}
      {activeTab === 'inventory' && (
        <section className="space-y-4">
          {renderBrandCategoryFilterPanel()}

          <div className="bg-white/95 rounded-3xl border border-sky-200 overflow-hidden shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
            <div className="px-6 py-4 border-b border-sky-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#1E293B]">
                  Kelola Harga, Diskon &amp; Stok Toko
                </h2>
                <p className="text-xs sm:text-sm text-[#475569]">
                  Atur harga normal, potongan diskon (% atau nominal Rp), dan jumlah stok langsung di
                  sini.
                </p>
              </div>
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Cari produk..."
                className="w-full sm:w-64 min-h-[42px] px-4 py-1.5 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:outline-none text-sm text-[#1E293B]"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F0F9FF] border-b border-sky-200 text-xs font-bold text-[#1E293B]">
                    <th className="py-3 px-4">Brand &amp; Produk</th>
                    <th className="py-3 px-4">Harga Normal (Rp)</th>
                    <th className="py-3 px-4">Diskon (% / Rp)</th>
                    <th className="py-3 px-4">Harga Akhir</th>
                    <th className="py-3 px-4">Stok</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100">
                  {filteredProducts.map((p) => {
                    const edit: InventoryEditRow = inventoryEdits[p.id] || {
                      originalPrice: String(
                        p.originalPrice && p.originalPrice > 0 ? p.originalPrice : p.storePrice
                      ),
                      discountType: p.discountType || 'none',
                      discountValue: String(p.discountValue || 0),
                      stock: String(p.stockQty),
                    };
                    const rowPricing = dataRepository.computeDiscountedPricing({
                      originalPrice: Number(edit.originalPrice) || 0,
                      discountType: edit.discountType,
                      discountValue: Number(edit.discountValue) || 0,
                    });

                    return (
                      <tr key={p.id} className="hover:bg-[#F0F9FF]/60">
                        <td className="py-3 px-4">
                          <p className="text-xs font-bold text-[#0284C7]">
                            {p.brand} · {CATEGORY_MAP[p.categorySlug]?.name}
                          </p>
                          <p className="font-bold text-[#1E293B]">{p.name}</p>
                          <p className="text-xs text-[#475569]">{p.sizeVolume || '-'}</p>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            min={0}
                            value={edit.originalPrice}
                            onChange={(e) =>
                              setInventoryEdits((prev) => ({
                                ...prev,
                                [p.id]: { ...edit, originalPrice: e.target.value },
                              }))
                            }
                            className="w-32 min-h-[40px] px-3 py-1.5 rounded-xl border border-sky-200 font-mono text-[#1E293B] tabular-nums focus:border-[#38BDF8] focus:outline-none"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <select
                              value={edit.discountType}
                              onChange={(e) =>
                                setInventoryEdits((prev) => ({
                                  ...prev,
                                  [p.id]: {
                                    ...edit,
                                    discountType: e.target.value as DiscountType,
                                  },
                                }))
                              }
                              className="min-h-[40px] px-2 py-1.5 rounded-xl border border-sky-200 text-xs bg-white font-bold text-[#1E293B]"
                            >
                              <option value="none">Tanpa</option>
                              <option value="percent">%</option>
                              <option value="nominal">Rp</option>
                            </select>
                            {edit.discountType !== 'none' && (
                              <input
                                type="number"
                                min={0}
                                max={edit.discountType === 'percent' ? 100 : undefined}
                                value={edit.discountValue}
                                onChange={(e) =>
                                  setInventoryEdits((prev) => ({
                                    ...prev,
                                    [p.id]: { ...edit, discountValue: e.target.value },
                                  }))
                                }
                                className="w-24 min-h-[40px] px-2.5 py-1.5 rounded-xl border border-sky-200 font-mono text-xs text-[#1E293B] tabular-nums"
                              />
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-extrabold text-[#0369A1] tabular-nums whitespace-nowrap">
                          {formatRupiah(rowPricing.storePrice)}
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            min={0}
                            value={edit.stock}
                            onChange={(e) =>
                              setInventoryEdits((prev) => ({
                                ...prev,
                                [p.id]: { ...edit, stock: e.target.value },
                              }))
                            }
                            className="w-20 min-h-[40px] px-3 py-1.5 rounded-xl border border-sky-200 font-mono text-[#1E293B] tabular-nums focus:border-[#38BDF8] focus:outline-none"
                          />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            disabled={edit.saving}
                            onClick={() => handleSaveInventoryRow(p.id)}
                            className="min-h-[40px] px-4 py-1.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs btn-pastel-spring"
                          >
                            <Save className="w-3.5 h-3.5" />
                            {edit.saving ? 'Menyimpan...' : 'Simpan'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB: ORDERAN MASUK */}
      {activeTab === 'incoming' && loggedInStore && (
        <StaffIncomingOrdersView
          store={loggedInStore}
          orders={regularIncomingOrders}
          loading={loadingIncomingOrders}
          mode="regular"
          trialBadgeEnabled={trialBadgeEnabled}
          staffToken={staffToken}
          onRefresh={() => loadIncomingOrders(loggedInStore.id, staffToken)}
          onOrderPrinted={(printedOrder, noticeText) => {
            setIncomingOrders((prev) =>
              prev.filter((o) => o.receiptNumber !== printedOrder.receiptNumber)
            );
            setHistoryRefreshSignal((n) => n + 1);
            setBannerMessage({ type: 'ok', text: noticeText });
          }}
          onNotice={setBannerMessage}
        />
      )}

      {/* TAB: ORDERAN PRIORITAS */}
      {activeTab === 'priority' && !trialBadgeEnabled && loggedInStore && (
        <StaffIncomingOrdersView
          store={loggedInStore}
          orders={priorityIncomingOrders}
          loading={loadingIncomingOrders}
          mode="priority"
          trialBadgeEnabled={trialBadgeEnabled}
          staffToken={staffToken}
          onRefresh={() => loadIncomingOrders(loggedInStore.id, staffToken)}
          onOrderPrinted={(printedOrder, noticeText) => {
            setIncomingOrders((prev) =>
              prev.filter((o) => o.receiptNumber !== printedOrder.receiptNumber)
            );
            setHistoryRefreshSignal((n) => n + 1);
            setBannerMessage({ type: 'ok', text: noticeText });
          }}
          onNotice={setBannerMessage}
        />
      )}

      {/* TAB: HISTORY ORDERAN */}
      {activeTab === 'history' && loggedInStore && (
        <StaffOrderHistoryView
          store={loggedInStore}
          staffToken={staffToken}
          refreshSignal={historyRefreshSignal}
          trialBadgeEnabled={trialBadgeEnabled}
          onNotice={setBannerMessage}
        />
      )}

      {/* TAB 3: MENU OWNER (DIPROTEKSI USER ID & PASSWORD MENU OWNER) */}
      {activeTab === 'dashboard' && loggedInStore && (
        ownerToken ? (
          <div className="space-y-5">
            <div className="bg-[#ECFDF5] border border-emerald-200 rounded-3xl px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm">
              <div className="flex items-center gap-2 text-xs sm:text-sm text-emerald-950">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  <strong>Akses Menu Owner Aktif</strong> · Menampilkan laporan penjualan brand &amp;
                  performa toko {loggedInStore.name}.
                </span>
              </div>
              {!trialBadgeEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    setOwnerToken(null);
                    onClearInitialOwnerAuth?.();
                  }}
                  className="min-h-[38px] px-4 py-1.5 rounded-full bg-white border border-emerald-200 hover:bg-emerald-100 text-emerald-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto btn-pastel-spring"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Kunci Menu Owner
                </button>
              )}
            </div>

            {/* Owner: Edit Password Login Pegawai Toko */}
            <section className="relative bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-6 space-y-4 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
              <TrialInfoBadge
                enabled={trialBadgeEnabled}
                featureKey="owner_staff_password"
                positionClass="top-3 right-3"
              />

              <div className="flex items-start gap-3 pr-8">
                <span className="w-10 h-10 rounded-2xl bg-[#E0F2FE] border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                    Edit Password Login Pegawai Toko
                  </h3>
                  <p className="text-xs sm:text-sm text-[#475569]">
                    Ubah password login pegawai untuk toko{' '}
                    <strong>{loggedInStore.name}</strong> (User ID Pegawai:{' '}
                    <span className="font-mono font-bold text-[#0369A1]">
                      {loggedInStore.userId}
                    </span>
                    ). Perubahan langsung berlaku saat pegawai login di perangkat mana saja.
                  </p>
                </div>
              </div>

              {trialBadgeEnabled || loggedInStore.isTrial ? (
                <div className="rounded-2xl bg-[#FFFDF5] border border-[#FDE68A] px-4 py-3 text-xs sm:text-sm text-[#92400E]">
                  Akun Trial Account menggunakan kredensial tetap (User ID:{' '}
                  <strong className="font-mono">trial account</strong> · Password:{' '}
                  <strong className="font-mono">1111</strong>) dan tidak dapat diubah.
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setStaffPasswordMsg(null);
                    const nextPass = newStaffPasswordInput.trim();
                    const confirmPass = confirmStaffPasswordInput.trim();
                    if (nextPass.length < 4) {
                      setStaffPasswordMsg({
                        type: 'err',
                        text: 'Password baru pegawai minimal 4 karakter.',
                      });
                      return;
                    }
                    if (confirmPass && nextPass !== confirmPass) {
                      setStaffPasswordMsg({
                        type: 'err',
                        text: 'Konfirmasi password tidak cocok dengan password baru.',
                      });
                      return;
                    }
                    setSavingStaffPassword(true);
                    try {
                      const res = await dataRepository.updateStaffPassword(
                        ownerToken,
                        nextPass,
                        loggedInStore
                      );
                      setLoggedInStore(res.store);
                      onStoreAuthenticated?.(res.store);
                      dispatchLocalStoreSync('store', res.store.id);
                      setNewStaffPasswordInput('');
                      setConfirmStaffPasswordInput('');
                      setStaffPasswordMsg({ type: 'ok', text: res.message });
                    } catch (err: any) {
                      setStaffPasswordMsg({
                        type: 'err',
                        text: err?.message || 'Gagal memperbarui password pegawai toko.',
                      });
                    } finally {
                      setSavingStaffPassword(false);
                    }
                  }}
                  className="space-y-3"
                >
                  {staffPasswordMsg && (
                    <div
                      role="status"
                      className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-medium ${
                        staffPasswordMsg.type === 'ok'
                          ? 'bg-[#ECFDF5] border-emerald-200 text-emerald-900'
                          : 'bg-rose-50 border-rose-200 text-rose-700'
                      }`}
                    >
                      {staffPasswordMsg.text}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1">
                        Password Baru Pegawai Toko
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type={showNewStaffPassword ? 'text' : 'password'}
                          value={newStaffPasswordInput}
                          onChange={(e) => setNewStaffPasswordInput(e.target.value)}
                          placeholder="Minimal 4 karakter"
                          minLength={4}
                          maxLength={100}
                          required
                          className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:outline-none text-sm text-[#1E293B] bg-[#F8FAFC]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewStaffPassword((prev) => !prev)}
                          aria-label="Tampilkan atau sembunyikan password baru pegawai"
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full hover:bg-sky-100 flex items-center justify-center text-slate-500 cursor-pointer"
                        >
                          {showNewStaffPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1">
                        Ulangi Password Baru (Opsional)
                      </label>
                      <input
                        type={showNewStaffPassword ? 'text' : 'password'}
                        value={confirmStaffPasswordInput}
                        onChange={(e) => setConfirmStaffPasswordInput(e.target.value)}
                        placeholder="Ketik ulang password baru"
                        maxLength={100}
                        className="w-full min-h-[44px] px-4 py-2 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:outline-none text-sm text-[#1E293B] bg-[#F8FAFC]"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingStaffPassword}
                      className="min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-sm btn-pastel-spring"
                    >
                      {savingStaffPassword ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      {savingStaffPassword ? 'Menyimpan...' : 'Simpan Password Pegawai'}
                    </button>
                  </div>
                </form>
              )}
            </section>

            <OwnerDashboardView storeId={loggedInStore.id} staffToken={ownerToken} />
          </div>
        ) : (
          <section className="max-w-lg mx-auto bg-white/95 rounded-3xl border border-sky-200 overflow-hidden shadow-[0_20px_48px_rgba(148,163,184,0.22)] animate-pastel-pop">
            <div className="bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-6 py-5 flex items-center gap-3.5 border-b border-sky-200">
              <div className="w-11 h-11 rounded-2xl bg-white/90 border border-sky-200 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-[#0284C7]" />
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#1E293B]">Verifikasi Akun Menu Owner</h2>
                <p className="text-xs text-[#475569]">
                  Khusus pemilik toko ({loggedInStore.name}) untuk membuka laporan penjualan brand
                </p>
              </div>
            </div>

            <form onSubmit={handleOwnerUnlock} className="p-6 space-y-4">
              {ownerAuthError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                  {ownerAuthError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                  User ID Menu Owner
                </label>
                <input
                  type="text"
                  value={ownerUserIdInput}
                  onChange={(e) => setOwnerUserIdInput(e.target.value)}
                  placeholder="Masukkan User ID Menu Owner"
                  autoComplete="off"
                  className="w-full min-h-[46px] px-4 py-2 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:outline-none font-mono text-sm text-[#1E293B] bg-[#F8FAFC]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                  Password Menu Owner
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#0284C7] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type={showOwnerPassword ? 'text' : 'password'}
                    value={ownerPasswordInput}
                    onChange={(e) => setOwnerPasswordInput(e.target.value)}
                    placeholder="Masukkan Password Menu Owner"
                    className="w-full min-h-[46px] pl-11 pr-12 py-2 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:outline-none text-sm text-[#1E293B] bg-[#F8FAFC]"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowOwnerPassword((prev) => !prev)}
                    aria-label="Tampilkan atau sembunyikan password owner"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full hover:bg-sky-100 flex items-center justify-center text-slate-500 cursor-pointer"
                  >
                    {showOwnerPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={ownerAuthLoading}
                className="w-full min-h-[48px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] font-extrabold text-sm cursor-pointer disabled:opacity-60 shadow-[0_8px_20px_rgba(125,211,252,0.34)] btn-pastel-spring"
              >
                {ownerAuthLoading ? 'Memverifikasi...' : 'Buka Menu Owner'}
              </button>
            </form>
          </section>
        )
      )}

      {/* TAB 4: IKLAN BERBAYAR TOKO */}
      {activeTab === 'ads' && canManageStoreAds && loggedInStore && (
        <VideoAdsManager
          title="Iklan Berbayar Toko (10 Video Maks. 60 Detik & 10 Banner Gambar)"
          subtitle="Semua video dan banner tersinkronisasi untuk toko ini. Video (utama 1080×1920 / 9:16, mendukung 16:9 & 1:1) diputar full-screen saat konsumen membuka Katalog (Skip 5 dtk) dan klik Submit Order (Skip 10 dtk), sedangkan banner tampil di halaman konsumen."
          storageMode="device"
          storeId={loggedInStore.id}
          authToken={staffToken || ''}
          onAdsChanged={() => {
            loadProducts(loggedInStore.id);
            onAdsChanged?.();
          }}
        />
      )}

      {/* TAB 5: CUSTOMIZE BACKGROUND */}
      {activeTab === 'background' && loggedInStore && (
        <section className="bg-white/95 rounded-3xl border border-sky-200 p-6 sm:p-8 space-y-6 shadow-[0_14px_36px_rgba(148,163,184,0.18)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-sky-100 pb-5">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
                Customize Background Aplikasi
              </h2>
              <p className="text-xs sm:text-sm text-[#475569] mt-1">
                Upload gambar untuk mengganti latar belakang seluruh halaman aplikasi ({loggedInStore.name}).
                Gambar tersimpan langsung di perangkat toko ini.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <label
                className={`min-h-[46px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer shadow-sm btn-pastel-spring ${
                  savingBackground ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>{savingBackground ? 'Memproses...' : 'Upload Gambar Background'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={savingBackground}
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setSavingBackground(true);
                    setBannerMessage(null);
                    try {
                      const dataUrl = await compressBackgroundToDataUrl(file);
                      await dataRepository.saveCustomBackground(loggedInStore.id, dataUrl);
                      if (
                        isServerSyncToken(staffToken) &&
                        (typeof navigator === 'undefined' || navigator.onLine !== false)
                      ) {
                        fetch('/api/staff/background', {
                          method: 'PUT',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${staffToken}`,
                          },
                          body: JSON.stringify({ backgroundUrl: dataUrl }),
                        }).catch(() => {});
                      }
                      setCustomBackgroundUrl(dataUrl);
                      onBackgroundChanged?.(dataUrl);
                      setBannerMessage({
                        type: 'ok',
                        text: 'Background aplikasi berhasil diperbarui untuk semua halaman.',
                      });
                    } catch (err: any) {
                      setBannerMessage({
                        type: 'err',
                        text: err?.message || 'Gagal mengunggah gambar background.',
                      });
                    } finally {
                      setSavingBackground(false);
                    }
                  }}
                />
              </label>

              {customBackgroundUrl && (
                <button
                  type="button"
                  disabled={savingBackground}
                  onClick={async () => {
                    setSavingBackground(true);
                    setBannerMessage(null);
                    try {
                      await dataRepository.clearCustomBackground(loggedInStore.id);
                      if (
                        isServerSyncToken(staffToken) &&
                        (typeof navigator === 'undefined' || navigator.onLine !== false)
                      ) {
                        fetch('/api/staff/background', {
                          method: 'DELETE',
                          headers: { Authorization: `Bearer ${staffToken}` },
                        }).catch(() => {});
                      }
                      setCustomBackgroundUrl('');
                      onBackgroundChanged?.('');
                      setBannerMessage({
                        type: 'ok',
                        text: 'Background dikembalikan ke tampilan default aplikasi.',
                      });
                    } finally {
                      setSavingBackground(false);
                    }
                  }}
                  className="min-h-[46px] px-4 py-2.5 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] font-bold text-sm inline-flex items-center gap-2 cursor-pointer btn-pastel-spring"
                >
                  <RotateCcw className="w-4 h-4 text-[#0284C7]" />
                  <span>Reset Default</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold text-[#1E293B]">Pratinjau Background Saat Ini</p>
            <div className="relative w-full min-h-[220px] sm:aspect-[16/9] max-h-[380px] rounded-3xl border border-sky-200 overflow-hidden bg-gradient-to-br from-[#E0F2FE] via-[#F0FDF4] to-[#FEF9C3] flex items-center justify-center">
              {customBackgroundUrl ? (
                <>
                  <img
                    src={customBackgroundUrl}
                    alt="Pratinjau background aplikasi toko"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-slate-900/25 flex items-center justify-center p-3 sm:p-6">
                    <div className="bg-white/95 rounded-3xl border border-sky-200 px-4 sm:px-6 py-3 sm:py-4 text-center shadow-lg max-w-sm">
                      <p className="font-display font-extrabold text-[#1E293B] text-sm sm:text-base">
                        Background Kustom Aktif
                      </p>
                      <p className="text-xs text-[#475569] mt-1">
                        Gambar ini otomatis tampil di beranda, katalog, perbandingan, checkout,
                        penilaian, dan portal pegawai.
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                (() => {
                  const activeHoliday = getActiveIndonesianHolidayTheme();
                  return (
                    <>
                      <img
                        src={babyBackdropImg}
                        alt="Pratinjau background tema produk bayi beranimasi"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover opacity-20 animate-baby-backdrop"
                      />
                      <div className="absolute inset-0 bg-gradient-to-b from-[#E0F2FE]/80 via-[#F0FDF4]/80 to-[#FEF9C3]/80 flex items-center justify-center p-3 sm:p-6">
                        <div className="bg-white/95 backdrop-blur-sm rounded-3xl border border-sky-200 px-4 sm:px-6 py-3 sm:py-4 text-center shadow-lg max-w-md space-y-1.5">
                          <p className="font-display font-extrabold text-[#1E293B] text-sm sm:text-base">
                            {activeHoliday
                              ? `Tema Hari Besar Aktif: ${activeHoliday.name}`
                              : 'Tema Soft Baby Pastel Beranimasi (Default Aktif)'}
                          </p>
                          <p className="text-xs sm:text-sm text-[#475569]">
                            {activeHoliday
                              ? `Aktif otomatis selama 3 hari (${formatIndonesianDateLabel(
                                  activeHoliday.startDateStr
                                )} – ${formatIndonesianDateLabel(
                                  activeHoliday.endDateStr
                                )}), lalu kembali otomatis ke tema default.`
                              : 'Otomatis berganti selama 3 hari mengikuti kalender Hari Besar Indonesia (Kemerdekaan 17 Agt, Natal, Hari Buruh, Idul Fitri, dll.), lalu kembali ke tema default.'}
                          </p>
                        </div>
                      </div>
                    </>
                  );
                })()
              )}
            </div>
          </div>
        </section>
      )}

      {/* ADD / EDIT PRODUCT MODAL (AUTO AI FROM PHOTO + BRAND -> CATEGORY + PRICE/DISCOUNT/STOCK) */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92dvh] overflow-y-auto border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.32)] animate-pastel-pop">
            <div className="sticky top-0 z-10 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-4 sm:px-6 py-3.5 sm:py-4 border-b border-sky-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
                  {form.id ? 'Edit Data Produk' : 'Tambah Produk Baru'}
                </h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  Isi Brand, Nama Produk, Harga &amp; Promo secara manual. Gunakan tombol{' '}
                  <strong>Bantuan AI</strong> untuk mengisi keterangan produk, anjuran usia, dan
                  bahan-bahan produk.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="w-10 h-10 rounded-full bg-white/85 hover:bg-white border border-sky-200 text-[#1E293B] flex items-center justify-center cursor-pointer shrink-0 btn-pastel-spring"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-4 sm:p-6 space-y-5 sm:space-y-6">
              {modalNotice && (
                <div
                  className={`p-3.5 rounded-2xl border text-xs sm:text-sm flex items-center gap-2 ${
                    modalNotice.type === 'ok'
                      ? 'bg-[#ECFDF5] border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{modalNotice.text}</span>
                </div>
              )}

              {/* LANGKAH 1: BRAND, KATEGORI & NAMA PRODUK (ISI MANUAL) */}
              <div className="rounded-3xl border border-sky-200 bg-[#F0F9FF]/60 p-4 sm:p-5 space-y-4">
                <h3 className="font-display text-sm font-extrabold text-[#1E293B]">
                  1. Nama Brand, Kategori &amp; Nama Produk (Isi Manual)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {/* Cascading Brand Selector */}
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Nama Brand / Merek *
                    </label>
                    {brandCatalogMeta.brands.length > 0 && brandSelectMode === 'existing' ? (
                      <div className="space-y-1.5">
                        <select
                          value={
                            brandCatalogMeta.brands.some(
                              (b) => b.label.toLowerCase() === form.brand.trim().toLowerCase()
                            )
                              ? brandCatalogMeta.brands.find(
                                  (b) => b.label.toLowerCase() === form.brand.trim().toLowerCase()
                                )!.label
                              : '__NEW__'
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '__NEW__') {
                              setBrandSelectMode('new');
                              setForm((prev) => ({ ...prev, brand: '' }));
                              return;
                            }
                            const brandInfo = brandCatalogMeta.brandMap.get(val.toLowerCase());
                            const firstCat = brandInfo
                              ? Array.from(brandInfo.categories.keys())[0]
                              : undefined;
                            setForm((prev) => ({
                              ...prev,
                              brand: val,
                              categorySlug: firstCat || prev.categorySlug,
                            }));
                          }}
                          className="w-full min-h-[44px] px-3 rounded-xl border border-sky-200 text-sm text-[#1E293B] bg-white focus:border-[#38BDF8] focus:outline-none"
                        >
                          <option value="" disabled>
                            Pilih Brand...
                          </option>
                          {brandCatalogMeta.brands.map((b) => (
                            <option key={b.key} value={b.label}>
                              {b.label} ({b.count} produk)
                            </option>
                          ))}
                          <option value="__NEW__">+ Tambah Brand Baru</option>
                        </select>
                      </div>
                    ) : (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          required
                          value={form.brand}
                          onChange={(e) => setForm({ ...form, brand: e.target.value })}
                          placeholder="Contoh: Nestle / Pampers"
                          className="flex-1 min-h-[44px] px-3 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                        />
                        {brandCatalogMeta.brands.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setBrandSelectMode('existing')}
                            className="min-h-[44px] px-2.5 rounded-xl border border-sky-200 bg-white hover:bg-[#F0F9FF] text-xs font-semibold text-[#1E293B] cursor-pointer shrink-0"
                          >
                            Pilih Daftar
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Dynamic Category Selector grouped by Brand */}
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Kategori Produk *
                    </label>
                    <select
                      value={form.categorySlug}
                      onChange={(e) =>
                        setForm({ ...form, categorySlug: e.target.value as CategorySlug })
                      }
                      className="w-full min-h-[44px] px-3 rounded-xl border border-sky-200 text-sm text-[#1E293B] bg-white focus:border-[#38BDF8] focus:outline-none"
                    >
                      {modalBrandCategories.size > 0 ? (
                        <>
                          <optgroup label={`Kategori Produk Brand ${form.brand}`}>
                            {staffCategories
                              .filter((c) => modalBrandCategories.has(c.slug))
                              .map((c) => (
                                <option key={c.slug} value={c.slug}>
                                  {c.name}
                                </option>
                              ))}
                          </optgroup>
                          <optgroup label="Kategori Produk Lainnya">
                            {staffCategories
                              .filter((c) => !modalBrandCategories.has(c.slug))
                              .map((c) => (
                                <option key={c.slug} value={c.slug}>
                                  {c.name}
                                </option>
                              ))}
                          </optgroup>
                        </>
                      ) : (
                        staffCategories.map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Nama Produk *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Contoh: Lactogrow 3 Madu"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Varian
                    </label>
                    <input
                      type="text"
                      value={form.variant}
                      onChange={(e) => setForm({ ...form, variant: e.target.value })}
                      placeholder="Contoh: Tahap 1 / Size M"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Ukuran / Isi
                    </label>
                    <input
                      type="text"
                      value={form.sizeVolume}
                      onChange={(e) => setForm({ ...form, sizeVolume: e.target.value })}
                      placeholder="Contoh: 750 g / 150 ml"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Barcode (Opsional)
                    </label>
                    <input
                      type="text"
                      value={form.barcode}
                      onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                      placeholder="Contoh: 8992696410121"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-sky-200 bg-white text-sm font-mono text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* LANGKAH 2: UPLOAD FOTO PRODUK (MANUAL) */}
              <div className="rounded-3xl border border-sky-200 bg-white p-4 sm:p-5 space-y-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#1E293B] flex items-center gap-2">
                    <Camera className="w-4 h-4 text-[#0284C7]" />
                    2. Upload Foto Produk
                  </h3>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Unggah foto produk atau kemasan untuk tampilan katalog toko (juga dapat membantu
                    saat Anda menekan tombol Bantuan AI).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {(
                    [
                      { key: 'primaryPhotoUrl', label: 'Foto Utama Produk *' },
                      { key: 'frontPackagingUrl', label: 'Kemasan Depan (Opsional)' },
                      { key: 'backPackagingUrl', label: 'Kemasan Belakang (Opsional)' },
                    ] as const
                  ).map((slot) => (
                    <div
                      key={slot.key}
                      className="rounded-2xl border border-sky-200 p-3 space-y-2 bg-[#F8FAFC]"
                    >
                      <p className="text-xs font-semibold text-[#1E293B]">{slot.label}</p>
                      {form[slot.key] ? (
                        <img
                          src={form[slot.key]}
                          alt={slot.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-32 object-contain rounded-xl border border-sky-100 bg-white p-1"
                        />
                      ) : (
                        <div className="w-full h-28 rounded-xl border border-dashed border-sky-200 flex items-center justify-center text-xs text-slate-400 bg-white">
                          Pilih / Upload Gambar
                        </div>
                      )}
                      <label className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#E0F2FE] border border-sky-200 hover:bg-[#BAE6FD]/70 text-[#1E293B] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer btn-pastel-spring">
                        <Upload className="w-3.5 h-3.5 text-[#0284C7]" />
                        {form[slot.key] ? 'Ganti Gambar' : 'Upload Gambar'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            handleFileUpload(slot.key, f);
                          }}
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              {/* LANGKAH 3: HARGA, PROMO / DISKON (% / NOMINAL RP) & STOK (ISI MANUAL) */}
              <div className="bg-[#ECFDF5]/60 rounded-3xl border border-emerald-200 p-4 sm:p-5 space-y-4">
                <h3 className="font-display text-sm font-bold text-[#1E293B]">
                  3. Harga Produk, Promo / Diskon &amp; Stok Toko (Isi Manual)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Harga Normal Produk (Rp) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={form.originalPrice}
                      onChange={(e) => setForm({ ...form, originalPrice: e.target.value })}
                      placeholder="125000"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-sky-200 text-sm font-mono bg-white text-[#1E293B] tabular-nums focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Promo / Diskon Produk (Persentase % atau Nominal Rp)
                    </label>
                    <div className="flex flex-wrap sm:flex-nowrap gap-2">
                      <div className="inline-flex flex-wrap rounded-xl border border-sky-200 bg-white p-1 max-w-full">
                        {(
                          [
                            { key: 'none', label: 'Tanpa Promo' },
                            { key: 'percent', label: 'Persen (%)' },
                            { key: 'nominal', label: 'Nominal (Rp)' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                discountType: opt.key,
                                discountValue: opt.key === 'none' ? '0' : prev.discountValue,
                              }))
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                              form.discountType === opt.key
                                ? 'bg-[#7DD3FC] text-[#1E293B]'
                                : 'text-[#475569] hover:bg-[#F0F9FF]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      {form.discountType !== 'none' && (
                        <input
                          type="number"
                          min={0}
                          max={form.discountType === 'percent' ? 100 : undefined}
                          value={form.discountValue}
                          onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                          placeholder={form.discountType === 'percent' ? 'Contoh: 15' : 'Contoh: 15000'}
                          className="flex-1 min-w-[110px] min-h-[44px] px-3 rounded-xl border border-sky-200 text-sm font-mono bg-white text-[#1E293B] tabular-nums"
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Jumlah Stok Toko *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={form.stockQty}
                      onChange={(e) => setForm({ ...form, stockQty: e.target.value })}
                      placeholder="10"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-sky-200 text-sm font-mono bg-white text-[#1E293B] tabular-nums focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Live Final Price Preview + Competitor Tier */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-emerald-200/70">
                  <div className="bg-white rounded-xl border border-sky-200 px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#475569]">
                        Harga Akhir Tampil ke Konsumen
                      </p>
                      {modalDiscountAmount > 0 && (
                        <p className="text-xs text-rose-700 font-medium">
                          Potongan {formatRupiah(modalDiscountAmount)}
                        </p>
                      )}
                    </div>
                    <p className="font-mono text-xl font-bold text-[#0369A1] tabular-nums">
                      {formatRupiah(modalPricingPreview.storePrice)}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Tier Harga Kompetitor (AI)
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={form.aiPriceTier}
                        onChange={(e) =>
                          setForm({ ...form, aiPriceTier: e.target.value as PriceTier | '' })
                        }
                        className="flex-1 min-h-[44px] px-3 rounded-xl border border-sky-200 text-sm text-[#1E293B] bg-white"
                      >
                        <option value="">Otomatis</option>
                        <option value="GOLD">Gold (Paling Murah / Ekonomis)</option>
                        <option value="PLATINUM">Platinum (Menengah)</option>
                        <option value="PREMIUM">Premium (Tertinggi / Flagship)</option>
                      </select>
                      <button
                        type="button"
                        disabled={aiTierLoading}
                        onClick={handleClassifyTierAI}
                        className="min-h-[44px] px-3 rounded-xl bg-[#F0F9FF] border border-sky-200 hover:bg-[#E0F2FE] text-[#0369A1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-60 btn-pastel-spring"
                      >
                        {aiTierLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <RefreshCw className="w-4 h-4" />
                        )}
                        Cek Tier
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* LANGKAH 4: BANTUAN AI UNTUK KETERANGAN, ANJURAN USIA & BAHAN-BAHAN PRODUK */}
              <div className="relative rounded-3xl border border-sky-200 bg-[#F0F9FF]/60 p-4 sm:p-5 space-y-4">
                <TrialInfoBadge
                  enabled={trialBadgeEnabled}
                  featureKey="staff_ai_helper"
                  positionClass="top-2.5 right-2.5"
                />
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-8">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#1E293B]">
                      4. Keterangan Produk, Anjuran Pemakaian Usia &amp; Bahan-Bahan Produk
                    </h3>
                    <p className="text-xs text-[#475569] mt-0.5">
                      Klik tombol <strong>Bantuan AI</strong> agar AI otomatis mengisi keterangan
                      produk, anjuran usia pakai, dan bahan-bahan produk (Brand, Nama Produk,
                      Harga &amp; Promo tidak diubah).
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={aiLookupLoading}
                    onClick={() => runAILookupWithDraft(form)}
                    className="min-h-[44px] px-4 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 shadow-sm disabled:opacity-60 btn-pastel-spring"
                  >
                    {aiLookupLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    {aiLookupLoading ? 'AI Mengisi...' : 'Bantuan AI'}
                  </button>
                </div>

                {modalNotice && (
                  <div
                    className={`p-3 rounded-xl border text-xs sm:text-sm flex items-center gap-2 ${
                      modalNotice.type === 'ok'
                        ? 'bg-[#ECFDF5] border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>{modalNotice.text}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Bahan-Bahan Produk (Komposisi)
                    </label>
                    <textarea
                      rows={2}
                      value={form.composition}
                      onChange={(e) => setForm({ ...form, composition: e.target.value })}
                      placeholder="Diisi otomatis saat klik Bantuan AI..."
                      className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Anjuran Pemakaian Usia
                    </label>
                    <input
                      type="text"
                      value={form.ageRecommendation}
                      onChange={(e) => setForm({ ...form, ageRecommendation: e.target.value })}
                      placeholder="Contoh: Bayi 0-6 bulan / Anak 1-3 tahun"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Keterangan / Deskripsi Produk
                    </label>
                    <textarea
                      rows={2}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      placeholder="Keterangan singkat produk..."
                      className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Spesifikasi Produk
                    </label>
                    <textarea
                      rows={2}
                      value={form.specifications}
                      onChange={(e) => setForm({ ...form, specifications: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Manfaat Utama
                    </label>
                    <textarea
                      rows={2}
                      value={form.benefits}
                      onChange={(e) => setForm({ ...form, benefits: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                        Petunjuk Penggunaan
                      </label>
                      <textarea
                        rows={2}
                        value={form.usageInstructions}
                        onChange={(e) => setForm({ ...form, usageInstructions: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                        Sumber Informasi
                      </label>
                      <input
                        type="text"
                        value={form.verifiedSource}
                        onChange={(e) => setForm({ ...form, verifiedSource: e.target.value })}
                        placeholder="Kemasan Resmi / AI"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-sky-100">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[48px] px-5 py-2.5 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] font-bold text-sm cursor-pointer btn-pastel-spring"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingProduct || aiLookupLoading}
                  className="min-h-[48px] px-6 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_8px_18px_rgba(125,211,252,0.32)] btn-pastel-spring"
                >
                  <Check className="w-4 h-4" />
                  {savingProduct ? 'Menyimpan...' : 'Simpan Produk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto border border-rose-200 shadow-[0_24px_60px_rgba(148,163,184,0.32)] overflow-hidden animate-pastel-pop">
            <div className="bg-rose-50 border-b border-rose-200 px-5 sm:px-6 py-4">
              <h3 className="font-display text-lg font-extrabold text-rose-900">
                Hapus Produk Ini?
              </h3>
            </div>
            <div className="p-5 sm:p-6 space-y-4">
              <p className="text-sm text-[#475569]">
                Produk <strong className="text-[#1E293B]">{deleteTarget.name}</strong> ({deleteTarget.brand}) akan dihapus
                permanen dari katalog, spesifikasi, foto, dan stok toko.
              </p>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="min-h-[44px] px-5 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-sm font-bold cursor-pointer btn-pastel-spring"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteProduct}
                  className="min-h-[44px] px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold cursor-pointer disabled:opacity-60 shadow-sm btn-pastel-spring"
                >
                  {deleting ? 'Menghapus...' : 'Ya, Hapus'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
