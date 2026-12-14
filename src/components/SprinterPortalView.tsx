import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Inbox,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Package,
  RefreshCw,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { formatRupiah, resolveCategoryName } from '../constants/categories';
import { toFriendlyErrorMessage } from '../services/apiClient';
import { dataRepository } from '../services/dataRepository';
import { isFirebaseConfigured } from '../services/firebase';
import {
  subscribeStoreCategoriesInFirestore,
  subscribeStoreOrdersInFirestore,
} from '../services/firestoreSync';
import type {
  OrderItemPrepStatus,
  SalesOrderItemRecord,
  SalesOrderRecord,
  StoreCategoryRecord,
  StorePublicInfo,
  StoreStaffAccount,
} from '../types';
import { format24HourTime } from '../utils/bluetoothPrinter';
import {
  STORE_SYNC_WINDOW_EVENT,
  dispatchLocalStoreSync,
  subscribeToStoreEvents,
  type StoreSyncEvent,
} from '../utils/storeSync';
import { DuluinLogoMark } from './MockupIcons';
import { LanguageSwitcher } from './LanguageSwitcher';
import { NotificationPermissionBanner } from './NotificationPermissionBanner';
import { triggerSystemNotification } from '../services/notificationService';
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
  sprinter: { id: string; userId: string }
): boolean {
  if (sprinter.id && order.assignedSprinterId && order.assignedSprinterId === sprinter.id) {
    return true;
  }
  if (
    sprinter.userId &&
    order.assignedSprinterUserId &&
    order.assignedSprinterUserId.trim().toLowerCase() === sprinter.userId.trim().toLowerCase()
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
  const copy = SPRINTER_PORTAL_COPY[language];
  const copyRef = React.useRef(copy);
  copyRef.current = copy;

  const sprinterInfo = useMemo(
    () => ({
      id: sprinterAccount?.id || `sprinter-${store.id}`,
      userId: sprinterAccount?.userId || store.userId,
      name: sprinterAccount?.name || copy.defaultSprinterName,
    }),
    [sprinterAccount, store.id, store.userId, copy.defaultSprinterName]
  );

  const [orders, setOrders] = useState<SalesOrderRecord[]>([]);
  const [storeCategories, setStoreCategories] = useState<StoreCategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState<'incoming' | 'ready'>('incoming');
  const [selectedReceiptNumber, setSelectedReceiptNumber] = useState<string | null>(null);
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string | null>(null);
  const [claimingReceipt, setClaimingReceipt] = useState<string | null>(null);
  const [updatingItemKey, setUpdatingItemKey] = useState<string | null>(null);
  const [completingReady, setCompletingReady] = useState(false);
  const [confirmPendingSubmit, setConfirmPendingSubmit] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const knownIncomingReceiptsRef = React.useRef<Set<string>>(new Set());
  const sprinterHydratedRef = React.useRef(false);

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
        setOrders(list);

        const known = knownIncomingReceiptsRef.current;
        const incomingOnly = list.filter((o) => o.status === 'incoming');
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
              void triggerSystemNotification({
                dedupeKey: `sprinter-new-${store.id}-${ord.receiptNumber}`,
                title: c.newOrderNotifTitle(ord.receiptNumber),
                body: c.newOrderNotifBody(
                  ord.customerName || c.defaultCustomerName,
                  (ord.items || []).length
                ),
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
      setStoreCategories(cats);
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
    const handleTopic = (topic: StoreSyncEvent['topic']) => {
      if (topic === 'orders') {
        void loadOrders(true);
      } else if (topic === 'products') {
        void loadCategories();
      }
    };

    const unsubSse = subscribeToStoreEvents(storeId, (ev) => handleTopic(ev.topic));
    const onLocalSync = (ev: Event) => {
      const detail = (ev as CustomEvent<StoreSyncEvent>).detail;
      if (detail && detail.storeId === storeId) handleTopic(detail.topic);
    };
    window.addEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);

    let unsubFsOrders: () => void = () => {};
    let unsubFsCats: () => void = () => {};

    if (isFirebaseConfigured) {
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
      if (match.status === 'preparing' && isOrderClaimedBySelf(match, sprinterInfo)) {
        setSelectedReceiptNumber(match.receiptNumber);
        setSelectedCategorySlug(null);
      } else if (match.status === 'incoming') {
        setNotice({
          type: 'ok',
          text: copyRef.current.focusReadyNotice(
            match.receiptNumber,
            match.customerName || copyRef.current.defaultCustomerName
          ),
        });
      }
    }
    onFocusReceiptConsumed?.();
  }, [focusReceiptNumber, onFocusReceiptConsumed, orders, sprinterInfo]);

  useEffect(() => {
    if (!selectedReceiptNumber) return;
    if (!activeOrder) {
      setSelectedReceiptNumber(null);
      setSelectedCategorySlug(null);
      setConfirmPendingSubmit(false);
      setNotice({
        type: 'err',
        text: copyRef.current.orderInactiveNotice,
      });
      return;
    }
    if (activeOrder.status === 'cancelled') {
      setSelectedReceiptNumber(null);
      setSelectedCategorySlug(null);
      setConfirmPendingSubmit(false);
      setNotice({
        type: 'err',
        text: copyRef.current.orderCancelledNotice(activeOrder.receiptNumber),
      });
      return;
    }
    if (
      activeOrder.status === 'preparing' &&
      activeOrder.assignedSprinterName &&
      !isOrderClaimedBySelf(activeOrder, sprinterInfo)
    ) {
      setSelectedReceiptNumber(null);
      setSelectedCategorySlug(null);
      setConfirmPendingSubmit(false);
      setNotice({
        type: 'err',
        text: copyRef.current.orderLockedByOtherNotice(
          activeOrder.receiptNumber,
          activeOrder.assignedSprinterName
        ),
      });
    }
  }, [selectedReceiptNumber, activeOrder, sprinterInfo]);

  const categoryGroups = useMemo(() => {
    if (!activeOrder) return [];
    const map = new Map<
      string,
      {
        slug: string;
        name: string;
        items: Array<{ index: number; item: SalesOrderItemRecord }>;
        readyCount: number;
        emptyCount: number;
        pendingCount: number;
      }
    >();

    (activeOrder.items || []).forEach((item, index) => {
      const slug = String(item.categorySlug || 'lainnya').trim().toLowerCase() || 'lainnya';
      const displayName =
        slug === 'lainnya'
          ? copy.otherCategory
          : resolveCategoryName(slug, storeCategories) ||
            slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

      let entry = map.get(slug);
      if (!entry) {
        entry = {
          slug,
          name: displayName,
          items: [],
          readyCount: 0,
          emptyCount: 0,
          pendingCount: 0,
        };
        map.set(slug, entry);
      }

      entry.items.push({ index, item });
      if (item.prepStatus === 'ready') entry.readyCount += 1;
      else if (item.prepStatus === 'empty') entry.emptyCount += 1;
      else entry.pendingCount += 1;
    });

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, language));
  }, [activeOrder, storeCategories, copy.otherCategory, language]);

  const selectedCategoryGroup = useMemo(
    () =>
      selectedCategorySlug
        ? categoryGroups.find((c) => c.slug === selectedCategorySlug) || null
        : null,
    [categoryGroups, selectedCategorySlug]
  );

  const handleOpenOrClaimOrder = async (order: SalesOrderRecord) => {
    if (order.status === 'preparing') {
      if (isOrderClaimedBySelf(order, sprinterInfo)) {
        setSelectedReceiptNumber(order.receiptNumber);
        setSelectedCategorySlug(null);
        setConfirmPendingSubmit(false);
        setNotice(null);
      } else {
        setNotice({
          type: 'err',
          text: copy.orderLockedByOtherNotice(
            order.receiptNumber,
            order.assignedSprinterName || copy.otherSprinter
          ),
        });
      }
      return;
    }

    setClaimingReceipt(order.receiptNumber);
    setNotice(null);
    try {
      const claimed = await dataRepository.claimOrderForSprinter(
        store.id,
        order.receiptNumber,
        sprinterInfo,
        staffToken
      );
      setOrders((prev) => [
        claimed,
        ...prev.filter((o) => o.receiptNumber !== claimed.receiptNumber),
      ]);
      dispatchLocalStoreSync('orders', store.id, claimed.receiptNumber);
      setSelectedReceiptNumber(claimed.receiptNumber);
      setSelectedCategorySlug(null);
      setConfirmPendingSubmit(false);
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

  const handleToggleItemPrep = async (
    itemIndex: number,
    productId: number,
    nextStatus: OrderItemPrepStatus
  ) => {
    if (!activeOrder) return;
    const key = `${itemIndex}:${productId}`;
    setUpdatingItemKey(key);
    setConfirmPendingSubmit(false);
    setNotice(null);
    try {
      const updated = await dataRepository.updateOrderItemPrepStatus(
        store.id,
        activeOrder.receiptNumber,
        {
          itemIndex,
          productId,
          prepStatus: nextStatus,
        },
        staffToken
      );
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

  const executeMarkOrderReady = async (markPendingAsReady: boolean) => {
    if (!activeOrder) return;
    setCompletingReady(true);
    setNotice(null);
    try {
      const itemsPrep = (activeOrder.items || []).map((it, idx) => ({
        index: idx,
        productId: it.productId,
        prepStatus:
          it.prepStatus === 'empty'
            ? ('empty' as const)
            : it.prepStatus === 'ready' || markPendingAsReady
              ? ('ready' as const)
              : ('pending' as const),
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

      setSelectedReceiptNumber(null);
      setSelectedCategorySlug(null);
      setConfirmPendingSubmit(false);
      setActiveSubTab('ready');
      setNotice({
        type: 'ok',
        text: copy.orderCompletedNotice(updated.receiptNumber),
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

  const handleRequestReadySubmit = () => {
    if (!activeOrder) return;
    const pendingCount = (activeOrder.items || []).filter(
      (it) => it.prepStatus !== 'ready' && it.prepStatus !== 'empty'
    ).length;
    if (pendingCount > 0 && !confirmPendingSubmit) {
      setConfirmPendingSubmit(true);
      return;
    }
    void executeMarkOrderReady(true);
  };

  return (
    <div dir={dir} className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#1E293B]">
      {/* Sprinter-Only Focused Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="w-full max-w-4xl mx-auto px-3.5 sm:px-6 min-h-[60px] py-2 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <DuluinLogoMark className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-extrabold text-[#0F172A] truncate">
                {copy.headerTitle(store.name)}
              </p>
              <p className="text-[11px] sm:text-xs font-semibold text-[#047857] truncate">
                {copy.headerSubtitle(sprinterInfo.name, sprinterInfo.userId)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => void loadOrders(false)}
              disabled={loading}
              aria-label={copy.reloadAria}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 text-[#0284C7] ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{copy.reloadBtn}</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{copy.logoutBtn}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="w-full max-w-4xl mx-auto px-3.5 sm:px-6 pt-4 pb-24 space-y-4">
        <NotificationPermissionBanner
          role="sprinter"
          token={staffToken}
          storeId={store.id}
          compact
        />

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

        {/* VIEW 2: CLAIMED ORDER PREP CHECKLIST (CATEGORY CARDS -> ITEM CHECKLIST) */}
        {activeOrder ? (
          <section className="space-y-4">
            {/* Active Order Header Bar */}
            <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (selectedCategorySlug) {
                      setSelectedCategorySlug(null);
                    } else {
                      setSelectedReceiptNumber(null);
                      setConfirmPendingSubmit(false);
                    }
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{selectedCategorySlug ? copy.allCategoriesBtn : copy.backToListBtn}</span>
                </button>

                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-xs font-extrabold tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{formatStopwatchMmSs(activeOrder.createdAt, nowMs)}</span>
                </span>
              </div>

              <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#0F172A]">
                    {copy.orderHeading(activeOrder.receiptNumber)}
                  </h1>
                  <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
                    {copy.consumerLabel}{' '}
                    <strong className="text-[#0F172A]">{activeOrder.customerName}</strong> ·{' '}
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
            </div>

            {/* STAGE 2: SELECTED CATEGORY ITEMS CHECKLIST */}
            {selectedCategoryGroup ? (
              <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3.5">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div>
                    <p className="text-[11px] font-bold text-[#0284C7] uppercase tracking-wider">
                      {copy.productCategoryEyebrow}
                    </p>
                    <h2 className="font-display text-lg font-extrabold text-[#0F172A]">
                      {selectedCategoryGroup.name}
                    </h2>
                  </div>
                  <span className="text-xs font-bold text-slate-600 tabular-nums">
                    {copy.readyOfTotal(
                      selectedCategoryGroup.readyCount,
                      selectedCategoryGroup.items.length
                    )}
                  </span>
                </div>

                <div className="space-y-3">
                  {selectedCategoryGroup.items.map(({ index, item }) => {
                    const isReady = item.prepStatus === 'ready';
                    const isEmpty = item.prepStatus === 'empty';
                    const itemKey = `${index}:${item.productId}`;
                    const isUpdating = updatingItemKey === itemKey;
                    const originalPriceLine =
                      Number(item.originalLineTotal) ||
                      Math.max(0, (Number(item.quantity) || 1) * (Number(item.unitPrice) || 0));

                    return (
                      <div
                        key={itemKey}
                        className={`rounded-2xl border p-3.5 sm:p-4 transition-colors space-y-3 ${
                          isReady
                            ? 'border-emerald-300 bg-emerald-50/75'
                            : isEmpty
                              ? 'border-rose-300 bg-rose-50/75'
                              : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                              <span
                                className={`font-bold ${
                                  isReady
                                    ? 'text-emerald-700'
                                    : isEmpty
                                      ? 'text-rose-700'
                                      : 'text-slate-500'
                                }`}
                              >
                                {item.brand || copy.defaultBrand}
                              </span>
                              <span className="text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              <span
                                className={`font-extrabold ${
                                  isReady
                                    ? 'text-emerald-700'
                                    : isEmpty
                                      ? 'text-rose-700'
                                      : 'text-slate-500'
                                }`}
                              >
                                {isReady
                                  ? copy.statusReady
                                  : isEmpty
                                    ? copy.statusEmpty
                                    : copy.statusPending}
                              </span>
                            </div>

                            <p
                              className={`font-display text-sm sm:text-base font-extrabold leading-snug break-words ${
                                isReady
                                  ? 'text-emerald-950'
                                  : isEmpty
                                    ? 'text-rose-950 line-through'
                                    : 'text-[#0F172A]'
                              }`}
                            >
                              {item.productName}
                              {item.variant ? ` (${item.variant})` : ''}
                            </p>

                            <p className="font-mono text-xs tabular-nums text-slate-600">
                              {item.quantity} x {formatRupiah(item.unitPrice)} ={' '}
                              {isEmpty ? (
                                <>
                                  <span className="line-through text-slate-400 mr-1.5">
                                    {formatRupiah(originalPriceLine)}
                                  </span>
                                  <strong className="text-rose-700 font-extrabold">Rp 0</strong>
                                </>
                              ) : (
                                <strong className={isReady ? 'text-emerald-800' : 'text-[#0F172A]'}>
                                  {formatRupiah(item.lineTotal)}
                                </strong>
                              )}
                            </p>
                          </div>

                          {/* Touch-friendly Check (✔) and Cross/Empty (✕) buttons */}
                          <div className="flex items-center gap-2.5 shrink-0">
                            <button
                              type="button"
                              disabled={isUpdating || completingReady}
                              onClick={() =>
                                void handleToggleItemPrep(index, item.productId, 'ready')
                              }
                              aria-label={copy.markReadyAria(item.productName)}
                              className={`min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all disabled:opacity-60 whitespace-nowrap ${
                                isReady
                                  ? 'bg-emerald-600 border-emerald-700 text-white shadow-xs'
                                  : 'bg-white border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                              }`}
                            >
                              {isUpdating ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Check className="w-4 h-4 stroke-[2.75]" />
                              )}
                              <span>{copy.btnReady}</span>
                            </button>

                            <button
                              type="button"
                              disabled={isUpdating || completingReady}
                              onClick={() =>
                                void handleToggleItemPrep(index, item.productId, 'empty')
                              }
                              aria-label={copy.markEmptyAria(item.productName)}
                              className={`min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all disabled:opacity-60 whitespace-nowrap ${
                                isEmpty
                                  ? 'bg-rose-600 border-rose-700 text-white shadow-xs'
                                  : 'bg-white border-rose-300 text-rose-700 hover:bg-rose-50'
                              }`}
                            >
                              {isUpdating ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <X className="w-4 h-4 stroke-[2.75]" />
                              )}
                              <span>{copy.btnEmpty}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* STAGE 1: CATEGORY CARDS FOR THE ORDER */
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="font-display text-sm sm:text-base font-extrabold text-[#0F172A] flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#0284C7]" />
                    <span>{copy.pickCategoryTitle(categoryGroups.length)}</span>
                  </h2>
                  <span className="text-xs font-semibold text-slate-500 tabular-nums">
                    {copy.totalItemsLabel(activeOrder.items.length)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {categoryGroups.map((cat) => {
                    const allChecked = cat.pendingCount === 0;
                    return (
                      <button
                        key={cat.slug}
                        type="button"
                        onClick={() => setSelectedCategorySlug(cat.slug)}
                        className={`text-left rounded-2xl border p-4 shadow-xs transition-all cursor-pointer flex items-center justify-between gap-3 min-h-[78px] ${
                          allChecked && cat.emptyCount === 0
                            ? 'bg-emerald-50/70 border-emerald-300 hover:border-emerald-400'
                            : allChecked && cat.emptyCount > 0
                              ? 'bg-amber-50/70 border-amber-300 hover:border-amber-400'
                              : 'bg-white border-slate-200 hover:border-sky-300 hover:bg-sky-50/30'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <h3 className="font-display text-sm sm:text-base font-extrabold text-[#0F172A] truncate">
                            {cat.name}
                          </h3>
                          <p className="text-xs font-semibold text-slate-600 tabular-nums">
                            {cat.items.length} {copy.itemsWord} ·{' '}
                            <span className="text-emerald-700">
                              {cat.readyCount} {copy.readyWord}
                            </span>
                            {cat.emptyCount > 0 && (
                              <span className="text-rose-700">
                                {' '}
                                · {cat.emptyCount} {copy.emptyWord}
                              </span>
                            )}
                          </p>
                          <p
                            className={`text-[11px] font-bold ${
                              allChecked ? 'text-emerald-700' : 'text-[#0284C7]'
                            }`}
                          >
                            {allChecked
                              ? copy.catDoneLabel
                              : copy.catPendingLabel(cat.pendingCount)}
                          </p>
                        </div>

                        <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Empty Items Red Summary + Order Summary + "Orderan Siap Diambil" Button */}
            <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3.5">
              {activeOrder.items.some((it) => it.prepStatus === 'empty') && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 space-y-1.5">
                  <p className="text-xs font-extrabold text-rose-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{copy.emptyItemsHeader}</span>
                  </p>
                  <ul className="space-y-1 text-xs text-rose-900">
                    {activeOrder.items
                      .filter((it) => it.prepStatus === 'empty')
                      .map((it, i) => (
                        <li key={`${it.productId}-${i}`} className="flex justify-between gap-2">
                          <span className="font-semibold">
                            {it.productName} ({it.quantity}x) · {copy.emptyItemTag}
                          </span>
                          <span className="font-mono font-bold shrink-0">Rp 0</span>
                        </li>
                      ))}
                  </ul>
                </div>
              )}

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

              {confirmPendingSubmit && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 space-y-2.5">
                  <p className="text-xs font-bold text-amber-950 leading-relaxed">
                    {copy.pendingConfirmTextPrefix}{' '}
                    <strong>{copy.pendingConfirmTextBold}</strong> {copy.pendingConfirmTextSuffix}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={completingReady}
                      onClick={() => void executeMarkOrderReady(true)}
                      className="min-h-[40px] px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                    >
                      {copy.confirmRemainingBtn}
                    </button>
                    <button
                      type="button"
                      disabled={completingReady}
                      onClick={() => setConfirmPendingSubmit(false)}
                      className="min-h-[40px] px-4 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-bold cursor-pointer"
                    >
                      {copy.recheckCategoriesBtn}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={completingReady}
                onClick={handleRequestReadySubmit}
                className="btn-pastel-spring w-full min-h-[48px] px-5 py-3 rounded-2xl bg-gradient-to-r from-[#059669] to-[#10B981] hover:brightness-105 text-white font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-sm"
              >
                {completingReady ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
                <span>{completingReady ? copy.sendingToCashier : copy.markOrderReadyBtn}</span>
              </button>
            </div>
          </section>
        ) : (
          /* VIEW 1: SPRINTER INCOMING ORDERS LIST */
          <section className="space-y-4">
            {/* Clean 2-tab switch: Orderan Masuk vs Siap Diambil */}
            <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <button
                type="button"
                onClick={() => setActiveSubTab('incoming')}
                className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
                  activeSubTab === 'incoming'
                    ? 'bg-[#0F172A] text-white shadow-xs'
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
                    ? 'bg-emerald-600 text-white shadow-xs'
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
                <div className="space-y-3">
                  {incomingQueueOrders.map((order) => {
                    const isPreparing = order.status === 'preparing';
                    const mine = isPreparing && isOrderClaimedBySelf(order, sprinterInfo);
                    const lockedByOther = isPreparing && !mine;
                    const itemCount = order.items.reduce((s, it) => s + it.quantity, 0);
                    const isClaiming = claimingReceipt === order.receiptNumber;

                    return (
                      <article
                        key={order.receiptNumber}
                        className={`rounded-2xl border p-4 sm:p-5 shadow-xs space-y-3 ${
                          mine
                            ? 'bg-emerald-50/40 border-emerald-300'
                            : lockedByOther
                              ? 'bg-slate-50 border-slate-200'
                              : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm">
                            <span className="font-display font-extrabold text-[#0F172A]">
                              {copy.orderHeading(order.receiptNumber)}
                            </span>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono text-xs text-slate-500 tabular-nums">
                              {format24HourTime(order.createdAt)}
                              {copy.timeZoneSuffix}
                            </span>
                          </div>

                          <span className="font-mono text-xs font-extrabold text-[#0369A1] inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{formatStopwatchMmSs(order.createdAt, nowMs)}</span>
                          </span>
                        </div>

                        <div className="space-y-1 text-xs sm:text-sm text-slate-600">
                          <p className="flex items-center gap-2 font-bold text-[#0F172A]">
                            <User className="w-4 h-4 text-slate-500 shrink-0" />
                            <span>{order.customerName}</span>
                          </p>
                          <p className="flex items-center gap-2">
                            <ShoppingBag className="w-4 h-4 text-slate-500 shrink-0" />
                            <span className="tabular-nums">
                              {copy.itemKindsSummary(itemCount, order.items.length)} ·{' '}
                              <strong className="font-mono text-[#0F172A]">
                                {formatRupiah(order.totalAmount)}
                              </strong>
                            </span>
                          </p>
                        </div>

                        {lockedByOther ? (
                          <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-amber-800 inline-flex items-center gap-1.5">
                              <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                              <span>
                                {copy.handledByPrefix}{' '}
                                {order.assignedSprinterName || copy.otherSprinter}
                              </span>
                            </span>
                          </div>
                        ) : (
                          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`text-xs font-bold ${
                                mine ? 'text-emerald-700' : 'text-slate-500'
                              }`}
                            >
                              {mine ? copy.handledByYou : copy.readyToClaim}
                            </span>
                            <button
                              type="button"
                              disabled={isClaiming}
                              onClick={() => void handleOpenOrClaimOrder(order)}
                              className={`min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap ${
                                mine
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                  : 'bg-[#0F172A] hover:bg-slate-800 text-white'
                              }`}
                            >
                              {isClaiming ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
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
                </div>
              )
            ) : readyPickupOrders.length === 0 ? (
              <div className="rounded-3xl bg-white border-2 border-dashed border-slate-200 p-10 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <h2 className="font-display text-base font-extrabold text-[#0F172A]">
                  {copy.emptyReadyTitle}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                  {copy.emptyReadyDesc}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {readyPickupOrders.map((order) => {
                  const emptyCount = order.items.filter((i) => i.prepStatus === 'empty').length;
                  const readyEndMs = order.readyAt ? Date.parse(order.readyAt) : nowMs;
                  return (
                    <article
                      key={order.receiptNumber}
                      className="rounded-2xl bg-emerald-50/60 border border-emerald-200 p-4 sm:p-5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-extrabold text-emerald-950">
                          {copy.readyCashierBadge(order.receiptNumber)}
                        </span>
                        <span className="font-mono text-xs font-bold text-emerald-800 tabular-nums">
                          {copy.durationLabel(formatStopwatchMmSs(order.createdAt, readyEndMs))}
                        </span>
                      </div>
                      <p className="text-xs text-emerald-900">
                        {copy.consumerLabel} <strong>{order.customerName}</strong> ·{' '}
                        {copy.sprinterLabel}{' '}
                        <strong>{order.assignedSprinterName || sprinterInfo.name}</strong>
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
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
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};
