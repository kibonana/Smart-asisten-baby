import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Bluetooth,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  Printer,
  Receipt,
  ShoppingBag,
  Trash2,
  User,
} from 'lucide-react';
import { formatRupiah, PRIORITY_ORDER_FEE } from '../constants/categories';
import type { CartItem, CustomerOrderInfo, StorePublicInfo } from '../types';
import { saveDeviceSaleOrder } from '../storage/deviceStoreDb';
import { connectAndPrintBluetoothReceipt } from '../utils/bluetoothPrinter';
import { ProductVisual } from './ProductVisual';

interface CheckoutReceiptViewProps {
  store: StorePublicInfo;
  sessionId?: string;
  cartItems: CartItem[];
  customerInfo: CustomerOrderInfo | null;
  isPriorityOrderDefault?: boolean;
  onSaveCustomerInfo: (info: CustomerOrderInfo) => void;
  onUpdateQuantity: (productId: number, delta: number) => void;
  onRemoveItem: (productId: number) => void;
  onAddMoreProducts: () => void;
  onCompleteToRating: () => void;
}

type PrintPhase = 'review' | 'connecting' | 'cancelled' | 'printing';

function generateReceiptNumber(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const rand = Math.floor(100 + Math.random() * 900);
  return `SBA-${hh}${mm}${ss}-${rand}`;
}

export const CheckoutReceiptView: React.FC<CheckoutReceiptViewProps> = ({
  store,
  sessionId = '',
  cartItems,
  customerInfo,
  isPriorityOrderDefault = false,
  onSaveCustomerInfo,
  onUpdateQuantity,
  onRemoveItem,
  onAddMoreProducts,
  onCompleteToRating,
}) => {
  const [nameInput, setNameInput] = useState(customerInfo?.customerName || '');
  const [whatsappInput, setWhatsappInput] = useState(customerInfo?.whatsappNumber || '');
  const [biodataError, setBiodataError] = useState('');
  const [editingBiodata, setEditingBiodata] = useState(!customerInfo);
  const [isPriorityOrder, setIsPriorityOrder] = useState<boolean>(isPriorityOrderDefault);

  const [printPhase, setPrintPhase] = useState<PrintPhase>('review');
  const [statusMessage, setStatusMessage] = useState('');
  const [printerName, setPrinterName] = useState('');
  const [countdown, setCountdown] = useState<number>(4);
  const receiptNumber = useMemo(() => generateReceiptNumber(), []);
  const createdAt = useMemo(() => new Date(), []);
  const redirectDoneRef = useRef(false);
  const recordedSaleRef = useRef(false);

  useEffect(() => {
    if (isPriorityOrderDefault) {
      setIsPriorityOrder(true);
    }
  }, [isPriorityOrderDefault]);

  useEffect(() => {
    if (customerInfo) {
      setNameInput(customerInfo.customerName);
      setWhatsappInput(customerInfo.whatsappNumber);
      setEditingBiodata(false);
    } else {
      setEditingBiodata(true);
    }
  }, [customerInfo]);

  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const itemsSubtotal = cartItems.reduce(
    (sum, item) => sum + item.product.storePrice * item.quantity,
    0
  );
  const priorityFee = cartItems.length > 0 && isPriorityOrder ? PRIORITY_ORDER_FEE : 0;
  const totalAmount = itemsSubtotal + priorityFee;

  // Automatic 4-second countdown to Rating page while printing animation is active
  useEffect(() => {
    if (printPhase !== 'printing') return;
    redirectDoneRef.current = false;
    setCountdown(4);

    const interval = setInterval(() => {
      setCountdown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);

    const timer = setTimeout(() => {
      if (!redirectDoneRef.current) {
        redirectDoneRef.current = true;
        onCompleteToRating();
      }
    }, 4000);

    return () => {
      clearInterval(interval);
      clearTimeout(timer);
    };
  }, [printPhase, onCompleteToRating]);

  const handleBiodataSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanWa = whatsappInput.replace(/[^\d+]/g, '').trim();

    if (cleanName.length < 2) {
      setBiodataError('Nama konsumen wajib diisi.');
      return;
    }
    if (cleanWa.length < 8) {
      setBiodataError('Masukkan nomor WhatsApp yang valid (minimal 8 angka).');
      return;
    }

    setBiodataError('');
    onSaveCustomerInfo({
      customerName: cleanName,
      whatsappNumber: cleanWa,
    });
    setEditingBiodata(false);
  };

  const persistCompletedSale = () => {
    if (recordedSaleRef.current || cartItems.length === 0) return;
    recordedSaleRef.current = true;

    const payload = {
      storeId: store.id,
      receiptNumber,
      sessionId,
      customerName: customerInfo?.customerName || '',
      whatsappNumber: customerInfo?.whatsappNumber || '',
      subtotalAmount: itemsSubtotal,
      priorityFee,
      totalAmount,
      isPriorityOrder: priorityFee > 0,
      createdAt: new Date().toISOString(),
      items: cartItems.map((item) => ({
        productId: item.product.id,
        productName: item.product.name,
        brand: (item.product.brand || '').trim() || 'Tanpa Merek',
        categorySlug: item.product.categorySlug,
        quantity: item.quantity,
        unitPrice: item.product.storePrice,
        lineTotal: item.product.storePrice * item.quantity,
      })),
    };

    saveDeviceSaleOrder(payload).catch(() => {});

    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      fetch('/api/orders/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => {});
    }
  };

  const startPrintingTransition = (msg: string, devName?: string) => {
    persistCompletedSale();
    setStatusMessage(msg);
    setPrinterName(devName || '');
    setPrintPhase('printing');
  };

  const handleCetakStruk = async () => {
    if (cartItems.length === 0 || !customerInfo) return;
    setPrintPhase('connecting');
    setStatusMessage('Menyambungkan ke printer Bluetooth yang aktif...');

    const res = await connectAndPrintBluetoothReceipt({
      receiptNumber,
      storeName: store.name,
      customerName: customerInfo.customerName,
      whatsappNumber: customerInfo.whatsappNumber,
      createdAt,
      items: cartItems,
      subtotalAmount: itemsSubtotal,
      priorityFee,
      totalAmount,
    });

    if (res.mode === 'bluetooth') {
      startPrintingTransition(res.message, res.deviceName);
      return;
    }

    if (res.mode === 'cancelled') {
      setStatusMessage(res.message);
      setPrintPhase('cancelled');
      return;
    }

    startPrintingTransition(res.message);
  };

  // STEP 1: Consumer Biodata Form (Nama Konsumen + Nomor WhatsApp -> Order Sekarang)
  if (editingBiodata || !customerInfo) {
    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onAddMoreProducts}
            className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#EBF3FE] hover:bg-[#DCEAFE] border border-sky-200 text-[#1D63DC] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Katalog
          </button>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
              Biodata Konsumen
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              {store.name} · {totalItems} produk siap dipesan
            </p>
          </div>
        </div>

        <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm">
          <div className="mb-6">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
              Isi Data Pemesan Sebelum Order
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Masukkan nama dan nomor WhatsApp Anda agar pegawai toko dapat memberi info saat barang
              selesai disiapkan.
            </p>
          </div>

          <form onSubmit={handleBiodataSubmit} className="space-y-4">
            {biodataError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                {biodataError}
              </div>
            )}

            <div>
              <label
                htmlFor="biodata-nama"
                className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5"
              >
                Nama Konsumen
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="biodata-nama"
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Contoh: Ibu Rina"
                  className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm sm:text-base"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="biodata-whatsapp"
                className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5"
              >
                Nomor WhatsApp
              </label>
              <div className="relative">
                <MessageCircle className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="biodata-whatsapp"
                  type="tel"
                  inputMode="tel"
                  value={whatsappInput}
                  onChange={(e) => setWhatsappInput(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 font-mono text-sm sm:text-base"
                  required
                />
              </div>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setIsPriorityOrder((prev) => !prev)}
                className={`w-full min-h-[52px] px-4 py-3 rounded-2xl border text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  isPriorityOrder
                    ? 'bg-sky-50 border-[#1D63DC]'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">
                    Orderan Prioritas
                  </p>
                  <p className="text-xs text-slate-600">
                    Biaya tambahan persiapan lebih cepat · masuk ke rincian &amp; struk belanja
                  </p>
                </div>
                <span className="font-mono text-xs sm:text-sm font-bold text-[#0F4C81] tabular-nums shrink-0">
                  {isPriorityOrder ? `+${formatRupiah(PRIORITY_ORDER_FEE)}` : 'Aktifkan (+Rp 10.000)'}
                </span>
              </button>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full min-h-[52px] px-6 py-3.5 rounded-2xl bg-[#1D63DC] hover:bg-[#1754BE] text-white font-bold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
              >
                <ShoppingBag className="w-5 h-5 shrink-0" />
                <span>Order Sekarang</span>
              </button>
            </div>
          </form>
        </section>
      </main>
    );
  }

  if (printPhase === 'connecting') {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <section className="bg-white rounded-3xl border border-sky-200 p-8 sm:p-12 text-center shadow-sm">
          <div className="w-20 h-20 rounded-3xl bg-[#EBF3FE] border border-sky-200 flex items-center justify-center mx-auto mb-6">
            <Bluetooth className="w-10 h-10 text-[#1D63DC]" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mb-3">
            Menghubungkan ke Printer Bluetooth
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-md mx-auto mb-6">
            Memeriksa printer Bluetooth yang sedang menyala untuk mencetak struk belanja Anda secara
            otomatis.
          </p>
          <div className="inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm font-medium text-slate-700">
            <Loader2 className="w-4 h-4 text-[#1D63DC] animate-spin" />
            <span>{statusMessage}</span>
          </div>
        </section>
      </main>
    );
  }

  if (printPhase === 'cancelled') {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <section className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 text-center shadow-sm space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
            <Bluetooth className="w-8 h-8 text-amber-700" />
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mb-2">
              Printer Bluetooth Belum Terpilih
            </h1>
            <p className="text-sm sm:text-base text-slate-600 max-w-lg mx-auto">
              {statusMessage}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg mx-auto">
            <button
              type="button"
              onClick={handleCetakStruk}
              className="min-h-[48px] px-5 py-3 rounded-2xl bg-[#1D63DC] hover:bg-[#1754BE] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Bluetooth className="w-4 h-4 shrink-0" />
              Sambungkan Bluetooth Lagi
            </button>
            <button
              type="button"
              onClick={() =>
                startPrintingTransition('Struk belanja digital disiapkan untuk pegawai toko.')
              }
              className="min-h-[48px] px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0" />
              Lanjut Cetak Struk Digital
            </button>
          </div>
          <button
            type="button"
            onClick={() => setPrintPhase('review')}
            className="text-sm font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer"
          >
            Kembali ke Rincian Total Belanja
          </button>
        </section>
      </main>
    );
  }

  if (printPhase === 'printing') {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <section className="bg-white rounded-3xl border border-emerald-200 p-6 sm:p-10 text-center shadow-sm space-y-6">
          {/* Animated Thermal Printer + Sliding Receipt Paper */}
          <div className="relative mx-auto w-56 pt-2 pb-1 flex flex-col items-center">
            <div className="w-44 h-16 rounded-2xl bg-[#0F2744] border border-slate-700 flex items-center justify-between px-4 shadow-md z-10">
              <div className="flex items-center gap-2 text-white">
                <Printer className="w-5 h-5 text-sky-300" />
                <span className="text-xs font-semibold tracking-wide">
                  {printerName ? printerName.slice(0, 14) : 'Thermal POS'}
                </span>
              </div>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>

            {/* Paper slot */}
            <div className="w-36 h-2 bg-slate-800 rounded-b-md z-10" />

            {/* Animated Receipt emerging from printer slot */}
            <div className="w-36 overflow-hidden pt-0.5">
              <motion.div
                initial={{ y: -72, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                className="bg-[#FFFDF7] border border-slate-200 border-t-0 rounded-b-xl px-3.5 py-3 text-left shadow-sm"
              >
                <p className="text-[10px] font-bold text-slate-800 text-center truncate">
                  {store.name}
                </p>
                <p className="text-[9px] font-mono text-slate-500 text-center">
                  {receiptNumber}
                </p>
                <p className="text-[9px] text-slate-700 text-center truncate mb-2">
                  {customerInfo.customerName} · {customerInfo.whatsappNumber}
                </p>
                <div className="border-t border-dashed border-slate-300 pt-1.5 space-y-1">
                  {cartItems.slice(0, 3).map((item) => (
                    <div
                      key={item.product.id}
                      className="flex items-center justify-between gap-2 text-[9px] text-slate-700"
                    >
                      <span className="truncate">
                        {item.quantity}x {item.product.name}
                      </span>
                      <span className="font-mono tabular-nums shrink-0">
                        {formatRupiah(item.product.storePrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                  {cartItems.length > 3 && (
                    <p className="text-[9px] text-slate-500">
                      +{cartItems.length - 3} produk lainnya
                    </p>
                  )}
                  {priorityFee > 0 && (
                    <div className="flex items-center justify-between gap-2 text-[9px] font-semibold text-[#0F4C81] pt-0.5">
                      <span className="truncate">Orderan Prioritas</span>
                      <span className="font-mono tabular-nums shrink-0">
                        {formatRupiah(priorityFee)}
                      </span>
                    </div>
                  )}
                </div>
                <div className="border-t border-dashed border-slate-300 mt-2 pt-1.5 flex items-center justify-between text-[10px] font-bold text-slate-900">
                  <span>TOTAL</span>
                  <span className="font-mono tabular-nums">{formatRupiah(totalAmount)}</span>
                </div>
              </motion.div>
            </div>
          </div>

          <div className="space-y-3 max-w-xl mx-auto">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-emerald-700">
              <Bluetooth className="w-4 h-4 shrink-0" />
              <span>{statusMessage || 'Sedang mencetak struk belanja...'}</span>
            </div>

            <h1
              className="font-display text-2xl sm:text-3xl font-bold text-slate-900 leading-snug"
              style={{ textWrap: 'balance' }}
            >
              Silahkan serahkan struk belanja ke pegawai toko terdekat.
            </h1>

            <p className="text-base sm:text-lg text-slate-700 font-medium leading-relaxed">
              Nanti barang akan di info pegawai toko setelah selesai di siapkan.
            </p>
          </div>

          <div className="bg-[#F8FBFE] rounded-2xl border border-sky-100 px-5 py-4 max-w-md mx-auto space-y-1.5 text-sm">
            {priorityFee > 0 && (
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Biaya Orderan Prioritas</span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatRupiah(priorityFee)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Total Belanja ({totalItems} barang)</span>
              <span className="font-mono text-lg font-bold text-[#0F4C81] tabular-nums">
                {formatRupiah(totalAmount)}
              </span>
            </div>
          </div>

          <div className="pt-2 space-y-3">
            <p className="text-sm text-slate-600">
              Otomatis masuk ke halaman penilaian dalam{' '}
              <span className="font-mono font-bold text-[#1D63DC] tabular-nums">
                {countdown} detik
              </span>
              ...
            </p>
            <button
              type="button"
              onClick={() => {
                if (!redirectDoneRef.current) {
                  redirectDoneRef.current = true;
                  onCompleteToRating();
                }
              }}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              Masuk ke Halaman Penilaian Sekarang →
            </button>
          </div>
        </section>
      </main>
    );
  }

  // STEP 2: Rincian Total Belanja (displays Nama Pemesan + Nomor WhatsApp + Items + Cetak Struk / Tambahan Belanja)
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onAddMoreProducts}
            className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#EBF3FE] hover:bg-[#DCEAFE] border border-sky-200 text-[#1D63DC] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Katalog
          </button>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
              Rincian Total Belanja
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              {store.name} · No. Struk <span className="font-mono">{receiptNumber}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Purchase Cost Breakdown Card with Customer Info */}
      <section className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 bg-[#F8FBFE] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Receipt className="w-5 h-5 text-[#1D63DC]" />
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
              Rincian Total Belanja
            </h2>
          </div>
          <span className="text-xs sm:text-sm font-medium text-slate-600 tabular-nums">
            {totalItems} barang dipilih
          </span>
        </div>

        {/* Customer Biodata Summary */}
        <div className="px-5 sm:px-6 py-4 bg-sky-50/50 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-8">
            <div>
              <p className="text-xs text-slate-500">Nama Pemesan</p>
              <p className="text-sm sm:text-base font-bold text-slate-900">
                {customerInfo.customerName}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Nomor WhatsApp</p>
              <p className="font-mono text-sm sm:text-base font-bold text-[#0F4C81]">
                {customerInfo.whatsappNumber}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEditingBiodata(true)}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shrink-0"
          >
            <Pencil className="w-3.5 h-3.5" />
            Ubah Data
          </button>
        </div>

        {cartItems.length === 0 ? (
          <div className="p-10 text-center space-y-4">
            <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto" />
            <div>
              <p className="font-display text-lg font-bold text-slate-900">
                Belum ada produk dalam daftar belanja
              </p>
              <p className="text-sm text-slate-600 mt-1">
                Sentuh tombol Tambahan Belanja di bawah untuk memilih perlengkapan bayi dari katalog.
              </p>
            </div>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {cartItems.map(({ product, quantity }) => {
                const lineSubtotal = product.storePrice * quantity;
                const maxQty = Math.max(1, product.stockQty || 1);
                return (
                  <li
                    key={product.id}
                    className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <ProductVisual
                        categorySlug={product.categorySlug}
                        photoUrl={product.primaryPhotoUrl}
                        alt={product.name}
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border border-slate-100 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-500 truncate">
                          {product.brand}
                          {product.sizeVolume ? ` · ${product.sizeVolume}` : ''}
                        </p>
                        <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 leading-snug">
                          {product.name}
                        </h3>
                        {product.variant && (
                          <p className="text-xs text-slate-600">Varian: {product.variant}</p>
                        )}
                        <p className="font-mono text-sm font-semibold text-[#0F4C81] tabular-nums mt-1">
                          {formatRupiah(product.storePrice)} / satuan
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                      {/* Quantity stepper */}
                      <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, -1)}
                          aria-label={`Kurangi jumlah ${product.name}`}
                          className="w-10 h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 rounded-l-xl cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-10 text-center font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          disabled={quantity >= maxQty}
                          onClick={() => onUpdateQuantity(product.id, 1)}
                          aria-label={`Tambah jumlah ${product.name}`}
                          className="w-10 h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 rounded-r-xl cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="text-right min-w-[110px]">
                        <p className="text-[11px] text-slate-500">Subtotal</p>
                        <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                          {formatRupiah(lineSubtotal)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(product.id)}
                        aria-label={`Hapus ${product.name}`}
                        className="w-10 h-10 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Additional Fee Row: Orderan Prioritas (+Rp 10.000) */}
            <div className="px-5 sm:px-6 py-4 bg-white border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Biaya Tambahan: Orderan Prioritas
                </p>
                <p className="text-xs text-slate-600">
                  Pesanan diprioritaskan oleh pegawai toko · biaya Rp 10.000 tercetak di struk belanja
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPriorityOrder((prev) => !prev)}
                className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  isPriorityOrder
                    ? 'bg-[#1D63DC] border-[#1D63DC] text-white'
                    : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>{isPriorityOrder ? 'Aktif (+Rp 10.000)' : 'Aktifkan Orderan Prioritas'}</span>
              </button>
            </div>

            <div className="px-5 sm:px-6 py-5 bg-[#F8FBFE] border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between text-sm text-slate-700">
                <span>Subtotal Produk ({totalItems} barang)</span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatRupiah(itemsSubtotal)}
                </span>
              </div>

              {priorityFee > 0 && (
                <div className="flex items-center justify-between text-sm text-[#0F4C81]">
                  <span className="font-semibold">Biaya Orderan Prioritas</span>
                  <span className="font-mono font-bold tabular-nums">
                    + {formatRupiah(priorityFee)}
                  </span>
                </div>
              )}

              <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">Total Belanja</p>
                  <p className="text-xs text-slate-500">
                    Pembayaran dan serah terima barang dilakukan di kasir / pegawai {store.name}
                  </p>
                </div>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-[#0F4C81] tabular-nums">
                  {formatRupiah(totalAmount)}
                </p>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Side-by-side Action Row Directly Below Rincian Total Belanja: Left = Tambahan Belanja, Right = Cetak Struk */}
      <section aria-label="Menu Aksi Belanja" className="grid grid-cols-2 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={onAddMoreProducts}
          className="min-h-[54px] px-4 sm:px-6 py-3.5 rounded-2xl bg-white hover:bg-sky-50 border-2 border-[#1D63DC] text-[#1D63DC] font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Plus className="w-5 h-5 shrink-0" />
          <span>Tambahan Belanja</span>
        </button>

        <button
          type="button"
          disabled={cartItems.length === 0}
          onClick={handleCetakStruk}
          className="min-h-[54px] px-4 sm:px-6 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 text-white font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed shadow-sm"
        >
          <Printer className="w-5 h-5 shrink-0" />
          <span>Cetak Struk</span>
        </button>
      </section>
    </main>
  );
};
