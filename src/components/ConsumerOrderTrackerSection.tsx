import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Loader2,
  ShoppingBag,
  Sparkles,
  Store,
  Timer,
  X,
  XCircle,
} from 'lucide-react';
import { formatRupiah } from '../constants/categories';
import { dataRepository } from '../services/dataRepository';
import { isFirebaseConfigured } from '../services/firebase';
import { subscribeStoreOrdersInFirestore } from '../services/firestoreSync';
import {
  CONSUMER_CANCEL_WINDOW_MS,
  formatCountdownMmSs,
  formatStopwatchDuration,
  getTrackedConsumerReceipts,
  hasSeenReadyNotification,
  markReadyNotificationSeen,
  playConsumerReadyChime,
} from '../storage/consumerTracker';
import {
  syncPushSubscriptionWithServer,
  triggerSystemNotification,
} from '../services/notificationService';
import type { SalesOrderRecord, StorePublicInfo } from '../types';
import {
  STORE_SYNC_WINDOW_EVENT,
  dispatchLocalStoreSync,
  subscribeToStoreEvents,
  type StoreSyncEvent,
} from '../utils/storeSync';

interface ConsumerOrderTrackerSectionProps {
  storeId?: number;
  storeName?: string;
  storesList?: StorePublicInfo[];
  sessionId?: string;
  whatsappNumber?: string;
  focusReceiptNumber?: string;
  onOpenStore?: (storeId: number) => void;
  onOrderCancelled?: (order: SalesOrderRecord) => void;
  compact?: boolean;
  title?: string;
  showEmptyHint?: boolean;
}

export const ConsumerOrderTrackerSection: React.FC<ConsumerOrderTrackerSectionProps> = ({
  storeId,
  storeName,
  storesList = [],
  sessionId,
  whatsappNumber,
  focusReceiptNumber,
  onOpenStore,
  onOrderCancelled,
  compact = false,
  title = 'Pantau Status Orderan Anda',
  showEmptyHint = false,
}) => {
  const [orders, setOrders] = useState<SalesOrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmCancelReceipt, setConfirmCancelReceipt] = useState<string | null>(null);
  const [cancellingReceipt, setCancellingReceipt] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [readyBanners, setReadyBanners] = useState<SalesOrderRecord[]>([]);
  const prevStatusMapRef = React.useRef<Map<string, string>>(new Map());
  const statusHydratedRef = React.useRef(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const trackedReceiptsMeta = useMemo(() => getTrackedConsumerReceipts(), [orders.length, focusReceiptNumber, storeId]);

  const loadTrackedOrders = useCallback(async () => {
    const tracked = getTrackedConsumerReceipts();
    const scopedReceipts = tracked
      .filter((entry) => (!storeId ? true : entry.storeId === storeId))
      .map((entry) => entry.receiptNumber);

    if (focusReceiptNumber && !scopedReceipts.includes(focusReceiptNumber)) {
      scopedReceipts.unshift(focusReceiptNumber);
    }

    if (scopedReceipts.length === 0 && !sessionId && !whatsappNumber) {
      setOrders([]);
      return;
    }

    setLoading((prev) => prev || orders.length === 0);
    try {
      const list = await dataRepository.listConsumerTrackedOrders({
        storeId,
        sessionId,
        whatsappNumber,
        receiptNumbers: scopedReceipts,
      });

      const relevant = list.filter((ord) => {
        if (focusReceiptNumber && ord.receiptNumber === focusReceiptNumber) return true;
        if (ord.status === 'printed') {
          const finishedMs = Date.parse(ord.printedAt || ord.createdAt);
          return !Number.isNaN(finishedMs) && Date.now() - finishedMs < 15 * 60 * 1000;
        }
        if (ord.status === 'cancelled') {
          const cancelledMs = Date.parse(ord.cancelledAt || ord.createdAt);
          return !Number.isNaN(cancelledMs) && Date.now() - cancelledMs < 15 * 60 * 1000;
        }
        return true;
      });

      relevant.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      setOrders(relevant.slice(0, focusReceiptNumber ? 3 : 4));
    } finally {
      setLoading(false);
    }
  }, [focusReceiptNumber, sessionId, storeId, whatsappNumber, orders.length]);

  useEffect(() => {
    void loadTrackedOrders();
  }, [loadTrackedOrders]);

  useEffect(() => {
    const onLocalSync = (event: Event) => {
      const detail = (event as CustomEvent<StoreSyncEvent>).detail;
      if (!detail || detail.topic === 'orders') {
        void loadTrackedOrders();
      }
    };
    window.addEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);

    const storeIdsToWatch = new Set<number>();
    if (storeId) storeIdsToWatch.add(storeId);
    for (const item of trackedReceiptsMeta.slice(0, 3)) {
      if (item.storeId > 0) storeIdsToWatch.add(item.storeId);
    }
    for (const ord of orders.slice(0, 3)) {
      if (ord.storeId > 0) storeIdsToWatch.add(ord.storeId);
    }

    const unsubs: Array<() => void> = [];
    for (const sid of storeIdsToWatch) {
      unsubs.push(
        subscribeToStoreEvents(sid, (ev) => {
          if (ev.topic === 'orders') {
            void loadTrackedOrders();
          }
        })
      );
      if (isFirebaseConfigured) {
        unsubs.push(
          subscribeStoreOrdersInFirestore(sid, () => {
            void loadTrackedOrders();
          })
        );
      }
    }

    const pollTimer = window.setInterval(() => {
      void loadTrackedOrders();
    }, 5000);

    return () => {
      window.removeEventListener(STORE_SYNC_WINDOW_EVENT, onLocalSync);
      for (const unsub of unsubs) unsub();
      window.clearInterval(pollTimer);
    };
  }, [loadTrackedOrders, orders, storeId, trackedReceiptsMeta]);

  // Trigger prominent ready notification + chime & OS system notification on order status changes
  useEffect(() => {
    if (orders.length === 0) return;

    void syncPushSubscriptionWithServer({
      role: 'consumer',
      storeId,
      phone: whatsappNumber,
      trackedReceipts: orders.map((o) => o.receiptNumber),
    });

    const newlyReady = orders.filter(
      (ord) => ord.status === 'ready_for_pickup' && !hasSeenReadyNotification(ord.receiptNumber)
    );
    if (newlyReady.length > 0) {
      for (const ord of newlyReady) {
        markReadyNotificationSeen(ord.receiptNumber);
        const sName = resolveOrderStoreName(ord);
        void triggerSystemNotification({
          dedupeKey: `consumer-${ord.receiptNumber}-ready_for_pickup`,
          title: `Pesanan #${ord.receiptNumber} Siap Diambil!`,
          body: `Belanjaan Anda di ${sName} sudah siap di Jalur Prioritas Duluin.`,
          tag: `duluin-ready-${ord.receiptNumber}`,
          data: {
            targetRole: 'consumer',
            storeId: ord.storeId,
            receiptNumber: ord.receiptNumber,
            status: 'ready_for_pickup',
          },
        });
      }
      playConsumerReadyChime();
      setReadyBanners((prev) => {
        const existingIds = new Set(prev.map((p) => p.receiptNumber));
        const added = newlyReady.filter((n) => !existingIds.has(n.receiptNumber));
        return added.length > 0 ? [...added, ...prev] : prev;
      });
    }

    const map = prevStatusMapRef.current;
    if (!statusHydratedRef.current) {
      for (const ord of orders) {
        map.set(ord.receiptNumber, ord.status || 'incoming');
      }
      statusHydratedRef.current = true;
      return;
    }

    for (const ord of orders) {
      const currStatus = ord.status || 'incoming';
      const prevStatus = map.get(ord.receiptNumber);
      if (prevStatus === currStatus) continue;
      map.set(ord.receiptNumber, currStatus);

      const sName = resolveOrderStoreName(ord);
      if (currStatus === 'incoming' && !prevStatus) {
        void triggerSystemNotification({
          dedupeKey: `consumer-${ord.receiptNumber}-incoming`,
          title: `Pesanan Dikonfirmasi #${ord.receiptNumber}`,
          body: `${sName} telah menerima pesanan Anda (${ord.items.length} item · ${formatRupiah(Number(ord.totalAmount) || 0)}).`,
          tag: `duluin-confirmed-${ord.receiptNumber}`,
          data: {
            targetRole: 'consumer',
            storeId: ord.storeId,
            receiptNumber: ord.receiptNumber,
            status: 'incoming',
          },
        });
      } else if (currStatus === 'preparing') {
        void triggerSystemNotification({
          dedupeKey: `consumer-${ord.receiptNumber}-preparing`,
          title: `Pesanan #${ord.receiptNumber} Sedang Disiapkan`,
          body: `${ord.assignedSprinterName || 'Petugas toko'} di ${sName} sedang menyiapkan barang belanja Anda.`,
          tag: `duluin-preparing-${ord.receiptNumber}`,
          data: {
            targetRole: 'consumer',
            storeId: ord.storeId,
            receiptNumber: ord.receiptNumber,
            status: 'preparing',
          },
        });
      } else if (currStatus === 'printed') {
        void triggerSystemNotification({
          dedupeKey: `consumer-${ord.receiptNumber}-printed`,
          title: `Pesanan #${ord.receiptNumber} Selesai Diambil`,
          body: `Terima kasih telah berbelanja di ${sName} melalui Jalur Prioritas Duluin.`,
          tag: `duluin-printed-${ord.receiptNumber}`,
          data: {
            targetRole: 'consumer',
            storeId: ord.storeId,
            receiptNumber: ord.receiptNumber,
            status: 'printed',
          },
        });
      } else if (currStatus === 'cancelled') {
        void triggerSystemNotification({
          dedupeKey: `consumer-${ord.receiptNumber}-cancelled`,
          title: `Orderan #${ord.receiptNumber} Dibatalkan`,
          body: `Pesanan di ${sName} telah dibatalkan.`,
          tag: `duluin-cancelled-${ord.receiptNumber}`,
          data: {
            targetRole: 'consumer',
            storeId: ord.storeId,
            receiptNumber: ord.receiptNumber,
            status: 'cancelled',
          },
        });
      }
    }
  }, [orders, storeId, whatsappNumber]);

  const resolveOrderStoreName = (ord: SalesOrderRecord): string => {
    if (storeId && ord.storeId === storeId && storeName) return storeName;
    const fromList = storesList.find((s) => s.id === ord.storeId);
    if (fromList) return fromList.name;
    const fromMeta = trackedReceiptsMeta.find((t) => t.receiptNumber === ord.receiptNumber);
    if (fromMeta?.storeName) return fromMeta.storeName;
    return `Toko #${ord.storeId}`;
  };

  const handleConfirmCancel = async (order: SalesOrderRecord) => {
    if (cancellingReceipt) return;
    setCancellingReceipt(order.receiptNumber);
    setCancelError(null);
    try {
      const cancelled = await dataRepository.cancelConsumerOrder(order.storeId, order.receiptNumber, {
        sessionId: sessionId || order.sessionId,
        whatsappNumber: whatsappNumber || order.whatsappNumber,
        reason: 'Dibatalkan oleh konsumen dalam batas waktu 2 menit',
      });
      setConfirmCancelReceipt(null);
      dispatchLocalStoreSync('orders', order.storeId, order.receiptNumber);
      setOrders((prev) =>
        prev.map((item) => (item.receiptNumber === order.receiptNumber ? cancelled : item))
      );
      onOrderCancelled?.(cancelled);
    } catch (err: unknown) {
      setCancelError(
        err instanceof Error ? err.message : 'Gagal membatalkan orderan. Batas waktu mungkin sudah habis.'
      );
    } finally {
      setCancellingReceipt(null);
    }
  };

  if (loading && orders.length === 0 && !showEmptyHint) {
    return null;
  }

  if (orders.length === 0) {
    if (!showEmptyHint) return null;
    return (
      <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-center text-xs text-slate-600">
        Belum ada pesanan aktif yang sedang dipantau.
      </div>
    );
  }

  return (
    <section className="space-y-3" aria-label={title}>
      {/* Prominent Ready-For-Pickup Notification Banners */}
      {readyBanners.map((readyOrder) => (
        <div
          key={`ready-banner-${readyOrder.receiptNumber}`}
          role="alert"
          className="rounded-2xl bg-gradient-to-r from-[#ECFDF5] via-[#D1FAE5] to-[#E0F2FE] border-2 border-emerald-400 p-4 shadow-md flex items-start justify-between gap-3 animate-pastel-pop"
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <BellRing className="w-5 h-5 animate-bounce" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="font-display text-sm sm:text-base font-black text-emerald-950">
                Pesanan #{readyOrder.receiptNumber} Sudah Siap Diambil!
              </p>
              <p className="text-xs font-semibold text-emerald-900 leading-relaxed">
                Belanjaan Anda di {resolveOrderStoreName(readyOrder)} selesai disiapkan
                {readyOrder.assignedSprinterName ? ` oleh ${readyOrder.assignedSprinterName}` : ''}.
                Silakan menuju Kasir Prioritas Duluin.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setReadyBanners((prev) =>
                prev.filter((b) => b.receiptNumber !== readyOrder.receiptNumber)
              )
            }
            aria-label="Tutup notifikasi pesanan siap"
            className="w-8 h-8 rounded-full bg-white/85 hover:bg-white text-emerald-900 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}

      {!compact && (
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
            {title}
          </h2>
          <span className="text-xs font-bold text-[#0369A1] tabular-nums">
            {orders.length} orderan
          </span>
        </div>
      )}

      {cancelError && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-800 flex items-center justify-between gap-2"
        >
          <span>{cancelError}</span>
          <button
            type="button"
            onClick={() => setCancelError(null)}
            className="text-rose-700 hover:text-rose-950 p-1 cursor-pointer"
            aria-label="Tutup pesan error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="space-y-2.5">
        {orders.map((order) => {
          const createdMs = Date.parse(order.createdAt);
          const isIncoming = !order.status || order.status === 'incoming';
          const isPreparing = order.status === 'preparing';
          const isReady = order.status === 'ready_for_pickup';
          const isPrinted = order.status === 'printed';
          const isCancelled = order.status === 'cancelled';
          const isActivePrep = isIncoming || isPreparing;

          const stopwatchEndMs = isCancelled
            ? Date.parse(order.cancelledAt || order.createdAt) || nowMs
            : isReady || isPrinted
              ? Date.parse(order.readyAt || order.printedAt || order.createdAt) || nowMs
              : nowMs;
          const elapsedText = formatStopwatchDuration(order.createdAt, stopwatchEndMs);

          const cancelRemainingMs = Number.isNaN(createdMs)
            ? 0
            : Math.max(0, CONSUMER_CANCEL_WINDOW_MS - (nowMs - createdMs));
          const canCancel = isActivePrep && cancelRemainingMs > 0;
          const emptyItems = order.items.filter((it) => it.prepStatus === 'empty');
          const orderStoreName = resolveOrderStoreName(order);
          const feeAmount = Number(order.serviceFee ?? order.priorityFee ?? 0);
          const isConfirmingThis = confirmCancelReceipt === order.receiptNumber;
          const isCancellingThis = cancellingReceipt === order.receiptNumber;

          const isFocused = Boolean(
            focusReceiptNumber && order.receiptNumber === focusReceiptNumber
          );

          return (
            <article
              key={order.receiptNumber}
              className={`rounded-2xl border p-4 shadow-xs space-y-3 transition-all ${
                isFocused ? 'ring-2 ring-sky-400 ' : ''
              }${
                isReady
                  ? 'bg-gradient-to-br from-[#ECFDF5] via-white to-[#E0F2FE]/60 border-emerald-400'
                  : isCancelled
                    ? 'bg-rose-50/60 border-rose-200'
                    : 'bg-white border-sky-200'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-mono font-extrabold text-[#0369A1]">
                      #{order.receiptNumber}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-bold text-[#1E293B] inline-flex items-center gap-1">
                      <Store className="w-3.5 h-3.5 text-[#0284C7]" />
                      {orderStoreName}
                    </span>
                  </div>

                  {isReady ? (
                    <p className="text-xs sm:text-sm font-black text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                      <span>Siap Diambil di Kasir Prioritas Duluin</span>
                    </p>
                  ) : isPrinted ? (
                    <p className="text-xs sm:text-sm font-extrabold text-[#0369A1] flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Selesai Diproses Kasir</span>
                    </p>
                  ) : isCancelled ? (
                    <p className="text-xs sm:text-sm font-extrabold text-rose-700 flex items-center gap-1.5">
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>Orderan Dibatalkan oleh Konsumen</span>
                    </p>
                  ) : (
                    <p className="text-xs sm:text-sm font-extrabold text-[#0369A1] flex items-center gap-1.5">
                      <span className="relative flex h-2.5 w-2.5 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#0284C7]" />
                      </span>
                      <span>
                        {isPreparing
                          ? `Sedang disiapkan oleh ${order.assignedSprinterName || 'Sprinter Toko'}...`
                          : 'Pesanan masuk · Menunggu Sprinter toko...'}
                      </span>
                    </p>
                  )}
                </div>

                {/* Live Stopwatch Badge */}
                <div
                  className={`px-3 py-1 rounded-xl border text-right shrink-0 ${
                    isReady || isPrinted
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : isCancelled
                        ? 'bg-rose-100/70 border-rose-200 text-rose-800'
                        : 'bg-sky-50 border-sky-200 text-[#0369A1]'
                  }`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-wide opacity-80 flex items-center justify-end gap-1">
                    <Timer className="w-3 h-3" />
                    <span>{isActivePrep ? 'Waktu Penyiapan' : 'Durasi Proses'}</span>
                  </p>
                  <p className="font-mono text-sm font-black tabular-nums">{elapsedText}</p>
                </div>
              </div>

              {/* Animated Progress Strip while Preparing */}
              {isActivePrep && (
                <div className="space-y-1">
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden relative">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        isPreparing
                          ? 'w-3/4 bg-gradient-to-r from-[#0EA5E9] via-[#10B981] to-[#38BDF8] animate-pulse'
                          : 'w-1/3 bg-gradient-to-r from-[#38BDF8] to-[#0EA5E9] animate-pulse'
                      }`}
                    />
                  </div>
                </div>
              )}

              {/* Highlight Empty Items (✕ -> Rp 0) if marked by Sprinter */}
              {emptyItems.length > 0 && !isCancelled && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 space-y-1 text-xs">
                  <p className="font-extrabold text-rose-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {emptyItems.length} item stoknya kosong (otomatis dihitung Rp 0):
                    </span>
                  </p>
                  <ul className="space-y-0.5 pl-5 list-disc text-rose-700 font-medium">
                    {emptyItems.map((it, idx) => (
                      <li key={`${it.productId}-empty-${idx}`}>
                        {it.brand} {it.productName} ({it.quantity}x) →{' '}
                        <span className="font-mono font-bold">Rp 0</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Order Total Summary */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1 border-t border-slate-100">
                <div className="text-slate-600 tabular-nums">
                  <span>
                    {order.items.length} item · Subtotal {formatRupiah(order.subtotalAmount)}
                  </span>
                  {feeAmount > 0 && <span> + Layanan {formatRupiah(feeAmount)}</span>}
                </div>
                <span className="font-mono text-sm font-extrabold text-[#1E293B] tabular-nums">
                  Total: {formatRupiah(order.totalAmount)}
                </span>
              </div>

              {/* 2-Minute Cancel Action & Countdown */}
              {canCancel && (
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  {!isConfirmingThis ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-amber-800 inline-flex items-center gap-1.5 tabular-nums">
                        <Clock className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                        <span>Batas cancel order: {formatCountdownMmSs(cancelRemainingMs)}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCancelError(null);
                          setConfirmCancelReceipt(order.receiptNumber);
                        }}
                        className="min-h-[40px] px-4 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Cancel Orderan</span>
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-rose-50 border border-rose-300 p-3 space-y-2.5">
                      <p className="text-xs font-bold text-rose-900">
                        Yakin ingin membatalkan pesanan #{order.receiptNumber}? (Sisa waktu{' '}
                        <span className="font-mono tabular-nums">
                          {formatCountdownMmSs(cancelRemainingMs)}
                        </span>
                        )
                      </p>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={isCancellingThis}
                          onClick={() => setConfirmCancelReceipt(null)}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                        >
                          Tidak, Lanjut Pesan
                        </button>
                        <button
                          type="button"
                          disabled={isCancellingThis}
                          onClick={() => void handleConfirmCancel(order)}
                          className="min-h-[38px] px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          {isCancellingThis ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          <span>{isCancellingThis ? 'Membatalkan...' : 'Ya, Batalkan Orderan'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {!canCancel && isActivePrep && (
                <p className="text-[11px] font-medium text-slate-500">
                  Batas pembatalan 2 menit telah berakhir · Pesanan sedang diproses toko.
                </p>
              )}

              {/* Quick Open Store link when viewing across stores */}
              {onOpenStore && !storeId && !isCancelled && (
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenStore(order.storeId)}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0369A1] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Buka Katalog Toko</span>
                  </button>
                </div>
              )}

              {isReady && (
                <div className="rounded-xl bg-emerald-100/80 border border-emerald-300 px-3 py-2 text-xs font-bold text-emerald-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    Tunjukkan nomor order <strong className="font-mono">#{order.receiptNumber}</strong> ke kasir prioritas.
                  </span>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
};
