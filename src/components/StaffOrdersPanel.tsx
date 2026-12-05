import React, { useCallback, useEffect, useState } from 'react';
import {
  Bluetooth,
  BluetoothConnected,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  History,
  Inbox,
  Loader2,
  MessageCircle,
  Package,
  Printer,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { formatRupiah } from '../constants/categories';
import { dataRepository } from '../services/dataRepository';
import type { OrderHistoryPeriod, SalesOrderRecord, StorePublicInfo } from '../types';
import {
  type BluetoothPrinterStatus,
  buildReceiptTextLines,
  connectAndPrintBluetoothReceipt,
  connectBluetoothPrinter,
  disconnectBluetoothPrinter,
  format24HourDateTime,
  format24HourTime,
  getCachedPrinterStatus,
  salesOrderToReceiptPayload,
  subscribePrinterStatus,
} from '../utils/bluetoothPrinter';
import { TrialInfoBadge } from './TrialInfoBadge';

interface NoticePayload {
  type: 'ok' | 'err';
  text: string;
}

interface ConnectPrinterBarProps {
  trialBadgeEnabled?: boolean;
  onNotice?: (notice: NoticePayload) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function triggerHiddenIframePrint(lines: string[], title: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');

    const htmlContent = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  @page { margin: 8mm; }
  body { font-family: 'Courier New', Courier, monospace; font-size: 12px; line-height: 1.45; color: #0f172a; margin: 0; padding: 12px; }
  pre { margin: 0; white-space: pre-wrap; word-break: break-word; }
</style>
</head>
<body><pre>${escapeHtml(lines.join('\n'))}</pre></body>
</html>`;

    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      return false;
    }
    doc.open();
    doc.write(htmlContent);
    doc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        // Ignore if host iframe restricts native print dialog
      }
      setTimeout(() => {
        iframe.remove();
      }, 1200);
    }, 120);
    return true;
  } catch {
    return false;
  }
}

export const ConnectPrinterBar: React.FC<ConnectPrinterBarProps> = ({
  trialBadgeEnabled = false,
  onNotice,
}) => {
  const [printerStatus, setPrinterStatus] = useState<BluetoothPrinterStatus>(() =>
    getCachedPrinterStatus()
  );
  const [connecting, setConnecting] = useState(false);
  const [previewSampleOpen, setPreviewSampleOpen] = useState(false);

  useEffect(() => {
    return subscribePrinterStatus((next) => {
      setPrinterStatus(next);
    });
  }, []);

  const handleConnectClick = async () => {
    setConnecting(true);
    try {
      const res = await connectBluetoothPrinter();
      setPrinterStatus(res.status);
      onNotice?.({
        type: res.ok ? 'ok' : res.mode === 'cancelled' ? 'ok' : 'err',
        text: res.message,
      });
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnectClick = () => {
    const next = disconnectBluetoothPrinter();
    setPrinterStatus(next);
    onNotice?.({
      type: 'ok',
      text: 'Koneksi printer Bluetooth telah diputus.',
    });
  };

  const sampleLines = buildReceiptTextLines({
    receiptNumber: 'SBA-SAMPLE-001',
    storeName: 'Smart Baby Assistant',
    customerName: 'Contoh Konsumen',
    createdAt: new Date(),
    items: [
      {
        productId: 1,
        productName: 'Botol Susu Anti-Kolik 160ml',
        brand: 'Pigeon',
        variant: 'SoftTouch',
        categorySlug: 'botol-susu',
        quantity: 1,
        unitPrice: 89000,
        lineTotal: 89000,
      },
    ],
    subtotalAmount: 89000,
    priorityFee: 0,
    totalAmount: 89000,
  });

  return (
    <section className="relative bg-white/95 rounded-3xl border border-sky-200 p-4 sm:p-5 pr-10 shadow-[0_14px_34px_rgba(148,163,184,0.16)]">
      <TrialInfoBadge
        enabled={trialBadgeEnabled}
        featureKey="staff_printer"
        positionClass="top-2.5 right-2.5"
      />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
              printerStatus.connected
                ? 'bg-[#ECFDF5] border-emerald-200 text-emerald-700'
                : 'bg-[#E0F2FE] border-sky-200 text-[#0284C7]'
            }`}
          >
            {printerStatus.connected ? (
              <BluetoothConnected className="w-5 h-5" />
            ) : (
              <Bluetooth className="w-5 h-5" />
            )}
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B]">
                Connect Printer Kasir
              </h2>
              <span className="text-xs text-slate-400" aria-hidden="true">
                ·
              </span>
              <span
                className={`text-xs font-bold ${
                  printerStatus.connected ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                Status: {printerStatus.connected ? 'Terhubung' : 'Belum Terhubung'}
              </span>
              {printerStatus.connected && printerStatus.deviceName && (
                <>
                  <span className="text-xs text-slate-400" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs font-semibold text-[#0369A1] truncate max-w-[240px]">
                    Perangkat: {printerStatus.deviceName}
                  </span>
                </>
              )}
            </div>

            <p className="text-xs text-[#475569] leading-relaxed">
              {printerStatus.supported
                ? printerStatus.connected
                  ? `Siap mencetak struk langsung ke ${printerStatus.deviceName || 'Printer Bluetooth'}.`
                  : 'Hubungkan printer thermal Bluetooth (58mm/80mm) via Web Bluetooth API, atau pakai fallback Cetak Browser / Simulasi Struk.'
                : 'Browser/perangkat ini belum mendukung Web Bluetooth langsung. Saat klik Cetak Struk, sistem otomatis membuka Preview & Cetak Browser / Simulasi Struk.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!printerStatus.supported && (
            <button
              type="button"
              onClick={() => setPreviewSampleOpen(true)}
              className="min-h-[44px] px-4 py-2 rounded-full bg-[#F0F9FF] border border-sky-200 hover:bg-[#E0F2FE] text-[#1E293B] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer btn-pastel-spring"
            >
              <Printer className="w-4 h-4 text-[#0284C7]" />
              Preview Format Struk
            </button>
          )}

          {printerStatus.connected ? (
            <button
              type="button"
              onClick={handleDisconnectClick}
              className="min-h-[44px] px-4 py-2 rounded-full bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer btn-pastel-spring"
            >
              <X className="w-4 h-4" />
              Putuskan Printer
            </button>
          ) : (
            <button
              type="button"
              disabled={connecting}
              onClick={handleConnectClick}
              className="min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-[0_8px_18px_rgba(125,211,252,0.32)] disabled:opacity-60 btn-pastel-spring"
            >
              {connecting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Bluetooth className="w-4 h-4" />
              )}
              {connecting ? 'Menyambungkan...' : 'Connect Printer'}
            </button>
          )}
        </div>
      </div>

      {previewSampleOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewSampleOpen(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.3)] animate-pastel-pop">
            <div className="sticky top-0 z-10 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-4 sm:px-5 py-3.5 sm:py-4 border-b border-sky-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-base font-extrabold text-[#1E293B]">
                  Preview Format Struk Kasir
                </h3>
                <p className="text-xs text-[#475569]">
                  Fallback cetak browser / simulasi untuk perangkat non-Bluetooth
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSampleOpen(false)}
                aria-label="Tutup preview struk"
                className="w-10 h-10 rounded-full bg-white/85 hover:bg-white border border-sky-200 flex items-center justify-center text-[#1E293B] cursor-pointer shrink-0 btn-pastel-spring"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 space-y-4">
              <pre className="bg-[#F8FAFC] border border-sky-100 rounded-2xl p-3.5 sm:p-4 text-[11px] sm:text-xs font-mono text-[#1E293B] whitespace-pre-wrap break-words overflow-x-auto leading-relaxed">
                {sampleLines.join('\n')}
              </pre>
              <div className="flex flex-wrap gap-2.5 justify-end">
                <button
                  type="button"
                  onClick={() => triggerHiddenIframePrint(sampleLines, 'Contoh Struk Toko')}
                  className="min-h-[44px] px-4 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] border border-sky-300 text-[#1E293B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer btn-pastel-spring"
                >
                  <Printer className="w-4 h-4" />
                  Cetak Test Browser
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewSampleOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-full bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-sky-200 text-[#1E293B] text-xs font-bold cursor-pointer btn-pastel-spring"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

interface OrderDetailModalProps {
  order: SalesOrderRecord | null;
  storeName: string;
  mode: 'incoming' | 'history';
  printing?: boolean;
  onClose: () => void;
  onPrintOrder?: (order: SalesOrderRecord) => void;
}

const OrderDetailModal: React.FC<OrderDetailModalProps> = ({
  order,
  storeName,
  mode,
  printing = false,
  onClose,
  onPrintOrder,
}) => {
  if (!order) return null;

  const totalItems = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.3)] animate-pastel-pop">
        <div className="sticky top-0 z-10 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-5 sm:px-6 py-4 border-b border-sky-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#0369A1]">
              {mode === 'incoming' ? 'Review Orderan Masuk' : 'Detail History Orderan'} ·{' '}
              {storeName}
            </p>
            <h3 className="font-display text-lg font-extrabold text-[#1E293B] truncate">
              {order.customerName || 'Konsumen Toko'} ({order.receiptNumber})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail order"
            className="w-10 h-10 rounded-full bg-white/85 hover:bg-white border border-sky-200 flex items-center justify-center text-[#1E293B] cursor-pointer shrink-0 btn-pastel-spring"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Identitas & Timestamp 24 Jam */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F0F9FF] border border-sky-200 rounded-2xl p-4 text-xs sm:text-sm">
            <div className="space-y-1.5">
              <p className="text-[#475569] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#0284C7]" />
                Nama Konsumen
              </p>
              <p className="font-bold text-[#1E293B]">{order.customerName || 'Konsumen Toko'}</p>
              {order.whatsappNumber && (
                <p className="text-xs text-[#475569] flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="font-mono">{order.whatsappNumber}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <p className="text-[#475569] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#0284C7]" />
                Waktu Order Masuk (24 Jam)
              </p>
              <p className="font-mono font-bold text-[#0369A1] tabular-nums">
                {format24HourDateTime(order.createdAt)}
              </p>
              {order.status === 'printed' && (
                <p className="text-xs text-emerald-700 font-semibold tabular-nums">
                  Dicetak: {format24HourDateTime(order.printedAt || order.createdAt)}
                  {order.printerName ? ` · ${order.printerName}` : ''}
                </p>
              )}
            </div>
          </div>

          {order.note && (
            <div className="rounded-2xl bg-[#FFFDF5] border border-[#FDE68A] p-3.5 text-xs sm:text-sm text-[#78350F] flex items-start gap-2.5">
              <FileText className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#78350F]">Catatan Konsumen:</p>
                <p className="mt-0.5 text-[#92400E]">{order.note}</p>
              </div>
            </div>
          )}

          {/* Rincian Item */}
          <div className="space-y-2.5">
            <h4 className="font-display text-sm font-extrabold text-[#1E293B] flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#0284C7]" />
              Rincian Barang ({totalItems} item)
            </h4>

            <div className="rounded-2xl border border-sky-100 divide-y divide-sky-100 overflow-hidden">
              {order.items.map((item, idx) => (
                <div
                  key={`${item.productId}-${idx}`}
                  className="p-3.5 flex items-center justify-between gap-3 bg-white"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0284C7]">{item.brand}</p>
                    <p className="text-sm font-bold text-[#1E293B] truncate">
                      {item.productName}
                      {item.variant ? ` (${item.variant})` : ''}
                    </p>
                    <p className="text-xs text-[#475569] font-mono tabular-nums mt-0.5">
                      {item.quantity} x {formatRupiah(item.unitPrice)}
                    </p>
                  </div>
                  <p className="font-mono text-sm font-extrabold text-[#0369A1] tabular-nums shrink-0">
                    {formatRupiah(item.lineTotal)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Ringkasan Biaya */}
          <div className="rounded-2xl bg-[#F8FAFC] border border-sky-100 p-4 space-y-2 text-sm">
            <div className="flex items-center justify-between text-[#475569]">
              <span>Subtotal Barang</span>
              <span className="font-mono font-semibold tabular-nums text-[#1E293B]">
                {formatRupiah(order.subtotalAmount)}
              </span>
            </div>
            {order.priorityFee > 0 && (
              <div className="flex items-center justify-between text-[#92400E]">
                <span>Biaya Orderan Prioritas</span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatRupiah(order.priorityFee)}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-sky-100 flex items-center justify-between">
              <span className="font-bold text-[#1E293B]">Total Transaksi</span>
              <span className="font-mono text-lg font-extrabold text-[#0369A1] tabular-nums">
                {formatRupiah(order.totalAmount)}
              </span>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2 rounded-full border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#1E293B] text-sm font-bold cursor-pointer btn-pastel-spring"
            >
              Tutup
            </button>
            {mode === 'incoming' && onPrintOrder && (
              <button
                type="button"
                disabled={printing}
                onClick={() => onPrintOrder(order)}
                className="min-h-[44px] px-6 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_8px_18px_rgba(125,211,252,0.32)] btn-pastel-spring"
              >
                {printing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Printer className="w-4 h-4" />
                )}
                {printing ? 'Memproses...' : 'Cetak Struk'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface FallbackReceiptModalProps {
  order: SalesOrderRecord | null;
  storeName: string;
  reasonMessage: string;
  receiptLines: string[];
  completing: boolean;
  onClose: () => void;
  onConfirmBrowserPrint: () => void;
  onConfirmSimulation: () => void;
}

const FallbackReceiptModal: React.FC<FallbackReceiptModalProps> = ({
  order,
  storeName,
  reasonMessage,
  receiptLines,
  completing,
  onClose,
  onConfirmBrowserPrint,
  onConfirmSimulation,
}) => {
  if (!order) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && !completing) onClose();
      }}
    >
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92dvh] overflow-y-auto border border-sky-200 shadow-[0_24px_60px_rgba(148,163,184,0.3)] animate-pastel-pop">
        <div className="sticky top-0 z-10 bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] px-4 sm:px-5 py-3.5 sm:py-4 border-b border-sky-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
              Preview &amp; Cetak Struk Cadangan
            </h3>
            <p className="text-xs text-[#475569] truncate">
              {storeName} · Order {order.receiptNumber}
            </p>
          </div>
          <button
            type="button"
            disabled={completing}
            onClick={onClose}
            aria-label="Tutup modal cetak cadangan"
            className="w-10 h-10 rounded-full bg-white/85 hover:bg-white border border-sky-200 flex items-center justify-center text-[#1E293B] cursor-pointer shrink-0 btn-pastel-spring"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className="rounded-2xl bg-[#FFFDF5] border border-[#FDE68A] p-3.5 text-xs text-[#92400E] leading-relaxed">
            {reasonMessage}
          </div>

          <pre className="bg-[#F8FAFC] border border-sky-100 rounded-2xl p-3.5 sm:p-4 text-[11px] sm:text-xs font-mono text-[#1E293B] whitespace-pre-wrap break-words overflow-x-auto leading-relaxed">
            {receiptLines.join('\n')}
          </pre>

          <p className="text-xs text-[#475569]">
            Pilih salah satu metode cetak di bawah ini untuk menyelesaikan orderan{' '}
            <strong className="text-[#1E293B]">{order.customerName}</strong> dan memindahkannya ke{' '}
            <strong className="text-[#1E293B]">History Orderan</strong>:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={completing}
              onClick={onConfirmBrowserPrint}
              className="min-h-[46px] px-4 py-2.5 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_8px_18px_rgba(125,211,252,0.32)] btn-pastel-spring"
            >
              {completing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Printer className="w-4 h-4" />
              )}
              Cetak via Browser
            </button>
            <button
              type="button"
              disabled={completing}
              onClick={onConfirmSimulation}
              className="min-h-[46px] px-4 py-2.5 rounded-full bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 btn-pastel-spring"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              Konfirmasi Simulasi Struk
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface StaffIncomingOrdersViewProps {
  store: StorePublicInfo;
  orders: SalesOrderRecord[];
  loading: boolean;
  mode?: 'regular' | 'priority';
  trialBadgeEnabled?: boolean;
  onRefresh: () => void;
  onOrderPrinted: (printedOrder: SalesOrderRecord, noticeText: string) => void;
  onNotice?: (notice: NoticePayload) => void;
  staffToken?: string | null;
}

export const StaffIncomingOrdersView: React.FC<StaffIncomingOrdersViewProps> = ({
  store,
  orders,
  loading,
  mode = 'regular',
  trialBadgeEnabled = false,
  onRefresh,
  onOrderPrinted,
  onNotice,
  staffToken,
}) => {
  const isPriorityView = mode === 'priority';
  const [reviewOrder, setReviewOrder] = useState<SalesOrderRecord | null>(null);
  const [printingReceipt, setPrintingReceipt] = useState<string | null>(null);
  const [fallbackState, setFallbackState] = useState<{
    order: SalesOrderRecord;
    reasonMessage: string;
    receiptLines: string[];
  } | null>(null);
  const [completingFallback, setCompletingFallback] = useState(false);

  const finalizeOrderPrinted = async (
    order: SalesOrderRecord,
    printerName: string,
    successText: string
  ) => {
    const updated = await dataRepository.markOrderAsPrinted(store.id, order.receiptNumber, {
      printerName,
      staffToken: staffToken || undefined,
      orderFallback: order,
    });
    const finalRecord: SalesOrderRecord = updated || {
      ...order,
      storeId: store.id,
      store_id: store.id,
      status: 'printed',
      printedAt: new Date().toISOString(),
      printerName,
    };
    setReviewOrder((prev) => (prev?.receiptNumber === order.receiptNumber ? null : prev));
    setFallbackState(null);
    onOrderPrinted(finalRecord, successText);
  };

  const handlePrintOrderClick = async (order: SalesOrderRecord) => {
    setPrintingReceipt(order.receiptNumber);
    try {
      const payload = salesOrderToReceiptPayload(order, store.name);
      const printRes = await connectAndPrintBluetoothReceipt(payload);

      if (printRes.ok && printRes.mode === 'bluetooth') {
        await finalizeOrderPrinted(
          order,
          printRes.deviceName || 'Printer Bluetooth',
          `${printRes.message} Order ${order.receiptNumber} dipindahkan ke History Orderan.`
        );
        return;
      }

      // Open graceful fallback preview & browser/simulation print modal
      setFallbackState({
        order,
        reasonMessage: printRes.message,
        receiptLines: printRes.receiptLines,
      });
    } catch (err: any) {
      onNotice?.({
        type: 'err',
        text: err?.message || 'Terjadi kendala saat menyiapkan cetak struk.',
      });
    } finally {
      setPrintingReceipt(null);
    }
  };

  const handleFallbackBrowserPrint = async () => {
    if (!fallbackState) return;
    setCompletingFallback(true);
    try {
      triggerHiddenIframePrint(
        fallbackState.receiptLines,
        `Struk ${fallbackState.order.receiptNumber}`
      );
      await finalizeOrderPrinted(
        fallbackState.order,
        'Cetak Browser',
        `Struk ${fallbackState.order.receiptNumber} dicetak melalui browser dan dipindahkan ke History Orderan.`
      );
    } finally {
      setCompletingFallback(false);
    }
  };

  const handleFallbackSimulationConfirm = async () => {
    if (!fallbackState) return;
    setCompletingFallback(true);
    try {
      await finalizeOrderPrinted(
        fallbackState.order,
        'Simulasi Struk Digital',
        `Order ${fallbackState.order.receiptNumber} dikonfirmasi (Simulasi Struk) dan dipindahkan ke History Orderan.`
      );
    } finally {
      setCompletingFallback(false);
    }
  };

  return (
    <section
      className={`relative rounded-3xl border p-5 sm:p-6 space-y-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)] ${
        isPriorityView ? 'bg-[#FFFDF5] border-[#FDE68A]' : 'bg-white/95 border-sky-200'
      }`}
    >
      <TrialInfoBadge
        enabled={trialBadgeEnabled}
        featureKey={isPriorityView ? 'staff_priority_orders' : 'staff_incoming_orders'}
        positionClass="top-3 right-3"
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-8">
        <div className="flex items-start gap-3">
          <span
            className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
              isPriorityView
                ? 'bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]'
                : 'bg-[#E0F2FE] border-sky-200 text-[#0284C7]'
            }`}
          >
            {isPriorityView ? <Sparkles className="w-5 h-5" /> : <Inbox className="w-5 h-5" />}
          </span>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
              {isPriorityView ? `Orderan Prioritas · ${store.name}` : `Orderan Masuk · ${store.name}`}
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
              {isPriorityView ? (
                <>
                  Pesanan jalur <strong>Orderan Prioritas</strong> (+Rp 10.000) dari konsumen toko ini.
                  Siapkan lebih cepat lalu cetak struk untuk pindah ke <strong>History Orderan</strong>.
                </>
              ) : (
                <>
                  Daftar pesanan aktif dari konsumen toko ini. Setelah cetak struk selesai, pesanan
                  otomatis berpindah ke <strong>History Orderan</strong>.
                </>
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={onRefresh}
          className="min-h-[44px] px-4 py-2 rounded-full bg-[#F0F9FF] border border-sky-200 hover:bg-[#E0F2FE] text-[#1E293B] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer self-start sm:self-auto disabled:opacity-60 btn-pastel-spring"
        >
          <RefreshCw className={`w-4 h-4 text-[#0284C7] ${loading ? 'animate-spin' : ''}`} />
          Muat Ulang ({orders.length})
        </button>
      </div>

      {loading && orders.length === 0 ? (
        <div className="rounded-2xl border border-sky-100 bg-[#F0F9FF]/60 p-10 text-center space-y-2">
          <Loader2 className="w-7 h-7 animate-spin text-[#0284C7] mx-auto" />
          <p className="text-sm text-[#475569]">
            {isPriorityView ? 'Memuat daftar orderan prioritas...' : 'Memuat daftar orderan masuk...'}
          </p>
        </div>
      ) : orders.length === 0 ? (
        <div
          className={`rounded-2xl border-2 border-dashed p-10 text-center space-y-2 ${
            isPriorityView
              ? 'border-[#FDE68A] bg-[#FEF9C3]/40'
              : 'border-sky-200 bg-[#F0F9FF]/60'
          }`}
        >
          {isPriorityView ? (
            <Sparkles className="w-10 h-10 text-[#D97706] mx-auto" />
          ) : (
            <Package className="w-10 h-10 text-[#38BDF8] mx-auto" />
          )}
          <p className="font-display font-bold text-[#1E293B] text-base">
            {isPriorityView
              ? 'Belum ada orderan prioritas saat ini'
              : 'Belum ada orderan masuk saat ini'}
          </p>
          <p className="text-xs sm:text-sm text-[#475569] max-w-md mx-auto">
            {isPriorityView ? (
              <>
                Saat konsumen memesan lewat menu atau barcode <strong>Orderan Prioritas</strong>,
                pesanan akan langsung masuk ke antrean ini secara otomatis.
              </>
            ) : (
              <>
                Saat konsumen mengirim pesanan melalui tombol <strong>Submit Order</strong>, pesanan akan
                langsung tampil di sini secara otomatis.
              </>
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const itemCount = order.items.reduce((sum, it) => sum + it.quantity, 0);
            const isPrintingThis = printingReceipt === order.receiptNumber;
            return (
              <article
                key={order.receiptNumber}
                className={`rounded-2xl border p-4 sm:p-5 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  order.isPriorityOrder
                    ? 'border-[#FDE68A] bg-[#FFFDF5] hover:bg-white'
                    : 'border-sky-200 bg-[#F8FAFC] hover:bg-white'
                }`}
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1E293B]">
                      {order.customerName || 'Konsumen Toko'}
                    </h3>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-mono font-bold text-[#0369A1] tabular-nums">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      {format24HourTime(order.createdAt)} WIB
                    </span>
                    {order.isPriorityOrder && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs font-bold text-[#92400E] bg-[#FEF3C7] border border-[#FDE68A] px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          Orderan Prioritas
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#475569]">
                    <span className="font-mono text-slate-500">{order.receiptNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{itemCount} barang</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-extrabold text-[#0369A1] tabular-nums">
                      {formatRupiah(order.totalAmount)}
                    </span>
                  </div>

                  {order.note && (
                    <p className="text-xs text-[#475569] line-clamp-1">
                      Catatan: {order.note}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setReviewOrder(order)}
                    className="min-h-[44px] px-4 py-2 rounded-full bg-white border border-sky-200 hover:bg-[#F0F9FF] text-[#1E293B] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer btn-pastel-spring"
                  >
                    <Eye className="w-4 h-4 text-[#0284C7]" />
                    Review Orderan
                  </button>

                  <button
                    type="button"
                    disabled={isPrintingThis}
                    onClick={() => handlePrintOrderClick(order)}
                    className="min-h-[44px] px-5 py-2 rounded-full bg-gradient-to-r from-[#BAE6FD] via-[#7DD3FC] to-[#A7F3D0] hover:brightness-[1.03] border border-sky-300 text-[#1E293B] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-[0_8px_18px_rgba(125,211,252,0.32)] disabled:opacity-60 btn-pastel-spring"
                  >
                    {isPrintingThis ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Printer className="w-4 h-4" />
                    )}
                    {isPrintingThis ? 'Mencetak...' : 'Cetak Struk'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <OrderDetailModal
        order={reviewOrder}
        storeName={store.name}
        mode="incoming"
        printing={Boolean(reviewOrder && printingReceipt === reviewOrder.receiptNumber)}
        onClose={() => setReviewOrder(null)}
        onPrintOrder={handlePrintOrderClick}
      />

      <FallbackReceiptModal
        order={fallbackState?.order || null}
        storeName={store.name}
        reasonMessage={fallbackState?.reasonMessage || ''}
        receiptLines={fallbackState?.receiptLines || []}
        completing={completingFallback}
        onClose={() => setFallbackState(null)}
        onConfirmBrowserPrint={handleFallbackBrowserPrint}
        onConfirmSimulation={handleFallbackSimulationConfirm}
      />
    </section>
  );
};

interface StaffOrderHistoryViewProps {
  store: StorePublicInfo;
  staffToken?: string | null;
  refreshSignal?: number;
  trialBadgeEnabled?: boolean;
  onNotice?: (notice: NoticePayload) => void;
}

const PERIOD_LABELS: Array<{ id: OrderHistoryPeriod; label: string }> = [
  { id: 'daily', label: 'Harian' },
  { id: 'weekly', label: 'Mingguan' },
  { id: 'monthly', label: 'Bulanan' },
];

export const StaffOrderHistoryView: React.FC<StaffOrderHistoryViewProps> = ({
  store,
  staffToken,
  refreshSignal = 0,
  trialBadgeEnabled = false,
  onNotice,
}) => {
  const [period, setPeriod] = useState<OrderHistoryPeriod>('daily');
  const [orders, setOrders] = useState<SalesOrderRecord[]>([]);
  const [summary, setSummary] = useState<{ count: number; totalRevenue: number }>({
    count: 0,
    totalRevenue: 0,
  });
  const [loading, setLoading] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<SalesOrderRecord | null>(null);

  const loadHistory = useCallback(
    async (selectedPeriod: OrderHistoryPeriod) => {
      setLoading(true);
      try {
        const res = await dataRepository.listOrderHistory(store.id, {
          period: selectedPeriod,
          staffToken: staffToken || undefined,
        });
        setOrders(res.orders);
        setSummary(res.summary);
      } catch (err: any) {
        onNotice?.({
          type: 'err',
          text: err?.message || 'Gagal memuat arsip history orderan.',
        });
      } finally {
        setLoading(false);
      }
    },
    [onNotice, staffToken, store.id]
  );

  useEffect(() => {
    loadHistory(period);
  }, [loadHistory, period, refreshSignal]);

  return (
    <section className="relative bg-white/95 rounded-3xl border border-sky-200 p-5 sm:p-6 space-y-5 shadow-[0_14px_36px_rgba(148,163,184,0.16)]">
      <TrialInfoBadge
        enabled={trialBadgeEnabled}
        featureKey="staff_order_history"
        positionClass="top-3 right-3"
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pr-8">
        <div className="flex items-start gap-3">
          <span className="w-11 h-11 rounded-2xl bg-[#E0F2FE] border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
            <History className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1E293B]">
              History Orderan · {store.name}
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
              Arsip internal pesanan yang sudah dicetak struknya. Klik baris mana saja untuk melihat
              detail item dan jam 24 jam lengkap.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl sm:rounded-full bg-[#F0F9FF] border border-sky-200 max-w-full">
            {PERIOD_LABELS.map((item) => {
              const active = period === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPeriod(item.id)}
                  className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap btn-pastel-spring ${
                    active
                      ? 'bg-[#7DD3FC] text-[#1E293B] shadow-xs'
                      : 'text-[#475569] hover:text-[#1E293B]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => loadHistory(period)}
            aria-label="Muat ulang history orderan"
            className="min-h-[44px] px-3.5 py-2 rounded-full bg-[#F0F9FF] border border-sky-200 hover:bg-[#E0F2FE] text-[#1E293B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 btn-pastel-spring"
          >
            <RefreshCw className={`w-4 h-4 text-[#0284C7] ${loading ? 'animate-spin' : ''}`} />
            Segarkan
          </button>
        </div>
      </div>

      {/* Ringkasan Periode */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#475569]">Jumlah Orderan ({PERIOD_LABELS.find((p) => p.id === period)?.label})</p>
            <p className="font-mono text-2xl sm:text-3xl font-extrabold text-[#0369A1] tabular-nums mt-1">
              {summary.count}
            </p>
          </div>
          <span className="w-11 h-11 rounded-2xl bg-white border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </span>
        </div>

        <div className="rounded-2xl bg-[#ECFDF5] border border-emerald-200 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-emerald-800/80">Total Nilai Transaksi</p>
            <p className="font-mono text-2xl sm:text-3xl font-extrabold text-emerald-800 tabular-nums mt-1">
              {formatRupiah(summary.totalRevenue)}
            </p>
          </div>
          <span className="w-11 h-11 rounded-2xl bg-white border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </span>
        </div>
      </div>

      {loading && orders.length === 0 ? (
        <div className="rounded-2xl border border-sky-100 bg-[#F0F9FF]/60 p-10 text-center space-y-2">
          <Loader2 className="w-7 h-7 animate-spin text-[#0284C7] mx-auto" />
          <p className="text-sm text-[#475569]">Memuat history orderan...</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-sky-200 bg-[#F0F9FF]/60 p-10 text-center space-y-2">
          <History className="w-10 h-10 text-[#38BDF8] mx-auto" />
          <p className="font-display font-bold text-[#1E293B] text-base">
            Belum ada orderan selesai cetak pada periode ini
          </p>
          <p className="text-xs sm:text-sm text-[#475569] max-w-md mx-auto">
            Orderan dari tab <strong>Orderan Masuk</strong> yang sudah selesai dicetak struknya akan
            otomatis masuk ke arsip ini.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-sky-200 divide-y divide-sky-100 overflow-hidden">
          {orders.map((order) => {
            const itemCount = order.items.reduce((sum, it) => sum + it.quantity, 0);
            const displayTime = format24HourTime(order.printedAt || order.createdAt);
            return (
              <button
                key={order.receiptNumber}
                type="button"
                onClick={() => setSelectedOrder(order)}
                className="w-full text-left px-4 sm:px-5 py-3.5 bg-white hover:bg-[#F0F9FF]/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-mono text-xs sm:text-sm font-extrabold text-[#0369A1] tabular-nums inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      {displayTime}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-display text-sm sm:text-base font-bold text-[#1E293B] truncate">
                      {order.customerName || 'Konsumen Toko'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#475569]">
                    <span className="font-mono">{order.receiptNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{itemCount} barang</span>
                    {order.printerName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{order.printerName}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="font-mono text-sm sm:text-base font-extrabold text-[#0369A1] tabular-nums">
                    {formatRupiah(order.totalAmount)}
                  </span>
                  <span className="text-xs font-bold text-[#0284C7]">Lihat Detail →</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <OrderDetailModal
        order={selectedOrder}
        storeName={store.name}
        mode="history"
        onClose={() => setSelectedOrder(null)}
      />
    </section>
  );
};
