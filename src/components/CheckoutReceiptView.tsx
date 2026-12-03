import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  FileText,
  Loader2,
  Lock,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  Send,
  ShoppingBag,
  Trash2,
  User,
} from 'lucide-react';
import { formatRupiah, PRIORITY_ORDER_FEE } from '../constants/categories';
import { dataRepository } from '../services/dataRepository';
import type { CartItem, CustomerOrderInfo, SalesOrderRecord, StorePublicInfo } from '../types';
import { ProductVisual } from './ProductVisual';
import { TrialInfoBadge } from './TrialInfoBadge';

interface CheckoutReceiptViewProps {
  store: StorePublicInfo;
  sessionId?: string;
  cartItems: CartItem[];
  customerInfo: CustomerOrderInfo | null;
  isPriorityOrderDefault?: boolean;
  isTrialMode?: boolean;
  onSaveCustomerInfo: (info: CustomerOrderInfo) => void;
  onUpdateQuantity: (productId: number, delta: number) => void;
  onRemoveItem: (productId: number) => void;
  onAddMoreProducts: () => void;
  onOrderSubmitted?: (order: SalesOrderRecord) => void;
}

function generateOrderNumber(): string {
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
  isTrialMode = false,
  onSaveCustomerInfo,
  onUpdateQuantity,
  onRemoveItem,
  onAddMoreProducts,
  onOrderSubmitted,
}) => {
  const priorityLocked = Boolean(isTrialMode || store.isTrial);
  const [nameInput, setNameInput] = useState(customerInfo?.customerName || '');
  const [whatsappInput, setWhatsappInput] = useState(customerInfo?.whatsappNumber || '');
  const [noteInput, setNoteInput] = useState(customerInfo?.note || '');
  const [biodataError, setBiodataError] = useState('');
  const [editingBiodata, setEditingBiodata] = useState(!customerInfo);
  const [isPriorityOrder, setIsPriorityOrder] = useState<boolean>(
    priorityLocked ? false : isPriorityOrderDefault
  );
  const [priorityLockNotice, setPriorityLockNotice] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const orderNumber = useMemo(() => generateOrderNumber(), []);

  useEffect(() => {
    if (priorityLocked) {
      setIsPriorityOrder(false);
    } else if (isPriorityOrderDefault) {
      setIsPriorityOrder(true);
    }
  }, [isPriorityOrderDefault, priorityLocked]);

  useEffect(() => {
    if (customerInfo) {
      setNameInput(customerInfo.customerName);
      setWhatsappInput(customerInfo.whatsappNumber);
      setNoteInput(customerInfo.note || '');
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

  const handleBiodataSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanWa = whatsappInput.replace(/[^\d+]/g, '').trim();
    const cleanNote = noteInput.trim().slice(0, 300);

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
      note: cleanNote,
    });
    setEditingBiodata(false);
  };

  const handleSubmitOrder = async () => {
    if (cartItems.length === 0 || !customerInfo || submitting) return;
    setSubmitting(true);
    setSubmitError('');

    try {
      const nowIso = new Date().toISOString();
      const { order } = await dataRepository.submitConsumerOrder({
        storeId: store.id,
        store_id: store.id,
        receiptNumber: orderNumber,
        sessionId,
        customerName: customerInfo.customerName,
        whatsappNumber: customerInfo.whatsappNumber,
        note: (customerInfo.note || noteInput || '').trim().slice(0, 300),
        subtotalAmount: itemsSubtotal,
        priorityFee,
        totalAmount,
        isPriorityOrder: priorityFee > 0,
        createdAt: nowIso,
        items: cartItems.map((item) => ({
          productId: item.product.id,
          productName: item.product.name,
          brand: (item.product.brand || '').trim() || 'Tanpa Merek',
          variant: (item.product.variant || '').trim(),
          categorySlug: item.product.categorySlug,
          quantity: item.quantity,
          unitPrice: item.product.storePrice,
          lineTotal: item.product.storePrice * item.quantity,
        })),
      });

      onOrderSubmitted?.(order);
    } catch (err: any) {
      setSubmitError(err?.message || 'Gagal mengirim pesanan ke toko. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  // STEP 1: Consumer Biodata Form (Nama Konsumen + Nomor WhatsApp + Catatan Opsional)
  if (editingBiodata || !customerInfo) {
    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onAddMoreProducts}
            className="min-h-[48px] px-4 py-2.5 rounded-full bg-[#EBF3FE] hover:bg-[#DCEAFE] border border-[#BBD9FA] text-[#1D63DC] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Katalog
          </button>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#16365D]">
              Biodata Konsumen
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              {store.name} · {totalItems} produk siap dipesan
            </p>
          </div>
        </div>

        <section className="bg-white/95 rounded-[28px] border-2 border-[#CBE4FA] p-6 sm:p-8 shadow-[0_12px_32px_rgba(115,170,225,0.16)]">
          <div className="mb-6">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#16365D]">
              Isi Data Pemesan Sebelum Order
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Masukkan nama dan nomor WhatsApp Anda agar pegawai toko dapat memberi info saat barang
              selesai disiapkan.
            </p>
          </div>

          <form onSubmit={handleBiodataSubmit} className="space-y-4">
            {biodataError && (
              <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm">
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
                <User className="w-4 h-4 text-[#5A97DA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="biodata-nama"
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Contoh: Ibu Rina"
                  className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-2xl border border-[#C3DDF9] focus:border-[#4A96EB] focus:outline-none text-slate-900 text-sm sm:text-base bg-[#FBFDFF]"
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
                <MessageCircle className="w-4 h-4 text-[#5A97DA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="biodata-whatsapp"
                  type="tel"
                  inputMode="tel"
                  value={whatsappInput}
                  onChange={(e) => setWhatsappInput(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-2xl border border-[#C3DDF9] focus:border-[#4A96EB] focus:outline-none text-slate-900 font-mono text-sm sm:text-base bg-[#FBFDFF]"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="biodata-catatan"
                className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5"
              >
                Catatan untuk Pegawai Toko (Opsional)
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 text-[#5A97DA] absolute left-3.5 top-3.5 pointer-events-none" />
                <textarea
                  id="biodata-catatan"
                  rows={2}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Contoh: Bungkus kado / ambil di kasir depan"
                  maxLength={300}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-[#C3DDF9] focus:border-[#4A96EB] focus:outline-none text-slate-900 text-sm bg-[#FBFDFF]"
                />
              </div>
            </div>

            <div className="pt-1 space-y-2">
              <div className="relative">
                <button
                  type="button"
                  aria-disabled={priorityLocked}
                  onClick={() => {
                    if (priorityLocked) {
                      setPriorityLockNotice(
                        'Fitur Orderan Prioritas terkunci pada mode Trial Account.'
                      );
                      return;
                    }
                    setPriorityLockNotice('');
                    setIsPriorityOrder((prev) => !prev);
                  }}
                  className={`w-full min-h-[52px] pl-4 pr-10 py-3 rounded-2xl border text-left flex items-center justify-between gap-3 transition-colors ${
                    priorityLocked
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      : isPriorityOrder
                        ? 'bg-sky-50 border-[#1D63DC] cursor-pointer'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100 cursor-pointer'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    {priorityLocked && <Lock className="w-4 h-4 text-slate-400 shrink-0" />}
                    <div>
                      <p
                        className={`text-sm font-bold ${
                          priorityLocked ? 'text-slate-500' : 'text-slate-900'
                        }`}
                      >
                        Orderan Prioritas {priorityLocked ? '(Terkunci)' : ''}
                      </p>
                      <p className="text-xs text-slate-500">
                        {priorityLocked
                          ? 'Terkunci pada mode Trial Account'
                          : 'Biaya tambahan persiapan lebih cepat · tercatat pada pesanan toko'}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs sm:text-sm font-bold text-[#0F4C81] tabular-nums shrink-0">
                    {priorityLocked ? (
                      <Lock className="w-4 h-4 text-slate-400" />
                    ) : isPriorityOrder ? (
                      `+${formatRupiah(PRIORITY_ORDER_FEE)}`
                    ) : (
                      'Aktifkan (+Rp 10.000)'
                    )}
                  </span>
                </button>
                <TrialInfoBadge enabled={priorityLocked} featureKey="priority_order" />
              </div>

              {priorityLockNotice && (
                <div
                  role="status"
                  className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" />
                  <span>{priorityLockNotice}</span>
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full min-h-[52px] px-6 py-3.5 rounded-full bg-gradient-to-b from-[#6FAEF6] to-[#3B82F6] hover:brightness-[1.03] text-white font-display font-bold text-base inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_8px_18px_rgba(59,130,246,0.28)]"
              >
                <ShoppingBag className="w-5 h-5 shrink-0" />
                <span>Lanjut ke Rincian Belanja</span>
              </button>
            </div>
          </form>
        </section>
      </main>
    );
  }

  // STEP 2: Rincian Total Belanja -> Submit Order to Store
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onAddMoreProducts}
            className="min-h-[48px] px-4 py-2.5 rounded-full bg-[#EBF3FE] hover:bg-[#DCEAFE] border border-[#BBD9FA] text-[#1D63DC] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Katalog
          </button>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#16365D]">
              Rincian Total Belanja
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              {store.name} · No. Order <span className="font-mono">{orderNumber}</span>
            </p>
          </div>
        </div>
      </div>

      {submitError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {submitError}
        </div>
      )}

      {/* Purchase Cost Breakdown Card with Customer Info */}
      <section className="relative bg-white/95 rounded-[28px] border-2 border-[#CBE4FA] overflow-hidden shadow-[0_12px_32px_rgba(115,170,225,0.16)]">
        <TrialInfoBadge
          enabled={priorityLocked}
          featureKey="checkout_summary"
          positionClass="top-3 right-3"
        />
        <div className="px-5 sm:px-6 py-4 pr-12 border-b border-[#E3EFFC] bg-gradient-to-r from-[#EFF6FF] to-[#F7FBFF] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#1D63DC]" />
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#16365D]">
              Rincian Pesanan Konsumen
            </h2>
          </div>
          <span className="text-xs sm:text-sm font-semibold text-[#1D63DC] tabular-nums">
            {totalItems} barang dipilih
          </span>
        </div>

        {/* Customer Biodata Summary */}
        <div className="px-5 sm:px-6 py-4 bg-sky-50/40 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
            {customerInfo.note && (
              <div className="sm:col-span-2">
                <p className="text-xs text-slate-500">Catatan Tambahan</p>
                <p className="text-xs sm:text-sm text-slate-700">{customerInfo.note}</p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setEditingBiodata(true)}
            className="min-h-[40px] px-4 py-1.5 rounded-full bg-white hover:bg-slate-50 border border-[#CBE4FA] text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shrink-0"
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
                      <div className="inline-flex items-center rounded-full border border-[#CBE4FA] bg-[#F7FBFF]">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, -1)}
                          aria-label={`Kurangi jumlah ${product.name}`}
                          className="w-10 h-10 flex items-center justify-center text-slate-700 hover:bg-sky-100/70 rounded-l-full cursor-pointer"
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
                          className="w-10 h-10 flex items-center justify-center text-slate-700 hover:bg-sky-100/70 disabled:opacity-40 rounded-r-full cursor-pointer disabled:cursor-not-allowed"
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
                        className="w-10 h-10 rounded-full text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Additional Fee Row: Orderan Prioritas (+Rp 10.000) */}
            <div className="px-5 sm:px-6 py-4 bg-white border-t border-slate-100 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Biaya Tambahan: Orderan Prioritas {priorityLocked ? '(Terkunci)' : ''}
                  </p>
                  <p className="text-xs text-slate-600">
                    {priorityLocked
                      ? 'Fitur Orderan Prioritas terkunci pada mode Trial Account'
                      : 'Pesanan diprioritaskan oleh pegawai toko · biaya Rp 10.000 masuk ke rincian pesanan'}
                  </p>
                </div>
                <button
                  type="button"
                  aria-disabled={priorityLocked}
                  onClick={() => {
                    if (priorityLocked) {
                      setPriorityLockNotice(
                        'Fitur Orderan Prioritas terkunci pada mode Trial Account.'
                      );
                      return;
                    }
                    setPriorityLockNotice('');
                    setIsPriorityOrder((prev) => !prev);
                  }}
                  className={`min-h-[44px] px-4 py-2 rounded-full border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                    priorityLocked
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      : isPriorityOrder
                        ? 'bg-[#1D63DC] border-[#1D63DC] text-white cursor-pointer'
                        : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer'
                  }`}
                >
                  {priorityLocked && <Lock className="w-4 h-4 shrink-0" />}
                  <span>
                    {priorityLocked
                      ? 'Terkunci (Trial)'
                      : isPriorityOrder
                        ? 'Aktif (+Rp 10.000)'
                        : 'Aktifkan Orderan Prioritas'}
                  </span>
                </button>
              </div>
              {priorityLockNotice && (
                <div
                  role="status"
                  className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" />
                  <span>{priorityLockNotice}</span>
                </div>
              )}
            </div>

            <div className="px-5 sm:px-6 py-5 bg-[#F6FAFF] border-t border-[#DDEBFB] space-y-3">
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

              <div className="pt-2 border-t border-[#DCEBFA] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">Total Belanja</p>
                  <p className="text-xs text-slate-500">
                    {isPriorityOrder
                      ? `Pesanan akan langsung dikirim ke Orderan Prioritas pegawai ${store.name}`
                      : `Pesanan akan langsung dikirim ke daftar Orderan Masuk pegawai ${store.name}`}
                  </p>
                </div>
                <p className="font-mono text-2xl sm:text-3xl font-extrabold text-[#0F4C81] tabular-nums">
                  {formatRupiah(totalAmount)}
                </p>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Side-by-side Action Row: Left = Tambahan Belanja, Right = Submit Order */}
      <section aria-label="Menu Aksi Belanja" className="grid grid-cols-2 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={onAddMoreProducts}
          className="min-h-[54px] px-4 sm:px-6 py-3.5 rounded-full bg-white hover:bg-sky-50 border-2 border-[#6EAFF6] text-[#1D63DC] font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Plus className="w-5 h-5 shrink-0" />
          <span>Tambahan Belanja</span>
        </button>

        <button
          type="button"
          disabled={cartItems.length === 0 || submitting}
          onClick={handleSubmitOrder}
          className="min-h-[54px] px-4 sm:px-6 py-3.5 rounded-full bg-gradient-to-b from-[#34D399] to-[#059669] hover:brightness-[1.03] disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-500 text-white font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(16,185,129,0.28)]"
        >
          {submitting ? (
            <Loader2 className="w-5 h-5 shrink-0 animate-spin" />
          ) : (
            <Send className="w-5 h-5 shrink-0" />
          )}
          <span>{submitting ? 'Mengirim...' : 'Submit Order'}</span>
        </button>
      </section>
    </main>
  );
};
