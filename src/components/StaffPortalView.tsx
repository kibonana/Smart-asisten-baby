import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  ArrowLeft,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coins,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FolderOpen,
  HardDrive,
  History,
  Inbox,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Package,
  Paintbrush,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  ShoppingCart,
  Store,
  Trash2,
  Upload,
  X,
  AlertTriangle,
} from 'lucide-react';
import {
  DEFAULT_SERVICE_FEE_TOTAL,
  formatRupiah,
  resolveCategoryName,
  slugifyStoreCategoryName,
} from '../constants/categories';
import {
  cleanOrderPrefix,
  getOrderDisplayNumber,
} from '../utils/orderNumber';
import { dataRepository } from '../services/dataRepository';
import {
  authenticateStaffPortalLogin,
  clearStoreSession,
  toFriendlyAuthError,
  unlockOwnerDashboard,
  updateSavedStoreSession,
} from '../services/authService';
import {
  syncPushSubscriptionWithServer,
  triggerSystemNotification,
  unsubscribeCurrentPushDevice,
} from '../services/notificationService';
import {
  registerDevicePushToken,
  revokeDevicePushToken,
} from '../services/deviceTokenService';
import { isFirebaseConfigured } from '../services/firebase';
import { safeParseJsonResponse, toFriendlyErrorMessage } from '../services/apiClient';
import {
  fetchStoreFromFirestore,
  subscribeStoreCategoriesInFirestore,
  subscribeStoreInFirestore,
  subscribeStoreOrdersInFirestore,
  subscribeStoreProductsInFirestore,
} from '../services/firestoreSync';
import type {
  BillingGroupSummary,
  CategorySlug,
  DiscountType,
  ExcelProductRow,
  ProductRecord,
  SalesOrderRecord,
  ServiceFeeConfig,
  StoreCategoryRecord,
  StorePublicInfo,
  StoreStaffAccount,
} from '../types';
import { DuluinLogoMark } from './MockupIcons';
import { LanguageSwitcher } from './LanguageSwitcher';
import { NotificationPermissionBanner } from './NotificationPermissionBanner';
import { OwnerAccordionCard } from './OwnerAccordionCard';
import { OwnerDashboardView } from './OwnerDashboardView';
import { OwnerPaymentSettingsCard } from './OwnerPaymentSettingsCard';
import { ProductVisual } from './ProductVisual';
import { RoleErrorBoundary } from './RoleErrorBoundary';
import { SprinterPortalView } from './SprinterPortalView';
import {
  ConnectPrinterBar,
  StaffIncomingOrdersView,
  StaffOrderHistoryView,
} from './StaffOrdersPanel';
import { StoreBarcodeCard } from './StoreBarcodeCard';
import { useI18n } from '../i18n/I18nContext';
import { STAFF_PORTAL_COPY } from '../i18n/dictionaries/staffPortal';
import {
  STORE_SYNC_WINDOW_EVENT,
  dispatchLocalStoreSync,
  subscribeToStoreEvents,
  type StoreSyncEvent,
} from '../utils/storeSync';

interface StaffPortalViewProps {
  selectedStore: StorePublicInfo | null;
  initialStaffAuth?: {
    store: StorePublicInfo;
    role: 'staff' | 'sprinter' | 'owner';
    token: string;
    staffAccount?: StoreStaffAccount;
  } | null;
  initialOwnerAuth?: { store: StorePublicInfo; token: string } | null;
  focusReceiptNumber?: string | null;
  onFocusReceiptConsumed?: () => void;
  onClearInitialAuth?: () => void;
  onBackHome: () => void;
  onLogoutToLogin?: (notice?: string) => void;
  onStoreAuthenticated?: (store: StorePublicInfo) => void;
  onBackgroundChanged?: (dataUrl: string) => void;
}

type StaffTab =
  | 'overview'
  | 'products'
  | 'inventory'
  | 'low_stock'
  | 'incoming'
  | 'history'
  | 'dashboard'
  | 'backup'
  | 'barcode';

const LOW_STOCK_THRESHOLD = 10;

interface ProductFormState {
  id?: number;
  categorySlug: CategorySlug;
  name: string;
  brand: string;
  variant: string;
  sizeVolume: string;
  barcode: string;
  description: string;
  primaryPhotoUrl: string;
  frontPackagingUrl: string;
  backPackagingUrl: string;
  originalPrice: string;
  discountType: DiscountType;
  discountValue: string;
  stockQty: string;
}

const EMPTY_FORM: ProductFormState = {
  categorySlug: '',
  name: '',
  brand: '',
  variant: '',
  sizeVolume: '',
  barcode: '',
  description: '',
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

async function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Format gambar tidak valid.'));
    };
    img.onload = () => {
      try {
        const maxDim = 800;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.src = objectUrl;
  });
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

function playStaffOrderNotificationChime(kind: 'cash' | 'paid_online'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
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
    // Ignore browser audio autoplay lock
  }
}

function parseExcelPriceValue(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.round(raw);
  }
  const str = String(raw ?? '').trim();
  if (!str) return NaN;
  const digits = str.replace(/[^0-9.,-]/g, '');
  if (!digits) return NaN;
  // Handle Indonesian "18.500" thousands separator or "18,500"
  if (/^\d{1,3}(\.\d{3})+$/.test(digits)) {
    return Number(digits.replace(/\./g, ''));
  }
  if (/^\d{1,3}(,\d{3})+$/.test(digits)) {
    return Number(digits.replace(/,/g, ''));
  }
  const normalized = digits.replace(/,/g, '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.round(parsed) : NaN;
}

export const StaffPortalView: React.FC<StaffPortalViewProps> = ({
  selectedStore: _selectedStore,
  initialStaffAuth = null,
  initialOwnerAuth = null,
  focusReceiptNumber = null,
  onFocusReceiptConsumed,
  onClearInitialAuth,
  onBackHome,
  onLogoutToLogin,
  onStoreAuthenticated,
  onBackgroundChanged,
}) => {
  const { language, tr } = useI18n();
  const copy = STAFF_PORTAL_COPY[language] || STAFF_PORTAL_COPY.id;

  const initialSession = initialStaffAuth
    ? initialStaffAuth
    : initialOwnerAuth
      ? { store: initialOwnerAuth.store, role: 'owner' as const, token: initialOwnerAuth.token }
      : null;

  const [staffToken, setStaffToken] = useState<string | null>(() =>
    initialSession ? initialSession.token : null
  );
  const [ownerToken, setOwnerToken] = useState<string | null>(() =>
    initialOwnerAuth?.token || (initialSession?.role === 'owner' ? initialSession.token : null)
  );
  const [staffRole, setStaffRole] = useState<'staff' | 'sprinter' | 'owner'>(() =>
    initialSession?.role || 'staff'
  );
  const [loggedInStore, setLoggedInStore] = useState<StorePublicInfo | null>(() =>
    initialSession ? initialSession.store : null
  );
  const [staffAccount, setStaffAccount] = useState<StoreStaffAccount | null>(() =>
    initialStaffAuth?.staffAccount || null
  );
  const prevSessionIdentityRef = useRef<string | null>(
    initialSession
      ? `${initialSession.store.id}:${initialSession.role}:${initialStaffAuth?.staffAccount?.id || ''}`
      : null
  );

  // Staff Login Gate Form
  const [userIdInput, setUserIdInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Separate Owner Login Gate inside Menu Owner tab
  const [ownerUserIdInput, setOwnerUserIdInput] = useState('');
  const [ownerPasswordInput, setOwnerPasswordInput] = useState('');
  const [showOwnerPassword, setShowOwnerPassword] = useState(false);
  const [ownerAuthError, setOwnerAuthError] = useState('');
  const [ownerAuthLoading, setOwnerAuthLoading] = useState(false);

  // Owner Change Staff Password
  const [passwordCardOpen, setPasswordCardOpen] = useState(false);
  const [newStaffPasswordInput, setNewStaffPasswordInput] = useState('');
  const [confirmStaffPasswordInput, setConfirmStaffPasswordInput] = useState('');
  const [showNewStaffPassword, setShowNewStaffPassword] = useState(false);
  const [savingStaffPassword, setSavingStaffPassword] = useState(false);
  const [staffPasswordMsg, setStaffPasswordMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Custom Store Background
  const [customBackgroundUrl, setCustomBackgroundUrl] = useState('');
  const [savingBackground, setSavingBackground] = useState(false);

  // Navigation Tabs & Staged Catalog Flow (Category -> Brand -> SKU)
  const [activeTab, setActiveTab] = useState<StaffTab>('overview');
  const [showOwnerFeeDetail, setShowOwnerFeeDetail] = useState(false);
  const [catalogCategory, setCatalogCategory] = useState<CategorySlug | null>(null);
  const [catalogBrand, setCatalogBrand] = useState<string | null>(null);
  const [searchFilter, setSearchFilter] = useState('');

  // Store Data State
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [staffCategories, setStaffCategories] = useState<StoreCategoryRecord[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [togglingStoreOpen, setTogglingStoreOpen] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Orders & Notifications
  const [incomingOrders, setIncomingOrders] = useState<SalesOrderRecord[]>([]);
  const [loadingIncomingOrders, setLoadingIncomingOrders] = useState(false);
  const [todayHistorySummary, setTodayHistorySummary] = useState<{
    count: number;
    totalRevenue: number;
  }>({ count: 0, totalRevenue: 0 });
  const [ownerBillingRecap, setOwnerBillingRecap] = useState<BillingGroupSummary | null>(null);
  const [ownerFeeConfig, setOwnerFeeConfig] = useState<ServiceFeeConfig | null>(null);
  const [ordersSubTab, setOrdersSubTab] = useState<'incoming' | 'history'>('incoming');
  const [localFocusReceipt, setLocalFocusReceipt] = useState<string | null>(null);
  const [historyRefreshSignal, setHistoryRefreshSignal] = useState(0);
  const [orderAlertToast, setOrderAlertToast] = useState<{
    id: string;
    kind: 'cash' | 'paid_online';
    receiptNumber: string;
    customerName: string;
    totalAmount: number;
  } | null>(null);
  const knownOrderPaymentStatesRef = useRef<Map<string, string>>(new Map());
  const ordersAlertHydratedRef = useRef(false);

  // Inline Inventory Editor & Low Stock Restock
  const [inventoryEdits, setInventoryEdits] = useState<Record<number, InventoryEditRow>>({});
  const [lowStockDrafts, setLowStockDrafts] = useState<Record<number, string>>({});
  const [lowStockSavingId, setLowStockSavingId] = useState<number | null>(null);
  const [lowStockStatusFilter, setLowStockStatusFilter] = useState<'all' | 'zero' | 'low'>('all');

  // Add / Edit Product Modal (supports Manual OR Excel Upload when adding)
  const [formOpen, setFormOpen] = useState(false);
  const [addMode, setAddMode] = useState<'manual' | 'excel'>('manual');
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [categorySelectMode, setCategorySelectMode] = useState<'existing' | 'new'>('new');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategorySubtitle, setNewCategorySubtitle] = useState('');
  const [brandSelectMode, setBrandSelectMode] = useState<'existing' | 'new'>('existing');
  const [savingProduct, setSavingProduct] = useState(false);
  const [modalNotice, setModalNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Bulk Excel Import State
  const [excelFileName, setExcelFileName] = useState('');
  const [excelRows, setExcelRows] = useState<ExcelProductRow[]>([]);
  const [excelParsing, setExcelParsing] = useState(false);
  const [excelImporting, setExcelImporting] = useState(false);
  const [excelCategoryMode, setExcelCategoryMode] = useState<'existing' | 'new'>('new');
  const [excelCategorySlug, setExcelCategorySlug] = useState('');
  const [excelCategoryName, setExcelCategoryName] = useState('');
  const [excelCategorySubtitle, setExcelCategorySubtitle] = useState('');

  // Store Category Create / Edit / Delete Modals
  const [categoryModalMode, setCategoryModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingCategoryTarget, setEditingCategoryTarget] = useState<{
    slug: string;
    name: string;
    subtitle: string;
    count: number;
  } | null>(null);
  const [categoryNameInput, setCategoryNameInput] = useState('');
  const [categorySubtitleInput, setCategorySubtitleInput] = useState('');
  const [categoryModalNotice, setCategoryModalNotice] = useState<string | null>(null);
  const [savingCategory, setSavingCategory] = useState(false);

  const [deleteCategoryTarget, setDeleteCategoryTarget] = useState<{
    slug: string;
    name: string;
    subtitle: string;
    count: number;
  } | null>(null);
  const [deleteReassignMode, setDeleteReassignMode] = useState<'existing' | 'new'>('existing');
  const [deleteReassignSlug, setDeleteReassignSlug] = useState('');
  const [deleteReassignNewName, setDeleteReassignNewName] = useState('');
  const [deleteReassignNewSubtitle, setDeleteReassignNewSubtitle] = useState('');
  const [deleteCategoryNotice, setDeleteCategoryNotice] = useState<string | null>(null);
  const [deletingCategory, setDeletingCategory] = useState(false);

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
    if (initialStaffAuth) {
      const nextIdentity = `${initialStaffAuth.store.id}:${initialStaffAuth.role}:${initialStaffAuth.staffAccount?.id || ''}`;
      const identityChanged = prevSessionIdentityRef.current !== nextIdentity;
      prevSessionIdentityRef.current = nextIdentity;

      setStaffToken(initialStaffAuth.token);
      setOwnerToken((prev) =>
        initialOwnerAuth?.token
          ? initialOwnerAuth.token
          : initialStaffAuth.role === 'owner'
            ? initialStaffAuth.token
            : identityChanged
              ? null
              : prev
      );
      setStaffRole(initialStaffAuth.role);
      setLoggedInStore(initialStaffAuth.store);
      setStaffAccount(initialStaffAuth.staffAccount || null);
      if (identityChanged && !focusReceiptNumber) {
        setActiveTab('overview');
      }
    } else if (initialOwnerAuth) {
      const nextIdentity = `${initialOwnerAuth.store.id}:owner:`;
      const identityChanged = prevSessionIdentityRef.current !== nextIdentity;
      prevSessionIdentityRef.current = nextIdentity;

      setStaffToken(initialOwnerAuth.token);
      setOwnerToken(initialOwnerAuth.token);
      setStaffRole('owner');
      setLoggedInStore(initialOwnerAuth.store);
      setStaffAccount(null);
      if (identityChanged && !focusReceiptNumber) {
        setActiveTab('overview');
      }
    }
  }, [initialStaffAuth, initialOwnerAuth, focusReceiptNumber]);

  useEffect(() => {
    if (!focusReceiptNumber || !loggedInStore) return;
    if (staffRole !== 'sprinter' && staffAccount?.role !== 'sprinter') {
      setActiveTab('incoming');
      setOrdersSubTab('incoming');
    }
  }, [focusReceiptNumber, loggedInStore, staffAccount?.role, staffRole]);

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
      } catch (err: unknown) {
        setBannerMessage({
          type: 'err',
          text: tr(toFriendlyErrorMessage(err, copy.errLoadProducts)),
        });
      } finally {
        setLoadingProducts(false);
      }
    },
    [loggedInStore?.id, copy.errLoadProducts, tr]
  );

  const evaluateOrderNotifications = useCallback(
    (ordersList: SalesOrderRecord[]) => {
      const nextMap = knownOrderPaymentStatesRef.current;
      const storeId = loggedInStore?.id || 0;
      const targetRole = staffRole === 'owner' ? 'owner' : 'staff';

      if (!ordersAlertHydratedRef.current) {
        nextMap.clear();
        for (const order of ordersList) {
          const method = order.paymentMethod || 'cash';
          const status =
            order.paymentStatus || (method === 'cash' ? 'waiting_cash' : 'pending_online');
          const orderStatus = order.status || 'incoming';
          nextMap.set(order.receiptNumber, `${method}:${status}:${orderStatus}`);
        }
        ordersAlertHydratedRef.current = true;
        return;
      }

      let latestAlert: {
        id: string;
        kind: 'cash' | 'paid_online';
        receiptNumber: string;
        customerName: string;
        totalAmount: number;
      } | null = null;

      for (const order of ordersList) {
        const method = order.paymentMethod || 'cash';
        const status =
          order.paymentStatus || (method === 'cash' ? 'waiting_cash' : 'pending_online');
        const orderStatus = order.status || 'incoming';
        const signature = `${method}:${status}:${orderStatus}`;
        const prevSignature = nextMap.get(order.receiptNumber);

        if (prevSignature !== signature) {
          nextMap.set(order.receiptNumber, signature);
          const prevPaymentPart = prevSignature ? prevSignature.split(':').slice(0, 2).join(':') : '';
          const currPaymentPart = `${method}:${status}`;
          const prevOrderPart = prevSignature ? prevSignature.split(':')[2] : '';

          const isPaidOnlineNow =
            method !== 'cash' && status === 'paid' && prevPaymentPart !== currPaymentPart;
          const isNewCashOrder = method === 'cash' && !prevSignature;
          const isReadyForCashierNow =
            orderStatus === 'ready_for_pickup' && prevOrderPart !== 'ready_for_pickup';

          const orderDisplayLabel = getOrderDisplayNumber(order, loggedInStore?.name);
          if (isPaidOnlineNow || isNewCashOrder) {
            latestAlert = {
              id: `${order.receiptNumber}-${Date.now()}`,
              kind: isPaidOnlineNow ? 'paid_online' : 'cash',
              receiptNumber: orderDisplayLabel,
              customerName: order.customerName,
              totalAmount: Number(order.totalAmount) || 0,
            };

            void triggerSystemNotification({
              dedupeKey: `staff-${storeId}-${order.receiptNumber}-${isPaidOnlineNow ? 'paid' : 'new-cash'}`,
              title: isPaidOnlineNow
                ? copy.notifPaidTitle(orderDisplayLabel)
                : copy.notifCashTitle(orderDisplayLabel),
              body: `${order.customerName || copy.notifConsumerFallback} · ${formatRupiah(Number(order.totalAmount) || 0)}`,
              tag: `duluin-store-${storeId}-${order.receiptNumber}`,
              data: {
                targetRole,
                storeId,
                receiptNumber: order.receiptNumber,
                status: orderStatus,
              },
            });
          } else if (isReadyForCashierNow) {
            void triggerSystemNotification({
              dedupeKey: `staff-${storeId}-${order.receiptNumber}-ready`,
              title: copy.notifReadyTitle(orderDisplayLabel),
              body: copy.notifReadyBody(order.customerName || copy.notifConsumerFallback),
              tag: `duluin-cashier-ready-${storeId}-${order.receiptNumber}`,
              data: {
                targetRole,
                storeId,
                receiptNumber: order.receiptNumber,
                status: 'ready_for_pickup',
              },
            });
          } else if (orderStatus === 'preparing' && prevOrderPart !== 'preparing') {
            void triggerSystemNotification({
              dedupeKey: `staff-${storeId}-${order.receiptNumber}-preparing`,
              title: copy.notifPreparingTitle(orderDisplayLabel),
              body: copy.notifPreparingBody(
                order.assignedSprinterName || copy.sprinterFallback,
                order.customerName || copy.notifConsumerFallback
              ),
              tag: `duluin-cashier-prep-${storeId}-${order.receiptNumber}`,
              data: {
                targetRole,
                storeId,
                receiptNumber: order.receiptNumber,
                status: 'preparing',
              },
            });
          } else if (orderStatus === 'cancelled' && prevOrderPart !== 'cancelled') {
            void triggerSystemNotification({
              dedupeKey: `staff-${storeId}-${order.receiptNumber}-cancelled`,
              title: copy.notifCancelledTitle(orderDisplayLabel),
              body: copy.notifCancelledBody(order.customerName || copy.notifConsumerFallback),
              tag: `duluin-cancel-${storeId}-${order.receiptNumber}`,
              data: {
                targetRole,
                storeId,
                receiptNumber: order.receiptNumber,
                status: 'cancelled',
              },
            });
          }
        }
      }

      if (latestAlert) {
        setOrderAlertToast(latestAlert);
        playStaffOrderNotificationChime(latestAlert.kind);
      }
    },
    [loggedInStore?.id, staffRole, copy]
  );

  const loadIncomingOrders = useCallback(
    async (storeIdToLoad?: number, tokenToUse?: string | null) => {
      const sid = storeIdToLoad ?? loggedInStore?.id;
      const tok = tokenToUse ?? staffToken;
      if (!sid) return;
      setLoadingIncomingOrders(true);
      try {
        const list = await dataRepository.listIncomingOrders(sid, {
          staffToken: tok || undefined,
          preferServer: true,
        });
        setIncomingOrders(list);
        evaluateOrderNotifications(list);
      } catch {
        // Offline safe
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
    if (staffToken && loggedInStore?.id) {
      void loadProducts(loggedInStore.id);
      void loadIncomingOrders(loggedInStore.id, staffToken);
    }
  }, [staffToken, loggedInStore?.id, loadProducts, loadIncomingOrders]);

  // Real today's completed order summary for the top store summary card
  useEffect(() => {
    if (!staffToken || !loggedInStore?.id) {
      setTodayHistorySummary({ count: 0, totalRevenue: 0 });
      return;
    }
    let cancelled = false;
    dataRepository
      .listOrderHistory(loggedInStore.id, {
        period: 'daily',
        staffToken: staffToken || undefined,
      })
      .then((res) => {
        if (!cancelled) {
          setTodayHistorySummary(res.summary);
        }
      })
      .catch(() => {
        // Keep existing metrics if offline
      });
    return () => {
      cancelled = true;
    };
  }, [staffToken, loggedInStore?.id, historyRefreshSignal, incomingOrders.length]);

  // Owner-only real billing summary (strictly hidden unless ownerToken is verified)
  useEffect(() => {
    if (!ownerToken || !loggedInStore?.id) {
      setOwnerBillingRecap(null);
      setOwnerFeeConfig(null);
      return;
    }
    let cancelled = false;
    const ownerUid = loggedInStore.ownerUserId || loggedInStore.userId || '';
    const rootStoreId = loggedInStore.parentStoreId || loggedInStore.id;
    void (async () => {
      try {
        const branches = await dataRepository
          .listOwnerBranches(ownerUid, rootStoreId, ownerToken)
          .catch(() => [loggedInStore]);
        const res = await dataRepository.fetchOwnerBillingRecap(
          loggedInStore,
          branches.length > 0 ? branches : [loggedInStore],
          ownerToken
        );
        if (!cancelled) {
          setOwnerFeeConfig(res.config);
          setOwnerBillingRecap(res.recap);
        }
      } catch {
        // Keep prior state on transient failure
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ownerToken, loggedInStore, historyRefreshSignal, incomingOrders.length]);

  // Multi-device live SSE & Firestore subscriptions per active store_id
  useEffect(() => {
    if (!staffToken || !loggedInStore?.id) return;
    const storeId = loggedInStore.id;

    const handleSyncTopic = (topic: StoreSyncEvent['topic']) => {
      if (topic === 'orders') {
        void loadIncomingOrders(storeId, staffToken);
        setHistoryRefreshSignal((n) => n + 1);
      } else if (topic === 'products') {
        void loadProducts(storeId);
      } else if (topic === 'background') {
        void (async () => {
          if (isFirebaseConfigured) {
            const remote = await fetchStoreFromFirestore(storeId).catch(() => null);
            if (remote && typeof remote.customBackgroundUrl === 'string') {
              setCustomBackgroundUrl(remote.customBackgroundUrl);
              onBackgroundChanged?.(remote.customBackgroundUrl);
              return;
            }
          }
          const fallbackBg = await dataRepository.getCustomBackground(storeId).catch(() => '');
          setCustomBackgroundUrl(fallbackBg);
          onBackgroundChanged?.(fallbackBg);
        })();
      } else if (topic === 'store') {
        void (async () => {
          try {
            const res = await fetch(`/api/stores/${storeId}`);
            const parsed = await safeParseJsonResponse<{ store?: StorePublicInfo }>(res);
            if (res.ok && parsed.isJson && parsed.data?.store) {
              const latest = {
                ...parsed.data.store,
                isOpen: parsed.data.store.isOpen !== false,
              };
              setLoggedInStore(latest);
              updateSavedStoreSession({ store: latest });
              return;
            }
          } catch {
            // fallback to Firestore
          }
          if (isFirebaseConfigured) {
            const remote = await fetchStoreFromFirestore(storeId).catch(() => null);
            if (remote?.store) {
              setLoggedInStore((prev) =>
                prev ? { ...prev, ...remote.store } : remote.store
              );
              updateSavedStoreSession({ store: remote.store });
            }
          }
        })();
      }
    };

    const unsubscribeSse = subscribeToStoreEvents(storeId, (ev) => handleSyncTopic(ev.topic));
    const onLocalSync = (ev: Event) => {
      const detail = (ev as CustomEvent<StoreSyncEvent>).detail;
      if (detail && detail.storeId === storeId) handleSyncTopic(detail.topic);
    };
    window.addEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);

    let unsubFsStore: () => void = () => {};
    let unsubFsOrders: () => void = () => {};
    let unsubFsProducts: () => void = () => {};
    let unsubFsCategories: () => void = () => {};

    if (isFirebaseConfigured) {
      unsubFsStore = subscribeStoreInFirestore(storeId, (remoteStore) => {
        if (!remoteStore) return;
        setLoggedInStore((prev) => (prev ? { ...prev, ...remoteStore.store } : remoteStore.store));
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
            .then(() => loadProducts(storeId))
            .catch(() => {});
        }
      });

      let hadRemoteCats = false;
      unsubFsCategories = subscribeStoreCategoriesInFirestore(storeId, (remoteCats) => {
        if (remoteCats.length > 0 || hadRemoteCats) {
          hadRemoteCats = true;
          void dataRepository
            .syncCategoriesSnapshot(storeId, remoteCats)
            .then(() => loadProducts(storeId))
            .catch(() => {});
        }
      });
    }

    const pollTimer =
      activeTab === 'incoming'
        ? window.setInterval(() => {
            void loadIncomingOrders(storeId, staffToken);
          }, 15000)
        : null;

    return () => {
      unsubscribeSse();
      unsubFsStore();
      unsubFsOrders();
      unsubFsProducts();
      unsubFsCategories();
      window.removeEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);
      if (pollTimer) window.clearInterval(pollTimer);
    };
  }, [
    staffToken,
    loggedInStore?.id,
    activeTab,
    loadIncomingOrders,
    loadProducts,
    onBackgroundChanged,
  ]);

  // Derived catalog stages (Category -> Brand -> SKU) strictly from per-store custom categories
  const categoryStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      const slug = String(p.categorySlug || '').trim().toLowerCase();
      if (!slug) continue;
      counts.set(slug, (counts.get(slug) || 0) + 1);
    }
    const mergedMap = new Map<
      string,
      { slug: string; name: string; subtitle: string; count: number }
    >();
    for (const sc of staffCategories) {
      const slug = String(sc.slug || '').trim().toLowerCase();
      if (!slug) continue;
      mergedMap.set(slug, {
        slug,
        name: sc.name || resolveCategoryName(slug),
        subtitle: sc.subtitle || '',
        count: counts.get(slug) || 0,
      });
    }
    for (const [slug, cnt] of counts.entries()) {
      if (!mergedMap.has(slug)) {
        mergedMap.set(slug, {
          slug,
          name: resolveCategoryName(slug) || slug,
          subtitle: '',
          count: cnt,
        });
      }
    }
    return Array.from(mergedMap.values()).sort((a, b) => a.name.localeCompare(b.name, language));
  }, [products, staffCategories, language]);

  const resolveStaffCatName = useCallback(
    (slug: string | null | undefined): string => {
      const clean = String(slug || '').trim().toLowerCase();
      if (!clean) return '';
      return resolveCategoryName(clean, staffCategories) || clean;
    },
    [staffCategories]
  );

  const allBrands = useMemo(() => {
    const map = new Map<string, { key: string; label: string; count: number }>();
    for (const p of products) {
      const cleanBrand = (p.brand || '').trim() || copy.otherBrand;
      const key = cleanBrand.toLowerCase();
      const entry = map.get(key);
      if (entry) entry.count += 1;
      else map.set(key, { key, label: cleanBrand, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label, language));
  }, [products, copy.otherBrand, language]);

  const brandsInSelectedCategory = useMemo(() => {
    if (!catalogCategory) return [];
    const map = new Map<string, { key: string; label: string; count: number }>();
    const scoped =
      catalogCategory === 'ALL'
        ? products
        : products.filter((p) => String(p.categorySlug || '').trim().toLowerCase() === catalogCategory);
    for (const p of scoped) {
      const cleanBrand = (p.brand || '').trim() || copy.otherBrand;
      const key = cleanBrand.toLowerCase();
      const entry = map.get(key);
      if (entry) entry.count += 1;
      else map.set(key, { key, label: cleanBrand, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label, language));
  }, [products, catalogCategory, copy.otherBrand, language]);

  const displayedCatalogProducts = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    if (q) {
      return products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          (p.variant || '').toLowerCase().includes(q) ||
          (p.barcode || '').toLowerCase().includes(q) ||
          resolveStaffCatName(p.categorySlug).toLowerCase().includes(q)
      );
    }
    if (!catalogCategory || !catalogBrand) return [];
    return products.filter((p) => {
      const matchesCat =
        catalogCategory === 'ALL' ||
        String(p.categorySlug || '').trim().toLowerCase() === catalogCategory;
      if (!matchesCat) return false;
      if (catalogBrand === 'ALL') return true;
      const bName = ((p.brand || '').trim() || copy.otherBrand).toLowerCase();
      return bName === catalogBrand.toLowerCase();
    });
  }, [products, searchFilter, catalogCategory, catalogBrand, resolveStaffCatName, copy.otherBrand]);

  const lowStockProducts = useMemo(
    () =>
      products
        .filter((p) => Number(p.stockQty ?? 0) <= LOW_STOCK_THRESHOLD)
        .sort(
          (a, b) =>
            Number(a.stockQty ?? 0) - Number(b.stockQty ?? 0) ||
            a.name.localeCompare(b.name, 'id')
        ),
    [products]
  );

  const lowStockCount = lowStockProducts.length;
  const outOfStockCount = useMemo(
    () => lowStockProducts.filter((p) => Number(p.stockQty ?? 0) <= 0).length,
    [lowStockProducts]
  );

  const filteredLowStockProducts = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    return lowStockProducts.filter((p) => {
      const qty = Number(p.stockQty ?? 0);
      if (lowStockStatusFilter === 'zero' && qty > 0) return false;
      if (lowStockStatusFilter === 'low' && qty <= 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.variant || '').toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        resolveStaffCatName(p.categorySlug).toLowerCase().includes(q)
      );
    });
  }, [lowStockProducts, lowStockStatusFilter, searchFilter, resolveStaffCatName]);

  const inventoryProducts = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q)
    );
  }, [products, searchFilter]);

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
      setStaffRole(result.role);
      setLoggedInStore(result.store);
      setStaffAccount(result.staffAccount || null);
      setActiveTab('overview');
      setCatalogCategory(null);
      setCatalogBrand(null);
      setPasswordInput('');
      onStoreAuthenticated?.(result.store);
      void syncPushSubscriptionWithServer({
        role: result.role,
        token: result.staffToken,
        storeId: result.store.id,
      });
      void registerDevicePushToken({
        role: result.role,
        userId: result.staffAccount?.userId || result.store.userId,
        outletId: String(result.store.id),
        storeId: result.store.id,
        token: result.staffToken,
      });
    } catch (err: unknown) {
      setAuthError(tr(toFriendlyAuthError(err, copy.errLoginFailed)));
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
      updateSavedStoreSession({ ownerToken: nextOwnerToken });
      setOwnerPasswordInput('');
    } catch (err: unknown) {
      setOwnerAuthError(tr(toFriendlyAuthError(err, copy.errOwnerVerifyFailed)));
    } finally {
      setOwnerAuthLoading(false);
    }
  };

  const handleSwitchBranch = async (branch: StorePublicInfo) => {
    const bound = await dataRepository.bindActiveStore(branch, { seedFromServerIfEmpty: false });
    setLoggedInStore(bound);
    updateSavedStoreSession({ store: bound });
    setCatalogCategory(null);
    setCatalogBrand(null);
    setSearchFilter('');
    setIncomingOrders([]);
    knownOrderPaymentStatesRef.current.clear();
    ordersAlertHydratedRef.current = false;
    onStoreAuthenticated?.(bound);
    void syncPushSubscriptionWithServer({
      role: staffRole,
      token: staffToken,
      storeId: bound.id,
    });
    void registerDevicePushToken({
      role: staffRole,
      userId: staffAccount?.userId || bound.userId,
      outletId: String(bound.id),
      storeId: bound.id,
      token: staffToken,
    });
    await loadProducts(bound.id);
    await loadIncomingOrders(bound.id, staffToken);
    setBannerMessage({
      type: 'ok',
      text: copy.okSwitchedBranch(bound.name),
    });
  };

  const openAddModal = (initialMode: 'manual' | 'excel' = 'manual') => {
    const preselectedCategory: CategorySlug =
      catalogCategory && catalogCategory !== 'ALL'
        ? catalogCategory
        : categoryStats[0]?.slug || '';
    const preselectedBrand =
      catalogBrand && catalogBrand !== 'ALL'
        ? allBrands.find((b) => b.key === catalogBrand.toLowerCase())?.label || ''
        : '';

    const hasSavedCats = categoryStats.length > 0;
    setCategorySelectMode(hasSavedCats ? 'existing' : 'new');
    setNewCategoryName('');
    setNewCategorySubtitle('');

    setExcelCategoryMode(hasSavedCats ? 'existing' : 'new');
    setExcelCategorySlug(preselectedCategory);
    setExcelCategoryName('');
    setExcelCategorySubtitle('');

    setForm({
      ...EMPTY_FORM,
      categorySlug: preselectedCategory,
      brand: preselectedBrand,
    });
    setBrandSelectMode(
      allBrands.length > 0 &&
        (!preselectedBrand ||
          allBrands.some((b) => b.label.toLowerCase() === preselectedBrand.toLowerCase()))
        ? 'existing'
        : 'new'
    );
    setAddMode(initialMode);
    setExcelFileName('');
    setExcelRows([]);
    setModalNotice(null);
    setFormOpen(true);
  };

  const openEditModal = (p: ProductRecord) => {
    const origPrice = p.originalPrice && p.originalPrice > 0 ? p.originalPrice : p.storePrice;
    const isKnownBrand = allBrands.some(
      (b) => b.label.toLowerCase() === (p.brand || '').trim().toLowerCase()
    );
    const cleanSlug = String(p.categorySlug || '').trim().toLowerCase();
    const isKnownCat = Boolean(cleanSlug && categoryStats.some((c) => c.slug === cleanSlug));
    setCategorySelectMode(isKnownCat || categoryStats.length > 0 ? 'existing' : 'new');
    setNewCategoryName(cleanSlug && !isKnownCat ? resolveStaffCatName(cleanSlug) : '');
    setNewCategorySubtitle('');
    setBrandSelectMode(isKnownBrand ? 'existing' : 'new');
    setAddMode('manual');
    setForm({
      id: p.id,
      categorySlug: cleanSlug || categoryStats[0]?.slug || '',
      name: p.name,
      brand: p.brand,
      variant: p.variant,
      sizeVolume: p.sizeVolume,
      barcode: p.barcode,
      description: p.description,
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

  const handleFileUpload = async (
    field: 'primaryPhotoUrl' | 'frontPackagingUrl' | 'backPackagingUrl',
    file?: File
  ) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setForm((prev) => ({ ...prev, [field]: dataUrl }));
    } catch (err: unknown) {
      setModalNotice({ type: 'err', text: tr(toFriendlyErrorMessage(err, copy.errUploadImg)) });
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedInStore) return;
    if (!form.name.trim() || !form.brand.trim()) {
      setModalNotice({ type: 'err', text: copy.errSaveNeedName });
      return;
    }

    let resolvedCategorySlug = '';
    let resolvedCategoryName = '';
    let resolvedCategorySubtitle = '';

    if (categorySelectMode === 'new' || categoryStats.length === 0) {
      const typedName = newCategoryName.trim();
      const slug = slugifyStoreCategoryName(typedName);
      if (!typedName || !slug) {
        setModalNotice({
          type: 'err',
          text: copy.errNeedCatNameOrAlnum,
        });
        return;
      }
      resolvedCategorySlug = slug;
      resolvedCategoryName = typedName;
      resolvedCategorySubtitle = newCategorySubtitle.trim();
    } else {
      const selectedSlug = String(form.categorySlug || '').trim().toLowerCase();
      if (!selectedSlug) {
        setModalNotice({
          type: 'err',
          text: copy.errChooseOrCreateCat,
        });
        return;
      }
      const matched = categoryStats.find((c) => c.slug === selectedSlug);
      resolvedCategorySlug = selectedSlug;
      resolvedCategoryName = matched?.name || resolveStaffCatName(selectedSlug) || selectedSlug;
      resolvedCategorySubtitle = matched?.subtitle || '';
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
        categorySlug: resolvedCategorySlug,
        categoryName: resolvedCategoryName,
        categorySubtitle: resolvedCategorySubtitle,
        name: form.name.trim(),
        brand: form.brand.trim(),
        variant: form.variant.trim(),
        sizeVolume: form.sizeVolume.trim(),
        barcode: form.barcode.trim(),
        description: form.description.trim(),
        composition: '',
        specifications: '',
        benefits: '',
        usageInstructions: '',
        ageRecommendation: '',
        verifiedSource: '',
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
          // Offline safe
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
    } catch (err: unknown) {
      setModalNotice({ type: 'err', text: tr(toFriendlyErrorMessage(err, copy.errSaveProduct)) });
    } finally {
      setSavingProduct(false);
    }
  };

  // --- EXCEL BULK IMPORT HANDLERS ---
  const handleDownloadExcelTemplate = () => {
    const sampleData = [
      [copy.excelColName, copy.excelColBarcode, copy.excelColPrice],
      ['Minyak Goreng Bimoli 1L', '8992696101122', 18500],
      ['Air Mineral Aqua 600ml', '8886008101053', 3500],
      ['Indomie Goreng Original', '089686010947', 3100],
    ];
    const ws = XLSX.utils.aoa_to_sheet(sampleData);
    ws['!cols'] = [{ wch: 30 }, { wch: 18 }, { wch: 12 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, copy.excelSheetName);
    XLSX.writeFile(wb, 'template-produk-duluin.xlsx');
  };

  const handleExcelFileSelected = async (file?: File) => {
    if (!file) return;
    setExcelParsing(true);
    setModalNotice(null);
    setExcelFileName(file.name);
    setExcelRows([]);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        throw new Error(copy.errExcelEmpty);
      }
      const sheet = workbook.Sheets[firstSheetName];
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
      if (!matrix || matrix.length === 0) {
        throw new Error(copy.errExcelNoRows);
      }

      // Auto-detect header row among first 5 rows
      let headerIdx = -1;
      let colName = 0;
      let colBarcode = 1;
      let colPrice = 2;

      for (let i = 0; i < Math.min(5, matrix.length); i++) {
        const row = matrix[i].map((cell) => String(cell ?? '').trim().toLowerCase());
        const nameIdx = row.findIndex(
          (c) => c.includes('nama') || c.includes('produk') || c.includes('barang') || c === 'name'
        );
        const priceIdx = row.findIndex(
          (c) => c.includes('harga') || c.includes('price') || c.includes('nominal')
        );
        if (nameIdx !== -1 && priceIdx !== -1) {
          headerIdx = i;
          colName = nameIdx;
          colPrice = priceIdx;
          const codeIdx = row.findIndex(
            (c) =>
              c.includes('kode') ||
              c.includes('barcode') ||
              c.includes('sku') ||
              c.includes('code')
          );
          if (codeIdx !== -1) colBarcode = codeIdx;
          break;
        }
      }

      const startRow = headerIdx >= 0 ? headerIdx + 1 : 0;
      const parsedRows: ExcelProductRow[] = [];

      for (let r = startRow; r < matrix.length; r++) {
        const row = matrix[r];
        if (!row || row.every((cell) => String(cell ?? '').trim() === '')) continue;

        const name = String(row[colName] ?? '').trim();
        const barcode = String(row[colBarcode] ?? '').trim();
        const price = parseExcelPriceValue(row[colPrice]);

        let valid = true;
        let reason = '';
        if (!name || name.length < 2) {
          valid = false;
          reason = copy.excelReasonEmptyName;
        } else if (!Number.isFinite(price) || price < 0) {
          valid = false;
          reason = copy.excelReasonBadPrice;
        }

        parsedRows.push({
          rowNumber: r + 1,
          name: name || copy.excelEmptyNameCell,
          barcode,
          price: Number.isFinite(price) && price >= 0 ? price : 0,
          valid,
          reason: reason || undefined,
        });
      }

      if (parsedRows.length === 0) {
        throw new Error(copy.errExcelNoProductRows);
      }
      setExcelRows(parsedRows);
    } catch (err: unknown) {
      setModalNotice({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.errExcelRead)),
      });
    } finally {
      setExcelParsing(false);
    }
  };

  const validExcelRows = useMemo(() => excelRows.filter((r) => r.valid), [excelRows]);

  const handleConfirmExcelImport = async () => {
    if (!loggedInStore || validExcelRows.length === 0) return;

    let resolvedCategorySlug = '';
    let resolvedCategoryName = '';
    let resolvedCategorySubtitle = '';

    if (excelCategoryMode === 'new' || categoryStats.length === 0) {
      const typedName = excelCategoryName.trim();
      const slug = slugifyStoreCategoryName(typedName);
      if (!typedName || !slug) {
        setModalNotice({
          type: 'err',
          text: copy.errExcelNeedCategoryName,
        });
        return;
      }
      resolvedCategorySlug = slug;
      resolvedCategoryName = typedName;
      resolvedCategorySubtitle = excelCategorySubtitle.trim();
    } else {
      const selectedSlug = String(excelCategorySlug || '').trim().toLowerCase();
      if (!selectedSlug) {
        setModalNotice({
          type: 'err',
          text: copy.errExcelChooseCategory,
        });
        return;
      }
      const matched = categoryStats.find((c) => c.slug === selectedSlug);
      resolvedCategorySlug = selectedSlug;
      resolvedCategoryName = matched?.name || resolveStaffCatName(selectedSlug) || selectedSlug;
      resolvedCategorySubtitle = matched?.subtitle || '';
    }

    setExcelImporting(true);
    setModalNotice(null);
    try {
      const result = await dataRepository.bulkImportExcelProducts(
        loggedInStore.id,
        validExcelRows.map((r) => ({ name: r.name, barcode: r.barcode, price: r.price })),
        {
          staffToken: staffToken || undefined,
          categorySlug: resolvedCategorySlug,
          categoryName: resolvedCategoryName,
          categorySubtitle: resolvedCategorySubtitle,
        }
      );
      setFormOpen(false);
      setExcelRows([]);
      setExcelFileName('');
      setBannerMessage({
        type: 'ok',
        text: copy.okExcelImported(result.importedCount, resolvedCategoryName, loggedInStore.name),
      });
      await loadProducts(loggedInStore.id);
    } catch (err: unknown) {
      setModalNotice({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.errExcelImport)),
      });
    } finally {
      setExcelImporting(false);
    }
  };

  // --- CUSTOM STORE CATEGORY CRUD HANDLERS ---
  const openCreateCategoryModal = () => {
    setCategoryModalMode('create');
    setEditingCategoryTarget(null);
    setCategoryNameInput('');
    setCategorySubtitleInput('');
    setCategoryModalNotice(null);
  };

  const openEditCategoryModal = (cat: {
    slug: string;
    name: string;
    subtitle: string;
    count: number;
  }) => {
    setCategoryModalMode('edit');
    setEditingCategoryTarget(cat);
    setCategoryNameInput(cat.name);
    setCategorySubtitleInput(cat.subtitle || '');
    setCategoryModalNotice(null);
  };

  const handleSaveCategoryModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedInStore) return;
    const cleanName = categoryNameInput.trim();
    const derivedSlug = slugifyStoreCategoryName(cleanName);
    if (!cleanName || !derivedSlug) {
      setCategoryModalNotice(copy.errCatNameInvalid);
      return;
    }

    setSavingCategory(true);
    setCategoryModalNotice(null);
    try {
      if (categoryModalMode === 'edit' && editingCategoryTarget) {
        const res = await dataRepository.updateStoreCategory(
          loggedInStore.id,
          editingCategoryTarget.slug,
          { name: cleanName, subtitle: categorySubtitleInput.trim() },
          staffToken || undefined
        );
        if (catalogCategory === editingCategoryTarget.slug) {
          setCatalogCategory(res.newSlug);
        }
        setBannerMessage({
          type: 'ok',
          text: copy.okCatUpdated(res.category.name),
        });
      } else {
        const created = await dataRepository.createStoreCategory(
          loggedInStore.id,
          { name: cleanName, subtitle: categorySubtitleInput.trim() },
          staffToken || undefined
        );
        setBannerMessage({
          type: 'ok',
          text: copy.okCatCreated(created.name),
        });
      }
      setCategoryModalMode(null);
      setEditingCategoryTarget(null);
      await loadProducts(loggedInStore.id);
    } catch (err: unknown) {
      setCategoryModalNotice(tr(toFriendlyErrorMessage(err, copy.errCatSave)));
    } finally {
      setSavingCategory(false);
    }
  };

  const openDeleteCategoryModal = (cat: {
    slug: string;
    name: string;
    subtitle: string;
    count: number;
  }) => {
    const otherCats = categoryStats.filter((c) => c.slug !== cat.slug);
    setDeleteCategoryTarget(cat);
    setDeleteReassignMode(otherCats.length > 0 ? 'existing' : 'new');
    setDeleteReassignSlug(otherCats[0]?.slug || '');
    setDeleteReassignNewName('');
    setDeleteReassignNewSubtitle('');
    setDeleteCategoryNotice(null);
  };

  const handleConfirmDeleteCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedInStore || !deleteCategoryTarget) return;

    let options:
      | {
          reassignToSlug?: string;
          reassignToName?: string;
          reassignToSubtitle?: string;
        }
      | undefined;

    if (deleteCategoryTarget.count > 0) {
      if (deleteReassignMode === 'existing') {
        if (!deleteReassignSlug) {
          setDeleteCategoryNotice(copy.errCatDeleteChooseDest);
          return;
        }
        options = { reassignToSlug: deleteReassignSlug };
      } else {
        const cleanDestName = deleteReassignNewName.trim();
        const destSlug = slugifyStoreCategoryName(cleanDestName);
        if (!cleanDestName || !destSlug) {
          setDeleteCategoryNotice(copy.errCatDeleteDestName);
          return;
        }
        if (destSlug === deleteCategoryTarget.slug) {
          setDeleteCategoryNotice(copy.errCatDeleteSameDest);
          return;
        }
        options = {
          reassignToName: cleanDestName,
          reassignToSubtitle: deleteReassignNewSubtitle.trim(),
        };
      }
    }

    setDeletingCategory(true);
    setDeleteCategoryNotice(null);
    try {
      await dataRepository.deleteStoreCategory(
        loggedInStore.id,
        deleteCategoryTarget.slug,
        options,
        staffToken || undefined
      );
      if (catalogCategory === deleteCategoryTarget.slug) {
        setCatalogCategory(null);
        setCatalogBrand(null);
      }
      setBannerMessage({
        type: 'ok',
        text: copy.okCatDeleted(deleteCategoryTarget.name),
      });
      setDeleteCategoryTarget(null);
      await loadProducts(loggedInStore.id);
    } catch (err: unknown) {
      setDeleteCategoryNotice(tr(toFriendlyErrorMessage(err, copy.errCatDelete)));
    } finally {
      setDeletingCategory(false);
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
          await fetch(`/api/staff/products/${productId}/inventory`, {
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
        } catch {
          // Offline safe
        }
      }

      dispatchLocalStoreSync('products', loggedInStore.id, 'inventory_update');
      setBannerMessage({
        type: 'ok',
        text: copy.okInventoryUpdated(updated.name, formatRupiah(updated.storePrice), updated.stockQty),
      });
      await loadProducts(loggedInStore.id);
    } catch (err: unknown) {
      setBannerMessage({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.errInventoryFailed)),
      });
    } finally {
      setInventoryEdits((prev) => {
        if (!prev[productId]) return prev;
        return { ...prev, [productId]: { ...prev[productId], saving: false } };
      });
    }
  };

  const handleQuickRestock = async (product: ProductRecord, rawNextStock: number) => {
    if (!loggedInStore) return;
    const nextStock = Math.max(0, Math.round(Number(rawNextStock) || 0));
    setLowStockSavingId(product.id);
    setBannerMessage(null);
    try {
      const origPrice =
        product.originalPrice && product.originalPrice > 0
          ? product.originalPrice
          : product.storePrice;
      const updated = await dataRepository.updateInventory(
        loggedInStore.id,
        product.id,
        product.storePrice,
        nextStock,
        {
          originalPrice: origPrice,
          discountType: product.discountType || 'none',
          discountValue: product.discountValue || 0,
        }
      );
      if (!updated) throw new Error(copy.errProductNotFoundDevice);

      if (
        isServerSyncToken(staffToken) &&
        (typeof navigator === 'undefined' || navigator.onLine !== false)
      ) {
        try {
          await fetch(`/api/staff/products/${product.id}/inventory`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${staffToken}`,
            },
            body: JSON.stringify({
              originalPrice: origPrice,
              discountType: product.discountType || 'none',
              discountValue: product.discountValue || 0,
              storePrice: product.storePrice,
              stockQty: nextStock,
            }),
          });
        } catch {
          // Offline safe
        }
      }

      dispatchLocalStoreSync('products', loggedInStore.id, 'low_stock_restock');
      setLowStockDrafts((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
      setBannerMessage({
        type: 'ok',
        text:
          nextStock > LOW_STOCK_THRESHOLD
            ? `Stok ${updated.name} diperbarui menjadi ${updated.stockQty} pcs (keluar dari Stok Menipis).`
            : copy.okInventoryUpdated(
                updated.name,
                formatRupiah(updated.storePrice),
                updated.stockQty
              ),
      });
      await loadProducts(loggedInStore.id);
    } catch (err: unknown) {
      setBannerMessage({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.errInventoryFailed)),
      });
    } finally {
      setLowStockSavingId(null);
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
    } catch (err: unknown) {
      setBannerMessage({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.errDeleteProduct)),
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveCustomBackground = async (file?: File) => {
    if (!file || !loggedInStore) return;
    setSavingBackground(true);
    setBannerMessage(null);
    try {
      const dataUrl = await compressBackgroundToDataUrl(file);
      await dataRepository.saveCustomBackground(loggedInStore.id, dataUrl);
      setCustomBackgroundUrl(dataUrl);
      onBackgroundChanged?.(dataUrl);
      setBannerMessage({
        type: 'ok',
        text: copy.okBgSaved,
      });
    } catch (err: unknown) {
      setBannerMessage({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.errBgSave)),
      });
    } finally {
      setSavingBackground(false);
    }
  };

  const handleResetCustomBackground = async () => {
    if (!loggedInStore) return;
    setSavingBackground(true);
    setBannerMessage(null);
    try {
      await dataRepository.clearCustomBackground(loggedInStore.id);
      setCustomBackgroundUrl('');
      onBackgroundChanged?.('');
      setBannerMessage({
        type: 'ok',
        text: copy.okBgReset,
      });
    } catch (err: unknown) {
      setBannerMessage({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.errBgSave)),
      });
    } finally {
      setSavingBackground(false);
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
      a.download = `backup-duluin-${loggedInStore.userId}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBannerMessage({ type: 'ok', text: copy.okBackupExported(loggedInStore.name) });
    } catch (err: unknown) {
      setBannerMessage({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.errBackupExport)),
      });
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
      setBannerMessage({
        type: 'ok',
        text: copy.okBackupImported(res.importedProducts),
      });
    } catch (err: unknown) {
      setBannerMessage({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.errBackupImport)),
      });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleChangeStaffPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerToken || !loggedInStore) return;
    setStaffPasswordMsg(null);
    if (newStaffPasswordInput.trim().length < 4) {
      setStaffPasswordMsg({ type: 'err', text: copy.errStaffPassMin });
      return;
    }
    if (newStaffPasswordInput !== confirmStaffPasswordInput) {
      setStaffPasswordMsg({ type: 'err', text: copy.errStaffPassMismatch });
      return;
    }
    setSavingStaffPassword(true);
    try {
      const res = await dataRepository.updateStaffPassword(
        ownerToken,
        newStaffPasswordInput.trim(),
        loggedInStore
      );
      setLoggedInStore(res.store);
      setNewStaffPasswordInput('');
      setConfirmStaffPasswordInput('');
      setStaffPasswordMsg({ type: 'ok', text: tr(res.message) || copy.okStaffPassUpdated });
    } catch (err: unknown) {
      setStaffPasswordMsg({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.errStaffPassSave)),
      });
    } finally {
      setSavingStaffPassword(false);
    }
  };

  // --- LOGIN GATE ---
  if (!staffToken || !loggedInStore) {
    return (
      <div className="min-h-[100dvh] bg-[#FFFFFF]">
        <main className="max-w-lg mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm font-bold text-[#0369A1] hover:text-[#1E293B] mb-5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{copy.backToHome}</span>
        </button>

        <section className="rounded-3xl bg-white/95 border border-sky-200 p-6 sm:p-8 shadow-[0_20px_50px_rgba(148,163,184,0.22)] space-y-5">
          <div className="flex items-center gap-3.5">
            <DuluinLogoMark className="w-14 h-14 shrink-0" />
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E293B]">
                {copy.loginTitle}
              </h1>
              <p className="text-xs sm:text-sm text-[#475569]">
                {copy.loginSubtitle}
              </p>
            </div>
          </div>

          {authError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                {copy.loginUidLabel}
              </label>
              <input
                type="text"
                required
                value={userIdInput}
                onChange={(e) => setUserIdInput(e.target.value)}
                placeholder={copy.loginUidPlaceholder}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-sky-300"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1.5">{copy.loginPassLabel}</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder={copy.loginPassPlaceholder}
                  className="w-full min-h-[46px] px-4 py-2.5 pr-11 rounded-2xl border border-sky-200 bg-white text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-sky-300"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#1E293B] cursor-pointer"
                  aria-label={copy.togglePassAria}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="btn-pastel-spring w-full min-h-[48px] px-5 py-3 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_8px_22px_rgba(125,211,252,0.3)]"
            >
              {authLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{copy.verifying}</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>{copy.signInBtn}</span>
                </>
              )}
            </button>
          </form>
        </section>
        </main>
      </div>
    );
  }

  const handleLogoutPortal = () => {
    void unsubscribeCurrentPushDevice();
    void revokeDevicePushToken();
    clearStoreSession();
    setStaffToken(null);
    setOwnerToken(null);
    setStaffRole('staff');
    setLoggedInStore(null);
    setStaffAccount(null);
    setIncomingOrders([]);
    onClearInitialAuth?.();
    if (onLogoutToLogin) {
      onLogoutToLogin('');
    } else {
      onBackHome();
    }
  };

  const handleToggleStoreOpen = async () => {
    if (!loggedInStore || togglingStoreOpen) return;
    const currentOpen = loggedInStore.isOpen !== false;
    const nextOpen = !currentOpen;
    setTogglingStoreOpen(true);
    setBannerMessage(null);
    try {
      const updated = await dataRepository.setStoreOpenStatus(
        loggedInStore.id,
        nextOpen,
        staffToken,
        loggedInStore
      );
      setLoggedInStore(updated);
      updateSavedStoreSession({ store: updated });
      setBannerMessage({
        type: 'ok',
        text: nextOpen ? copy.okStoreOpened : copy.okStoreClosed,
      });
    } catch (err: unknown) {
      setBannerMessage({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.errStoreOpenToggle)),
      });
    } finally {
      setTogglingStoreOpen(false);
    }
  };

  if (staffRole === 'sprinter' || staffAccount?.role === 'sprinter') {
    return (
      <RoleErrorBoundary roleLabel="Portal Sprinter" onBackHome={handleLogoutPortal}>
        <SprinterPortalView
          store={loggedInStore}
          sprinterAccount={staffAccount}
          staffToken={staffToken}
          focusReceiptNumber={focusReceiptNumber}
          onFocusReceiptConsumed={onFocusReceiptConsumed}
          onLogout={handleLogoutPortal}
        />
      </RoleErrorBoundary>
    );
  }

  const isStoreOpen = loggedInStore.isOpen !== false;

  const netFormPricePreview = dataRepository.computeDiscountedPricing({
    originalPrice: Number(form.originalPrice) || 0,
    discountType: form.discountType,
    discountValue: Number(form.discountValue) || 0,
  });

  const incomingOrdersUnusedAnchor = 1;
  void incomingOrdersUnusedAnchor;

  const incomingRevenueToday = incomingOrders.reduce(
    (sum, ord) => sum + (Number(ord.totalAmount) || 0),
    0
  );
  const todayTotalRevenue = todayHistorySummary.totalRevenue + incomingRevenueToday;
  const todayTotalTx = todayHistorySummary.count + incomingOrders.length;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FFFFFF] overflow-x-clip">
      {/* COMPACT STORE PORTAL TOP HEADER */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 min-h-[52px] py-1.5 flex items-center justify-between gap-2">
          {activeTab !== 'overview' ? (
            <button
              type="button"
              onClick={() => {
                setActiveTab('overview');
                setOrdersSubTab('incoming');
              }}
              aria-label={copy.backToStoreMenuAria}
              className="w-9 h-9 rounded-full hover:bg-slate-100 text-[#1E293B] flex items-center justify-center cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <span className="w-9 h-9 shrink-0" aria-hidden="true" />
          )}

          <div className="min-w-0 flex-1 text-center px-1">
            <div className="inline-flex items-center justify-center gap-1.5">
              <span className="font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
                {copy.storeMenuPrefix}
              </span>
              <span className="inline-flex items-center gap-1">
                <DuluinLogoMark className="w-5 h-5 shrink-0" />
                <span className="font-display text-sm sm:text-base font-black text-[#9E1B24]">
                  Duluin
                </span>
              </span>
            </div>
            <p className="text-[11px] font-semibold text-slate-500 leading-tight truncate">
              {loggedInStore.name}
              {loggedInStore.isBranch ? ` (${loggedInStore.branchLabel || copy.branchFallback})` : ''} ·{' '}
              {staffAccount?.name || loggedInStore.userId}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => {
                setActiveTab('incoming');
                setOrdersSubTab('incoming');
              }}
              aria-label={copy.bellOrdersAria}
              className="relative w-9 h-9 rounded-full hover:bg-slate-100 text-[#1E293B] flex items-center justify-center cursor-pointer"
            >
              <Bell className="w-5 h-5" />
              {incomingOrders.length > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center">
                  {incomingOrders.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="w-full max-w-6xl mx-auto px-3 sm:px-6 pt-2.5 sm:pt-4 pb-20 space-y-2.5 sm:space-y-3.5 overflow-x-clip">
        <NotificationPermissionBanner
          role={staffRole}
          token={staffToken}
          storeId={loggedInStore.id}
          compact
        />

        {/* Real-time Incoming Order Alert Banner */}
        {orderAlertToast && (
          <div
            role="alert"
            className={`sticky top-14 z-30 rounded-2xl p-3 border shadow-lg flex flex-wrap items-center justify-between gap-2 ${
              orderAlertToast.kind === 'paid_online'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Bell className="w-4 h-4 shrink-0 text-emerald-700 animate-bounce" />
              <div className="min-w-0">
                <p className="font-display text-xs sm:text-sm font-extrabold truncate">
                  {orderAlertToast.kind === 'paid_online'
                    ? copy.toastPaidOnline
                    : copy.toastNewCash}
                </p>
                <p className="text-[11px] font-semibold truncate">
                  {orderAlertToast.customerName} · {formatRupiah(orderAlertToast.totalAmount)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('incoming');
                  setOrdersSubTab('incoming');
                  setOrderAlertToast(null);
                }}
                className="min-h-[34px] px-3 py-1 rounded-full bg-white border border-emerald-300 text-[#1E293B] text-xs font-extrabold cursor-pointer"
              >
                {copy.openOrdersBtn}
              </button>
              <button
                type="button"
                onClick={() => setOrderAlertToast(null)}
                aria-label={copy.closeLabel}
                className="w-7 h-7 rounded-full bg-white/80 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* SLIM CONTEXTUAL BAR ON SUB-TABS (gives full viewport to active tab!) */}
        {activeTab !== 'overview' && (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-white/95 border border-slate-200 px-3 py-2 shadow-xs">
            <span className="font-display text-xs sm:text-sm font-extrabold text-[#1E293B] truncate">
              {activeTab === 'incoming'
                ? copy.tileNewOrders
                : activeTab === 'history'
                  ? copy.btnOrderHistory
                  : activeTab === 'products'
                    ? copy.tileCatalog
                    : activeTab === 'inventory'
                      ? copy.tilePricesDiscounts
                      : activeTab === 'low_stock'
                        ? 'Stok Barang Menipis'
                        : activeTab === 'dashboard'
                          ? copy.tileOwnerMenu
                          : activeTab === 'barcode'
                            ? copy.btnStoreBarcode
                            : copy.btnPrinterBackup}
            </span>

            <button
              type="button"
              role="switch"
              aria-checked={isStoreOpen}
              onClick={() => void handleToggleStoreOpen()}
              disabled={togglingStoreOpen}
              className={`min-h-[32px] px-3 py-1 rounded-full border text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 shrink-0 ${
                isStoreOpen
                  ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
              }`}
            >
              {togglingStoreOpen ? (
                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
              ) : (
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isStoreOpen ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
              )}
              <span>{copy.storeOpenControlLabel}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                  isStoreOpen ? 'bg-emerald-600 text-white' : 'bg-slate-600 text-white'
                }`}
              >
                {isStoreOpen ? copy.storeOpenBadge : copy.storeClosedBadge}
              </span>
            </button>
          </div>
        )}

        {/* OVERVIEW HUB (FITS 1 MOBILE SCREEN CLEANLY — NO VERTICAL SCROLL) */}
        {activeTab === 'overview' && (
          <div className="space-y-2.5 sm:space-y-3.5">
            {/* 1. COMPACT WARM SUMMARY CARD */}
            <section className="rounded-2xl bg-gradient-to-br from-[#FFFDF7] to-[#FEF9EE] border border-amber-200/80 p-3.5 sm:p-4 shadow-xs space-y-2.5">
              <div className="grid grid-cols-2 gap-3 items-start">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-[11px] font-semibold text-slate-600 truncate">
                    {copy.todayRevenueLabel}
                  </p>
                  <p className="font-display text-lg sm:text-2xl font-black text-[#1E293B] tabular-nums truncate">
                    {formatRupiah(todayTotalRevenue)}
                  </p>
                  <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    {copy.freeNoSubBadge}
                  </span>
                </div>

                <div className="border-l border-amber-200/70 pl-3 space-y-0.5 min-w-0">
                  <p className="text-[11px] font-semibold text-slate-600 truncate">
                    {copy.todayTxLabel}
                  </p>
                  <p className="font-display text-lg sm:text-2xl font-black text-[#1E293B] tabular-nums truncate">
                    {copy.ordersCount(todayTotalTx)}
                  </p>
                  <p className="text-[11px] text-slate-600 font-medium tabular-nums truncate">
                    {copy.txBreakdown(todayHistorySummary.count, incomingOrders.length)}
                  </p>
                </div>
              </div>

              {/* Strictly Owner-Only Billing Recap (Compact 1-row bar with tap-to-expand details) */}
              {ownerToken && (
                <div className="pt-2 border-t border-amber-200/80 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-extrabold text-[#1E293B] tabular-nums truncate">
                        {copy.totalFeeDue(formatRupiah(ownerBillingRecap?.totalServiceFee || 0))}
                      </p>
                      <p className="text-[10px] text-slate-600 tabular-nums truncate">
                        {copy.storeIncentiveLabel}{' '}
                        <strong className="text-emerald-700">
                          {formatRupiah(ownerBillingRecap?.totalStoreShare || 0)}
                        </strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowOwnerFeeDetail((v) => !v)}
                      className="px-2.5 py-1 rounded-full bg-white border border-amber-300 text-[11px] font-extrabold text-amber-900 cursor-pointer shrink-0"
                    >
                      {showOwnerFeeDetail ? copy.closeLabel : 'Rincian'}
                    </button>
                  </div>

                  {showOwnerFeeDetail && (
                    <div className="rounded-xl bg-white/90 border border-amber-200 p-2.5 space-y-1.5 text-[11px] text-slate-600">
                      <p className="font-semibold text-slate-700">
                        {copy.appFeeTitle(
                          formatRupiah(ownerFeeConfig?.totalFee ?? DEFAULT_SERVICE_FEE_TOTAL)
                        )}
                      </p>
                      <p className="tabular-nums">
                        {copy.devShareLabel}{' '}
                        <strong className="text-[#1E293B]">
                          {formatRupiah(ownerBillingRecap?.totalDeveloperShare || 0)}
                        </strong>{' '}
                        | {copy.storeIncentiveLabel}{' '}
                        <strong className="text-emerald-700">
                          {formatRupiah(ownerBillingRecap?.totalStoreShare || 0)}
                        </strong>
                      </p>
                      <p className="text-[10px] text-slate-500 leading-snug">
                        {copy.appFeeFormulaNote(
                          formatRupiah(ownerFeeConfig?.totalFee ?? DEFAULT_SERVICE_FEE_TOTAL),
                          formatRupiah(ownerFeeConfig?.storeShare ?? 1500),
                          formatRupiah(ownerFeeConfig?.developerShare ?? 3500)
                        )}
                      </p>
                      {ownerBillingRecap && (
                        <div
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-bold ${
                            ownerBillingRecap.dueStatus === 'overdue'
                              ? 'bg-rose-100 text-rose-800'
                              : ownerBillingRecap.dueStatus === 'settled'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100/80 text-amber-900'
                          }`}
                        >
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>
                            {ownerBillingRecap.dueStatus === 'settled'
                              ? copy.feeSettled
                              : ownerBillingRecap.dueStatus === 'overdue'
                                ? copy.feeOverdue(ownerBillingRecap.maxLateDays)
                                : copy.feeDueRemaining(
                                    ownerBillingRecap.daysRemaining,
                                    ownerBillingRecap.maxLateDays
                                  )}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* 2. 4-TILE COLORFUL ACTION ICON GRID */}
            <section className="grid grid-cols-4 gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('incoming');
                  setOrdersSubTab('incoming');
                }}
                className="rounded-2xl bg-white border border-slate-200 hover:border-sky-300 p-2.5 sm:p-3.5 text-center transition-all cursor-pointer shadow-xs flex flex-col items-center gap-1.5"
              >
                <span className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#2563EB] text-white flex items-center justify-center shadow-xs">
                  <ShoppingCart className="w-5 h-5" />
                  {incomingOrders.length > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-4.5 px-1 rounded-full bg-rose-600 border-2 border-white text-white text-[10px] font-black flex items-center justify-center">
                      {incomingOrders.length}
                    </span>
                  )}
                </span>
                <span className="font-display text-[10px] sm:text-xs font-extrabold text-[#1E293B] leading-tight">
                  {copy.tileNewOrders}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('products');
                  setCatalogCategory(null);
                  setCatalogBrand(null);
                  setSearchFilter('');
                }}
                className="rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 p-2.5 sm:p-3.5 text-center transition-all cursor-pointer shadow-xs flex flex-col items-center gap-1.5"
              >
                <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#10B981] text-white flex items-center justify-center shadow-xs">
                  <Package className="w-5 h-5" />
                </span>
                <span className="font-display text-[10px] sm:text-xs font-extrabold text-[#1E293B] leading-tight">
                  {copy.tileCatalog}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('inventory')}
                className="rounded-2xl bg-white border border-slate-200 hover:border-amber-300 p-2.5 sm:p-3.5 text-center transition-all cursor-pointer shadow-xs flex flex-col items-center gap-1.5"
              >
                <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#F59E0B] text-white flex items-center justify-center shadow-xs">
                  <Coins className="w-5 h-5" />
                </span>
                <span className="font-display text-[10px] sm:text-xs font-extrabold text-[#1E293B] leading-tight">
                  {copy.tilePricesDiscounts}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="rounded-2xl bg-white border border-slate-200 hover:border-purple-300 p-2.5 sm:p-3.5 text-center transition-all cursor-pointer shadow-xs flex flex-col items-center gap-1.5"
              >
                <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#8B5CF6] text-white flex items-center justify-center shadow-xs">
                  <Store className="w-5 h-5" />
                </span>
                <span className="font-display text-[10px] sm:text-xs font-extrabold text-[#1E293B] leading-tight">
                  {copy.tileOwnerMenu}
                </span>
              </button>
            </section>

            {/* 3. TOKO AKTIF SWITCH + QUICK SECONDARY ACTIONS */}
            <section className="rounded-2xl bg-white border border-slate-200 p-3 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      isStoreOpen ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                  <span className="font-display text-xs sm:text-sm font-extrabold text-[#1E293B] truncate">
                    {copy.storeOpenControlLabel}
                  </span>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isStoreOpen}
                  onClick={() => void handleToggleStoreOpen()}
                  disabled={togglingStoreOpen}
                  className={`min-h-[34px] px-3 py-1 rounded-full border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 shrink-0 ${
                    isStoreOpen
                      ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
                      : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                  }`}
                >
                  {togglingStoreOpen && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      isStoreOpen ? 'bg-emerald-600 text-white' : 'bg-slate-600 text-white'
                    }`}
                  >
                    {isStoreOpen ? copy.storeOpenBadge : copy.storeClosedBadge}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('low_stock');
                  setSearchFilter('');
                }}
                className={`w-full min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-extrabold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  lowStockCount > 0
                    ? 'bg-[#9E1B24] hover:bg-[#7F151C] border-[#7F151C] text-white shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  {lowStockCount > 0 ? (
                    <AlertTriangle className="w-4 h-4 text-amber-200 shrink-0" />
                  ) : (
                    <Package className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                  <span className="truncate">
                    {lowStockCount > 0
                      ? 'Stok Barang Menipis (≤ 10 pcs)'
                      : 'Stok Barang Menipis'}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 shrink-0">
                  {lowStockCount > 0 ? (
                    <span className="min-w-[22px] px-2 py-0.5 rounded-full bg-white text-[#9E1B24] font-mono text-[11px] font-black tabular-nums text-center">
                      {lowStockCount}
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-slate-500">Aman</span>
                  )}
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </span>
              </button>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('barcode')}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0369A1] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{copy.btnStoreBarcode}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('history');
                    setOrdersSubTab('history');
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{copy.btnOrderHistory}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('backup')}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{copy.btnPrinterBackup}</span>
                </button>

                <button
                  type="button"
                  onClick={handleLogoutPortal}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{copy.logoutToHome}</span>
                </button>
              </div>
            </section>

            {/* 4. COMPACT PRIORITY ORDERS ALERT STRIP (tap to open full incoming orders tab) */}
            {incomingOrders.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('incoming');
                  setOrdersSubTab('incoming');
                }}
                className="w-full text-left rounded-2xl bg-sky-50/90 hover:bg-sky-100/80 border border-sky-200 px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-xs cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-[#0284C7] text-white font-mono text-xs font-black flex items-center justify-center shrink-0">
                    {incomingOrders.length}
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-xs sm:text-sm font-extrabold text-[#1E293B] truncate">
                      {copy.activePriorityOrdersTitle}
                    </p>
                    <p className="text-[11px] text-[#0369A1] font-semibold truncate">
                      {cleanOrderPrefix(copy.orderNumberPrefix)}{' '}
                      {getOrderDisplayNumber(incomingOrders[0], loggedInStore?.name)} ·{' '}
                      {incomingOrders[0].customerName}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-extrabold text-[#0284C7] shrink-0">
                  {copy.openOrdersBtn}
                </span>
              </button>
            )}
          </div>
        )}

      {bannerMessage && (
        <div
          className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 ${
            bannerMessage.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{bannerMessage.text}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="p-1 rounded-full hover:bg-white/60 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 3. SEARCH BAR + TAMBAH PRODUK BARU (Manual & Excel) + STOK MENIPIS */}
      {(activeTab === 'products' || activeTab === 'inventory' || activeTab === 'low_stock') && (
        <section className="rounded-2xl bg-white/95 border border-sky-200 p-3.5 sm:p-4 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder={copy.searchProductsPlaceholder}
              className="w-full min-h-[44px] pl-10 pr-9 py-2 rounded-2xl border border-sky-200 bg-[#F8FAFC] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-sky-300"
            />
            {searchFilter && (
              <button
                type="button"
                onClick={() => setSearchFilter('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#1E293B] cursor-pointer"
                aria-label={copy.clearSearchAria}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('low_stock')}
              className={`min-h-[44px] px-3.5 py-2 rounded-full border font-display font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                lowStockCount > 0
                  ? activeTab === 'low_stock'
                    ? 'bg-[#7F151C] border-[#7F151C] text-white shadow-xs'
                    : 'bg-[#9E1B24] hover:bg-[#7F151C] border-[#7F151C] text-white shadow-xs'
                  : activeTab === 'low_stock'
                    ? 'bg-slate-800 border-slate-800 text-white'
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
              }`}
            >
              {lowStockCount > 0 ? (
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-200" />
              ) : (
                <Package className="w-4 h-4 shrink-0" />
              )}
              <span>Stok Menipis</span>
              {lowStockCount > 0 && (
                <span className="min-w-[20px] px-1.5 py-0.5 rounded-full bg-white text-[#9E1B24] font-mono text-[11px] font-black tabular-nums leading-none text-center">
                  {lowStockCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => openAddModal('manual')}
              className="btn-pastel-spring min-h-[44px] px-4 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-display font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{copy.addProductBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => openAddModal('excel')}
              className="min-h-[44px] px-4 py-2 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span>{copy.uploadExcelBtn}</span>
            </button>
          </div>
        </section>
      )}

      {/* TAB: KATALOG (CLEAN STAGED NAVIGATION: KATEGORI -> BRAND -> SKU) */}
      {activeTab === 'products' && (
        <section className="space-y-4">
          {loadingProducts && products.length === 0 ? (
            <div className="rounded-3xl bg-white border border-sky-200 p-10 text-center space-y-2">
              <Loader2 className="w-7 h-7 animate-spin text-[#0284C7] mx-auto" />
              <p className="text-sm font-semibold text-[#475569]">{copy.loadingCatalog}</p>
            </div>
          ) : searchFilter.trim() ? (
            /* Direct Search Results */
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs sm:text-sm font-bold text-[#1E293B]">
                  {copy.searchResultsHeading(searchFilter, displayedCatalogProducts.length)}
                </p>
                <button
                  type="button"
                  onClick={() => setSearchFilter('')}
                  className="text-xs font-bold text-[#0284C7] hover:underline cursor-pointer"
                >
                  {copy.resetSearchBtn}
                </button>
              </div>
              {displayedCatalogProducts.length === 0 ? (
                <div className="rounded-3xl bg-white border border-sky-200 p-8 text-center text-sm text-[#64748B]">
                  {copy.noSearchResults}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {displayedCatalogProducts.map((p) => {
                    const discLabel = formatDiscountSummary(p);
                    return (
                      <article
                        key={p.id}
                        className="rounded-2xl bg-white border border-sky-200 p-4 shadow-xs flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-16 h-16 rounded-xl border border-sky-100 overflow-hidden bg-slate-50 shrink-0">
                            <ProductVisual
                              categorySlug={p.categorySlug}
                              photoUrl={p.primaryPhotoUrl}
                              alt={p.name}
                              className="w-full h-full"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="text-[11px] font-bold text-[#0369A1]">{p.brand || copy.otherBrand}</p>
                            <h3 className="font-display text-sm font-extrabold text-[#1E293B] leading-snug">
                              {p.name}
                            </h3>
                            <p className="text-[11px] text-[#64748B]">
                              {resolveStaffCatName(p.categorySlug)}
                              {p.barcode ? ` · ${copy.codePrefix} ${p.barcode}` : ''}
                            </p>
                            <div className="pt-1 flex flex-wrap items-center gap-2">
                              <span className="font-display text-sm font-black text-[#0F172A]">
                                {formatRupiah(p.storePrice)}
                              </span>
                              {discLabel && (
                                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                                  {discLabel}
                                </span>
                              )}
                              <span className="text-[11px] font-semibold text-[#475569]">
                                {copy.stockPrefix} {p.stockQty}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-sky-100">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{copy.editBtn}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{copy.deleteBtn}</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          ) : catalogCategory === null ? (
            /* STAGE 1: KATEGORI GRID (KOSONG UNTUK TOKO BARU, BUAT / EDIT / HAPUS PER TOKO) */
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                    {copy.chooseCategoryTitle}
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    {copy.chooseCategorySubtitle}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={openCreateCategoryModal}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] border border-sky-300 text-[#0369A1] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{copy.createCategoryBtn}</span>
                  </button>
                  {products.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setCatalogCategory('ALL');
                        setCatalogBrand('ALL');
                      }}
                      className="min-h-[38px] px-4 py-1.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] text-xs font-bold cursor-pointer"
                    >
                      {copy.viewAllSkuBtn(products.length)}
                    </button>
                  )}
                </div>
              </div>

              {categoryStats.length === 0 ? (
                <div className="rounded-3xl bg-white border border-sky-200 p-8 sm:p-10 text-center space-y-4 shadow-xs">
                  <div className="w-12 h-12 rounded-2xl bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center mx-auto">
                    <FolderOpen className="w-6 h-6" />
                  </div>
                  <div className="space-y-1 max-w-md mx-auto">
                    <h3 className="font-display text-base font-extrabold text-[#1E293B]">
                      {copy.emptyCatTitle}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                      {copy.emptyCatDesc}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={openCreateCategoryModal}
                      className="min-h-[42px] px-5 py-2 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] border border-sky-300 text-[#0369A1] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{copy.createFirstCatBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openAddModal('manual')}
                      className="btn-pastel-spring min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Package className="w-4 h-4" />
                      <span>{copy.addProductAndCatBtn}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {categoryStats.map((cat) => (
                    <div
                      key={cat.slug}
                      className="rounded-2xl bg-white hover:bg-[#F8FAFC] border border-sky-200 p-4 transition-all shadow-xs flex flex-col justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setCatalogCategory(cat.slug);
                          setCatalogBrand(null);
                        }}
                        className="w-full text-left cursor-pointer space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="w-9 h-9 rounded-xl bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center shrink-0">
                            <FolderOpen className="w-4 h-4" />
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[#0369A1] text-xs font-bold shrink-0">
                            {copy.skuCountBadge(cat.count)}
                          </span>
                        </div>
                        <div>
                          <h3 className="font-display text-sm font-extrabold text-[#1E293B] leading-snug break-words">
                            {cat.name}
                          </h3>
                          {cat.subtitle && (
                            <p className="text-[11px] text-[#64748B] leading-snug mt-0.5 break-words">
                              {cat.subtitle}
                            </p>
                          )}
                        </div>
                      </button>

                      <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-sky-100">
                        <button
                          type="button"
                          onClick={() => openEditCategoryModal(cat)}
                          className="min-h-[32px] px-3 py-1 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{copy.editShortBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openDeleteCategoryModal(cat)}
                          className="min-h-[32px] px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>{copy.deleteBtn}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : catalogBrand === null ? (
            /* STAGE 2: BRAND LIST INSIDE CHOSEN CATEGORY */
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-2xl border border-sky-200 px-4 py-3">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#1E293B]">
                  <button
                    type="button"
                    onClick={() => {
                      setCatalogCategory(null);
                      setCatalogBrand(null);
                    }}
                    className="inline-flex items-center gap-1 text-[#0284C7] hover:underline cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{copy.categoriesBreadcrumb}</span>
                  </button>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                  <span>
                    {catalogCategory === 'ALL' ? copy.allCategoriesLabel : resolveStaffCatName(catalogCategory)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCatalogBrand('ALL')}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#E0F2FE] text-[#0369A1] text-xs font-extrabold cursor-pointer"
                >
                  {copy.showAllBrandsBtn}
                </button>
              </div>

              {brandsInSelectedCategory.length === 0 ? (
                <div className="rounded-3xl bg-white border border-sky-200 p-8 text-center space-y-3">
                  <p className="text-sm font-semibold text-[#475569]">
                    {copy.emptyCategoryProducts}
                  </p>
                  <button
                    type="button"
                    onClick={() => openAddModal('manual')}
                    className="min-h-[42px] px-5 py-2 rounded-full bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{copy.addProductInCatBtn}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {brandsInSelectedCategory.map((b) => (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => setCatalogBrand(b.label)}
                      className="rounded-2xl bg-white hover:bg-[#ECFDF5] border border-sky-200 p-4 text-left transition-all cursor-pointer shadow-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-display text-sm font-extrabold text-[#1E293B]">
                          {b.label}
                        </p>
                        <p className="text-xs text-[#475569] mt-0.5">{copy.productsCountUnit(b.count)}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#0284C7] shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* STAGE 3: SKU LIST FOR CHOSEN CATEGORY & BRAND */
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-2xl border border-sky-200 px-4 py-3">
                <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm font-bold text-[#1E293B]">
                  <button
                    type="button"
                    onClick={() => {
                      setCatalogCategory(null);
                      setCatalogBrand(null);
                    }}
                    className="text-[#0284C7] hover:underline cursor-pointer"
                  >
                    {copy.categoriesBreadcrumb}
                  </button>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                  <button
                    type="button"
                    onClick={() => setCatalogBrand(null)}
                    className="text-[#0284C7] hover:underline cursor-pointer"
                  >
                    {catalogCategory === 'ALL' ? copy.allCategoriesLabel : resolveStaffCatName(catalogCategory)}
                  </button>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                  <span>{catalogBrand === 'ALL' ? copy.allBrandsLabel : catalogBrand}</span>
                </div>
                <span className="text-xs font-bold text-[#475569]">
                  {copy.productsCountUnit(displayedCatalogProducts.length)}
                </span>
              </div>

              {displayedCatalogProducts.length === 0 ? (
                <div className="rounded-3xl bg-white border border-sky-200 p-8 text-center text-sm text-[#64748B]">
                  {copy.noProductsHere}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {displayedCatalogProducts.map((p) => {
                    const discLabel = formatDiscountSummary(p);
                    return (
                      <article
                        key={p.id}
                        className="rounded-2xl bg-white border border-sky-200 p-4 shadow-xs flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-16 h-16 rounded-xl border border-sky-100 overflow-hidden bg-slate-50 shrink-0">
                            <ProductVisual
                              categorySlug={p.categorySlug}
                              photoUrl={p.primaryPhotoUrl}
                              alt={p.name}
                              className="w-full h-full"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="text-[11px] font-bold text-[#0369A1]">{p.brand || copy.otherBrand}</p>
                            <h3 className="font-display text-sm font-extrabold text-[#1E293B] leading-snug">
                              {p.name}
                            </h3>
                            <p className="text-[11px] text-[#64748B]">
                              {[p.variant, p.sizeVolume, p.barcode ? `${copy.codePrefix} ${p.barcode}` : '']
                                .filter(Boolean)
                                .join(' · ') || resolveStaffCatName(p.categorySlug)}
                            </p>
                            <div className="pt-1 flex flex-wrap items-center gap-2">
                              <span className="font-display text-sm font-black text-[#0F172A]">
                                {formatRupiah(p.storePrice)}
                              </span>
                              {discLabel && (
                                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                                  {discLabel}
                                </span>
                              )}
                              <span className="text-[11px] font-semibold text-[#475569]">
                                {copy.stockPrefix} {p.stockQty}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-sky-100">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{copy.editBtn}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{copy.deleteBtn}</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* TAB: HARGA & DISKON (INLINE INVENTORY EDITOR) */}
      {activeTab === 'inventory' && (
        <section className="space-y-3">
          {inventoryProducts.length === 0 ? (
            <div className="rounded-3xl bg-white border border-sky-200 p-8 text-center text-sm text-[#64748B]">
              {copy.emptyInventory}
            </div>
          ) : (
            <div className="space-y-2.5">
              {inventoryProducts.map((p) => {
                const edit = inventoryEdits[p.id] || {
                  originalPrice: String(p.originalPrice || p.storePrice),
                  discountType: p.discountType || 'none',
                  discountValue: String(p.discountValue || 0),
                  stock: String(p.stockQty),
                };
                const preview = dataRepository.computeDiscountedPricing({
                  originalPrice: Number(edit.originalPrice) || 0,
                  discountType: edit.discountType,
                  discountValue: Number(edit.discountValue) || 0,
                });

                return (
                  <div
                    key={p.id}
                    className="rounded-2xl bg-white border border-sky-200 p-4 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-3 items-center"
                  >
                    <div className="lg:col-span-4 min-w-0">
                      <p className="text-[11px] font-bold text-[#0369A1]">{p.brand || copy.otherBrand}</p>
                      <p className="font-display text-sm font-extrabold text-[#1E293B]">{p.name}</p>
                      <p className="text-xs text-[#475569]">
                        {copy.displayPricePrefix}{' '}
                        <span className="font-bold text-[#059669]">
                          {formatRupiah(preview.storePrice)}
                        </span>
                      </p>
                    </div>

                    <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-[#475569] mb-1">
                          {copy.normalPriceShort}
                        </label>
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
                          className="w-full px-3 py-2 rounded-xl border border-sky-200 text-xs font-semibold text-[#1E293B]"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-[#475569] mb-1">
                          {copy.discountTypeLabel}
                        </label>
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
                          className="w-full px-2.5 py-2 rounded-xl border border-sky-200 text-xs font-semibold text-[#1E293B] bg-white"
                        >
                          <option value="none">{copy.promoNone}</option>
                          <option value="percent">{copy.promoPercent}</option>
                          <option value="nominal">{copy.promoNominal}</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-[#475569] mb-1">
                          {copy.discountValueLabel}
                        </label>
                        <input
                          type="number"
                          min={0}
                          disabled={edit.discountType === 'none'}
                          value={edit.discountValue}
                          onChange={(e) =>
                            setInventoryEdits((prev) => ({
                              ...prev,
                              [p.id]: { ...edit, discountValue: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl border border-sky-200 text-xs font-semibold text-[#1E293B] disabled:bg-slate-100"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-[#475569] mb-1">
                          {copy.stockShort}
                        </label>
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
                          className="w-full px-3 py-2 rounded-xl border border-sky-200 text-xs font-semibold text-[#1E293B]"
                        />
                      </div>
                    </div>

                    <div className="lg:col-span-2 flex justify-end">
                      <button
                        type="button"
                        disabled={Boolean(edit.saving)}
                        onClick={() => handleSaveInventoryRow(p.id)}
                        className="min-h-[40px] px-4 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {edit.saving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        <span>{edit.saving ? copy.savingBtn : copy.saveBtn}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB: STOK BARANG MENIPIS (<= 10 PCS, REAL-TIME RESTOCK KE FIRESTORE) */}
      {activeTab === 'low_stock' && (
        <section className="space-y-3">
          <div
            className={`rounded-2xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              lowStockCount > 0
                ? 'bg-rose-50/90 border-rose-200'
                : 'bg-emerald-50/80 border-emerald-200'
            }`}
          >
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2">
                {lowStockCount > 0 ? (
                  <AlertTriangle className="w-4 h-4 text-[#9E1B24] shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
                <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
                  Stok Barang Menipis (≤ {LOW_STOCK_THRESHOLD} pcs)
                </h2>
                {lowStockCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#9E1B24] text-white font-mono text-[11px] font-black tabular-nums">
                    {lowStockCount}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600">
                {lowStockCount > 0
                  ? `${outOfStockCount} produk stok habis (0 pcs) · ${Math.max(
                      0,
                      lowStockCount - outOfStockCount
                    )} produk stok 1–${LOW_STOCK_THRESHOLD} pcs. Perbarui stok menjadi > ${LOW_STOCK_THRESHOLD} pcs agar otomatis keluar dari daftar ini.`
                  : `Seluruh produk di ${loggedInStore?.name || 'toko'} memiliki stok di atas ${LOW_STOCK_THRESHOLD} pcs.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {(
                [
                  { key: 'all', label: `Semua (${lowStockCount})` },
                  { key: 'zero', label: `Habis 0 (${outOfStockCount})` },
                  {
                    key: 'low',
                    label: `1–${LOW_STOCK_THRESHOLD} pcs (${Math.max(
                      0,
                      lowStockCount - outOfStockCount
                    )})`,
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setLowStockStatusFilter(opt.key)}
                  className={`min-h-[34px] px-3 py-1 rounded-full border text-xs font-bold cursor-pointer transition-colors tabular-nums ${
                    lowStockStatusFilter === opt.key
                      ? 'bg-[#9E1B24] border-[#9E1B24] text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {filteredLowStockProducts.length === 0 ? (
            <div className="rounded-3xl bg-white border border-slate-200 p-8 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <p className="font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
                {lowStockCount === 0
                  ? 'Tidak ada stok barang menipis'
                  : 'Tidak ada produk yang cocok dengan filter'}
              </p>
              <p className="text-xs text-slate-500">
                {lowStockCount === 0
                  ? `Semua stok produk saat ini sudah lebih dari ${LOW_STOCK_THRESHOLD} pcs.`
                  : 'Coba ubah kata kunci pencarian atau pilih filter status lainnya.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredLowStockProducts.map((p) => {
                const currentQty = Math.max(0, Math.round(Number(p.stockQty ?? 0)));
                const draftVal = lowStockDrafts[p.id] ?? String(currentQty);
                const isSaving = lowStockSavingId === p.id;
                const isZero = currentQty <= 0;

                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl bg-white border p-3.5 sm:p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                      isZero ? 'border-rose-300' : 'border-slate-200'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold tabular-nums ${
                            isZero
                              ? 'bg-[#9E1B24] text-white'
                              : 'bg-rose-100 text-[#9E1B24]'
                          }`}
                        >
                          {isZero ? 'Habis · 0 pcs' : `Sisa ${currentQty} pcs`}
                        </span>
                        {p.brand && (
                          <span className="text-[11px] font-bold text-[#0369A1]">
                            {p.brand}
                          </span>
                        )}
                        {p.barcode && (
                          <span className="text-[11px] font-mono text-slate-500">
                            SKU: {p.barcode}
                          </span>
                        )}
                      </div>
                      <p className="font-display text-sm font-extrabold text-[#1E293B] break-words">
                        {p.name}
                        {p.variant ? ` · ${p.variant}` : ''}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {resolveStaffCatName(p.categorySlug) || copy.otherBrand} ·{' '}
                        <span className="font-bold text-emerald-700">
                          {formatRupiah(p.storePrice)}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleQuickRestock(p, currentQty + 10)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-extrabold cursor-pointer disabled:opacity-50 tabular-nums"
                      >
                        +10
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleQuickRestock(p, currentQty + 20)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0369A1] text-xs font-extrabold cursor-pointer disabled:opacity-50 tabular-nums"
                      >
                        +20
                      </button>
                      <input
                        type="number"
                        min={0}
                        value={draftVal}
                        onChange={(e) =>
                          setLowStockDrafts((prev) => ({
                            ...prev,
                            [p.id]: e.target.value,
                          }))
                        }
                        aria-label={`Stok baru untuk ${p.name}`}
                        className="w-20 min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-mono font-bold text-[#1E293B] text-center focus:outline-none focus:border-[#0284C7]"
                      />
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          void handleQuickRestock(p, Math.max(0, Number(draftVal) || 0))
                        }
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#9E1B24] hover:bg-[#7F151C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {isSaving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        <span>{isSaving ? copy.savingBtn : 'Update Stok'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB: ORDERAN (INCOMING & HISTORY, PRIVASI KONSUMEN TERJAGA) */}
      {(activeTab === 'incoming' || activeTab === 'history') && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-full bg-white p-1 border border-sky-200 shadow-xs">
              <button
                type="button"
                onClick={() => {
                  setOrdersSubTab('incoming');
                  setActiveTab('incoming');
                }}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  ordersSubTab === 'incoming'
                    ? 'bg-[#E0F2FE] text-[#0369A1]'
                    : 'text-[#475569] hover:text-[#1E293B]'
                }`}
              >
                <Inbox className="w-4 h-4" />
                <span>{copy.incomingOrdersTab(incomingOrders.length)}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOrdersSubTab('history');
                  setActiveTab('history');
                }}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  ordersSubTab === 'history'
                    ? 'bg-[#E0F2FE] text-[#0369A1]'
                    : 'text-[#475569] hover:text-[#1E293B]'
                }`}
              >
                <History className="w-4 h-4" />
                <span>{copy.orderHistoryTab}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => loadIncomingOrders(loggedInStore.id, staffToken)}
              className="min-h-[40px] px-4 py-1.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-xs font-bold text-[#0369A1] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingIncomingOrders ? 'animate-spin' : ''}`} />
              <span>{copy.refreshBtn}</span>
            </button>
          </div>

          {ordersSubTab === 'incoming' ? (
            <StaffIncomingOrdersView
              store={loggedInStore}
              orders={incomingOrders}
              loading={loadingIncomingOrders}
              staffToken={staffToken}
              focusReceiptNumber={localFocusReceipt || focusReceiptNumber}
              onFocusReceiptConsumed={() => {
                setLocalFocusReceipt(null);
                onFocusReceiptConsumed?.();
              }}
              onRefresh={() => loadIncomingOrders(loggedInStore.id, staffToken)}
              onOrderPaymentUpdated={() => void loadIncomingOrders(loggedInStore.id, staffToken)}
              onOrderPrinted={(_order, noticeText) => {
                if (noticeText) {
                  setBannerMessage({ type: 'ok', text: noticeText });
                }
                setHistoryRefreshSignal((n) => n + 1);
                void loadIncomingOrders(loggedInStore.id, staffToken);
              }}
              onNotice={setBannerMessage}
            />
          ) : (
            <StaffOrderHistoryView
              store={loggedInStore}
              staffToken={staffToken}
              refreshSignal={historyRefreshSignal}
              onNotice={setBannerMessage}
            />
          )}
        </section>
      )}

      {/* TAB: BARCODE TOKO */}
      {activeTab === 'barcode' && (
        <section className="space-y-5">
          <StoreBarcodeCard store={loggedInStore} onNotice={setBannerMessage} />
        </section>
      )}

      {/* TAB: PRINTER, BACKUP & LATAR BELAKANG */}
      {activeTab === 'backup' && (
        <section className="space-y-5">
          <ConnectPrinterBar onNotice={setBannerMessage} />

          <StoreBarcodeCard store={loggedInStore} onNotice={setBannerMessage} />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Backup & Restore Card */}
            <div className="rounded-3xl bg-white border border-sky-200 p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2.5">
                <HardDrive className="w-5 h-5 text-[#0284C7]" />
                <h2 className="font-display text-base font-extrabold text-[#1E293B]">
                  {copy.backupTitle}
                </h2>
              </div>

              {storageSummary && (
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-2xl bg-[#F0F9FF] border border-sky-100">
                    <p className="text-[#475569]">{copy.storedProductsLabel}</p>
                    <p className="font-display text-lg font-black text-[#1E293B]">
                      {storageSummary.productCount}
                    </p>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#ECFDF5] border border-emerald-100">
                    <p className="text-[#475569]">{copy.localMemoryLabel}</p>
                    <p className="font-display text-lg font-black text-[#1E293B]">
                      {storageSummary.usedMB} MB
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={handleExportBackup}
                  className="min-h-[44px] px-4 py-2 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] border border-sky-200 text-[#0369A1] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  <span>{copy.downloadBackupBtn}</span>
                </button>

                <label className="min-h-[44px] px-4 py-2 rounded-full bg-white hover:bg-slate-50 border border-sky-200 text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-4 h-4 text-[#059669]" />
                  <span>{copy.restoreBackupBtn}</span>
                  <input
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handleImportBackup(f);
                    }}
                  />
                </label>
              </div>
            </div>

            {/* Store Background Appearance */}
            <div className="rounded-3xl bg-white border border-sky-200 p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2.5">
                <Paintbrush className="w-5 h-5 text-[#059669]" />
                <h2 className="font-display text-base font-extrabold text-[#1E293B]">
                  {copy.bgTitle}
                </h2>
              </div>
              <p className="text-xs text-[#475569]">
                {copy.bgSubtitle}
              </p>

              {customBackgroundUrl && (
                <div className="rounded-2xl overflow-hidden border border-sky-200 h-28">
                  <img
                    src={customBackgroundUrl}
                    alt={copy.bgAlt}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="min-h-[44px] px-4 py-2 rounded-full bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-emerald-200 text-[#047857] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
                  <Camera className="w-4 h-4" />
                  <span>{savingBackground ? copy.savingBtn : copy.uploadBgBtn}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={savingBackground}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handleSaveCustomBackground(f);
                    }}
                  />
                </label>

                {customBackgroundUrl && (
                  <button
                    type="button"
                    disabled={savingBackground}
                    onClick={handleResetCustomBackground}
                    className="min-h-[44px] px-4 py-2 rounded-full bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{copy.resetDefaultBtn}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB: MENU OWNER */}
      {activeTab === 'dashboard' && (
        <section className="space-y-5">
          {!ownerToken ? (
            <div className="max-w-md mx-auto rounded-3xl bg-white border border-sky-200 p-6 shadow-md space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-2xl bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#1E293B]">
                    {copy.ownerUnlockTitle}
                  </h2>
                  <p className="text-xs text-[#475569]">
                    {copy.ownerUnlockSubtitle}
                  </p>
                </div>
              </div>

              {ownerAuthError && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {ownerAuthError}
                </div>
              )}

              <form onSubmit={handleOwnerUnlock} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.ownerUidLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={ownerUserIdInput}
                    onChange={(e) => setOwnerUserIdInput(e.target.value)}
                    placeholder={copy.ownerUidPlaceholder}
                    className="w-full min-h-[44px] px-4 py-2 rounded-2xl border border-sky-200 text-sm text-[#1E293B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    {copy.ownerPassLabel}
                  </label>
                  <div className="relative">
                    <input
                      type={showOwnerPassword ? 'text' : 'password'}
                      required
                      value={ownerPasswordInput}
                      onChange={(e) => setOwnerPasswordInput(e.target.value)}
                      placeholder={copy.ownerPassPlaceholder}
                      className="w-full min-h-[44px] px-4 py-2 pr-10 rounded-2xl border border-sky-200 text-sm text-[#1E293B]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowOwnerPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                    >
                      {showOwnerPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={ownerAuthLoading}
                  className="btn-pastel-spring w-full min-h-[46px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-display font-extrabold text-sm cursor-pointer disabled:opacity-60"
                >
                  {ownerAuthLoading ? copy.verifying : copy.openOwnerBtn}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="rounded-3xl bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FFFBEB] border border-sky-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-6 h-6 text-[#0369A1]" />
                  <div>
                    <p className="font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
                      {copy.ownerActiveBanner(loggedInStore.name)}
                    </p>
                    <p className="text-xs text-[#475569]">
                      {copy.ownerActiveSub}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOwnerToken(null);
                    updateSavedStoreSession({ ownerToken: null });
                  }}
                  className="min-h-[38px] px-4 py-1.5 rounded-full bg-white border border-sky-200 text-[#475569] text-xs font-bold cursor-pointer"
                >
                  {copy.lockOwnerBtn}
                </button>
              </div>

              <RoleErrorBoundary
                roleLabel="Dasbor Pemilik Toko"
                onBackHome={() => {
                  setOwnerToken(null);
                  updateSavedStoreSession({ ownerToken: null });
                }}
              >
                <OwnerDashboardView
                storeId={loggedInStore.id}
                store={loggedInStore}
                staffToken={ownerToken}
                onSwitchStore={handleSwitchBranch}
                paymentSettingsSlot={
                  <OwnerPaymentSettingsCard store={loggedInStore} ownerToken={ownerToken} />
                }
                passwordSettingsSlot={
                  <OwnerAccordionCard
                    isOpen={passwordCardOpen}
                    onToggle={() => setPasswordCardOpen((v) => !v)}
                    icon={<KeyRound className="w-5 h-5" />}
                    iconContainerClassName="bg-[#E0F2FE] border border-sky-200 text-[#0284C7]"
                    title={copy.editStaffPassTitle}
                    badge={
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F0F9FF] border border-sky-200 text-[11px] font-mono font-bold text-[#0369A1]">
                        {loggedInStore.userId}
                      </span>
                    }
                    summary={copy.editStaffPassSummary}
                  >
                    {staffPasswordMsg && (
                      <p
                        className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
                          staffPasswordMsg.type === 'ok'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-rose-50 border-rose-200 text-rose-800'
                        }`}
                      >
                        {staffPasswordMsg.text}
                      </p>
                    )}
                    <form
                      onSubmit={handleChangeStaffPassword}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
                    >
                      <div>
                        <label className="block text-xs font-bold text-[#475569] mb-1">
                          {copy.newStaffPassLabel}
                        </label>
                        <div className="relative">
                          <input
                            type={showNewStaffPassword ? 'text' : 'password'}
                            required
                            minLength={4}
                            value={newStaffPasswordInput}
                            onChange={(e) => setNewStaffPasswordInput(e.target.value)}
                            placeholder={copy.min4CharsPlaceholder}
                            className="w-full min-h-[42px] px-3.5 py-2 pr-10 rounded-xl border border-sky-200 text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewStaffPassword((v) => !v)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B]"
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
                        <label className="block text-xs font-bold text-[#475569] mb-1">
                          {copy.confirmStaffPassLabel}
                        </label>
                        <input
                          type={showNewStaffPassword ? 'text' : 'password'}
                          required
                          minLength={4}
                          value={confirmStaffPasswordInput}
                          onChange={(e) => setConfirmStaffPasswordInput(e.target.value)}
                          placeholder={copy.repeatPassPlaceholder}
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={savingStaffPassword}
                        className="min-h-[42px] px-4 py-2 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] border border-sky-200 text-[#0369A1] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        {savingStaffPassword ? copy.savingBtn : copy.saveStaffPassBtn}
                      </button>
                    </form>
                  </OwnerAccordionCard>
                }
              />
              </RoleErrorBoundary>
            </div>
          )}
        </section>
      )}

      {/* DUAL ADD / EDIT PRODUCT MODAL (MANUAL + UPLOAD FILE EXCEL) */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingProduct && !excelImporting) {
              setFormOpen(false);
            }
          }}
        >
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto border border-sky-200 shadow-2xl">
            <div className="sticky top-0 z-10 px-5 py-4 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] border-b border-sky-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#1E293B]">
                  {form.id ? copy.modalEditTitle : copy.modalAddTitle}
                </h2>
                <p className="text-xs text-[#475569]">{loggedInStore.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="w-9 h-9 rounded-full bg-white/80 hover:bg-white border border-sky-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {!form.id && (
                <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-[#F1F5F9] border border-sky-200">
                  <button
                    type="button"
                    onClick={() => {
                      setAddMode('manual');
                      setModalNotice(null);
                    }}
                    className={`min-h-[40px] rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      addMode === 'manual'
                        ? 'bg-white text-[#0369A1] shadow-xs'
                        : 'text-[#475569] hover:text-[#1E293B]'
                    }`}
                  >
                    <Layers className="w-4 h-4" />
                    <span>{copy.manualTab}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddMode('excel');
                      setModalNotice(null);
                    }}
                    className={`min-h-[40px] rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      addMode === 'excel'
                        ? 'bg-white text-[#059669] shadow-xs'
                        : 'text-[#475569] hover:text-[#1E293B]'
                    }`}
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>{copy.excelTab}</span>
                  </button>
                </div>
              )}

              {modalNotice && (
                <div
                  className={`p-3 rounded-2xl border text-xs font-semibold ${
                    modalNotice.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {modalNotice.text}
                </div>
              )}

              {addMode === 'manual' ? (
                <form onSubmit={handleSaveProduct} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-[#1E293B]">
                          {copy.catProductLabel}
                        </label>
                        {categoryStats.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setCategorySelectMode((m) => (m === 'existing' ? 'new' : 'existing'))
                            }
                            className="text-[11px] font-bold text-[#0284C7] hover:underline cursor-pointer"
                          >
                            {categorySelectMode === 'existing'
                              ? copy.writeNewCatBtn
                              : copy.chooseExistingCatBtn}
                          </button>
                        )}
                      </div>
                      {categorySelectMode === 'existing' && categoryStats.length > 0 ? (
                        <select
                          required
                          value={form.categorySlug}
                          onChange={(e) => setForm((p) => ({ ...p, categorySlug: e.target.value }))}
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 bg-white text-sm"
                        >
                          <option value="">{copy.selectCategoryPlaceholder}</option>
                          {categoryStats.map((c) => (
                            <option key={c.slug} value={c.slug}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="space-y-1.5">
                          <input
                            type="text"
                            required
                            maxLength={80}
                            value={newCategoryName}
                            onChange={(e) => setNewCategoryName(e.target.value)}
                            placeholder={copy.newCatPlaceholder}
                            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                          />
                          <input
                            type="text"
                            maxLength={200}
                            value={newCategorySubtitle}
                            onChange={(e) => setNewCategorySubtitle(e.target.value)}
                            placeholder={copy.newCatSubtitlePlaceholder}
                            className="w-full min-h-[38px] px-3.5 py-1.5 rounded-xl border border-sky-100 bg-slate-50 text-xs"
                          />
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-[#1E293B]">{copy.brandLabel}</label>
                        {allBrands.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setBrandSelectMode((m) => (m === 'existing' ? 'new' : 'existing'))
                            }
                            className="text-[11px] font-bold text-[#0284C7] hover:underline cursor-pointer"
                          >
                            {brandSelectMode === 'existing' ? copy.newBrandBtn : copy.chooseExistingBrandBtn}
                          </button>
                        )}
                      </div>
                      {brandSelectMode === 'existing' && allBrands.length > 0 ? (
                        <select
                          required
                          value={form.brand}
                          onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))}
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 bg-white text-sm"
                        >
                          <option value="">{copy.selectBrandPlaceholder}</option>
                          {allBrands.map((b) => (
                            <option key={b.key} value={b.label}>
                              {b.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          required
                          value={form.brand}
                          onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))}
                          placeholder={copy.newBrandPlaceholder}
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                        />
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1">
                        {copy.productNameLabel}
                      </label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                        placeholder={copy.productNamePlaceholder}
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1">
                        {copy.barcodeLabel}
                      </label>
                      <input
                        type="text"
                        value={form.barcode}
                        onChange={(e) => setForm((p) => ({ ...p, barcode: e.target.value }))}
                        placeholder={copy.barcodePlaceholder}
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1">{copy.variantLabel}</label>
                      <input
                        type="text"
                        value={form.variant}
                        onChange={(e) => setForm((p) => ({ ...p, variant: e.target.value }))}
                        placeholder={copy.variantPlaceholder}
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1">
                        {copy.sizeVolumeLabel}
                      </label>
                      <input
                        type="text"
                        value={form.sizeVolume}
                        onChange={(e) => setForm((p) => ({ ...p, sizeVolume: e.target.value }))}
                        placeholder={copy.sizeVolumePlaceholder}
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1">
                        {copy.normalPriceLabel}
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={form.originalPrice}
                        onChange={(e) => setForm((p) => ({ ...p, originalPrice: e.target.value }))}
                        placeholder="15000"
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-sky-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1">{copy.discountLabel}</label>
                      <select
                        value={form.discountType}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, discountType: e.target.value as DiscountType }))
                        }
                        className="w-full min-h-[42px] px-2.5 py-2 rounded-xl border border-sky-200 bg-white text-sm"
                      >
                        <option value="none">{copy.promoNone}</option>
                        <option value="percent">{copy.promoPercent}</option>
                        <option value="nominal">{copy.promoNominal}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1">
                        {copy.discountValueLabel}
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={form.discountType === 'none'}
                        value={form.discountValue}
                        onChange={(e) => setForm((p) => ({ ...p, discountValue: e.target.value }))}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-sky-200 text-sm disabled:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#1E293B] mb-1">{copy.stockShort}</label>
                      <input
                        type="number"
                        min={0}
                        value={form.stockQty}
                        onChange={(e) => setForm((p) => ({ ...p, stockQty: e.target.value }))}
                        placeholder="10"
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-sky-200 text-sm"
                      />
                    </div>
                  </div>

                  <p className="text-xs font-bold text-[#059669]">
                    {copy.consumerSellPricePrefix} {formatRupiah(netFormPricePreview.storePrice)}
                  </p>

                  {/* Manual Photo Upload (Primary, Front, Back) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(
                      [
                        { field: 'primaryPhotoUrl', label: copy.photoPrimaryLabel },
                        { field: 'frontPackagingUrl', label: copy.photoFrontLabel },
                        { field: 'backPackagingUrl', label: copy.photoBackLabel },
                      ] as const
                    ).map(({ field, label }) => (
                      <div key={field} className="p-3 rounded-2xl bg-[#F8FAFC] border border-sky-100 space-y-2">
                        <span className="block text-[11px] font-bold text-[#475569]">{label}</span>
                        {form[field] && (
                          <img
                            src={form[field]}
                            alt={label}
                            className="w-full h-20 object-contain rounded-xl bg-white"
                          />
                        )}
                        <label className="block text-center py-1.5 px-3 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] text-xs font-bold cursor-pointer">
                          {form[field] ? copy.replacePhotoBtn : copy.choosePhotoBtn}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              void handleFileUpload(field, f);
                            }}
                          />
                        </label>
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      {copy.shortDescLabel}
                    </label>
                    <textarea
                      rows={2}
                      value={form.description}
                      onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                      placeholder={copy.shortDescPlaceholder}
                      className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                    />
                  </div>

                  <div className="flex justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setFormOpen(false)}
                      className="min-h-[44px] px-5 py-2 rounded-full bg-white border border-sky-200 text-sm font-bold text-[#475569] cursor-pointer"
                    >
                      {copy.cancelBtn}
                    </button>
                    <button
                      type="submit"
                      disabled={savingProduct}
                      className="btn-pastel-spring min-h-[44px] px-6 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {savingProduct ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                      <span>{savingProduct ? copy.savingBtn : copy.saveProductBtn}</span>
                    </button>
                  </div>
                </form>
              ) : (
                /* UPLOAD FILE EXCEL TAB */
                <div className="space-y-4">
                  <div className="rounded-2xl bg-white border border-sky-200 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-[#1E293B]">
                        {copy.excelTargetCatLabel}
                      </label>
                      {categoryStats.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExcelCategoryMode((m) => (m === 'existing' ? 'new' : 'existing'))
                          }
                          className="text-[11px] font-bold text-[#0284C7] hover:underline cursor-pointer"
                        >
                          {excelCategoryMode === 'existing'
                            ? copy.writeNewCatBtn
                            : copy.chooseExistingCatBtn}
                        </button>
                      )}
                    </div>

                    {excelCategoryMode === 'existing' && categoryStats.length > 0 ? (
                      <select
                        value={excelCategorySlug}
                        onChange={(e) => setExcelCategorySlug(e.target.value)}
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 bg-white text-sm"
                      >
                        <option value="">{copy.selectCategoryPlaceholder}</option>
                        {categoryStats.map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          maxLength={80}
                          value={excelCategoryName}
                          onChange={(e) => setExcelCategoryName(e.target.value)}
                          placeholder={copy.excelNewCatPlaceholder}
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                        />
                        <input
                          type="text"
                          maxLength={200}
                          value={excelCategorySubtitle}
                          onChange={(e) => setExcelCategorySubtitle(e.target.value)}
                          placeholder={copy.excelNewCatSubPlaceholder}
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-100 bg-slate-50 text-xs"
                        />
                      </div>
                    )}
                    <p className="text-[11px] text-[#64748B]">
                      {copy.excelCatAutoSavedHint}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-4 space-y-2.5">
                    <p className="font-display text-sm font-extrabold text-[#1E293B]">
                      {copy.excelFormatTitle}
                    </p>
                    <p className="text-xs text-[#475569] leading-relaxed">
                      {copy.excelFormatDesc(
                        copy.excelColName,
                        copy.excelColBarcode,
                        copy.excelColPrice,
                        loggedInStore.name
                      )}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleDownloadExcelTemplate}
                        className="min-h-[38px] px-4 py-1.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[#0369A1] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{copy.downloadExcelTplBtn}</span>
                      </button>

                      <label className="min-h-[38px] px-4 py-1.5 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{excelParsing ? copy.parsingExcelBtn : copy.chooseExcelFileBtn}</span>
                        <input
                          type="file"
                          accept=".xlsx,.xls,.csv"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            void handleExcelFileSelected(f);
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  {excelFileName && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                      <span className="font-bold text-[#1E293B]">
                        {copy.excelFileLabel}: {excelFileName}
                      </span>
                      <span className="font-bold text-[#059669]">
                        {copy.excelValidRowsSummary(validExcelRows.length, excelRows.length)}
                      </span>
                    </div>
                  )}

                  {excelRows.length > 0 && (
                    <div className="rounded-2xl border border-sky-200 overflow-hidden max-h-72 overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#E0F2FE] text-[#1E293B] sticky top-0">
                          <tr>
                            <th className="px-3 py-2 font-extrabold">{copy.thRowNum}</th>
                            <th className="px-3 py-2 font-extrabold">{copy.thItemName}</th>
                            <th className="px-3 py-2 font-extrabold">{copy.thItemCode}</th>
                            <th className="px-3 py-2 font-extrabold text-right">{copy.thPrice}</th>
                            <th className="px-3 py-2 font-extrabold">{copy.thStatus}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sky-100 bg-white">
                          {excelRows.map((row) => (
                            <tr key={row.rowNumber} className={row.valid ? '' : 'bg-rose-50/70'}>
                              <td className="px-3 py-2 font-mono">{row.rowNumber}</td>
                              <td className="px-3 py-2 font-semibold text-[#1E293B]">{row.name}</td>
                              <td className="px-3 py-2 font-mono text-[#475569]">
                                {row.barcode || '-'}
                              </td>
                              <td className="px-3 py-2 text-right font-bold">
                                {formatRupiah(row.price)}
                              </td>
                              <td className="px-3 py-2">
                                {row.valid ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    {copy.statusValid}
                                  </span>
                                ) : (
                                  <span className="text-rose-700 font-bold">{row.reason}</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="flex justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setFormOpen(false)}
                      className="min-h-[44px] px-5 py-2 rounded-full bg-white border border-sky-200 text-sm font-bold text-[#475569] cursor-pointer"
                    >
                      {copy.cancelBtn}
                    </button>
                    <button
                      type="button"
                      disabled={validExcelRows.length === 0 || excelImporting}
                      onClick={handleConfirmExcelImport}
                      className="btn-pastel-spring min-h-[44px] px-6 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {excelImporting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      <span>
                        {excelImporting
                          ? copy.importingBtn
                          : copy.importProductsBtn(validExcelRows.length)}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* DELETE PRODUCT MODAL */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full border border-rose-200 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-8 h-8 text-rose-600 shrink-0" />
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
                  {copy.deleteModalTitle}
                </h3>
                <p className="text-xs text-[#475569]">
                  {copy.deleteModalDesc(deleteTarget.name)}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="min-h-[42px] px-4 py-2 rounded-full bg-white border border-sky-200 text-xs font-bold cursor-pointer"
              >
                {copy.cancelBtn}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteProduct}
                className="min-h-[42px] px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {deleting ? copy.deletingBtn : copy.confirmDeleteBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT STORE CATEGORY MODAL */}
      {categoryModalMode && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full border border-sky-200 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
                  {categoryModalMode === 'edit' ? copy.catModalEditTitle : copy.catModalCreateTitle}
                </h3>
                <p className="text-xs text-[#64748B]">
                  {categoryModalMode === 'edit'
                    ? copy.catModalEditSub
                    : copy.catModalCreateSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCategoryModalMode(null)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                aria-label={copy.closeLabel}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {categoryModalNotice && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {categoryModalNotice}
              </div>
            )}

            <form onSubmit={handleSaveCategoryModal} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  {copy.catNameInputLabel}
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={categoryNameInput}
                  onChange={(e) => setCategoryNameInput(e.target.value)}
                  placeholder={copy.catNameInputPh}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  {copy.catSubInputLabel}
                </label>
                <textarea
                  rows={2}
                  maxLength={200}
                  value={categorySubtitleInput}
                  onChange={(e) => setCategorySubtitleInput(e.target.value)}
                  placeholder={copy.catSubInputPh}
                  className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={savingCategory}
                  onClick={() => setCategoryModalMode(null)}
                  className="min-h-[42px] px-4 py-2 rounded-full bg-white border border-sky-200 text-xs font-bold text-[#475569] cursor-pointer"
                >
                  {copy.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={savingCategory}
                  className="btn-pastel-spring min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingCategory ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  <span>{savingCategory ? copy.savingBtn : copy.saveCatBtn}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE STORE CATEGORY MODAL (WITH REASSIGNMENT WHEN IT HAS PRODUCTS) */}
      {deleteCategoryTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full border border-rose-200 p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-7 h-7 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#1E293B]">
                  {copy.delCatTitle(deleteCategoryTarget.name)}
                </h3>
                <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
                  {deleteCategoryTarget.count > 0
                    ? copy.delCatHasItems(deleteCategoryTarget.count)
                    : copy.delCatEmptyDesc}
                </p>
              </div>
            </div>

            {deleteCategoryNotice && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {deleteCategoryNotice}
              </div>
            )}

            <form onSubmit={handleConfirmDeleteCategory} className="space-y-3.5">
              {deleteCategoryTarget.count > 0 && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#1E293B]">
                      {copy.delCatMoveToLabel}
                    </label>
                    {categoryStats.some((c) => c.slug !== deleteCategoryTarget.slug) && (
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteReassignMode((m) => (m === 'existing' ? 'new' : 'existing'))
                        }
                        className="text-[11px] font-bold text-[#0284C7] hover:underline cursor-pointer"
                      >
                        {deleteReassignMode === 'existing'
                          ? copy.writeNewCatBtn
                          : copy.chooseExistingCatBtn}
                      </button>
                    )}
                  </div>

                  {deleteReassignMode === 'existing' &&
                  categoryStats.some((c) => c.slug !== deleteCategoryTarget.slug) ? (
                    <select
                      required
                      value={deleteReassignSlug}
                      onChange={(e) => setDeleteReassignSlug(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 bg-white text-sm"
                    >
                      <option value="">{copy.delCatSelectDestPh}</option>
                      {categoryStats
                        .filter((c) => c.slug !== deleteCategoryTarget.slug)
                        .map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.name} ({copy.skuCountBadge(c.count)})
                          </option>
                        ))}
                    </select>
                  ) : (
                    <div className="space-y-2">
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={deleteReassignNewName}
                        onChange={(e) => setDeleteReassignNewName(e.target.value)}
                        placeholder={copy.delCatNewNamePh}
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-sky-200 bg-white text-sm"
                      />
                      <input
                        type="text"
                        maxLength={200}
                        value={deleteReassignNewSubtitle}
                        onChange={(e) => setDeleteReassignNewSubtitle(e.target.value)}
                        placeholder={copy.delCatNewSubPh}
                        className="w-full min-h-[38px] px-3.5 py-1.5 rounded-xl border border-sky-100 bg-white text-xs"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={deletingCategory}
                  onClick={() => setDeleteCategoryTarget(null)}
                  className="min-h-[42px] px-4 py-2 rounded-full bg-white border border-sky-200 text-xs font-bold cursor-pointer"
                >
                  {copy.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={deletingCategory}
                  className="min-h-[42px] px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {deletingCategory
                    ? copy.deletingBtn
                    : deleteCategoryTarget.count > 0
                      ? copy.delCatMoveAndDeleteBtn
                      : copy.delCatConfirmBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* COMPACT FIXED BOTTOM 4-TAB NAVIGATION BAR */}
      <nav
        aria-label={copy.navAriaLabel}
        className="fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur-lg border-t border-slate-200 shadow-[0_-8px_24px_rgba(148,163,184,0.14)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-xl mx-auto px-2 min-h-[58px] grid grid-cols-4 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'overview' || activeTab === 'backup' || activeTab === 'barcode'
                ? 'text-[#0284C7] font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <Store className="w-5 h-5" />
            <span className="text-[11px] leading-none">Menu Toko</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('products');
              setCatalogCategory(null);
              setCatalogBrand(null);
            }}
            className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'products' || activeTab === 'inventory' || activeTab === 'low_stock'
                ? lowStockCount > 0 && activeTab === 'low_stock'
                  ? 'text-[#9E1B24] font-extrabold'
                  : 'text-[#059669] font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <div className="relative">
              <Package className="w-5 h-5" />
              {lowStockCount > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#9E1B24] text-white text-[9px] font-black flex items-center justify-center tabular-nums">
                  {lowStockCount}
                </span>
              )}
            </div>
            <span className="text-[11px] leading-none">{copy.navCatalog}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('incoming');
              setOrdersSubTab('incoming');
            }}
            className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'incoming' || activeTab === 'history'
                ? 'text-[#0284C7] font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <div className="relative">
              <ShoppingCart className="w-5 h-5" />
              {incomingOrders.length > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center">
                  {incomingOrders.length}
                </span>
              )}
            </div>
            <span className="text-[11px] leading-none">{copy.navOrders}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'dashboard'
                ? 'text-purple-700 font-extrabold'
                : 'text-slate-500 hover:text-slate-800 font-semibold'
            }`}
          >
            <Coins className="w-5 h-5" />
            <span className="text-[11px] leading-none">{copy.navOwnerRecap}</span>
          </button>
        </div>
      </nav>
    </main>
    </div>
  );
};
