import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Inbox,
  Loader2,
  Lock,
  LogOut,
  MessageSquareText,
  Package,
  RefreshCw,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { formatRupiah, resolveCategoryName } from '../constants/categories';
import { safeParseJsonResponse, toFriendlyErrorMessage } from '../services/apiClient';
import { updateSavedStoreSession } from '../services/authService';
import { dataRepository } from '../services/dataRepository';
import { isFirebaseConfigured } from '../services/firebase';
import {
  subscribeStoreCategoriesInFirestore,
  subscribeStoreInFirestore,
  subscribeStoreOrdersInFirestore,
} from '../services/firestoreSync';
import { triggerSystemNotification } from '../services/notificationService';
import {
  subscribeLocalPushBroadcasts,
  triggerConsumerReadyNotification,
} from '../services/notificationTrigger';
import type {
  OrderItemPrepStatus,
  SalesOrderItemRecord,
  SalesOrderRecord,
  StoreCategoryRecord,
  StorePublicInfo,
  StoreStaffAccount,
} from '../types';
import { format24HourTime } from '../utils/bluetoothPrinter';
import { getOrderDisplayNumber } from '../utils/orderNumber';
import {
  STORE_SYNC_WINDOW_EVENT,
  dispatchLocalStoreSync,
  subscribeToStoreEvents,
  type StoreSyncEvent,
} from '../utils/storeSync';
import { DuluinLogoMark } from './MockupIcons';
import { LanguageSwitcher } from './LanguageSwitcher';
import { NotificationPermissionBanner } from './NotificationPermissionBanner';
import { useI18n } from '../i18n/I18nContext';
import { SPRINTER_PORTAL_COPY } from '../i18n/dictionaries/sprinterPortal';

interface SprinterPortalViewProps {
  store: StorePublicInfo;
  sprinterAccount: StoreStaffAccount | null;
  staffToken: string;
  focusReceiptNumber?: string | null;
  onFocusReceiptConsumed?: () => void;
  onLogout: () => void;
}

function getSafeOrderItems(order?: SalesOrderRecord | null): SalesOrderItemRecord[] {
  return Array.isArray(order?.items) ? order.items : [];
}

function isOrderItemChecked(item?: SalesOrderItemRecord | null): boolean {
  return Boolean(item && (item.checked === true || item.prepStatus === 'ready'));
}

function formatStopwatchMmSs(createdAtIso: string, endMs: number): string {
  const startMs = Date.parse(createdAtIso);
  if (Number.isNaN(startMs)) return '00:00';
  const totalSec = Math.max(0, Math.floor((endMs - startMs) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function isOrderClaimedBySelf(
  order: SalesOrderRecord,
  sprinter: { id: string; userId: string; name?: string },
  store: { id: number; userId?: string }
): boolean {
  const hId = String(order.assignedSprinterId || '').trim();
  const hUid = String(order.assignedSprinterUserId || '').trim().toLowerCase();
  const hName = String(order.assignedSprinterName || '').trim().toLowerCase();
  const sUid = String(sprinter.userId || '').trim().toLowerCase();
  const sName = String(sprinter.name || '').trim().toLowerCase();
  const storeUid = String(store.userId || '').trim().toLowerCase();

  if (sprinter.id && hId && hId === sprinter.id) return true;
  if (hId && hId === `sprinter-${store.id}`) return true;
  if (sUid && (hId === `usr_${sUid}` || hId === sUid || hUid === sUid || hName === sUid)) {
    return true;
  }
  if (sName && hName && hName === sName) return true;
  if (
    storeUid &&
    (hId === `usr_${storeUid}` || hId === storeUid || hUid === storeUid || hName === storeUid)
  ) {
    return true;
  }
  return false;
}

export const SprinterPortalView: React.FC<SprinterPortalViewProps> = ({
  store,
  sprinterAccount,
  staffToken,
  focusReceiptNumber,
  onFocusReceiptConsumed,
  onLogout,
}) => {
  const { language, tr, dir } = useI18n();
  const copy = SPRINTER_PORTAL_COPY[language] || SPRINTER_PORTAL_COPY.id;
  const copyRef = React.useRef(copy);
  copyRef.current = copy;

  const sprinterInfo = useMemo(
    () => ({
      id: sprinterAccount?.id || `usr_${store.userId || 'sprinter'}`,
      userId: sprinterAccount?.userId || store.userId || 'sprinter',
      name: sprinterAccount?.name || store.userId || copy.defaultSprinterName,
    }),
    [sprinterAccount, store.userId, copy.defaultSprinterName]
  );

  const [currentStore, setCurrentStore] = useState<StorePublicInfo>(store);
  useEffect(() => {
    setCurrentStore(store);
  }, [store]);

  const [orders, setOrders] = useState<SalesOrderRecord[]>([]);
  const [storeCategories, setStoreCategories] = useState<StoreCategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState<'incoming' | 'ready'>('incoming');
  const [orderPage, setOrderPage] = useState(1);
  const SPRINTER_ORDERS_PER_PAGE = 3;
  const [selectedReceiptNumber, setSelectedReceiptNumber] = useState<string | null>(null);
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string | null>(null);
  const [claimingReceipt, setClaimingReceipt] = useState<string | null>(null);
  const [updatingItemKey, setUpdatingItemKey] = useState<string | null>(null);
  const [completingReady, setCompletingReady] = useState(false);
  const [togglingStoreOpen, setTogglingStoreOpen] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const knownIncomingReceiptsRef = React.useRef<Set<string>>(new Set());
  const sprinterHydratedRef = React.useRef(false);

  useEffect(() => {
    setOrderPage(1);
  }, [activeSubTab]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const loadOrders = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const list = await dataRepository.listIncomingOrders(store.id, {
          staffToken,
          preferServer: true,
        });
        const safeList = (Array.isArray(list) ? list : []).map((ord) => ({
          ...ord,
          items: getSafeOrderItems(ord),
        }));
        setOrders(safeList);

        const known = knownIncomingReceiptsRef.current;
        const incomingOnly = safeList.filter((o) => o.status === 'incoming');
        if (!sprinterHydratedRef.current) {
          for (const ord of incomingOnly) {
            known.add(ord.receiptNumber);
          }
          sprinterHydratedRef.current = true;
        } else {
          for (const ord of incomingOnly) {
            if (!known.has(ord.receiptNumber)) {
              known.add(ord.receiptNumber);
              const c = copyRef.current;
              const safeItems = getSafeOrderItems(ord);
              void triggerSystemNotification({
                dedupeKey: `sprinter-new-${store.id}-${ord.receiptNumber}`,
                title: `Order Baru Masuk (${getOrderDisplayNumber(ord, store.name)})`,
                body: `Ada pesanan baru dari ${ord.customerName || c.defaultCustomerName} - ${safeItems.length} item. Segera siapkan!`,
                tag: `duluin-new-order-${store.id}-${ord.receiptNumber}`,
                data: {
                  targetRole: 'sprinter',
                  storeId: store.id,
                  receiptNumber: ord.receiptNumber,
                  status: 'incoming',
                },
              });
            }
          }
        }
      } catch {
        // Keep cached orders offline
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [store.id, staffToken]
  );

  const loadCategories = useCallback(async () => {
    try {
      const cats = await dataRepository.listCategoriesForStaff(store.id);
      setStoreCategories(Array.isArray(cats) ? cats : []);
    } catch {
      // Fallback to category slugs
    }
  }, [store.id]);

  useEffect(() => {
    void loadOrders(false);
    void loadCategories();
  }, [loadOrders, loadCategories]);

  useEffect(() => {
    const storeId = store.id;
    const handleEvent = (ev: StoreSyncEvent) => {
      if (ev.topic === 'orders') {
        void loadOrders(true);
      } else if (ev.topic === 'products') {
        void loadCategories();
      } else if (ev.topic === 'store') {
        void (async () => {
          try {
            const res = await fetch(`/api/stores/${storeId}`);
            const parsed = await safeParseJsonResponse<{ store?: StorePublicInfo }>(res);
            if (res.ok && parsed.isJson && parsed.data?.store) {
              const latest = {
                ...parsed.data.store,
                isOpen: parsed.data.store.isOpen !== false,
              };
              setCurrentStore(latest);
              updateSavedStoreSession({ store: latest });
            }
          } catch {
            // fallback handled by Firestore
          }
        })();
      } else if (ev.topic === 'push_alert' && ev.payload) {
        if (ev.payload.targetRole === 'sprinter') {
          void triggerSystemNotification({
            dedupeKey: `sse-sprinter-${ev.at}-${ev.receiptNumber || ''}`,
            title: ev.payload.title || 'Duluin',
            body: ev.payload.body || '',
            tag: `duluin-sse-sprinter-${ev.receiptNumber || ev.at}`,
            data: ev.payload.data,
          });
          void loadOrders(true);
        }
      }
    };

    const unsubSse = subscribeToStoreEvents(storeId, handleEvent);
    const unsubPushBc = subscribeLocalPushBroadcasts(
      { role: 'sprinter', storeId },
      () => {
        void loadOrders(true);
      }
    );
    const onLocalSync = (ev: Event) => {
      const detail = (ev as CustomEvent<StoreSyncEvent>).detail;
      if (detail && detail.storeId === storeId) handleEvent(detail);
    };
    window.addEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);

    let unsubFsStore: () => void = () => {};
    let unsubFsOrders: () => void = () => {};
    let unsubFsCats: () => void = () => {};

    if (isFirebaseConfigured) {
      unsubFsStore = subscribeStoreInFirestore(storeId, (remoteStore) => {
        if (!remoteStore?.store) return;
        setCurrentStore((prev) => ({ ...prev, ...remoteStore.store }));
        updateSavedStoreSession({ store: remoteStore.store });
      });
      unsubFsOrders = subscribeStoreOrdersInFirestore(storeId, (remoteOrders) => {
        void dataRepository
          .syncOrdersSnapshot(storeId, remoteOrders)
          .then(() => loadOrders(true))
          .catch(() => {});
      });
      unsubFsCats = subscribeStoreCategoriesInFirestore(storeId, (remoteCats) => {
        if (remoteCats.length > 0) {
          void dataRepository
            .syncCategoriesSnapshot(storeId, remoteCats)
            .then(() => loadCategories())
            .catch(() => {});
        }
      });
    }

    const pollTimer = window.setInterval(() => {
      void loadOrders(true);
    }, 5000);

    return () => {
      unsubSse();
      unsubPushBc();
      unsubFsStore();
      unsubFsOrders();
      unsubFsCats();
      window.removeEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);
      window.clearInterval(pollTimer);
    };
  }, [store.id, loadOrders, loadCategories]);

  const incomingQueueOrders = useMemo(
    () => orders.filter((o) => o.status === 'incoming' || o.status === 'preparing'),
    [orders]
  );

  const readyPickupOrders = useMemo(
    () => orders.filter((o) => o.status === 'ready_for_pickup'),
    [orders]
  );

  const activeOrder = useMemo(
    () =>
      selectedReceiptNumber
        ? orders.find((o) => o.receiptNumber === selectedReceiptNumber) || null
        : null,
    [orders, selectedReceiptNumber]
  );

  useEffect(() => {
    if (!focusReceiptNumber || orders.length === 0) return;
    const match = orders.find((o) => o.receiptNumber === focusReceiptNumber);
    if (!match) return;
    if (match.status === 'ready_for_pickup') {
      setActiveSubTab('ready');
    } else {
      setActiveSubTab('incoming');
      if (match.status === 'preparing' && isOrderClaimedBySelf(match, sprinterInfo, store)) {
        setSelectedReceiptNumber(match.receiptNumber);
        setSelectedCategorySlug(null);
      } else if (match.status === 'incoming') {
        setNotice({
          type: 'ok',
          text: copyRef.current.focusReadyNotice(
            getOrderDisplayNumber(match, store.name),
            match.customerName || copyRef.current.defaultCustomerName
          ),
        });
      }
    }
    onFocusReceiptConsumed?.();
  }, [focusReceiptNumber, onFocusReceiptConsumed, orders, sprinterInfo, store]);

  useEffect(() => {
    if (!selectedReceiptNumber) return;
    if (!activeOrder) {
      setSelectedReceiptNumber(null);
      setSelectedCategorySlug(null);
      setNotice({
        type: 'err',
        text: copyRef.current.orderInactiveNotice,
      });
      return;
    }
    if (activeOrder.status === 'cancelled') {
      setSelectedReceiptNumber(null);
      setSelectedCategorySlug(null);
      setNotice({
        type: 'err',
        text: copyRef.current.orderCancelledNotice(getOrderDisplayNumber(activeOrder, store.name)),
      });
      return;
    }
    if (
      activeOrder.status === 'preparing' &&
      activeOrder.assignedSprinterName &&
      !isOrderClaimedBySelf(activeOrder, sprinterInfo, store)
    ) {
      setSelectedReceiptNumber(null);
      setSelectedCategorySlug(null);
      setNotice({
        type: 'err',
        text: copyRef.current.orderLockedByOtherNotice(
          getOrderDisplayNumber(activeOrder, store.name),
          activeOrder.assignedSprinterName
        ),
      });
    }
  }, [selectedReceiptNumber, activeOrder, sprinterInfo, store]);

  const activeItems = useMemo(() => getSafeOrderItems(activeOrder), [activeOrder]);

  const categoryTabs = useMemo(() => {
    const map = new Map<string, { slug: string; name: string; total: number; checked: number }>();
    activeItems.forEach((item) => {
      const slug = String(item?.categorySlug || 'lainnya').trim().toLowerCase() || 'lainnya';
      const displayName =
        slug === 'lainnya'
          ? copy.otherCategory
          : resolveCategoryName(slug, storeCategories) ||
            slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      const prev = map.get(slug) || { slug, name: displayName, total: 0, checked: 0 };
      prev.total += 1;
      if (isOrderItemChecked(item)) prev.checked += 1;
      map.set(slug, prev);
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, language));
  }, [activeItems, storeCategories, copy.otherCategory, language]);

  const visibleChecklistItems = useMemo(() => {
    const mapped = activeItems.map((item, index) => ({
      index,
      item,
      slug: String(item?.categorySlug || 'lainnya').trim().toLowerCase() || 'lainnya',
    }));
    if (!selectedCategorySlug) return mapped;
    return mapped.filter((entry) => entry.slug === selectedCategorySlug);
  }, [activeItems, selectedCategorySlug]);

  const checkedItemsCount = useMemo(
    () => activeItems.filter((item) => isOrderItemChecked(item)).length,
    [activeItems]
  );

  const allItemsChecked = useMemo(
    () => activeItems.length > 0 && activeItems.every((item) => isOrderItemChecked(item)),
    [activeItems]
  );

  const handleOpenOrClaimOrder = async (
    order?: SalesOrderRecord | null,
    forceTakeover = false
  ) => {
    if (!order || !order.receiptNumber) {
      setNotice({
        type: 'err',
        text: copy.claimErrorFallback,
      });
      return;
    }

    if (
      order.status === 'preparing' &&
      !forceTakeover &&
      isOrderClaimedBySelf(order, sprinterInfo, store)
    ) {
      setSelectedReceiptNumber(order.receiptNumber);
      setSelectedCategorySlug(null);
      setNotice(null);
      return;
    }

    setClaimingReceipt(order.receiptNumber);
    setNotice(null);
    try {
      const claimedRaw = await dataRepository.claimOrderForSprinter(
        store.id,
        order.receiptNumber,
        sprinterInfo,
        staffToken,
        order,
        { takeover: forceTakeover, storeUserId: store.userId }
      );
      const claimed: SalesOrderRecord = {
        ...order,
        ...claimedRaw,
        receiptNumber: claimedRaw?.receiptNumber || order.receiptNumber,
        items:
          Array.isArray(claimedRaw?.items) && claimedRaw.items.length > 0
            ? claimedRaw.items
            : getSafeOrderItems(order),
      };
      setOrders((prev) => [
        claimed,
        ...prev.filter((o) => o.receiptNumber !== claimed.receiptNumber),
      ]);
      dispatchLocalStoreSync('orders', store.id, claimed.receiptNumber);
      setActiveSubTab('incoming');
      setSelectedReceiptNumber(claimed.receiptNumber);
      setSelectedCategorySlug(null);
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.claimErrorFallback)),
      });
      await loadOrders(true);
    } finally {
      setClaimingReceipt(null);
    }
  };

  const handleToggleItemCheck = async (
    itemIndex: number,
    item: SalesOrderItemRecord,
    nextStatus: OrderItemPrepStatus
  ) => {
    if (!activeOrder) return;
    const productId = Number(item?.productId) || 0;
    const key = `${itemIndex}:${productId}`;
    setUpdatingItemKey(key);
    setNotice(null);
    try {
      const updatedRaw = await dataRepository.updateOrderItemPrepStatus(
        store.id,
        activeOrder.receiptNumber,
        {
          itemIndex,
          productId,
          prepStatus: nextStatus,
        },
        staffToken
      );
      const updated: SalesOrderRecord = {
        ...activeOrder,
        ...updatedRaw,
        items: Array.isArray(updatedRaw?.items) ? updatedRaw.items : activeItems,
      };
      setOrders((prev) =>
        prev.map((o) => (o.receiptNumber === updated.receiptNumber ? updated : o))
      );
      dispatchLocalStoreSync('orders', store.id, updated.receiptNumber);
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.updateItemErrorFallback)),
      });
      await loadOrders(true);
    } finally {
      setUpdatingItemKey(null);
    }
  };

  const handleCompleteOrderReady = async () => {
    if (!activeOrder || !allItemsChecked || completingReady) return;
    setCompletingReady(true);
    setNotice(null);
    try {
      const itemsPrep = activeItems.map((it, idx) => ({
        index: idx,
        productId: it.productId,
        prepStatus: 'ready' as const,
      }));

      const updated = await dataRepository.completeSprinterOrderReady(
        store.id,
        activeOrder.receiptNumber,
        itemsPrep,
        sprinterInfo,
        staffToken
      );

      setOrders((prev) =>
        prev.map((o) => (o.receiptNumber === updated.receiptNumber ? updated : o))
      );
      dispatchLocalStoreSync('orders', store.id, updated.receiptNumber);

      const readyDisplayNum = getOrderDisplayNumber(updated, store.name);
      void triggerConsumerReadyNotification({
        orderId: updated.receiptNumber,
        displayOrderNumber: readyDisplayNum,
        storeId: store.id,
        storeName: store.name,
        phone: updated.whatsappNumber || activeOrder.whatsappNumber,
      });

      setSelectedReceiptNumber(null);
      setSelectedCategorySlug(null);
      setActiveSubTab('ready');
      setNotice({
        type: 'ok',
        text: copy.orderCompletedNotice(readyDisplayNum),
      });
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.completeOrderErrorFallback)),
      });
      await loadOrders(true);
    } finally {
      setCompletingReady(false);
    }
  };

  const isStoreOpen = currentStore.isOpen !== false;

  const handleToggleStoreOpen = async () => {
    if (togglingStoreOpen) return;
    const nextOpen = !isStoreOpen;
    setTogglingStoreOpen(true);
    setNotice(null);
    try {
      const updated = await dataRepository.setStoreOpenStatus(
        currentStore.id,
        nextOpen,
        staffToken,
        currentStore
      );
      setCurrentStore(updated);
      updateSavedStoreSession({ store: updated });
      setNotice({
        type: 'ok',
        text: nextOpen ? copy.okStoreOpened : copy.okStoreClosed,
      });
    } catch (err: unknown) {
      setNotice({
        type: 'err',
        text: tr(toFriendlyErrorMessage(err, copy.errStoreOpenToggle)),
      });
    } finally {
      setTogglingStoreOpen(false);
    }
  };

  const totalIncomingPages = Math.max(
    1,
    Math.ceil(incomingQueueOrders.length / SPRINTER_ORDERS_PER_PAGE)
  );
  const safeIncomingPage = Math.min(orderPage, totalIncomingPages);
  const pagedIncomingOrders = incomingQueueOrders.slice(
    (safeIncomingPage - 1) * SPRINTER_ORDERS_PER_PAGE,
    safeIncomingPage * SPRINTER_ORDERS_PER_PAGE
  );

  const totalReadyPages = Math.max(
    1,
    Math.ceil(readyPickupOrders.length / SPRINTER_ORDERS_PER_PAGE)
  );
  const safeReadyPage = Math.min(orderPage, totalReadyPages);
  const pagedReadyOrders = readyPickupOrders.slice(
    (safeReadyPage - 1) * SPRINTER_ORDERS_PER_PAGE,
    safeReadyPage * SPRINTER_ORDERS_PER_PAGE
  );

  return (
    <div
      dir={dir}
      className="min-h-[100dvh] flex flex-col bg-gradient-to-br from-[#FFF4E6] via-[#FDECD2] to-[#E6F4F1] text-[#0F172A] overflow-x-clip"
    >
      {/* Sprinter-Only Warm-Modern Deep Slate-Teal Header */}
      <header className="sticky top-0 z-30 bg-gradient-to-r from-[#1E293B] via-[#134E4A] to-[#0F766E] text-white rounded-b-3xl overflow-hidden shadow-[0_8px_24px_rgba(15,23,42,0.2)]">
        <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 min-h-[54px] py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="p-1 rounded-xl bg-[#FCFBF9] shadow-xs shrink-0">
              <DuluinLogoMark className="w-6 h-6" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-xs sm:text-base font-extrabold text-white truncate">
                {copy.headerTitle(store.name)}
              </p>
              <p className="text-[10px] sm:text-xs font-semibold text-teal-100 truncate">
                {copy.headerSubtitle(sprinterInfo.name, sprinterInfo.userId)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => void loadOrders(false)}
              disabled={loading}
              aria-label={copy.reloadAria}
              className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 text-amber-300 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{copy.reloadBtn}</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shadow-xs transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{copy.logoutBtn}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="w-full max-w-4xl mx-auto px-3 sm:px-6 pt-3.5 pb-10 space-y-2.5 overflow-x-clip">
        <NotificationPermissionBanner
          role="sprinter"
          token={staffToken}
          storeId={currentStore.id}
          compact
        />

        <div className="flex items-center justify-between gap-2 rounded-2xl bg-white border border-teal-200/80 px-3.5 py-2.5 shadow-[0_8px_22px_rgba(15,118,110,0.08)]">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                isStoreOpen ? 'bg-emerald-500' : 'bg-slate-400'
              }`}
            />
            <span className="font-display text-xs sm:text-sm font-extrabold text-[#0F172A] truncate">
              {copy.storeOpenControlLabel}
            </span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isStoreOpen}
            onClick={() => void handleToggleStoreOpen()}
            disabled={togglingStoreOpen}
            className={`min-h-[32px] px-3 py-1 rounded-full border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 shrink-0 ${
              isStoreOpen
                ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
                : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
            }`}
          >
            {togglingStoreOpen && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
            <span>{isStoreOpen ? copy.storeOpenBadge : copy.storeClosedBadge}</span>
          </button>
        </div>

        {notice && (
          <div
            role="status"
            className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-between gap-2.5 ${
              notice.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-start gap-2 min-w-0">
              {notice.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <span className="break-words">{notice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label={copy.closeMsgAria}
              className="w-8 h-8 rounded-lg hover:bg-white/70 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* VIEW 2: CLAIMED ORDER FULL ITEM CHECKLIST */}
        {activeOrder ? (
          <section className="space-y-4">
            {/* Active Order Header Bar */}
            <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedReceiptNumber(null);
                    setSelectedCategorySlug(null);
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{copy.backToListBtn}</span>
                </button>

                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-xs font-extrabold tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{formatStopwatchMmSs(activeOrder.createdAt, nowMs)}</span>
                </span>
              </div>

              <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#0F172A]">
                    {copy.orderHeading(getOrderDisplayNumber(activeOrder, store.name))}
                  </h1>
                  <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
                    {copy.consumerLabel}{' '}
                    <strong className="text-[#0F172A]">
                      {activeOrder.customerName || copy.defaultCustomerName}
                    </strong>{' '}
                    ·{' '}
                    {activeOrder.paymentStatus === 'paid'
                      ? copy.paidLabel
                      : (activeOrder.paymentMethod || 'cash') === 'cash'
                        ? copy.payCashLabel
                        : copy.awaitingPaymentLabel}
                  </p>
                </div>
                <div className="text-left sm:text-right tabular-nums">
                  <p className="text-[11px] font-semibold text-slate-500">
                    {copy.currentActiveTotal}
                  </p>
                  <p className="font-mono text-base sm:text-lg font-extrabold text-[#0369A1]">
                    {formatRupiah(activeOrder.totalAmount)}
                  </p>
                </div>
              </div>

              {Boolean((activeOrder.note || '').trim()) && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2 text-xs sm:text-sm text-amber-950">
                  <MessageSquareText className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="font-extrabold">{copy.customerNoteLabel} </span>
                    <span className="break-words">{activeOrder.note}</span>
                  </div>
                </div>
              )}
            </div>

            {/* FULL CHECKLIST: RED = UNCHECKED, GREEN = CHECKED */}
            <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <h2 className="font-display text-sm sm:text-base font-extrabold text-[#0F172A] flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[#0284C7]" />
                  <span>{copy.checklistTitle(checkedItemsCount, activeItems.length)}</span>
                </h2>
                <span
                  className={`text-xs font-extrabold tabular-nums ${
                    allItemsChecked ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {checkedItemsCount}/{activeItems.length}
                </span>
              </div>

              {categoryTabs.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategorySlug(null)}
                    className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold cursor-pointer border transition-colors ${
                      selectedCategorySlug === null
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {copy.allCategoriesBtn} ({activeItems.length})
                  </button>
                  {categoryTabs.map((cat) => (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => setSelectedCategorySlug(cat.slug)}
                      className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold cursor-pointer border transition-colors ${
                        selectedCategorySlug === cat.slug
                          ? 'bg-[#0284C7] text-white border-[#0284C7]'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cat.name} ({cat.checked}/{cat.total})
                    </button>
                  ))}
                </div>
              )}

              {visibleChecklistItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  {copy.emptyIncomingTitle}
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleChecklistItems.map(({ index, item, slug }) => {
                    const checked = isOrderItemChecked(item);
                    const isEmpty = item.prepStatus === 'empty' && !checked;
                    const itemKey = `${index}:${item.productId}`;
                    const isUpdating = updatingItemKey === itemKey;
                    const categoryDisplayName =
                      slug === 'lainnya'
                        ? copy.otherCategory
                        : resolveCategoryName(slug, storeCategories) ||
                          slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

                    return (
                      <div
                        key={itemKey}
                        className={`rounded-2xl border p-3.5 sm:p-4 transition-colors ${
                          checked
                            ? 'border-green-300 bg-green-50/75'
                            : 'border-red-300 bg-red-50/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            disabled={isUpdating || completingReady}
                            onClick={() =>
                              void handleToggleItemCheck(
                                index,
                                item,
                                checked ? 'pending' : 'ready'
                              )
                            }
                            aria-label={
                              checked
                                ? copy.uncheckItemAria(item.productName)
                                : copy.checkItemAria(item.productName)
                            }
                            className="flex-1 min-w-0 flex items-start gap-3 text-left cursor-pointer disabled:opacity-60"
                          >
                            <span
                              className={`mt-0.5 w-7 h-7 rounded-xl border-2 flex items-center justify-center shrink-0 transition-colors ${
                                checked
                                  ? 'bg-green-600 border-green-600 text-white'
                                  : 'bg-white border-red-400 text-transparent'
                              }`}
                            >
                              {isUpdating ? (
                                <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
                              ) : (
                                <Check className="w-4 h-4 stroke-[3]" />
                              )}
                            </span>

                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                                <span className="font-bold text-slate-500">
                                  {categoryDisplayName} · {item.brand || copy.defaultBrand}
                                </span>
                                <span
                                  className={`font-extrabold ${
                                    checked ? 'text-green-600' : 'text-red-600'
                                  }`}
                                >
                                  {checked
                                    ? copy.itemCheckedBadge
                                    : isEmpty
                                      ? copy.statusEmpty
                                      : copy.itemUncheckedBadge}
                                </span>
                              </div>

                              {/* MANDATORY COLOR RULE: Red before checked, Green after checked */}
                              <p
                                className={`font-display text-sm sm:text-base font-extrabold leading-snug break-words ${
                                  checked ? 'text-green-600' : 'text-red-600'
                                }`}
                              >
                                {item.productName}
                                {item.variant ? ` (${item.variant})` : ''}
                              </p>

                              <p
                                className={`font-mono text-xs tabular-nums font-bold ${
                                  checked ? 'text-green-600' : 'text-red-600'
                                }`}
                              >
                                {item.quantity} x {formatRupiah(item.unitPrice)} ={' '}
                                {formatRupiah(
                                  Number(item.originalLineTotal) ||
                                    Math.max(
                                      0,
                                      (Number(item.quantity) || 1) * (Number(item.unitPrice) || 0)
                                    )
                                )}
                              </p>
                            </div>
                          </button>

                          <button
                            type="button"
                            disabled={isUpdating || completingReady}
                            onClick={() =>
                              void handleToggleItemCheck(
                                index,
                                item,
                                checked ? 'pending' : 'ready'
                              )
                            }
                            className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-all disabled:opacity-60 whitespace-nowrap ${
                              checked
                                ? 'bg-green-600 border-green-700 text-white shadow-xs'
                                : 'bg-white border-red-300 text-red-600 hover:bg-red-50'
                            }`}
                          >
                            <Check className="w-4 h-4 stroke-[2.75]" />
                            <span>{checked ? copy.itemCheckedBadge : copy.btnReady}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Order Totals + Hidden "Orderan Siap" Gate */}
            <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3.5">
              <div className="space-y-1.5 text-xs sm:text-sm tabular-nums">
                <div className="flex justify-between text-slate-600">
                  <span>{copy.availableSubtotal}</span>
                  <span className="font-mono font-bold text-[#0F172A]">
                    {formatRupiah(activeOrder.subtotalAmount)}
                  </span>
                </div>
                {(activeOrder.serviceFee ?? activeOrder.priorityFee ?? 0) > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>{copy.serviceFeeLabel}</span>
                    <span className="font-mono font-bold text-[#0F172A]">
                      {formatRupiah(Number(activeOrder.serviceFee ?? activeOrder.priorityFee ?? 0))}
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-100 flex justify-between items-center">
                  <span className="font-display font-extrabold text-[#0F172A]">
                    {copy.finalTotalLabel}
                  </span>
                  <span className="font-mono text-base sm:text-lg font-black text-[#0369A1]">
                    {formatRupiah(activeOrder.totalAmount)}
                  </span>
                </div>
              </div>

              {allItemsChecked ? (
                <div className="space-y-2.5 pt-1">
                  <p className="text-xs font-bold text-green-700 text-center">
                    {copy.allCheckedHint}
                  </p>
                  <button
                    type="button"
                    disabled={completingReady}
                    onClick={() => void handleCompleteOrderReady()}
                    className="btn-pastel-spring w-full min-h-[48px] px-5 py-3 rounded-2xl bg-gradient-to-r from-[#16A34A] to-[#22C55E] hover:brightness-105 text-white font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-sm"
                  >
                    {completingReady ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5" />
                    )}
                    <span>{completingReady ? copy.sendingToCashier : copy.markOrderReadyBtn}</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-center text-xs font-bold text-red-600">
                  {copy.uncheckedHint(Math.max(1, activeItems.length - checkedItemsCount))}
                </div>
              )}
            </div>
          </section>
        ) : (
          /* VIEW 1: SPRINTER INCOMING ORDERS LIST */
          <section className="space-y-3.5">
            <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-white/95 backdrop-blur-xs border border-teal-200/90 shadow-[0_8px_22px_rgba(15,118,110,0.1)]">
              <button
                type="button"
                onClick={() => setActiveSubTab('incoming')}
                className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
                  activeSubTab === 'incoming'
                    ? 'bg-[#0F766E] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                <Inbox className="w-4 h-4 shrink-0" />
                <span>{copy.tabIncoming(incomingQueueOrders.length)}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSubTab('ready')}
                className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
                  activeSubTab === 'ready'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{copy.tabReady(readyPickupOrders.length)}</span>
              </button>
            </div>

            {activeSubTab === 'incoming' ? (
              loading && incomingQueueOrders.length === 0 ? (
                <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center space-y-2.5">
                  <Loader2 className="w-7 h-7 animate-spin text-[#0284C7] mx-auto" />
                  <p className="text-sm text-slate-600 font-medium">{copy.loadingIncoming}</p>
                </div>
              ) : incomingQueueOrders.length === 0 ? (
                <div className="rounded-3xl bg-white border-2 border-dashed border-slate-200 p-10 text-center space-y-2">
                  <Package className="w-10 h-10 text-slate-400 mx-auto" />
                  <h2 className="font-display text-base font-extrabold text-[#0F172A]">
                    {copy.emptyIncomingTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                    {copy.emptyIncomingDesc}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {pagedIncomingOrders.map((order) => {
                    const safeItems = getSafeOrderItems(order);
                    const isPreparing = order.status === 'preparing';
                    const mine = isPreparing && isOrderClaimedBySelf(order, sprinterInfo, store);
                    const lockedByOther = isPreparing && !mine;
                    const itemCount = safeItems.reduce(
                      (s, it) => s + (Number(it?.quantity) || 1),
                      0
                    );
                    const isClaiming = claimingReceipt === order.receiptNumber;

                    return (
                      <article
                        key={order.receiptNumber}
                        className={`rounded-2xl border p-3.5 sm:p-4 shadow-[0_8px_22px_rgba(15,118,110,0.1)] space-y-2 ${
                          mine
                            ? 'bg-white border-emerald-400 ring-1 ring-emerald-200'
                            : lockedByOther
                              ? 'bg-white/90 border-amber-200'
                              : 'bg-white border-teal-200/90'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm">
                            <span className="font-display font-extrabold text-[#0F172A]">
                              {copy.orderHeading(getOrderDisplayNumber(order, store.name))}
                            </span>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono text-xs text-slate-500 tabular-nums">
                              {format24HourTime(order.createdAt)}
                              {copy.timeZoneSuffix}
                            </span>
                          </div>

                          <span className="font-mono text-xs font-extrabold text-[#0F766E] inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{formatStopwatchMmSs(order.createdAt, nowMs)}</span>
                          </span>
                        </div>

                        <div className="space-y-0.5 text-xs text-slate-600">
                          <p className="flex items-center gap-1.5 font-bold text-[#0F172A]">
                            <User className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                            <span>{order.customerName || copy.defaultCustomerName}</span>
                          </p>
                          <p className="flex items-center gap-1.5">
                            <ShoppingBag className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                            <span className="tabular-nums">
                              {copy.itemKindsSummary(itemCount, safeItems.length)} ·{' '}
                              <strong className="font-mono text-[#0F172A]">
                                {formatRupiah(order.totalAmount)}
                              </strong>
                            </span>
                          </p>
                        </div>

                        {lockedByOther ? (
                          <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-amber-800 inline-flex items-center gap-1.5">
                              <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span>
                                {copy.handledByPrefix}{' '}
                                {order.assignedSprinterName || copy.otherSprinter}
                              </span>
                            </span>
                            <button
                              type="button"
                              disabled={isClaiming}
                              onClick={() => void handleOpenOrClaimOrder(order, true)}
                              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap shadow-xs"
                            >
                              {isClaiming ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {isClaiming ? copy.claimingBtn : copy.takeoverAndPrepBtn}
                              </span>
                            </button>
                          </div>
                        ) : (
                          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`text-xs font-bold ${
                                mine ? 'text-emerald-700' : 'text-teal-700'
                              }`}
                            >
                              {mine ? copy.handledByYou : copy.readyToClaim}
                            </span>
                            <button
                              type="button"
                              disabled={isClaiming}
                              onClick={() => void handleOpenOrClaimOrder(order)}
                              className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap shadow-xs transition-colors ${
                                mine
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                  : 'bg-gradient-to-r from-[#EA580C] to-[#D97706] hover:brightness-105 text-white'
                              }`}
                            >
                              {isClaiming ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {isClaiming
                                  ? copy.claimingBtn
                                  : mine
                                    ? copy.continuePrepBtn
                                    : copy.claimAndPrepBtn}
                              </span>
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}

                  {totalIncomingPages > 1 && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={safeIncomingPage <= 1}
                        onClick={() => setOrderPage((p) => Math.max(1, p - 1))}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Sebelumnya</span>
                      </button>
                      <span className="text-xs font-bold text-slate-600 tabular-nums">
                        {safeIncomingPage} / {totalIncomingPages}
                      </span>
                      <button
                        type="button"
                        disabled={safeIncomingPage >= totalIncomingPages}
                        onClick={() => setOrderPage((p) => Math.min(totalIncomingPages, p + 1))}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <span>Berikutnya</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )
            ) : readyPickupOrders.length === 0 ? (
              <div className="rounded-3xl bg-white border-2 border-dashed border-slate-200 p-8 text-center space-y-2">
                <CheckCircle2 className="w-9 h-9 text-emerald-400 mx-auto" />
                <h2 className="font-display text-base font-extrabold text-[#0F172A]">
                  {copy.emptyReadyTitle}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                  {copy.emptyReadyDesc}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {pagedReadyOrders.map((order) => {
                  const safeItems = getSafeOrderItems(order);
                  const emptyCount = safeItems.filter((i) => i.prepStatus === 'empty').length;
                  const readyEndMs = order.readyAt ? Date.parse(order.readyAt) : nowMs;
                  return (
                    <article
                      key={order.receiptNumber}
                      className="rounded-2xl bg-emerald-50/60 border border-emerald-200 p-3.5 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-extrabold text-emerald-950">
                          {copy.readyCashierBadge(getOrderDisplayNumber(order, store.name))}
                        </span>
                        <span className="font-mono text-xs font-bold text-emerald-800 tabular-nums">
                          {copy.durationLabel(formatStopwatchMmSs(order.createdAt, readyEndMs))}
                        </span>
                      </div>
                      <p className="text-xs text-emerald-900">
                        {copy.consumerLabel}{' '}
                        <strong>{order.customerName || copy.defaultCustomerName}</strong> ·{' '}
                        {copy.sprinterLabel}{' '}
                        <strong>{order.assignedSprinterName || sprinterInfo.name}</strong>
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
                        <span className="font-mono font-extrabold text-[#0F172A] tabular-nums">
                          {copy.cashierTotalLabel} {formatRupiah(order.totalAmount)}
                        </span>
                        {emptyCount > 0 && (
                          <span className="font-bold text-rose-700">
                            {copy.emptyCountZero(emptyCount)}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}

                {totalReadyPages > 1 && (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      disabled={safeReadyPage <= 1}
                      onClick={() => setOrderPage((p) => Math.max(1, p - 1))}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Sebelumnya</span>
                    </button>
                    <span className="text-xs font-bold text-slate-600 tabular-nums">
                      {safeReadyPage} / {totalReadyPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeReadyPage >= totalReadyPages}
                      onClick={() => setOrderPage((p) => Math.min(totalReadyPages, p + 1))}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <span>Berikutnya</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};
