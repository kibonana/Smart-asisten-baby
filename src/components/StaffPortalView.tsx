import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import babyBackdropImg from '../assets/images/baby_products_backdrop_1795885897672.jpg';
import {
  ArrowLeft,
  BarChart3,
  Bell,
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
  Search,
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
  formatRupiah,
} from '../constants/categories';
import { dataRepository } from '../services/dataRepository';
import {
  authenticateStaffPortalLogin,
  toFriendlyAuthError,
  unlockOwnerDashboard,
} from '../services/authService';
import { isFirebaseConfigured } from '../services/firebase';
import { safeParseJsonResponse } from '../services/apiClient';
import {
  fetchStoreFromFirestore,
  isTrialStore,
  subscribeStoreInFirestore,
  subscribeStoreOrdersInFirestore,
  subscribeStoreProductsInFirestore,
} from '../services/firestoreSync';
import { getActiveIndonesianHolidayTheme } from '../utils/indonesianHolidays';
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
import { OwnerPaymentSettingsCard } from './OwnerPaymentSettingsCard';
import { ProductVisual } from './ProductVisual';
import {
  ConnectPrinterBar,
  StaffIncomingOrdersView,
  StaffOrderHistoryView,
} from './StaffOrdersPanel';
import { TrialInfoBadge } from './TrialInfoBadge';
import { VideoAdsManager } from './VideoAdsManager';
import { useI18n } from '../i18n/I18nContext';
import { STAFF_PORTAL_COPY } from '../i18n/dictionaries/staffPortal';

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

type StaffMenuGroup = 'catalog' | 'orders' | 'appearance' | 'owner';

const STAFF_GROUP_LABELS: Record<
  string,
  {
    catalog: string;
    catalogSub: (count: number) => string;
    orders: string;
    ordersSub: (count: number) => string;
    pricing: string;
    pricingSub: string;
    ads: string;
    adsSub: string;
    backup: string;
    backupSub: string;
    logout: string;
    logoutSub: string;
    ownerBtn: string;
    adInactiveLabel: string;
  }
> = {
  id: {
    catalog: 'Katalog',
    catalogSub: (count) => `${count} barang`,
    orders: 'Orderan',
    ordersSub: (count) => (count > 0 ? `${count} masuk` : 'Cek orderan'),
    pricing: 'Harga & Diskon',
    pricingSub: 'Harga, promo & stok',
    ads: 'Iklan Toko',
    adsSub: 'Video, banner & latar',
    backup: 'Printer & Backup',
    backupSub: 'Cetak & cadangkan',
    logout: 'Keluar',
    logoutSub: 'Tutup menu toko',
    ownerBtn: 'Menu Owner',
    adInactiveLabel: 'Iklan toko nonaktif',
  },
  zh: {
    catalog: '商品目录',
    catalogSub: (count) => `${count} 件商品`,
    orders: '订单',
    ordersSub: (count) => (count > 0 ? `${count} 笔新单` : '查看订单'),
    pricing: '价格与折扣',
    pricingSub: '调价、促销与库存',
    ads: '门店广告',
    adsSub: '视频、横幅与背景',
    backup: '打印与备份',
    backupSub: '小票机与数据备份',
    logout: '退出',
    logoutSub: '返回首页',
    ownerBtn: '店主菜单',
    adInactiveLabel: '门店广告未启用',
  },
  en: {
    catalog: 'Catalog',
    catalogSub: (count) => `${count} items`,
    orders: 'Orders',
    ordersSub: (count) => (count > 0 ? `${count} incoming` : 'View orders'),
    pricing: 'Price & Discount',
    pricingSub: 'Prices, promos & stock',
    ads: 'Store Ads',
    adsSub: 'Videos, banners & theme',
    backup: 'Printer & Backup',
    backupSub: 'Print & data backup',
    logout: 'Log Out',
    logoutSub: 'Exit store menu',
    ownerBtn: 'Owner Menu',
    adInactiveLabel: 'Store ads inactive',
  },
  pt: {
    catalog: 'Catálogo',
    catalogSub: (count) => `${count} itens`,
    orders: 'Pedidos',
    ordersSub: (count) => (count > 0 ? `${count} novos` : 'Ver pedidos'),
    pricing: 'Preço e Desconto',
    pricingSub: 'Preços, ofertas e estoque',
    ads: 'Anúncios da Loja',
    adsSub: 'Vídeos, banners e fundo',
    backup: 'Impressora e Backup',
    backupSub: 'Imprimir e salvar',
    logout: 'Sair',
    logoutSub: 'Sair do menu',
    ownerBtn: 'Menu do Dono',
    adInactiveLabel: 'Anúncios inativos',
  },
  ms: {
    catalog: 'Katalog',
    catalogSub: (count) => `${count} produk`,
    orders: 'Pesanan',
    ordersSub: (count) => (count > 0 ? `${count} masuk` : 'Semak pesanan'),
    pricing: 'Harga & Diskaun',
    pricingSub: 'Harga, promo & stok',
    ads: 'Iklan Kedai',
    adsSub: 'Video, sepanduk & latar',
    backup: 'Pencetak & Sandaran',
    backupSub: 'Cetak & simpan data',
    logout: 'Keluar',
    logoutSub: 'Tutup menu kedai',
    ownerBtn: 'Menu Pemilik',
    adInactiveLabel: 'Iklan kedai tidak aktif',
  },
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

const ORDER_ALERT_COPY: Record<
  string,
  {
    paidOnlineTitle: string;
    cashOrderTitle: string;
    openOrderBtn: string;
    closeAlertAria: string;
  }
> = {
  id: {
    paidOnlineTitle: 'Pembayaran Online LUNAS · Siap Dikemas!',
    cashOrderTitle: 'Orderan Cash Baru · Menunggu Bayar di Kasir',
    openOrderBtn: 'Buka Orderan',
    closeAlertAria: 'Tutup notifikasi order',
  },
  zh: {
    paidOnlineTitle: '在线付款已付清 · 可立即备货！',
    cashOrderTitle: '新现金订单 · 等待前台现金付款',
    openOrderBtn: '查看订单',
    closeAlertAria: '关闭订单提醒',
  },
  en: {
    paidOnlineTitle: 'Online Payment PAID · Ready to Pack!',
    cashOrderTitle: 'New Cash Order · Waiting Payment at Cashier',
    openOrderBtn: 'Open Orders',
    closeAlertAria: 'Dismiss order alert',
  },
  pt: {
    paidOnlineTitle: 'Pagamento Online PAGO · Pronto p/ Embalar!',
    cashOrderTitle: 'Novo Pedido em Dinheiro · Aguardando no Caixa',
    openOrderBtn: 'Abrir Pedidos',
    closeAlertAria: 'Fechar alerta de pedido',
  },
  ms: {
    paidOnlineTitle: 'Bayaran Dalam Talian LUNAS · Sedia Dibungkus!',
    cashOrderTitle: 'Pesanan Tunai Baru · Menunggu Bayar di Kaunter',
    openOrderBtn: 'Buka Pesanan',
    closeAlertAria: 'Tutup notifikasi pesanan',
  },
};

function playStaffOrderNotificationChime(kind: 'cash' | 'paid_online'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = kind === 'paid_online' ? [659.25, 880, 1046.5] : [587.33, 783.99];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.11 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.28);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // Ignore Web Audio restriction if browser hasn't had user gesture yet
  }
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
  const { language, tr, getCategoryName, getTierLabel, formatDateLocalized } = useI18n();
  const copy = STAFF_PORTAL_COPY[language];
  const groupLabels = STAFF_GROUP_LABELS[language] || STAFF_GROUP_LABELS.id;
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
  const [showDeviceTools, setShowDeviceTools] = useState(false);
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
  const [orderAlertToast, setOrderAlertToast] = useState<{
    id: string;
    kind: 'cash' | 'paid_online';
    receiptNumber: string;
    customerName: string;
    isPriority: boolean;
    totalAmount: number;
  } | null>(null);
  const knownOrderPaymentStatesRef = useRef<Map<string, string>>(new Map());
  const ordersAlertHydratedRef = useRef(false);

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
    setAuthError(copy.errSessionExpired);
  }, [onClearInitialOwnerAuth, copy.errSessionExpired]);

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
          text: tr(err?.message || copy.errLoadProducts),
        });
      } finally {
        setLoadingProducts(false);
      }
    },
    [loggedInStore?.id, copy.errLoadProducts, tr]
  );

  const evaluateOrderNotifications = useCallback((ordersList: SalesOrderRecord[]) => {
    const nextMap = knownOrderPaymentStatesRef.current;
    if (!ordersAlertHydratedRef.current) {
      nextMap.clear();
      for (const order of ordersList) {
        const method = order.paymentMethod || 'cash';
        const status =
          order.paymentStatus || (method === 'cash' ? 'waiting_cash' : 'pending_online');
        nextMap.set(order.receiptNumber, `${method}:${status}`);
      }
      ordersAlertHydratedRef.current = true;
      return;
    }

    let latestAlert: {
      id: string;
      kind: 'cash' | 'paid_online';
      receiptNumber: string;
      customerName: string;
      isPriority: boolean;
      totalAmount: number;
    } | null = null;

    for (const order of ordersList) {
      const method = order.paymentMethod || 'cash';
      const status =
        order.paymentStatus || (method === 'cash' ? 'waiting_cash' : 'pending_online');
      const signature = `${method}:${status}`;
      const prevSignature = nextMap.get(order.receiptNumber);
      nextMap.set(order.receiptNumber, signature);

      if (!prevSignature) {
        if (method === 'cash' && status !== 'failed' && status !== 'expired') {
          latestAlert = {
            id: `${order.receiptNumber}:${Date.now()}`,
            kind: 'cash',
            receiptNumber: order.receiptNumber,
            customerName: order.customerName || 'Konsumen Toko',
            isPriority: Boolean(order.isPriorityOrder) || (Number(order.priorityFee) || 0) > 0,
            totalAmount: Number(order.totalAmount) || 0,
          };
        } else if (method !== 'cash' && status === 'paid') {
          latestAlert = {
            id: `${order.receiptNumber}:${Date.now()}`,
            kind: 'paid_online',
            receiptNumber: order.receiptNumber,
            customerName: order.customerName || 'Konsumen Toko',
            isPriority: Boolean(order.isPriorityOrder) || (Number(order.priorityFee) || 0) > 0,
            totalAmount: Number(order.totalAmount) || 0,
          };
        }
      } else if (
        method !== 'cash' &&
        status === 'paid' &&
        prevSignature !== signature
      ) {
        latestAlert = {
          id: `${order.receiptNumber}:${Date.now()}`,
          kind: 'paid_online',
          receiptNumber: order.receiptNumber,
          customerName: order.customerName || 'Konsumen Toko',
          isPriority: Boolean(order.isPriorityOrder) || (Number(order.priorityFee) || 0) > 0,
          totalAmount: Number(order.totalAmount) || 0,
        };
      }
    }

    if (latestAlert) {
      setOrderAlertToast(latestAlert);
      playStaffOrderNotificationChime(latestAlert.kind);
    }
  }, []);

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
        evaluateOrderNotifications(list);
      } catch {
        // Keep current list on transient offline error
      } finally {
        setLoadingIncomingOrders(false);
      }
    },
    [loggedInStore?.id, staffToken, evaluateOrderNotifications]
  );

  useEffect(() => {
    knownOrderPaymentStatesRef.current.clear();
    ordersAlertHydratedRef.current = false;
    setOrderAlertToast(null);
  }, [loggedInStore?.id, staffToken]);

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
        void (async () => {
          try {
            if (isFirebaseConfigured && !isTrialStore(loggedInStore)) {
              const remoteStore = await fetchStoreFromFirestore(storeId).catch(() => null);
              if (remoteStore && typeof remoteStore.customBackgroundUrl === 'string') {
                setCustomBackgroundUrl(remoteStore.customBackgroundUrl);
                onBackgroundChanged?.(remoteStore.customBackgroundUrl);
                return;
              }
            }
            const res = await fetch(`/api/stores/${storeId}/background`);
            if (res.ok) {
              const parsed = await safeParseJsonResponse<{ backgroundUrl?: string }>(res);
              if (parsed.data && typeof parsed.data.backgroundUrl === 'string') {
                setCustomBackgroundUrl(parsed.data.backgroundUrl);
                onBackgroundChanged?.(parsed.data.backgroundUrl);
                return;
              }
            }
          } catch {
            // Fall through to local repository
          }
          const fallbackBg = await dataRepository.getCustomBackground(storeId).catch(() => '');
          setCustomBackgroundUrl(fallbackBg);
          onBackgroundChanged?.(fallbackBg);
        })();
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

    let unsubFsStore: () => void = () => {};
    let unsubFsOrders: () => void = () => {};
    let unsubFsProducts: () => void = () => {};
    if (isFirebaseConfigured && !isTrialStore(loggedInStore)) {
      unsubFsStore = subscribeStoreInFirestore(storeId, (remoteStore) => {
        if (!remoteStore) return;
        setLoggedInStore((prev) =>
          prev ? { ...prev, ...remoteStore.store } : remoteStore.store
        );
        if (typeof remoteStore.customBackgroundUrl === 'string') {
          setCustomBackgroundUrl(remoteStore.customBackgroundUrl);
          onBackgroundChanged?.(remoteStore.customBackgroundUrl);
        }
      });

      unsubFsOrders = subscribeStoreOrdersInFirestore(storeId, (remoteOrders) => {
        void dataRepository
          .syncOrdersSnapshot(storeId, remoteOrders)
          .then(() => {
            void loadIncomingOrders(storeId, staffToken);
            setHistoryRefreshSignal((n) => n + 1);
          })
          .catch(() => {});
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
      unsubFsStore();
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
      const cleanBrand = (p.brand || '').trim() || copy.otherBrand;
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
      .sort((a, b) => a.label.localeCompare(b.label, language));

    return { brandMap, brands, allCategoryCounts };
  }, [products, copy.otherBrand, language]);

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
      setAuthError(copy.errUidPassRequired);
      return;
    }
    setAuthLoading(true);
    try {
      const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
      const result = await authenticateStaffPortalLogin({
        userId: cleanUid,
        password: passwordInput,
        isOnline: isOnlineNow,
      });
      setStaffToken(result.staffToken);
      setOwnerToken(result.ownerToken);
      setLoggedInStore(result.store);
      setActiveTab(result.role === 'owner' ? 'dashboard' : 'products');
      setPasswordInput('');
      onStoreAuthenticated?.(result.store);
    } catch (err: unknown) {
      const friendly = toFriendlyAuthError(err, copy.errLoginFailed);
      setAuthError(tr(friendly));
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
      setOwnerAuthError(copy.errOwnerUidPassRequired);
      return;
    }
    setOwnerAuthLoading(true);
    try {
      const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
      const nextOwnerToken = await unlockOwnerDashboard({
        store: loggedInStore,
        userId: cleanUid,
        password: ownerPasswordInput,
        isOnline: isOnlineNow,
      });
      setOwnerToken(nextOwnerToken);
      setOwnerPasswordInput('');
    } catch (err: unknown) {
      const friendly = toFriendlyAuthError(err, copy.errOwnerVerifyFailed);
      setOwnerAuthError(tr(friendly));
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
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setModalNotice({
        type: 'err',
        text: copy.errAiDeviceOffline,
      });
      return;
    }

    const hasPhoto = Boolean(
      draft.primaryPhotoUrl || draft.frontPackagingUrl || draft.backPackagingUrl
    );
    if (!draft.name.trim() && !draft.brand.trim() && !hasPhoto) {
      setModalNotice({
        type: 'err',
        text: copy.errAiNeedNameOrPhoto,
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
          storeId: loggedInStore?.id,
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
      const parsed = await safeParseJsonResponse<{
        lookup?: AIStaffLookupResult;
        error?: string;
      }>(res);
      if ((res.status === 401 || res.status === 403) && isServerSyncToken(staffToken)) {
        handleUnauthorized();
        return;
      }
      if (!res.ok || !parsed.isJson || !parsed.data?.lookup) {
        throw new Error(parsed.data?.error || copy.errAiFailed);
      }
      const lookup = parsed.data.lookup;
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
        text: copy.okAiDone(elapsedSec),
      });
    } catch (err: any) {
      const msg =
        err?.name === 'AbortError'
          ? copy.errAiTimeout
          : tr(err?.message || copy.errAiRun);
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
      setModalNotice({ type: 'err', text: tr(err?.message || copy.errUploadImg) });
    }
  };

  const handleQuickPhotoAIUpdate = async (product: ProductRecord, file?: File) => {
    if (!file || !staffToken) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setBannerMessage({
        type: 'err',
        text: copy.errQuickAiOffline,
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
          storeId: loggedInStore?.id ?? product.storeId,
          name: product.name,
          brand: product.brand,
          variant: product.variant,
          categorySlug: product.categorySlug,
          barcode: product.barcode,
          storePrice: product.storePrice,
          primaryPhotoUrl: aiDataUrl,
        }),
      });
      const lookupParsed = await safeParseJsonResponse<{
        lookup?: AIStaffLookupResult;
        error?: string;
      }>(lookupRes);
      if ((lookupRes.status === 401 || lookupRes.status === 403) && isServerSyncToken(staffToken)) {
        handleUnauthorized();
        return;
      }
      if (!lookupRes.ok || !lookupParsed.isJson || !lookupParsed.data?.lookup) {
        throw new Error(lookupParsed.data?.error || copy.errQuickAiRead);
      }
      const lookup = lookupParsed.data.lookup;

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
              const postParsed = await safeParseJsonResponse<{ product?: ProductRecord }>(postRes);
              if (postParsed.data?.product) {
                await dataRepository.replaceProductRecord(
                  targetStoreId,
                  localSaved.id,
                  postParsed.data.product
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
        text: copy.okQuickAiUpdated(product.name),
      });
      await loadProducts(loggedInStore?.id);
    } catch (err: any) {
      const msg =
        err?.name === 'AbortError'
          ? copy.errQuickAiTimeout
          : tr(err?.message || copy.errQuickAiFailed);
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
        text: copy.errTierNeedName,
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
          storeId: loggedInStore?.id,
          name: form.name,
          brand: form.brand,
          categorySlug: form.categorySlug,
          sizeVolume: form.sizeVolume,
          storePrice: netPrice,
        }),
      });
      const parsed = await safeParseJsonResponse<{
        classification?: {
          recommendedPriceTier: PriceTier;
          competitorPriceNote: string;
        };
        error?: string;
      }>(res);
      if ((res.status === 401 || res.status === 403) && isServerSyncToken(staffToken)) {
        handleUnauthorized();
        return;
      }
      if (!res.ok || !parsed.isJson || !parsed.data?.classification) {
        throw new Error(parsed.data?.error || copy.errTierFailed);
      }
      const cls = parsed.data.classification;
      setForm((prev) => ({
        ...prev,
        aiPriceTier: cls.recommendedPriceTier,
        competitorPriceNote: cls.competitorPriceNote,
      }));
      setModalNotice({
        type: 'ok',
        text: copy.okTierClassified(getTierLabel(cls.recommendedPriceTier).label),
      });
    } catch (err: any) {
      setModalNotice({ type: 'err', text: tr(err?.message || copy.errTierRun) });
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
        text: copy.errSaveNeedName,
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
                const postParsed = await safeParseJsonResponse<{ product?: ProductRecord }>(postRes);
                if (postParsed.data?.product) {
                  await dataRepository.replaceProductRecord(
                    loggedInStore.id,
                    localSaved.id,
                    postParsed.data.product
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
              const postParsed = await safeParseJsonResponse<{ product?: ProductRecord }>(postRes);
              if (postParsed.data?.product) {
                await dataRepository.replaceProductRecord(
                  loggedInStore.id,
                  localSaved.id,
                  postParsed.data.product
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
          ? copy.okProductUpdated(productPayload.name)
          : copy.okProductAdded(productPayload.name),
      });
      await loadProducts(loggedInStore.id);
    } catch (err: any) {
      setModalNotice({ type: 'err', text: tr(err?.message || copy.errSaveProduct) });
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
      if (!updated) throw new Error(copy.errProductNotFoundDevice);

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
              const postParsed = await safeParseJsonResponse<{ product?: ProductRecord }>(postRes);
              if (postParsed.data?.product) {
                await dataRepository.replaceProductRecord(
                  loggedInStore.id,
                  updated.id,
                  postParsed.data.product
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
        text: copy.okInventoryUpdated(updated.name, formatRupiah(updated.storePrice), updated.stockQty),
      });
      await loadProducts(loggedInStore.id);
    } catch (err: any) {
      setBannerMessage({ type: 'err', text: tr(err?.message || copy.errInventoryFailed) });
    } finally {
      setInventoryEdits((prev) => {
        if (!prev[productId]) return prev;
        return {
          ...prev,
          [productId]: { ...prev[productId], saving: false },
        };
      });
    }
  };

  const handleDeleteProduct = async () => {
    if (!loggedInStore || !deleteTarget) return;
    setDeleting(true);
    try {
      const targetId = deleteTarget.id;
      const ok = await dataRepository.deleteProduct(loggedInStore.id, targetId);
      if (!ok) throw new Error(copy.errProductNotFound);

      if (
        isServerSyncToken(staffToken) &&
        (typeof navigator === 'undefined' || navigator.onLine !== false)
      ) {
        fetch(`/api/staff/products/${targetId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${staffToken}` },
        }).catch(() => {});
      }

      setBannerMessage({ type: 'ok', text: copy.okProductDeleted(deleteTarget.name) });
      setDeleteTarget(null);
      await loadProducts(loggedInStore.id);
    } catch (err: any) {
      setBannerMessage({ type: 'err', text: tr(err?.message || copy.errDeleteProduct) });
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
        text: copy.okBackupExported(loggedInStore.name),
      });
    } catch (err: any) {
      setBannerMessage({ type: 'err', text: tr(err?.message || copy.errBackupExport) });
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
        text: copy.okBackupImported(res.importedProducts, res.importedAds),
      });
    } catch (err: any) {
      setBannerMessage({ type: 'err', text: tr(err?.message || copy.errBackupImport) });
    } finally {
      setBackupBusy(false);
    }
  };

  // --- AUTH GATE SCREEN ---
  if (!staffToken) {
    return (
      <main className="max-w-lg mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-12">
        <div className="mb-4">
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[44px] px-4 py-2 rounded-full bg-white/95 border border-sky-200 hover:bg-[#F0F9FF] text-[#1E293B] font-bold text-sm inline-flex items-center gap-2 cursor-pointer shadow-[0_8px_20px_rgba(148,163,184,0.18)] btn-pastel-spring"
          >
            <ArrowLeft className="w-4 h-4 text-[#0284C7]" />
            {copy.backToHome}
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
                  {copy.loginTitle}
                </h1>
                <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
                  {copy.loginSubtitle}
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
                    {copy.loginUidLabel}
                  </label>
                  <input
                    type="text"
                    value={userIdInput}
                    onChange={(e) => setUserIdInput(e.target.value)}
                    placeholder={copy.loginUidPlaceholder}
                    autoComplete="off"
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:outline-none text-[#1E293B] font-mono bg-[#F8FAFC]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                    {copy.loginPassLabel}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#0284C7] absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder={copy.loginPassPlaceholder}
                      className="w-full min-h-[48px] pl-11 pr-12 py-2.5 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:outline-none text-[#1E293B] bg-[#F8FAFC]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={copy.togglePassAria}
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
                  {authLoading ? copy.verifying : copy.signInBtn}
                </button>
              </form>

              <div className="pt-4 border-t border-sky-100">
                <p className="text-xs font-bold text-[#1E293B] mb-3">{copy.featuresTitle}</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-3 flex flex-col items-center text-center gap-1.5">
                    <span className="w-8 h-8 rounded-xl bg-[#BAE6FD] text-[#0369A1] flex items-center justify-center shadow-xs">
                      <Camera className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-bold text-[#1E293B] leading-tight">
                      {copy.feat1}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#ECFDF5] border border-emerald-200 p-3 flex flex-col items-center text-center gap-1.5">
                    <span className="w-8 h-8 rounded-xl bg-[#A7F3D0] text-emerald-800 flex items-center justify-center shadow-xs">
                      <Tag className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-bold text-[#1E293B] leading-tight">
                      {copy.feat2}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#EEF2FF] border border-indigo-200 p-3 flex flex-col items-center text-center gap-1.5">
                    <span className="w-8 h-8 rounded-xl bg-[#C7D2FE] text-indigo-800 flex items-center justify-center shadow-xs">
                      <PackageCheck className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-bold text-[#1E293B] leading-tight">
                      {copy.feat3}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#FFFDF5] border border-[#FDE68A] p-3 flex flex-col items-center text-center gap-1.5">
                    <span className="w-8 h-8 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shadow-xs">
                      <Edit3 className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-bold text-[#1E293B] leading-tight">
                      {copy.feat4}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-3 flex flex-col items-center text-center gap-1.5">
                    <span className="w-8 h-8 rounded-xl bg-[#BAE6FD] text-[#0369A1] flex items-center justify-center shadow-xs">
                      <FolderKanban className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-bold text-[#1E293B] leading-tight">
                      {copy.feat5}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#FAF5FF] border border-purple-200 p-3 flex flex-col items-center text-center gap-1.5">
                    <span className="w-8 h-8 rounded-xl bg-[#E9D5FF] text-purple-800 flex items-center justify-center shadow-xs">
                      <BarChart3 className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-bold text-[#1E293B] leading-tight">
                      {copy.feat6}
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
      const pBrandKey = ((p.brand || '').trim() || copy.otherBrand).toLowerCase();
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
      (CATEGORY_MAP[p.categorySlug]?.name || '').toLowerCase().includes(q) ||
      getCategoryName(p.categorySlug).toLowerCase().includes(q)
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
          <span>{copy.filterTitle}</span>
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
            {copy.resetAllFilters}
          </button>
        )}
      </div>

      {/* Step 1: Pilih Brand */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-[#475569]">{copy.step1Brand}</p>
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
            {copy.allBrands(products.length)}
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
          {copy.step2Category}{' '}
          {selectedBrandFilter !== 'ALL' ? copy.forBrand(selectedBrandFilter) : copy.allBrandsParen}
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
            {copy.allCategories}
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
                {getCategoryName(cat.slug, cat.name)} ({cat.count})
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const activeMenuGroup: StaffMenuGroup =
    activeTab === 'products' || activeTab === 'inventory'
      ? 'catalog'
      : activeTab === 'incoming' || activeTab === 'priority' || activeTab === 'history'
        ? 'orders'
        : activeTab === 'ads' || activeTab === 'background'
          ? 'appearance'
          : 'owner';

  const totalIncomingBadge = regularIncomingOrders.length + (trialBadgeEnabled ? 0 : priorityIncomingOrders.length);

  // --- AUTHENTICATED WORKSPACE ---
  return (
    <main className="w-full max-w-7xl 2xl:max-w-[1680px] mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-12 pt-5 sm:pt-7 pb-12 space-y-5">
      {/* Unified Top Store Summary Card + Symmetric 2-Column 6-Button Main Menu */}
      <section className="bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 space-y-4 shadow-[0_14px_36px_rgba(148,163,184,0.18)]">
        {loggedInStore && (
          <div className="rounded-2xl bg-gradient-to-br from-[#F0F9FF] via-[#F8FAFC] to-[#ECFDF5] border border-sky-200/80 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B] leading-snug break-words">
                  {loggedInStore.name}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#475569]">
                <span className="font-semibold text-[#1E293B]">
                  {copy.staffPrefix}{' '}
                  <span className="font-mono font-bold text-[#0369A1]">{loggedInStore.userId}</span>
                </span>
                {loggedInStore.ownerUserId && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span>
                      {copy.ownerPrefix}{' '}
                      <span className="font-mono font-semibold text-[#334155]">
                        {loggedInStore.ownerUserId}
                      </span>
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                  {copy.planActiveUntil(formatDateLocalized(loggedInStore.subscriptionEndAt))}
                </span>
                {canManageStoreAds ? (
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-bold">
                    {copy.storeAdActiveUntil(formatDateLocalized(loggedInStore.adEndAt))}
                  </span>
                ) : (
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-xs font-semibold">
                    {groupLabels.adInactiveLabel}
                  </span>
                )}
              </div>
            </div>

            <div className="relative self-start sm:self-center shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`min-h-[44px] pl-4 pr-8 py-2 rounded-2xl border text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all btn-pastel-spring ${
                  activeMenuGroup === 'owner'
                    ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border-sky-300 text-[#1E293B] shadow-xs'
                    : 'bg-white border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                {ownerToken ? (
                  <ShieldCheck className="w-4 h-4 shrink-0 text-[#0284C7]" />
                ) : (
                  <Lock className="w-4 h-4 shrink-0 text-[#0284C7]" />
                )}
                <span>{groupLabels.ownerBtn}</span>
              </button>
              <TrialInfoBadge
                enabled={trialBadgeEnabled}
                featureKey="staff_owner"
                positionClass="top-1.5 right-1.5"
              />
            </div>
          </div>
        )}

        {/* Symmetric 2-Column Main Menu Grid (6 Equal-Size Clear Buttons) */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`w-full h-full min-h-[76px] sm:min-h-[84px] p-3.5 sm:p-4 rounded-2xl border text-left flex items-center justify-between gap-2.5 cursor-pointer transition-all btn-pastel-spring ${
              activeTab === 'products'
                ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border-sky-300 text-[#1E293B] shadow-[0_6px_16px_rgba(125,211,252,0.3)]'
                : 'bg-[#F8FAFC] border-sky-200 text-[#1E293B] hover:bg-[#F0F9FF]'
            }`}
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-white/90 border border-sky-200/80 text-[#0284C7] flex items-center justify-center shrink-0">
                <Package className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <span className="block font-display text-sm sm:text-base font-extrabold text-[#1E293B] leading-snug break-words">
                  {groupLabels.catalog}
                </span>
                <span className="block text-[11px] sm:text-xs font-semibold text-[#475569] leading-snug">
                  {groupLabels.catalogSub(products.length)}
                </span>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (activeMenuGroup !== 'orders') setActiveTab('incoming');
            }}
            className={`w-full h-full min-h-[76px] sm:min-h-[84px] p-3.5 sm:p-4 rounded-2xl border text-left flex items-center justify-between gap-2.5 cursor-pointer transition-all btn-pastel-spring ${
              activeMenuGroup === 'orders'
                ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border-sky-300 text-[#1E293B] shadow-[0_6px_16px_rgba(125,211,252,0.3)]'
                : 'bg-[#F8FAFC] border-sky-200 text-[#1E293B] hover:bg-[#F0F9FF]'
            }`}
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-white/90 border border-sky-200/80 text-[#0284C7] flex items-center justify-center shrink-0">
                <Inbox className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <span className="block font-display text-sm sm:text-base font-extrabold text-[#1E293B] leading-snug break-words">
                  {groupLabels.orders}
                </span>
                <span
                  className={`inline-block text-[11px] sm:text-xs font-bold leading-snug ${
                    totalIncomingBadge > 0 ? 'text-[#92400E]' : 'text-[#475569]'
                  }`}
                >
                  {groupLabels.ordersSub(totalIncomingBadge)}
                </span>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`w-full h-full min-h-[76px] sm:min-h-[84px] p-3.5 sm:p-4 rounded-2xl border text-left flex items-center justify-between gap-2.5 cursor-pointer transition-all btn-pastel-spring ${
              activeTab === 'inventory'
                ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border-sky-300 text-[#1E293B] shadow-[0_6px_16px_rgba(125,211,252,0.3)]'
                : 'bg-[#F8FAFC] border-sky-200 text-[#1E293B] hover:bg-[#F0F9FF]'
            }`}
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-white/90 border border-sky-200/80 text-[#0284C7] flex items-center justify-center shrink-0">
                <Tag className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <span className="block font-display text-sm sm:text-base font-extrabold text-[#1E293B] leading-snug break-words">
                  {groupLabels.pricing}
                </span>
                <span className="block text-[11px] sm:text-xs font-semibold text-[#475569] leading-snug">
                  {groupLabels.pricingSub}
                </span>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (activeMenuGroup !== 'appearance') {
                setActiveTab(canManageStoreAds ? 'ads' : 'background');
              }
            }}
            className={`w-full h-full min-h-[76px] sm:min-h-[84px] p-3.5 sm:p-4 rounded-2xl border text-left flex items-center justify-between gap-2.5 cursor-pointer transition-all btn-pastel-spring ${
              activeMenuGroup === 'appearance'
                ? 'bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border-sky-300 text-[#1E293B] shadow-[0_6px_16px_rgba(125,211,252,0.3)]'
                : 'bg-[#F8FAFC] border-sky-200 text-[#1E293B] hover:bg-[#F0F9FF]'
            }`}
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-white/90 border border-sky-200/80 text-[#0284C7] flex items-center justify-center shrink-0">
                <Film className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <span className="block font-display text-sm sm:text-base font-extrabold text-[#1E293B] leading-snug break-words">
                  {groupLabels.ads}
                </span>
                <span className="block text-[11px] sm:text-xs font-semibold text-[#475569] leading-snug">
                  {groupLabels.adsSub}
                </span>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setShowDeviceTools((prev) => !prev)}
            aria-expanded={showDeviceTools}
            className={`w-full h-full min-h-[76px] sm:min-h-[84px] p-3.5 sm:p-4 rounded-2xl border text-left flex items-center justify-between gap-2.5 cursor-pointer transition-all btn-pastel-spring ${
              showDeviceTools
                ? 'bg-[#E0F2FE] border-sky-300 text-[#0369A1] shadow-xs'
                : 'bg-[#F8FAFC] border-sky-200 text-[#1E293B] hover:bg-[#F0F9FF]'
            }`}
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-white/90 border border-sky-200/80 text-[#0284C7] flex items-center justify-center shrink-0">
                <HardDrive className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <span className="block font-display text-sm sm:text-base font-extrabold text-[#1E293B] leading-snug break-words">
                  {groupLabels.backup}
                </span>
                <span className="block text-[11px] sm:text-xs font-semibold text-[#475569] leading-snug">
                  {groupLabels.backupSub}
                </span>
              </div>
            </div>
          </button>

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
            className="w-full h-full min-h-[76px] sm:min-h-[84px] p-3.5 sm:p-4 rounded-2xl border border-rose-200 bg-rose-50/75 hover:bg-rose-100/80 text-[#1E293B] text-left flex items-center justify-between gap-2.5 cursor-pointer transition-all btn-pastel-spring"
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-white border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <span className="block font-display text-sm sm:text-base font-extrabold text-rose-800 leading-snug break-words">
                  {groupLabels.logout}
                </span>
                <span className="block text-[11px] sm:text-xs font-semibold text-rose-700/80 leading-snug">
                  {groupLabels.logoutSub}
                </span>
              </div>
            </div>
          </button>
        </div>

        {/* Sub-menu Strip (Only shown for Orderan & Iklan Toko tabs, cleanly wrapped) */}
        {activeMenuGroup === 'orders' && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-sky-100">
            <div className="relative">
              <button
                type="button"
                onClick={() => setActiveTab('incoming')}
                className={`min-h-[40px] pl-3.5 pr-8 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  activeTab === 'incoming'
                    ? 'bg-[#0284C7] text-white shadow-xs'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                <Inbox className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.tabOrders(regularIncomingOrders.length).replace(/\s*\([^)]*\)\s*$/, '')}</span>
                <span className="font-mono text-[11px] font-extrabold tabular-nums px-1.5 py-0.5 rounded-full bg-white/85 text-[#0369A1]">
                  {regularIncomingOrders.length}
                </span>
              </button>
              <TrialInfoBadge
                enabled={trialBadgeEnabled}
                featureKey="staff_incoming_orders"
                positionClass="top-1 right-1"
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
                      text: copy.trialPriorityLocked,
                    });
                    return;
                  }
                  setActiveTab('priority');
                }}
                className={`min-h-[40px] pl-3.5 pr-8 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-all ${
                  trialBadgeEnabled
                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                    : activeTab === 'priority'
                      ? 'bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] text-[#1E293B] border border-[#FCD34D] shadow-xs cursor-pointer'
                      : 'bg-[#FFFDF5] border border-[#FDE68A] text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer'
                }`}
              >
                {trialBadgeEnabled ? (
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{copy.tabPriority(priorityIncomingOrders.length).replace(/\s*\([^)]*\)\s*$/, '')}</span>
                {!trialBadgeEnabled && (
                  <span className="font-mono text-[11px] font-extrabold tabular-nums px-1.5 py-0.5 rounded-full bg-white/85 text-[#92400E]">
                    {priorityIncomingOrders.length}
                  </span>
                )}
              </button>
              <TrialInfoBadge
                enabled={trialBadgeEnabled}
                featureKey="staff_priority_orders"
                positionClass="top-1 right-1"
              />
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`min-h-[40px] pl-3.5 pr-8 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  activeTab === 'history'
                    ? 'bg-[#0284C7] text-white shadow-xs'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                <History className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.tabHistory(0).replace(/\s*\([^)]*\)\s*$/, '')}</span>
              </button>
              <TrialInfoBadge
                enabled={trialBadgeEnabled}
                featureKey="staff_order_history"
                positionClass="top-1 right-1"
              />
            </div>
          </div>
        )}

        {activeMenuGroup === 'appearance' && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-sky-100">
            {canManageStoreAds && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setActiveTab('ads')}
                  className={`min-h-[40px] pl-3.5 pr-8 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                    activeTab === 'ads'
                      ? 'bg-[#0284C7] text-white shadow-xs'
                      : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                  }`}
                >
                  <Film className="w-3.5 h-3.5 shrink-0" />
                  <span>{copy.tabAds}</span>
                </button>
                <TrialInfoBadge
                  enabled={trialBadgeEnabled}
                  featureKey="staff_ads"
                  positionClass="top-1 right-1"
                />
              </div>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setActiveTab('background')}
                className={`min-h-[40px] pl-3.5 pr-8 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  activeTab === 'background'
                    ? 'bg-[#0284C7] text-white shadow-xs'
                    : 'bg-[#F0F9FF] border border-sky-200 text-[#1E293B] hover:bg-[#E0F2FE]'
                }`}
              >
                <Paintbrush className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.tabBackground}</span>
              </button>
              <TrialInfoBadge
                enabled={trialBadgeEnabled}
                featureKey="staff_background"
                positionClass="top-1 right-1"
              />
            </div>
          </div>
        )}
      </section>

      {/* Search Product / Barcode & Quick Add Product Bar right under the 2-column Menu Grid */}
      <section className="bg-white/95 rounded-3xl border border-sky-200 p-3.5 sm:p-4 shadow-[0_10px_28px_rgba(148,163,184,0.14)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#0284C7] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => {
              const val = e.target.value;
              setSearchFilter(val);
              if (val.trim() && activeTab !== 'products' && activeTab !== 'inventory') {
                setActiveTab('products');
              }
            }}
            placeholder={copy.searchProductsPlaceholder}
            className="w-full min-h-[48px] pl-11 pr-10 py-2.5 rounded-full bg-[#F8FAFC] border border-sky-200 focus:border-[#38BDF8] focus:bg-white focus:outline-none text-[#1E293B] text-sm"
          />
          {searchFilter && (
            <button
              type="button"
              onClick={() => setSearchFilter('')}
              aria-label="Reset"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full hover:bg-sky-100 text-slate-400 hover:text-[#1E293B] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            if (activeTab !== 'products') setActiveTab('products');
            openAddModal();
          }}
          className="min-h-[48px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer text-center leading-snug shrink-0 shadow-[0_8px_20px_rgba(125,211,252,0.34)] btn-pastel-spring"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>{copy.addProductBtn}</span>
        </button>
      </section>

      {orderAlertToast && (
        <div
          role="status"
          aria-live="polite"
          className={`p-4 rounded-3xl border shadow-[0_14px_34px_rgba(148,163,184,0.18)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pastel-pop ${
            orderAlertToast.kind === 'paid_online'
              ? 'bg-gradient-to-r from-[#ECFDF5] to-[#D1FAE5] border-emerald-300 text-emerald-950'
              : 'bg-gradient-to-r from-[#FEF3C7] to-[#E0F2FE] border-amber-300 text-[#1E293B]'
          }`}
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <span
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                orderAlertToast.kind === 'paid_online'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#0284C7] text-white'
              }`}
            >
              <Bell className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-extrabold">
                {orderAlertToast.kind === 'paid_online'
                  ? (ORDER_ALERT_COPY[language] || ORDER_ALERT_COPY.id).paidOnlineTitle
                  : (ORDER_ALERT_COPY[language] || ORDER_ALERT_COPY.id).cashOrderTitle}
              </p>
              <p className="text-xs sm:text-sm opacity-90 break-words leading-snug">
                {orderAlertToast.customerName} ·{' '}
                <span className="font-mono font-bold">{orderAlertToast.receiptNumber}</span> ·{' '}
                <span className="font-mono font-extrabold">
                  {formatRupiah(orderAlertToast.totalAmount)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => {
                setActiveTab(
                  orderAlertToast.isPriority && !trialBadgeEnabled ? 'priority' : 'incoming'
                );
                setOrderAlertToast(null);
              }}
              className="min-h-[38px] px-4 py-1.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] text-xs font-extrabold cursor-pointer btn-pastel-spring"
            >
              {(ORDER_ALERT_COPY[language] || ORDER_ALERT_COPY.id).openOrderBtn}
            </button>
            <button
              type="button"
              onClick={() => setOrderAlertToast(null)}
              aria-label={(ORDER_ALERT_COPY[language] || ORDER_ALERT_COPY.id).closeAlertAria}
              className="p-1.5 rounded-full hover:bg-black/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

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

      {/* Collapsible Device Tools (Printer + Backup/Restore) */}
      {loggedInStore && showDeviceTools && (
        <div className="space-y-3 animate-pastel-fade">
          <ConnectPrinterBar
            trialBadgeEnabled={trialBadgeEnabled}
            onNotice={(msg) => setBannerMessage({ ...msg, text: tr(msg.text) })}
          />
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
                  {copy.localStorageTitle(loggedInStore.name)}
                </p>
                <p className="text-xs text-[#475569] mt-0.5">
                  {copy.localStorageDesc(
                    storageSummary?.productCount ?? products.length,
                    storageSummary?.videoCount ?? 0,
                    storageSummary?.bannerCount ?? 0,
                    incomingOrders.length
                  )}
                  {storageSummary ? ` (${storageSummary.usedMB} MB)` : ''}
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
                {copy.saveBackup}
              </button>
              <label className="min-h-[40px] px-4 py-1.5 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring">
                <Upload className="w-3.5 h-3.5 text-[#0284C7]" />
                {copy.restoreBackup}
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
        </div>
      )}

      {/* TAB 1: KELOLA PRODUK */}
      {activeTab === 'products' && (
        <section className="space-y-4">
          {renderBrandCategoryFilterPanel()}

          {loadingProducts ? (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-10 text-center text-[#475569] shadow-sm">
              {copy.loadingProducts}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white/95 rounded-3xl border border-sky-200 p-10 text-center space-y-3 shadow-sm">
              <p className="font-display font-bold text-[#1E293B]">
                {copy.emptyProductsTitle}
              </p>
              <p className="text-sm text-[#475569]">
                {copy.emptyProductsDesc}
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
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <p className="text-xs text-[#475569] break-words leading-snug">
                            {p.brand} · {getCategoryName(p.categorySlug)}
                          </p>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1E293B] shrink-0">
                            <TierBadgeIcon tier={tier} className="w-3.5 h-3.5" />
                            {getTierLabel(tier).label}
                          </span>
                        </div>
                        <h3 className="font-display font-bold text-[#1E293B] text-base leading-snug break-words">
                          {p.name}
                        </h3>
                        <p className="text-xs text-[#475569] break-words leading-snug">
                          {[p.variant || copy.standardVariant, p.sizeVolume, p.ageRecommendation]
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
                              {copy.stockLabel(p.stockQty)}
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
                            {copy.processingPhotoAi}
                          </>
                        ) : (
                          <>
                            <Camera className="w-3.5 h-3.5 text-[#0284C7]" />
                            {copy.replacePhotoAi}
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
                          {copy.editBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="min-h-[38px] px-3 py-1.5 rounded-full bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {copy.deleteBtn}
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
                  {copy.inventoryTitle}
                </h2>
                <p className="text-xs sm:text-sm text-[#475569]">
                  {copy.inventorySubtitle}
                </p>
              </div>
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder={copy.searchInventoryPlaceholder}
                className="w-full sm:w-64 min-h-[42px] px-4 py-1.5 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:outline-none text-sm text-[#1E293B]"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F0F9FF] border-b border-sky-200 text-xs font-bold text-[#1E293B]">
                    <th className="py-3 px-4">{copy.thBrandProduct}</th>
                    <th className="py-3 px-4">{copy.thNormalPrice}</th>
                    <th className="py-3 px-4">{copy.thDiscount}</th>
                    <th className="py-3 px-4">{copy.thFinalPrice}</th>
                    <th className="py-3 px-4">{copy.thStock}</th>
                    <th className="py-3 px-4 text-right">{copy.thAction}</th>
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
                            {p.brand} · {getCategoryName(p.categorySlug)}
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
                              <option value="none">{copy.discNone}</option>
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
                            {edit.saving ? copy.savingBtn : copy.saveBtn}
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
          onOrderPaymentUpdated={(updatedOrder, noticeText) => {
            setIncomingOrders((prev) => {
              const next = prev.map((o) =>
                o.receiptNumber === updatedOrder.receiptNumber ? updatedOrder : o
              );
              evaluateOrderNotifications(next);
              return next;
            });
            setBannerMessage({ type: 'ok', text: tr(noticeText) });
          }}
          onOrderPrinted={(printedOrder, noticeText) => {
            setIncomingOrders((prev) =>
              prev.filter((o) => o.receiptNumber !== printedOrder.receiptNumber)
            );
            setHistoryRefreshSignal((n) => n + 1);
            setBannerMessage({ type: 'ok', text: tr(noticeText) });
          }}
          onNotice={(msg) => setBannerMessage({ ...msg, text: tr(msg.text) })}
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
          onOrderPaymentUpdated={(updatedOrder, noticeText) => {
            setIncomingOrders((prev) => {
              const next = prev.map((o) =>
                o.receiptNumber === updatedOrder.receiptNumber ? updatedOrder : o
              );
              evaluateOrderNotifications(next);
              return next;
            });
            setBannerMessage({ type: 'ok', text: tr(noticeText) });
          }}
          onOrderPrinted={(printedOrder, noticeText) => {
            setIncomingOrders((prev) =>
              prev.filter((o) => o.receiptNumber !== printedOrder.receiptNumber)
            );
            setHistoryRefreshSignal((n) => n + 1);
            setBannerMessage({ type: 'ok', text: tr(noticeText) });
          }}
          onNotice={(msg) => setBannerMessage({ ...msg, text: tr(msg.text) })}
        />
      )}

      {/* TAB: HISTORY ORDERAN */}
      {activeTab === 'history' && loggedInStore && (
        <StaffOrderHistoryView
          store={loggedInStore}
          staffToken={staffToken}
          refreshSignal={historyRefreshSignal}
          trialBadgeEnabled={trialBadgeEnabled}
          onNotice={(msg) => setBannerMessage({ ...msg, text: tr(msg.text) })}
        />
      )}

      {/* TAB 3: MENU OWNER (DIPROTEKSI USER ID & PASSWORD MENU OWNER) */}
      {activeTab === 'dashboard' && loggedInStore && (
        ownerToken ? (
          <div className="space-y-5">
            <div className="bg-[#ECFDF5] border border-emerald-200 rounded-3xl px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm">
              <div className="flex items-center gap-2 text-xs sm:text-sm text-emerald-950">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{copy.ownerActiveBanner(loggedInStore.name)}</span>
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
                  {copy.lockOwnerBtn}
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
                    {copy.editStaffPassTitle}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#475569]">
                    {copy.editStaffPassDesc.replace('{uid}', loggedInStore.userId)}
                  </p>
                </div>
              </div>

              {trialBadgeEnabled || loggedInStore.isTrial ? (
                <div className="rounded-2xl bg-[#FFFDF5] border border-[#FDE68A] px-4 py-3 text-xs sm:text-sm text-[#92400E]">
                  {copy.trialFixedCredsNote}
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
                        text: copy.errStaffPassMin,
                      });
                      return;
                    }
                    if (confirmPass && nextPass !== confirmPass) {
                      setStaffPasswordMsg({
                        type: 'err',
                        text: copy.errStaffPassMismatch,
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
                      setStaffPasswordMsg({ type: 'ok', text: tr(res.message || copy.okStaffPassUpdated) });
                    } catch (err: any) {
                      setStaffPasswordMsg({
                        type: 'err',
                        text: tr(err?.message || copy.errStaffPassSave),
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
                        {copy.newStaffPassLabel}
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type={showNewStaffPassword ? 'text' : 'password'}
                          value={newStaffPasswordInput}
                          onChange={(e) => setNewStaffPasswordInput(e.target.value)}
                          placeholder={copy.min4CharsPlaceholder}
                          minLength={4}
                          maxLength={100}
                          required
                          className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:outline-none text-sm text-[#1E293B] bg-[#F8FAFC]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewStaffPassword((prev) => !prev)}
                          aria-label={copy.togglePassAria}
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
                        {copy.confirmStaffPassLabel}
                      </label>
                      <input
                        type={showNewStaffPassword ? 'text' : 'password'}
                        value={confirmStaffPasswordInput}
                        onChange={(e) => setConfirmStaffPasswordInput(e.target.value)}
                        placeholder={copy.repeatPassPlaceholder}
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
                      {savingStaffPassword ? copy.savingBtn : copy.saveStaffPassBtn}
                    </button>
                  </div>
                </form>
              )}
            </section>

            <OwnerPaymentSettingsCard
              store={loggedInStore}
              ownerToken={ownerToken}
              trialBadgeEnabled={trialBadgeEnabled}
            />

            <OwnerDashboardView storeId={loggedInStore.id} staffToken={ownerToken} />
          </div>
        ) : (
          <section className="max-w-lg mx-auto bg-white/95 rounded-3xl border border-sky-200 overflow-hidden shadow-[0_20px_48px_rgba(148,163,184,0.22)] animate-pastel-pop">
            <div className="bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-6 py-5 flex items-center gap-3.5 border-b border-sky-200">
              <div className="w-11 h-11 rounded-2xl bg-white/90 border border-sky-200 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-[#0284C7]" />
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#1E293B]">{copy.ownerUnlockTitle}</h2>
                <p className="text-xs text-[#475569]">
                  {copy.ownerUnlockSubtitle}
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
                  {copy.ownerUidLabel}
                </label>
                <input
                  type="text"
                  value={ownerUserIdInput}
                  onChange={(e) => setOwnerUserIdInput(e.target.value)}
                  placeholder={copy.ownerUidPlaceholder}
                  autoComplete="off"
                  className="w-full min-h-[46px] px-4 py-2 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:outline-none font-mono text-sm text-[#1E293B] bg-[#F8FAFC]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                  {copy.ownerPassLabel}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#0284C7] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type={showOwnerPassword ? 'text' : 'password'}
                    value={ownerPasswordInput}
                    onChange={(e) => setOwnerPasswordInput(e.target.value)}
                    placeholder={copy.ownerPassPlaceholder}
                    className="w-full min-h-[46px] pl-11 pr-12 py-2 rounded-full border border-sky-200 focus:border-[#38BDF8] focus:outline-none text-sm text-[#1E293B] bg-[#F8FAFC]"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowOwnerPassword((prev) => !prev)}
                    aria-label={copy.togglePassAria}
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
                {ownerAuthLoading ? copy.verifying : copy.openOwnerBtn}
              </button>
            </form>
          </section>
        )
      )}

      {/* TAB 4: IKLAN BERBAYAR TOKO */}
      {activeTab === 'ads' && canManageStoreAds && loggedInStore && (
        <VideoAdsManager
          title={copy.adsManagerTitle}
          subtitle={copy.adsManagerSubtitle}
          storageMode="device"
          storeId={loggedInStore.id}
          authToken={staffToken || ''}
          onAdsChanged={() => {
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
                {copy.bgTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#475569] mt-1">
                {copy.bgSubtitle} ({loggedInStore.name})
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <label
                className={`min-h-[46px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer shadow-sm btn-pastel-spring ${
                  savingBackground ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>{savingBackground ? copy.processingBtn : copy.uploadBgBtn}</span>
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
                        text: copy.okBgSaved,
                      });
                    } catch (err: any) {
                      setBannerMessage({
                        type: 'err',
                        text: tr(err?.message || copy.errBgProcess),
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
                        text: copy.okBgReset,
                      });
                    } finally {
                      setSavingBackground(false);
                    }
                  }}
                  className="min-h-[46px] px-4 py-2.5 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] font-bold text-sm inline-flex items-center gap-2 cursor-pointer btn-pastel-spring"
                >
                  <RotateCcw className="w-4 h-4 text-[#0284C7]" />
                  <span>{copy.resetDefaultBtn}</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold text-[#1E293B]">{copy.bgPreviewTitle}</p>
            <div className="relative w-full min-h-[220px] sm:aspect-[16/9] max-h-[380px] rounded-3xl border border-sky-200 overflow-hidden bg-gradient-to-br from-[#E0F2FE] via-[#F0FDF4] to-[#FEF9C3] flex items-center justify-center">
              {customBackgroundUrl ? (
                <>
                  <img
                    src={customBackgroundUrl}
                    alt={copy.bgCustomAlt}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-slate-900/25 flex items-center justify-center p-3 sm:p-6">
                    <div className="bg-white/95 rounded-3xl border border-sky-200 px-4 sm:px-6 py-3 sm:py-4 text-center shadow-lg max-w-sm">
                      <p className="font-display font-extrabold text-[#1E293B] text-sm sm:text-base">
                        {copy.bgCustomActive}
                      </p>
                      <p className="text-xs text-[#475569] mt-1">
                        {copy.bgCustomDesc}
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
                        alt={copy.bgPreviewTitle}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover opacity-20 animate-baby-backdrop"
                      />
                      <div className="absolute inset-0 bg-gradient-to-b from-[#E0F2FE]/80 via-[#F0FDF4]/80 to-[#FEF9C3]/80 flex items-center justify-center p-3 sm:p-6">
                        <div className="bg-white/95 backdrop-blur-sm rounded-3xl border border-sky-200 px-4 sm:px-6 py-3 sm:py-4 text-center shadow-lg max-w-md space-y-1.5">
                          <p className="font-display font-extrabold text-[#1E293B] text-sm sm:text-base">
                            {activeHoliday
                              ? copy.bgHolidayActive(activeHoliday.name)
                              : copy.bgDefaultActive}
                          </p>
                          <p className="text-xs sm:text-sm text-[#475569]">
                            {activeHoliday
                              ? `${formatDateLocalized(activeHoliday.startDateStr)} – ${formatDateLocalized(activeHoliday.endDateStr)} · ${copy.bgHolidayDesc}`
                              : copy.bgDefaultDesc}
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
                  {form.id ? copy.modalEditTitle : copy.modalAddTitle}
                </h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  {copy.modalSubtitle}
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
                  1. {copy.step2IdentityTitle.replace(/^\d+\.\s*/, '')}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {/* Cascading Brand Selector */}
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {copy.selectBrandLabel}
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
                            {copy.chooseBrandOpt}
                          </option>
                          {brandCatalogMeta.brands.map((b) => (
                            <option key={b.key} value={b.label}>
                              {b.label} ({b.count})
                            </option>
                          ))}
                          <option value="__NEW__">{copy.addNewBrandOpt}</option>
                        </select>
                      </div>
                    ) : (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          required
                          value={form.brand}
                          onChange={(e) => setForm({ ...form, brand: e.target.value })}
                          placeholder={copy.newBrandPlaceholder}
                          className="flex-1 min-h-[44px] px-3 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                        />
                        {brandCatalogMeta.brands.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setBrandSelectMode('existing')}
                            className="min-h-[44px] px-2.5 rounded-xl border border-sky-200 bg-white hover:bg-[#F0F9FF] text-xs font-semibold text-[#1E293B] cursor-pointer shrink-0"
                          >
                            {copy.chooseFromListBtn}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Dynamic Category Selector grouped by Brand */}
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {copy.categoryLabel}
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
                          <optgroup label={copy.brandCatGroup(form.brand)}>
                            {staffCategories
                              .filter((c) => modalBrandCategories.has(c.slug))
                              .map((c) => (
                                <option key={c.slug} value={c.slug}>
                                  {getCategoryName(c.slug, c.name)}
                                </option>
                              ))}
                          </optgroup>
                          <optgroup label={copy.otherCatGroup}>
                            {staffCategories
                              .filter((c) => !modalBrandCategories.has(c.slug))
                              .map((c) => (
                                <option key={c.slug} value={c.slug}>
                                  {getCategoryName(c.slug, c.name)}
                                </option>
                              ))}
                          </optgroup>
                        </>
                      ) : (
                        staffCategories.map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {getCategoryName(c.slug, c.name)}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {copy.productNameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder={copy.productNamePlaceholder}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {copy.variantLabel}
                    </label>
                    <input
                      type="text"
                      value={form.variant}
                      onChange={(e) => setForm({ ...form, variant: e.target.value })}
                      placeholder={copy.variantPlaceholder}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {copy.sizeVolumeLabel}
                    </label>
                    <input
                      type="text"
                      value={form.sizeVolume}
                      onChange={(e) => setForm({ ...form, sizeVolume: e.target.value })}
                      placeholder={copy.sizeVolumePlaceholder}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {copy.barcodeLabel}
                    </label>
                    <input
                      type="text"
                      value={form.barcode}
                      onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                      placeholder={copy.barcodePlaceholder}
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
                    2. {copy.step1PhotoTitle.replace(/^\d+\.\s*/, '')}
                  </h3>
                  <p className="text-xs text-[#475569] mt-0.5">
                    {copy.step1PhotoDesc}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {(
                    [
                      { key: 'primaryPhotoUrl', label: copy.photoPrimaryLabel },
                      { key: 'frontPackagingUrl', label: copy.photoFrontLabel },
                      { key: 'backPackagingUrl', label: copy.photoBackLabel },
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
                          {copy.chooseUploadImg}
                        </div>
                      )}
                      <label className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#E0F2FE] border border-sky-200 hover:bg-[#BAE6FD]/70 text-[#1E293B] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer btn-pastel-spring">
                        <Upload className="w-3.5 h-3.5 text-[#0284C7]" />
                        {form[slot.key] ? copy.replaceImg : copy.uploadImg}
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
                  {copy.step3PriceTitle}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {copy.normalPriceLabel}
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
                      {copy.promoTypeLabel}
                    </label>
                    <div className="flex flex-wrap sm:flex-nowrap gap-2">
                      <div className="inline-flex flex-wrap rounded-xl border border-sky-200 bg-white p-1 max-w-full">
                        {(
                          [
                            { key: 'none', label: copy.promoNone },
                            { key: 'percent', label: copy.promoPercent },
                            { key: 'nominal', label: copy.promoNominal },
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
                          placeholder={
                            form.discountType === 'percent'
                              ? copy.discPercentPlaceholder
                              : copy.discNominalPlaceholder
                          }
                          className="flex-1 min-w-[110px] min-h-[44px] px-3 rounded-xl border border-sky-200 text-sm font-mono bg-white text-[#1E293B] tabular-nums"
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {copy.stockQtyLabel}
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
                        {copy.finalConsumerPriceLabel}
                      </p>
                      {modalDiscountAmount > 0 && (
                        <p className="text-xs text-rose-700 font-medium">
                          {copy.discountCutLabel(formatRupiah(modalDiscountAmount))}
                        </p>
                      )}
                    </div>
                    <p className="font-mono text-xl font-bold text-[#0369A1] tabular-nums">
                      {formatRupiah(modalPricingPreview.storePrice)}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {copy.tierLabel}
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={form.aiPriceTier}
                        onChange={(e) =>
                          setForm({ ...form, aiPriceTier: e.target.value as PriceTier | '' })
                        }
                        className="flex-1 min-h-[44px] px-3 rounded-xl border border-sky-200 text-sm text-[#1E293B] bg-white"
                      >
                        <option value="">{copy.tierAuto}</option>
                        <option value="GOLD">{copy.tierGold}</option>
                        <option value="PLATINUM">{copy.tierPlatinum}</option>
                        <option value="PREMIUM">{copy.tierPremium}</option>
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
                        {copy.checkTierBtn}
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
                      {copy.step4AiTitle}
                    </h3>
                    <p className="text-xs text-[#475569] mt-0.5">
                      {copy.step4AiDescPre}
                      <strong>{copy.step4AiDescStrong}</strong>
                      {copy.step4AiDescPost}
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
                    {aiLookupLoading ? copy.aiFillingBtn : copy.aiHelperBtn}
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
                      {copy.compositionLabel}
                    </label>
                    <textarea
                      rows={2}
                      value={form.composition}
                      onChange={(e) => setForm({ ...form, composition: e.target.value })}
                      placeholder={copy.compositionPlaceholder}
                      className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {copy.ageLabel}
                    </label>
                    <input
                      type="text"
                      value={form.ageRecommendation}
                      onChange={(e) => setForm({ ...form, ageRecommendation: e.target.value })}
                      placeholder={copy.agePlaceholder}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {copy.descriptionLabel}
                    </label>
                    <textarea
                      rows={2}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      placeholder={copy.descriptionPlaceholder}
                      className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {copy.specsLabel}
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
                      {copy.benefitsLabel}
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
                        {copy.usageLabel}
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
                        {copy.sourceLabel}
                      </label>
                      <input
                        type="text"
                        value={form.verifiedSource}
                        onChange={(e) => setForm({ ...form, verifiedSource: e.target.value })}
                        placeholder={copy.sourcePlaceholder}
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
                  {copy.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={savingProduct || aiLookupLoading}
                  className="min-h-[48px] px-6 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_8px_18px_rgba(125,211,252,0.32)] btn-pastel-spring"
                >
                  <Check className="w-4 h-4" />
                  {savingProduct ? copy.savingBtn : copy.saveProductBtn}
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
                {copy.deleteModalTitle}
              </h3>
            </div>
            <div className="p-5 sm:p-6 space-y-4">
              <p className="text-sm text-[#475569]">
                {copy.deleteModalDesc(deleteTarget.name, deleteTarget.brand)}
              </p>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="min-h-[44px] px-5 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-sm font-bold cursor-pointer btn-pastel-spring"
                >
                  {copy.cancelBtn}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteProduct}
                  className="min-h-[44px] px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold cursor-pointer disabled:opacity-60 shadow-sm btn-pastel-spring"
                >
                  {deleting ? copy.deletingBtn : copy.confirmDeleteBtn}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
